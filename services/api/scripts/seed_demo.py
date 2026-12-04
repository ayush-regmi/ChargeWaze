"""Seed the public demo account with simulated data (P6-F2, ADR 0012, database-design.md §5).

  DEMO_USER_ID=<demo auth user UUID> DATABASE_URL=postgresql+psycopg://… \\
    uv run python scripts/seed_demo.py --user-id <demo auth user UUID> --target HOST/DBNAME

Gives the demo account (a Supabase auth user you create in the production
project; architecture.md §7.2) two simulated cars. The primary one, a 2026
Tesla Model Y Premium AWD, has about four weeks of history: weekday commutes,
weekend errands, home charging, and a Frederick, MD → Toronto, ON road trip
with Supercharger stops and a drive back. It is listed first and is the car
the Dashboard, Analytics and Garage open on (P7-F12). A second car, a 2026
Toyota bZ XLE AWD, has a week of short drives and nightly home charging so the
Garage shows two cars; no legs or backtests are inferred for it, so its
Analytics page is empty.

- Every row it writes is ``is_simulated = true``; telemetry is
  ``source = 'simulated'``. Telemetry has no location (Phase 3 D12); the trip
  endpoints are public city-centre points.
- Both cars report the six signals the real bZ reports (SoC, range, odometer,
  charging, charging detail, cable), under ChargeWaze codes, and nothing the
  demo has never seen a real car report (charging power, charge limit). The
  cable is plugged in from the start of each charge until the next drive.
- The road trip's plan is made by the real planner (``plan_trip``) from the
  recorded Mapbox Directions and AFDC fixtures in the repo's ``fixtures/``
  folder, with no network call. Observed legs, the plan match and the
  backtests come from the real Phase 5 pipeline (``run_for_vehicle``), so
  every page shows numbers the app computed itself.
- The values are generated from fixed random seeds (one stream per car)
  relative to ``--now``, so the same ``--now`` gives the same data. Re-running replaces the demo
  account's data (vehicles cascade to telemetry, plans and legs); run it daily
  if the demo should keep looking recent.

The demo account shares the database with real accounts, and the seed only
ever deletes or writes that one account's rows. It refuses to run (exit 2)
unless all of these hold, so it can never touch a real account:

1. ``DEMO_USER_ID`` is set in the environment and equals ``--user-id``.
   Settings are read from the process environment only, never from
   ``services/api/.env``, and they refuse a ``DEMO_USER_ID`` that is also in
   ``LIVE_ALLOWED_USER_IDS``.
2. ``--target`` equals the database URL's ``host/database``.
3. The account owns no real data: none of its vehicles, their telemetry or
   their observed trips has ``is_simulated = false``. (Its planned trips
   aren't checked: visitors plan trips on the demo car, and the seed replaces
   them.)
4. On a Supabase database (one with ``auth.users``): ``--user-id`` is an
   auth user, and the auth guard below can be installed.

**Auth guard.** The demo account's password is public, and Supabase lets a
session created in the last 24 hours change the password (or start an email
change) without reauthentication, even with "Secure password change" on. A
visitor could lock every later visitor out. So on a Supabase database the seed
installs ``chargewaze_demo_auth_guard``, a ``BEFORE UPDATE`` trigger on
``auth.users`` that refuses any change to the demo user's password, email or
phone (deployment.md §13.2). A plain Postgres database has no ``auth`` schema,
and there the step is skipped.
"""

from __future__ import annotations

import argparse
import copy
import json
import math
import random
import sys
import uuid
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import UTC, date, datetime, time, timedelta
from decimal import Decimal
from pathlib import Path
from urllib.parse import parse_qs
from zoneinfo import ZoneInfo

import httpx
from sqlalchemy import create_engine, delete, make_url, text, update
from sqlalchemy.engine import URL
from sqlalchemy.exc import DBAPIError
from sqlalchemy.orm import Session

API_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(API_ROOT))

from app.core.config import Settings  # noqa: E402
from app.integrations.mapbox.client import MapboxClient  # noqa: E402
from app.integrations.smartcar.schemas import SIGNAL_MAP, NormalizedSignal  # noqa: E402
from app.integrations.stations import AfdcProvider  # noqa: E402
from app.modules.routing.planner_service import plan_trip  # noqa: E402
from app.modules.routing.schemas import PlanEndpoint, PlanRequest, PlanResponse  # noqa: E402
from app.modules.trips.models import PlannedTrip  # noqa: E402
from app.modules.trips.observed_service import inference_settings, run_for_vehicle  # noqa: E402
from app.modules.users.models import Profile, UserPreferences  # noqa: E402
from app.modules.users.privacy_models import AccountDeletion  # noqa: E402
from app.modules.vehicles.models import Vehicle, VehicleSpecs, VehicleTelemetry  # noqa: E402
from app.modules.vehicles.spec_catalog import CatalogSpec, lookup_spec  # noqa: E402
from app.modules.vehicles.telemetry_service import apply_to_latest_state  # noqa: E402

FIXTURES = API_ROOT.parents[1] / "fixtures"
DIRECTIONS_FIXTURE = FIXTURES / "mapbox" / "directions_frederick_toronto.json"
STATIONS_FIXTURE = FIXTURES / "stations" / "afdc" / "nearby_route_cross_border_dc_fast.json"

BZ_MAKE, BZ_MODEL, BZ_YEAR = "TOYOTA", "bZ XLE AWD", 2026
DEMO_DISPLAY_NAME = "Demo Driver"
HOME_TZ = ZoneInfo("America/New_York")  # Frederick, MD
# The recorded fixtures are for exactly this pair (fixtures/mapbox/README.md).
FREDERICK = PlanEndpoint(lat=39.4143, lon=-77.4105, label="Frederick, MD")
TORONTO = PlanEndpoint(lat=43.6532, lon=-79.3832, label="Toronto, ON")

HISTORY_DAYS = 28  # the primary car (the Model Y)
ROAD_TRIP_DAYS_AGO = 4  # inside matching.CANDIDATE_DAYS, so the plan is matched
SECOND_CAR_HISTORY_DAYS = 7  # the bZ: a modest week of readings, enough for the Garage
# One random stream per car, so changing one car's history never moves the other's.
RANDOM_SEED = 20261120  # the primary car's four weeks and road trip
SECOND_CAR_RANDOM_SEED = 20261204  # the bZ's week
READING_EVERY = timedelta(minutes=5)
BZ_HOME_CHARGER_KW = 7.2  # Level 2 (J1772)
BZ_DC_AVERAGE_KW = 95.0
HOME_CHARGE_TO = 80.0
DC_CHARGE_TO = 80.0
RAW_PAYLOAD = {"generator": "seed_demo", "version": 1}
# What the simulated cars "support", for the Garage page: ChargeWaze codes (the
# values of SIGNAL_MAP, as ``supported_signal_codes`` stores them for a real
# car), for the six signals the real bZ reports (smartcar-v3-notes.md). Not
# charging power or charge limit: the bZ doesn't offer them (P7-R1), and no
# real Tesla has been connected to measure them. Both cars use this list.
SUPPORTED_SIGNALS = [
    "cable_connected",
    "charging_status",
    "charging_status_detail",
    "odometer",
    "range",
    "soc",
]
_SMARTCAR_CODE = {spec.code: smartcar_code for smartcar_code, spec in SIGNAL_MAP.items()}
_UNIT: dict[str, str | None] = {
    "soc": "percent",
    "range": "km",
    "odometer": "km",
    "charging_status": "bool",
    "cable_connected": "bool",
    "charging_status_detail": None,  # text; the value is in raw_payload, as for a real car
}
# Detailed charging status: the value in Smartcar's docs while charging, and
# what the real bZ reports otherwise. No other value is known to be real.
DETAIL_CHARGING = "CHARGING"
DETAIL_NOT_CHARGING = "NOT_CHARGING"

# The primary car. The spec catalog only has the bZ, so the Model Y's specs go
# on its own vehicle_specs row (the Garage shows the consumption as the car's
# own value). Sources, the way spec_catalog.py cites them:
# - Usable capacity 79.0 kWh (82.0 kWh nominal) and 287 Wh/mi mild-weather
#   highway consumption (0.1783 kWh/km, rounded to 0.178): EV Database, Tesla
#   Model Y Premium AWD (Juniper), orderable from October 2025,
#   https://ev-database.org/imp/car/3333/Tesla-Model-Y-Premium-AWD. "Premium
#   AWD" is Tesla's name for the Model Y Long Range AWD since then.
# - Connectors: NACS port, and Tesla includes a J1772 adapter with every
#   vehicle delivery (https://shop.tesla.com/product/sae-j1772-charging-adapter).
#   The CCS1 adapter is sold separately, so it isn't listed.
# - Charging curve DERIVED, not measured: built to match EV Database's 250 kW
#   peak, 125 kW average 10-80 % and 28 min 10-80 % (same page); gives 10-80 %
#   in 26.1 min (127 kW average) with app.modules.energy.charging.
# - Home charging at 11 kW: its on-board AC charger (same page), on a Wall
#   Connector (NACS).
# - DC fast charging (Superchargers, NACS) at a 125 kW average: EV Database's
#   10-80 % average (same page); the planner's stops are capped at it too.
MODEL_Y_MAKE, MODEL_Y_MODEL, MODEL_Y_YEAR = "TESLA", "Model Y Premium AWD", 2026
MODEL_Y_USABLE_KWH = Decimal("79.0")
MODEL_Y_KWH_PER_KM = Decimal("0.178")
MODEL_Y_CONNECTORS = ("NACS", "J1772")
MODEL_Y_CHARGING_CURVE = (
    {"soc": 0.00, "power_kw": 170.0},
    {"soc": 0.10, "power_kw": 250.0},
    {"soc": 0.20, "power_kw": 250.0},
    {"soc": 0.40, "power_kw": 160.0},
    {"soc": 0.60, "power_kw": 100.0},
    {"soc": 0.80, "power_kw": 60.0},
    {"soc": 1.00, "power_kw": 15.0},
)
MODEL_Y_HOME_CHARGER_KW = 11.0
MODEL_Y_DC_AVERAGE_KW = 125.0

REAL_DATA_CHECK = text(
    "SELECT EXISTS (SELECT 1 FROM vehicles WHERE user_id = :user_id AND NOT is_simulated)"
    " OR EXISTS (SELECT 1 FROM vehicle_telemetry t JOIN vehicles v ON v.id = t.vehicle_id"
    "            WHERE v.user_id = :user_id AND NOT t.is_simulated)"
    " OR EXISTS (SELECT 1 FROM observed_trips WHERE user_id = :user_id AND NOT is_simulated)"
)


class SeedRefused(Exception):
    """A safety check failed; nothing was written."""


@dataclass(frozen=True)
class SeedSummary:
    user_id: uuid.UUID
    vehicle_id: uuid.UUID  # the primary Model Y
    trip_id: uuid.UUID
    telemetry_rows: int
    legs_created: int
    plans_matched: int
    auth_guard: bool  # False on a database without Supabase's auth schema
    second_vehicle_id: uuid.UUID  # the bZ
    second_vehicle_telemetry_rows: int


# ---------------------------------------------------------------------------
# Safety checks
# ---------------------------------------------------------------------------


def check_settings(settings: Settings, user_id: uuid.UUID) -> None:
    if settings.demo_user_id is None:
        raise SeedRefused(
            "DEMO_USER_ID is not set. The seed only writes the account the API treats as "
            "the read-only public demo."
        )
    if user_id != settings.demo_user_id:
        raise SeedRefused(f"--user-id {user_id} isn't DEMO_USER_ID ({settings.demo_user_id}).")
    if user_id in settings.live_allowlist:
        raise SeedRefused(f"--user-id {user_id} is in LIVE_ALLOWED_USER_IDS.")


def check_target(url: URL, target: str) -> None:
    actual = f"{url.host}/{url.database}"
    if target != actual:
        raise SeedRefused(f"--target {target!r} doesn't match DATABASE_URL ({actual!r}).")


def check_no_real_data(db: Session, user_id: uuid.UUID) -> None:
    if db.execute(REAL_DATA_CHECK, {"user_id": user_id}).scalar_one():
        raise SeedRefused(
            f"Account {user_id} has real (is_simulated = false) vehicles, telemetry or "
            "observed trips. The seed only replaces the data of an account with none."
        )


# ---------------------------------------------------------------------------
# Auth guard (Supabase only)
# ---------------------------------------------------------------------------

AUTH_GUARD = "chargewaze_demo_auth_guard"
# The demo user's ID is a validated ``uuid.UUID``, so formatting it into the
# function body is safe. ``set search_path = ''`` and ``security definer``
# follow Supabase's documented pattern for triggers on ``auth.users``.
_AUTH_GUARD_FUNCTION = """
CREATE OR REPLACE FUNCTION public.{name}() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $guard$
BEGIN
  IF OLD.id = '{user_id}'::uuid AND (
       NEW.encrypted_password IS DISTINCT FROM OLD.encrypted_password
    OR NEW.email IS DISTINCT FROM OLD.email
    OR NEW.email_change IS DISTINCT FROM OLD.email_change
    OR NEW.phone IS DISTINCT FROM OLD.phone
    OR NEW.phone_change IS DISTINCT FROM OLD.phone_change
  ) THEN
    RAISE EXCEPTION 'The ChargeWaze demo account''s sign-in details are locked.'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END
$guard$
"""


def has_supabase_auth(db: Session) -> bool:
    return db.execute(text("SELECT to_regclass('auth.users') IS NOT NULL")).scalar_one()


def install_auth_guard(db: Session, user_id: uuid.UUID) -> bool:
    """Lock the demo user's credentials in Supabase Auth; ``False`` without ``auth.users``.

    Refuses if ``user_id`` isn't an auth user (a typo would otherwise seed an
    account nobody can sign in to) or if the trigger can't be created, so a
    public demo is never left with changeable shared credentials.
    """

    if not has_supabase_auth(db):
        return False
    exists = db.execute(
        text("SELECT EXISTS (SELECT 1 FROM auth.users WHERE id = :id)"), {"id": user_id}
    ).scalar_one()
    if not exists:
        raise SeedRefused(f"--user-id {user_id} is not a user in this project's Supabase Auth.")
    try:
        db.execute(
            text(_AUTH_GUARD_FUNCTION.format(name=AUTH_GUARD, user_id=uuid.UUID(str(user_id))))
        )
        db.execute(text(f"DROP TRIGGER IF EXISTS {AUTH_GUARD} ON auth.users"))
        db.execute(
            text(
                f"CREATE TRIGGER {AUTH_GUARD} BEFORE UPDATE ON auth.users "
                f"FOR EACH ROW EXECUTE FUNCTION public.{AUTH_GUARD}()"
            )
        )
    except DBAPIError as exc:
        raise SeedRefused(
            f"Couldn't install the auth guard on auth.users ({exc.orig.__class__.__name__}). "
            "The demo account's password must not be changeable; see deployment.md §13.2."
        ) from exc
    return True


# ---------------------------------------------------------------------------
# Telemetry simulation
# ---------------------------------------------------------------------------


@dataclass
class _Reading:
    recorded_at: datetime
    code: str
    value: float | str  # str for text signals (charging_status_detail)


@dataclass
class _Car:
    """A simulated car: odometer, battery and a growing list of readings."""

    capacity_kwh: float
    baseline_kwh_per_km: float
    home_charger_kw: float  # AC: home, and the hotel on the road trip
    dc_average_kw: float  # DC fast charging, on average
    odometer_km: float
    soc: float
    rng: random.Random
    readings: list[_Reading] = field(default_factory=list)

    def _emit(self, at: datetime, *, odometer: bool = True) -> None:
        soc = round(self.soc)  # whole percent, as the real bZ reports it; both cars do
        if odometer:
            self.readings.append(_Reading(at, "odometer", round(self.odometer_km, 1)))
        self.readings.append(_Reading(at, "soc", soc))
        rng_km = soc / 100 * self.capacity_kwh / self.baseline_kwh_per_km
        self.readings.append(_Reading(at, "range", round(rng_km)))

    def _charging_state(self, at: datetime, *, charging: bool, plugged_in: bool) -> None:
        """Charging status, its detail and the cable, reported together."""

        self.readings.append(_Reading(at, "charging_status", int(charging)))
        detail = DETAIL_CHARGING if charging else DETAIL_NOT_CHARGING
        self.readings.append(_Reading(at, "charging_status_detail", detail))
        self.readings.append(_Reading(at, "cable_connected", int(plugged_in)))

    def drive(self, start: datetime, km: float, minutes: float, factor: float) -> datetime:
        """Drive ``km`` in ``minutes`` using ``factor`` times the baseline consumption."""

        steps = max(1, math.ceil(minutes / (READING_EVERY.total_seconds() / 60)))
        step_km = km / steps
        step_soc = step_km * self.baseline_kwh_per_km * factor / self.capacity_kwh * 100
        self._charging_state(start, charging=False, plugged_in=False)  # unplugged to drive
        self._emit(start)
        at = start
        for i in range(steps):
            at = start + timedelta(minutes=minutes * (i + 1) / steps)
            self.odometer_km += step_km
            self.soc = max(1.0, self.soc - step_soc)
            self._emit(at)
        return at

    def charge(self, start: datetime, to_soc: float, power_kw: float) -> datetime:
        """Charge to ``to_soc`` at an average ``power_kw``; readings every 5 minutes.

        The cable stays plugged in after the charge ends, until the next drive.
        """

        if self.soc >= to_soc:
            return start
        minutes = (to_soc - self.soc) / 100 * self.capacity_kwh / power_kw * 60
        steps = max(1, math.ceil(minutes / 5))
        gain = (to_soc - self.soc) / steps
        self._charging_state(start, charging=True, plugged_in=True)
        self._emit(start, odometer=False)
        at = start
        for i in range(steps):
            at = start + timedelta(minutes=minutes * (i + 1) / steps)
            self.soc += gain
            self._emit(at, odometer=False)
        self._charging_state(at, charging=False, plugged_in=True)
        return at

    def long_drive(self, start: datetime, km: float, speed_kmh: float, factor: float) -> datetime:
        """A highway drive with DC stops whenever the battery would drop below 20 %."""

        at, left = start, km
        while left > 0.5:
            usable_km = (
                (self.soc - 20) / 100 * self.capacity_kwh / (self.baseline_kwh_per_km * factor)
            )
            leg = min(left, max(usable_km, 0.0))
            if leg > 1:
                at = self.drive(at, leg, leg / speed_kmh * 60, factor)
                left -= leg
            if left > 0.5:
                at = self.charge(at + timedelta(minutes=4), DC_CHARGE_TO, self.dc_average_kw)
                at += timedelta(minutes=6)
        return at


def _local(day: date, hour: int, minute: int = 0) -> datetime:
    return datetime.combine(day, time(hour, minute), tzinfo=HOME_TZ).astimezone(UTC)


def _ordinary_day(car: _Car, day: date) -> None:
    rng = car.rng
    weekday = day.weekday()
    if weekday < 5:
        km = rng.uniform(21.0, 27.0)
        car.drive(
            _local(day, 7, rng.randint(40, 59)), km, rng.uniform(26, 34), rng.uniform(0.82, 1.0)
        )
        car.drive(
            _local(day, 17, rng.randint(15, 45)), km, rng.uniform(28, 40), rng.uniform(0.85, 1.05)
        )
        if weekday == 2:  # a short mid-week errand: a low-quality leg (small SoC change)
            car.drive(_local(day, 19, 10), rng.uniform(3.0, 5.0), 9, rng.uniform(0.9, 1.1))
    elif weekday == 5:
        car.drive(_local(day, 10, 20), rng.uniform(9.0, 14.0), 18, rng.uniform(0.85, 1.0))
        car.drive(_local(day, 12, 5), rng.uniform(9.0, 14.0), 20, rng.uniform(0.85, 1.0))
    else:
        car.drive(_local(day, 11, 0), rng.uniform(55.0, 70.0), 55, rng.uniform(0.95, 1.15))
        car.drive(_local(day, 16, 30), rng.uniform(55.0, 70.0), 60, rng.uniform(0.95, 1.15))


def _overnight_charge(car: _Car, day: date, *, to_soc: float = HOME_CHARGE_TO) -> None:
    if car.soc < 60 or to_soc > HOME_CHARGE_TO:
        car.charge(_local(day, 22, 0), to_soc, car.home_charger_kw)


def _second_car_day(car: _Car, day: date) -> None:
    """A second driver: a short commute, weekend errands, plugged in every evening."""

    rng = car.rng
    weekday = day.weekday()
    if weekday < 5:
        km = rng.uniform(13.0, 17.0)
        car.drive(
            _local(day, 8, rng.randint(5, 25)), km, rng.uniform(20, 26), rng.uniform(0.9, 1.05)
        )
        car.drive(
            _local(day, 17, rng.randint(30, 55)), km, rng.uniform(22, 30), rng.uniform(0.9, 1.1)
        )
    elif weekday == 5:
        car.drive(_local(day, 11, 15), rng.uniform(6.0, 10.0), 15, rng.uniform(0.9, 1.05))
        car.drive(_local(day, 13, 0), rng.uniform(6.0, 10.0), 16, rng.uniform(0.9, 1.05))
    else:
        car.drive(_local(day, 14, 0), rng.uniform(8.0, 12.0), 20, rng.uniform(0.9, 1.05))
    car.charge(_local(day, 19, 30), HOME_CHARGE_TO, car.home_charger_kw)


def _follow_plan(car: _Car, start: datetime, plan: PlanResponse) -> datetime:
    """Drive the plan's route, charging at its stops to its departure SoC.

    Charging runs at 70 % of the station's power, at most the car's DC average.
    """

    assert plan.route is not None and plan.totals is not None
    route_km = plan.route.distance_km
    minutes_per_km = plan.route.drive_minutes / route_km
    factor = plan.assumptions.detour_road_factor
    at, prev_along, prev_off = start, 0.0, 0.0
    for stop in plan.stops:
        km = (stop.distance_along_route_km - prev_along) + (
            prev_off + stop.distance_from_route_km
        ) * factor
        km *= car.rng.uniform(1.0, 1.015)
        at = car.drive(at, km, km * minutes_per_km, car.rng.uniform(1.01, 1.06))
        power_kw = min(stop.station.power_kw * 0.7, car.dc_average_kw)
        at = car.charge(at + timedelta(minutes=3), stop.departure_soc * 100, power_kw)
        at += timedelta(minutes=5)
        prev_along, prev_off = stop.distance_along_route_km, stop.distance_from_route_km
    km = (route_km - prev_along) + prev_off * factor
    return car.drive(at, km, km * minutes_per_km, car.rng.uniform(1.01, 1.06))


def _number(reading: _Reading) -> Decimal | None:
    return None if isinstance(reading.value, str) else Decimal(str(reading.value))


def _store_readings(db: Session, vehicle: Vehicle, readings: list[_Reading], now: datetime) -> None:
    """Insert ``readings`` as simulated telemetry and move ``latest_state`` forward."""

    rows = [
        VehicleTelemetry(
            vehicle_id=vehicle.id,
            recorded_at=r.recorded_at,
            received_at=min(r.recorded_at + timedelta(seconds=20), now),
            source="simulated",
            source_event_id=None,
            signal_code=r.code,
            value=_number(r),
            unit=_UNIT[r.code],
            # Like real ingestion: a text signal has no numeric value, and its
            # text is kept in raw_payload.
            raw_payload=(
                {**RAW_PAYLOAD, "text_value": r.value} if isinstance(r.value, str) else RAW_PAYLOAD
            ),
            is_simulated=True,
        )
        for r in readings
    ]
    db.add_all(rows)
    latest: dict[str, _Reading] = {}
    for r in readings:
        if r.code not in latest or r.recorded_at >= latest[r.code].recorded_at:
            latest[r.code] = r
    signals = [
        NormalizedSignal(
            smartcar_code=_SMARTCAR_CODE[r.code],
            code=r.code,
            outcome="ok",
            value=_number(r),
            text_value=r.value if isinstance(r.value, str) else None,
            unit=_UNIT[r.code],
            recorded_at=r.recorded_at,
            retrieved_at=None,
            error_code=None,
            raw={},
        )
        for r in latest.values()
    ]
    received = max((r.recorded_at for r in latest.values()), default=now) + timedelta(seconds=20)
    vehicle.latest_state = apply_to_latest_state(
        vehicle.latest_state, signals, received_at=min(received, now)
    )
    db.flush()


# ---------------------------------------------------------------------------
# Offline planner adapters (recorded fixtures, no network)
# ---------------------------------------------------------------------------


def _fixture_mapbox() -> MapboxClient:
    body = json.loads(DIRECTIONS_FIXTURE.read_bytes())
    return MapboxClient(
        access_token="fixture",
        api_base_url="https://mapbox.fixture",
        timeout_seconds=5.0,
        transport=httpx.MockTransport(lambda _request: httpx.Response(200, json=body)),
    )


def _fixture_stations(settings: Settings) -> AfdcProvider:
    body = json.loads(STATIONS_FIXTURE.read_bytes())

    def respond(request: httpx.Request) -> httpx.Response:
        params = {k: v[0] for k, v in parse_qs(request.url.query.decode()).items()}
        params.update({k: v[0] for k, v in parse_qs(request.content.decode()).items()})
        offset, limit = int(params.get("offset", "0")), int(params.get("limit", "200"))
        page = copy.deepcopy(body)
        page["fuel_stations"] = body["fuel_stations"][offset : offset + limit]
        return httpx.Response(200, json=page)

    return AfdcProvider(
        api_key="fixture",
        api_base_url="https://afdc.fixture/api/alt-fuel-stations/v1",
        timeout_seconds=5.0,
        route_max_points=settings.stations_route_max_points,
        transport=httpx.MockTransport(respond),
    )


# ---------------------------------------------------------------------------
# Seed
# ---------------------------------------------------------------------------


def _reset_account(db: Session, user_id: uuid.UUID) -> None:
    db.execute(delete(PlannedTrip).where(PlannedTrip.user_id == user_id))
    db.execute(delete(Vehicle).where(Vehicle.user_id == user_id))
    db.execute(delete(AccountDeletion).where(AccountDeletion.user_id == user_id))
    db.execute(delete(UserPreferences).where(UserPreferences.user_id == user_id))
    profile = db.get(Profile, user_id)
    if profile is None:
        db.add(Profile(id=user_id, display_name=DEMO_DISPLAY_NAME))
    else:
        profile.display_name = DEMO_DISPLAY_NAME
    db.flush()


def seed(
    db: Session,
    *,
    user_id: uuid.UUID,
    settings: Settings,
    now: datetime | None = None,
) -> SeedSummary:
    """Replace ``user_id``'s data with the demo history. Flushes; the caller commits."""

    current = (now or datetime.now(UTC)).astimezone(UTC)
    check_settings(settings, user_id)
    check_no_real_data(db, user_id)
    bz_catalog = lookup_spec(BZ_MAKE, BZ_MODEL, BZ_YEAR)
    if (
        bz_catalog is None
        or bz_catalog.usable_capacity_kwh is None
        or bz_catalog.baseline_kwh_per_km is None
    ):
        raise SeedRefused("The spec catalog has no 2026 bZ XLE AWD entry.")
    for path in (DIRECTIONS_FIXTURE, STATIONS_FIXTURE):
        if not path.is_file():
            raise SeedRefused(f"Missing fixture {path}; run from a full repository checkout.")

    auth_guard = install_auth_guard(db, user_id)
    _reset_account(db, user_id)
    today = current.astimezone(HOME_TZ).date()
    first_day = today - timedelta(days=HISTORY_DAYS - 1)
    vehicle = Vehicle(
        user_id=user_id,
        smartcar_vehicle_id=None,
        smartcar_user_id=None,
        make=MODEL_Y_MAKE,
        model=MODEL_Y_MODEL,
        year=MODEL_Y_YEAR,
        connection_status="connected",
        supported_signals=list(SUPPORTED_SIGNALS),
        # An hour after the bZ: the Garage lists the newest connection first,
        # so the primary Model Y is on top.
        connected_at=_local(first_day, 6, 0),
        is_simulated=True,
        specs=VehicleSpecs(
            usable_capacity_kwh=MODEL_Y_USABLE_KWH,
            connectors=list(MODEL_Y_CONNECTORS),
            charging_curve=[dict(p) for p in MODEL_Y_CHARGING_CURVE],
            baseline_kwh_per_km=MODEL_Y_KWH_PER_KM,
        ),
    )
    db.add(vehicle)
    db.flush()
    db.add(UserPreferences(user_id=user_id, primary_vehicle_id=vehicle.id))
    db.flush()

    rng = random.Random(RANDOM_SEED)
    car = _Car(
        capacity_kwh=float(MODEL_Y_USABLE_KWH),
        baseline_kwh_per_km=float(MODEL_Y_KWH_PER_KM),
        home_charger_kw=MODEL_Y_HOME_CHARGER_KW,
        dc_average_kw=MODEL_Y_DC_AVERAGE_KW,
        odometer_km=9650.0,
        soc=78.0,
        rng=rng,
    )
    trip_day = today - timedelta(days=ROAD_TRIP_DAYS_AGO)
    stored, written = 0, 0

    def flush() -> None:
        # Readings later than half an hour ago are dropped: the history ends
        # in the past, and nothing is ever recorded in the future.
        nonlocal stored, written
        cutoff = current - timedelta(minutes=30)
        batch = [r for r in car.readings[stored:] if r.recorded_at <= cutoff]
        _store_readings(db, vehicle, batch, current)
        stored, written = len(car.readings), written + len(batch)

    day = first_day
    while day < trip_day:
        _ordinary_day(car, day)
        night_target = 90.0 if day == trip_day - timedelta(days=1) else HOME_CHARGE_TO
        _overnight_charge(car, day, to_soc=night_target)
        day += timedelta(days=1)

    # The road trip: plan in the morning (the real planner on recorded
    # fixtures), then drive it, charging where the plan says.
    flush()
    departure = _local(trip_day, 7, 30)
    planned_at = departure - timedelta(minutes=25)
    plan = plan_trip(
        db,
        user_id=user_id,
        request=PlanRequest(
            vehicle_id=vehicle.id,
            origin=FREDERICK,
            destination=TORONTO,
            departure_time=departure,
            starting_soc_override=round(round(car.soc) / 100, 2),
        ),
        settings=settings,
        mapbox=_fixture_mapbox(),
        station_provider=_fixture_stations(settings),
        now=planned_at,
    )
    if plan.status != "feasible":
        raise SeedRefused(f"The demo road trip planned as {plan.status}; check the fixtures.")
    db.execute(
        update(PlannedTrip)
        .where(PlannedTrip.id == plan.trip_id)
        .values(saved_at=planned_at + timedelta(minutes=2))
    )
    arrived = _follow_plan(car, departure, plan)
    car.charge(arrived + timedelta(minutes=40), HOME_CHARGE_TO, car.home_charger_kw)  # hotel AC

    # A day in Toronto, then the drive home (no plan: shows unmatched legs).
    toronto_day = trip_day + timedelta(days=1)
    car.drive(_local(toronto_day, 10, 0), rng.uniform(14.0, 18.0), 35, 0.95)
    car.drive(_local(toronto_day, 15, 0), rng.uniform(14.0, 18.0), 40, 0.95)
    car.charge(_local(toronto_day, 21, 0), 95.0, car.home_charger_kw)
    home_day = trip_day + timedelta(days=2)
    back = car.long_drive(_local(home_day, 8, 0), plan.route.distance_km * 1.01, 92.0, 1.08)  # type: ignore[union-attr]
    car.charge(back + timedelta(minutes=30), HOME_CHARGE_TO, car.home_charger_kw)

    day = home_day + timedelta(days=1)
    while day <= today:
        _ordinary_day(car, day)
        _overnight_charge(car, day)
        day += timedelta(days=1)
    flush()

    summary = run_for_vehicle(
        db,
        vehicle_id=vehicle.id,
        user_id=user_id,
        full=True,
        now=current,
        settings=inference_settings(settings),
    )
    bz, bz_rows = _seed_bz(
        db, user_id=user_id, catalog=bz_catalog, first_day=first_day, today=today, current=current
    )
    return SeedSummary(
        user_id=user_id,
        vehicle_id=vehicle.id,
        trip_id=plan.trip_id,
        telemetry_rows=written,
        legs_created=summary.legs_created,
        plans_matched=summary.plans_matched,
        auth_guard=auth_guard,
        second_vehicle_id=bz.id,
        second_vehicle_telemetry_rows=bz_rows,
    )


def _seed_bz(
    db: Session,
    *,
    user_id: uuid.UUID,
    catalog: CatalogSpec,
    first_day: date,
    today: date,
    current: datetime,
) -> tuple[Vehicle, int]:
    """The second car: telemetry only, no legs or backtests."""

    assert catalog.usable_capacity_kwh is not None and catalog.baseline_kwh_per_km is not None
    vehicle = Vehicle(
        user_id=user_id,
        smartcar_vehicle_id=None,
        smartcar_user_id=None,
        make=BZ_MAKE,
        model=BZ_MODEL,
        year=BZ_YEAR,
        connection_status="connected",
        supported_signals=list(SUPPORTED_SIGNALS),
        # An hour before the Model Y, so the primary Model Y lists first.
        connected_at=_local(first_day, 5, 0),
        is_simulated=True,
        # Like connecting a real catalog car: the catalog's capacity,
        # connectors and curve are copied into the row, and its consumption
        # stays the catalog's.
        specs=VehicleSpecs(
            usable_capacity_kwh=catalog.usable_capacity_kwh,
            connectors=list(catalog.connectors),
            charging_curve=[dict(p) for p in catalog.charging_curve],
        ),
    )
    db.add(vehicle)
    db.flush()

    car = _Car(
        capacity_kwh=float(catalog.usable_capacity_kwh),
        baseline_kwh_per_km=float(catalog.baseline_kwh_per_km),
        home_charger_kw=BZ_HOME_CHARGER_KW,
        dc_average_kw=BZ_DC_AVERAGE_KW,
        odometer_km=4812.0,
        soc=74.0,
        rng=random.Random(SECOND_CAR_RANDOM_SEED),
    )
    day = today - timedelta(days=SECOND_CAR_HISTORY_DAYS - 1)
    while day <= today:
        _second_car_day(car, day)
        day += timedelta(days=1)
    # Same cutoff as the primary car: nothing in the last half hour or in the future.
    cutoff = current - timedelta(minutes=30)
    readings = [r for r in car.readings if r.recorded_at <= cutoff]
    _store_readings(db, vehicle, readings, current)
    return vehicle, len(readings)


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------


def _parse_now(value: str) -> datetime:
    parsed = datetime.fromisoformat(value)
    if parsed.tzinfo is None:
        raise argparse.ArgumentTypeError("--now needs a time zone, e.g. 2026-11-20T12:00:00Z")
    return parsed


def main(
    argv: list[str] | None = None, *, settings_factory: Callable[[], Settings] | None = None
) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--user-id", type=uuid.UUID, required=True, help="Demo auth user UUID")
    parser.add_argument(
        "--target",
        required=True,
        help="HOST/DBNAME of DATABASE_URL, typed out to confirm which database is seeded",
    )
    parser.add_argument("--now", type=_parse_now, default=None, help="ISO time to seed relative to")
    args = parser.parse_args(argv)

    # The process environment only: services/api/.env points at the hosted
    # live database and must never be picked up here.
    settings = (settings_factory or (lambda: Settings(_env_file=None)))()  # type: ignore[call-arg]
    url = make_url(settings.database_url)
    try:
        check_settings(settings, args.user_id)
        check_target(url, args.target)
        engine = create_engine(url)
        try:
            with Session(engine) as db, db.begin():
                summary = seed(db, user_id=args.user_id, settings=settings, now=args.now)
        finally:
            engine.dispose()
    except SeedRefused as exc:
        print(f"Refusing to seed: {exc}", file=sys.stderr)
        return 2

    print(
        f"Seeded demo user {summary.user_id}: primary vehicle {summary.vehicle_id}, "
        f"{summary.telemetry_rows} telemetry rows, {summary.legs_created} observed legs, "
        f"road-trip plan {summary.trip_id} ({summary.plans_matched} matched); "
        f"second vehicle {summary.second_vehicle_id}, "
        f"{summary.second_vehicle_telemetry_rows} telemetry rows."
    )
    print(
        "Auth guard installed on auth.users: the demo account's password, email and "
        "phone can't be changed."
        if summary.auth_guard
        else "No auth.users table (not a Supabase database): auth guard not installed."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
