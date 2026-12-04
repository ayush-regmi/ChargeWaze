"""``scripts/seed_demo.py`` (P6-F2, database-design.md §5).

The seed writes only simulated rows, builds its legs, plan match and
backtests through the real pipeline, replaces the demo account on a re-run,
never touches another account, and refuses an account that holds real data.
"""

from __future__ import annotations

from collections import defaultdict
from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from sqlalchemy import make_url, select, text
from sqlalchemy.exc import DBAPIError
from sqlalchemy.orm import Session

from app.integrations.smartcar.schemas import SIGNAL_MAP
from app.modules.trips.models import PlannedTrip
from app.modules.trips.observed_models import ObservedTrip, PredictionResult
from app.modules.users.models import Profile, UserPreferences
from app.modules.users.privacy_models import AccountDeletion
from app.modules.vehicles.garage import get_vehicle_detail, list_vehicles
from app.modules.vehicles.models import Vehicle, VehicleTelemetry
from app.modules.vehicles.vehicle_state import build_vehicle_state
from tests.demo.conftest import (
    DEMO_USER_ID,
    REAL_USER_ID,
    SEED_NOW,
    load_seed_module,
    make_settings,
)
from tests.demo.test_access import _add_real_vehicle

seed_demo = load_seed_module()
DEMO_SETTINGS = make_settings(demo_user_id=DEMO_USER_ID)


def _seed(db: Session, **kwargs: Any) -> Any:
    summary = seed_demo.seed(
        db, user_id=DEMO_USER_ID, settings=DEMO_SETTINGS, now=kwargs.pop("now", SEED_NOW)
    )
    db.flush()
    return summary


def test_seed_writes_only_simulated_rows(db_session: Session) -> None:
    summary = _seed(db_session)

    for table in ("vehicles", "vehicle_telemetry", "planned_trips", "observed_trips"):
        real = db_session.execute(
            text(f"SELECT count(*) FROM {table} WHERE NOT is_simulated")
        ).scalar_one()
        assert real == 0, table
    assert (
        db_session.execute(
            text("SELECT count(*) FROM prediction_results WHERE NOT is_simulated")
        ).scalar_one()
        == 0
    )

    vehicle = db_session.get(Vehicle, summary.vehicle_id)
    assert vehicle is not None and vehicle.is_simulated
    assert vehicle.smartcar_vehicle_id is None and vehicle.smartcar_user_id is None
    assert vehicle.latest_state is not None
    assert set(vehicle.latest_state["signals"]) == set(seed_demo.SUPPORTED_SIGNALS)

    sources = (
        db_session.execute(
            select(VehicleTelemetry.source)
            .where(VehicleTelemetry.vehicle_id == vehicle.id)
            .distinct()
        )
        .scalars()
        .all()
    )
    assert sources == ["simulated"]
    assert summary.telemetry_rows > 2000
    newest = db_session.execute(
        select(VehicleTelemetry.recorded_at)
        .where(VehicleTelemetry.vehicle_id == vehicle.id)
        .order_by(VehicleTelemetry.recorded_at.desc())
        .limit(1)
    ).scalar_one()
    assert newest <= SEED_NOW

    prefs = db_session.get(UserPreferences, DEMO_USER_ID)
    assert prefs is not None and prefs.primary_vehicle_id == vehicle.id


def test_seed_lists_the_bz_signals_under_chargewaze_codes(db_session: Session) -> None:
    # P7-F8: the Garage showed raw Smartcar codes ("charge-ischarging").
    summary = _seed(db_session)
    vehicle = db_session.get(Vehicle, summary.vehicle_id)
    assert vehicle is not None

    chargewaze_codes = {spec.code for spec in SIGNAL_MAP.values()}
    assert vehicle.supported_signals == sorted(vehicle.supported_signals)
    assert set(vehicle.supported_signals) == {
        "soc",
        "range",
        "odometer",
        "charging_status",
        "charging_status_detail",
        "cable_connected",
    }
    assert set(vehicle.supported_signals) <= chargewaze_codes
    assert not set(vehicle.supported_signals) & set(SIGNAL_MAP)  # no Smartcar codes
    # The real bZ doesn't offer these, so the demo doesn't either (P7-R1).
    stored = set(
        db_session.execute(
            select(VehicleTelemetry.signal_code)
            .where(VehicleTelemetry.vehicle_id == vehicle.id)
            .distinct()
        ).scalars()
    )
    assert stored == set(vehicle.supported_signals)
    assert not stored & {"charging_power", "charge_limit", "charging_time_remaining_min"}


def _charging_events(db: Session, vehicle_id: Any) -> dict[datetime, dict[str, Any]]:
    rows = db.execute(
        select(
            VehicleTelemetry.recorded_at,
            VehicleTelemetry.signal_code,
            VehicleTelemetry.value,
            VehicleTelemetry.unit,
            VehicleTelemetry.raw_payload,
        ).where(
            VehicleTelemetry.vehicle_id == vehicle_id,
            VehicleTelemetry.signal_code.in_(
                ["charging_status", "charging_status_detail", "cable_connected"]
            ),
        )
    ).all()
    events: dict[datetime, dict[str, Any]] = defaultdict(dict)
    for row in rows:
        if row.signal_code == "charging_status_detail":
            # Stored like a real text signal: no number, the text in raw_payload.
            assert row.value is None and row.unit is None
            events[row.recorded_at][row.signal_code] = row.raw_payload["text_value"]
        else:
            assert row.unit == "bool"
            events[row.recorded_at][row.signal_code] = int(row.value)
    return events


def test_seed_charging_cable_and_detail_tell_one_story(db_session: Session) -> None:
    summary = _seed(db_session)
    events = _charging_events(db_session, summary.vehicle_id)
    odometer_times = set(
        db_session.execute(
            select(VehicleTelemetry.recorded_at).where(
                VehicleTelemetry.vehicle_id == summary.vehicle_id,
                VehicleTelemetry.signal_code == "odometer",
            )
        ).scalars()
    )

    plugged_in = False
    for at in sorted(events):
        event = events[at]
        # Status, detail and cable are always reported together.
        assert set(event) == {"charging_status", "charging_status_detail", "cable_connected"}
        if event["charging_status"]:
            assert event["charging_status_detail"] == "CHARGING"
            assert event["cable_connected"] == 1
            plugged_in = True
        else:
            assert event["charging_status_detail"] == "NOT_CHARGING"
            if event["cable_connected"] == 0:
                assert at in odometer_times  # unplugged only to drive away
            else:
                assert plugged_in  # stays plugged in after a charge, until the next drive
            plugged_in = bool(event["cable_connected"])
    kinds = {(e["charging_status"], e["cable_connected"]) for e in events.values()}
    assert kinds == {(1, 1), (0, 1), (0, 0)}


def test_seed_state_fills_every_charging_field_at_the_daily_reseed(db_session: Session) -> None:
    # The daily reseed runs at 08:17 UTC (.github/workflows/demo-reseed.yml),
    # about 3 am in Frederick: the car is parked at home overnight.
    now = datetime(2026, 11, 20, 8, 17, tzinfo=UTC)
    summary = _seed(db_session, now=now)
    vehicle = db_session.get(Vehicle, summary.vehicle_id)
    assert vehicle is not None and vehicle.latest_state is not None

    state = build_vehicle_state(
        vehicle.id,
        vehicle.latest_state,
        is_simulated=True,
        stale_after=timedelta(minutes=15),
        now=now,
    )
    signals = state.signals
    assert signals.soc_percent is not None and signals.range_km is not None
    assert signals.odometer_km is not None
    assert signals.is_charging is not None
    assert signals.cable_connected is not None
    assert signals.charging_status_detail in {"CHARGING", "NOT_CHARGING"}
    assert signals.charging_power_kw is None  # never seeded
    at = state.signal_recorded_at
    assert at["is_charging"] == at["cable_connected"] == at["charging_status_detail"]

    events = _charging_events(db_session, vehicle.id)
    last = events[max(events)]
    assert signals.is_charging == bool(last["charging_status"])
    assert signals.cable_connected == bool(last["cable_connected"])


def test_seed_adds_a_model_y_next_to_the_primary_bz(db_session: Session) -> None:
    summary = _seed(db_session)
    stale_after = timedelta(minutes=15)

    garage = list_vehicles(
        db_session, user_id=DEMO_USER_ID, include_disconnected=False, stale_after=stale_after
    )
    # The primary bZ is listed first, then the Model Y.
    assert [(v.id, v.make, v.model, v.year) for v in garage] == [
        (summary.vehicle_id, "TOYOTA", "bZ XLE AWD", 2026),
        (summary.second_vehicle_id, "TESLA", "Model Y Premium AWD", 2026),
    ]
    prefs = db_session.get(UserPreferences, DEMO_USER_ID)
    assert prefs is not None and prefs.primary_vehicle_id == summary.vehicle_id

    detail = get_vehicle_detail(
        db_session,
        user_id=DEMO_USER_ID,
        vehicle_id=summary.second_vehicle_id,
        stale_after=stale_after,
    )
    assert detail.connection_status == "connected" and detail.last_state_recorded_at is not None
    model_y = db_session.get(Vehicle, summary.second_vehicle_id)
    assert model_y is not None and model_y.is_simulated and model_y.smartcar_vehicle_id is None
    assert detail.supported_signals == seed_demo.SUPPORTED_SIGNALS
    specs = detail.specs
    assert specs is not None
    assert specs.usable_capacity_kwh == 79.0
    assert specs.connectors == ["NACS", "J1772"]
    # No catalog entry: the consumption is the car's own value.
    assert specs.baseline_kwh_per_km == 0.178 and specs.baseline_source == "vehicle"
    assert specs.catalog_baseline_kwh_per_km is None
    curve = [(p.soc, p.power_kw) for p in specs.charging_curve]
    assert curve[0] == (0.0, 170.0) and max(kw for _, kw in curve) == 250.0
    assert curve[-1] == (1.0, 15.0)


def test_seed_model_y_has_a_modest_week_of_telemetry(db_session: Session) -> None:
    summary = _seed(db_session)
    model_y = summary.second_vehicle_id

    rows = db_session.execute(
        select(VehicleTelemetry.signal_code, VehicleTelemetry.recorded_at).where(
            VehicleTelemetry.vehicle_id == model_y
        )
    ).all()
    assert len(rows) == summary.second_vehicle_telemetry_rows
    assert 300 < len(rows) < 1000  # modest next to the bZ's four weeks
    assert {r.signal_code for r in rows} == set(seed_demo.SUPPORTED_SIGNALS)
    assert min(r.recorded_at for r in rows) >= SEED_NOW - timedelta(days=7)
    assert max(r.recorded_at for r in rows) <= SEED_NOW

    # The same charging story as the bZ: status, detail and cable together.
    events = _charging_events(db_session, model_y)
    for event in events.values():
        assert set(event) == {"charging_status", "charging_status_detail", "cable_connected"}
        assert event["charging_status_detail"] == (
            "CHARGING" if event["charging_status"] else "NOT_CHARGING"
        )
        if event["charging_status"]:
            assert event["cable_connected"] == 1

    # Telemetry only: no legs, matches or backtests, so Analytics shows the bZ's.
    for model in (ObservedTrip, PredictionResult):
        assert db_session.execute(select(model).where(model.vehicle_id == model_y)).first() is None


def test_seed_model_y_is_plugged_in_at_the_daily_reseed(db_session: Session) -> None:
    now = datetime(2026, 11, 20, 8, 17, tzinfo=UTC)
    summary = _seed(db_session, now=now)
    vehicle = db_session.get(Vehicle, summary.second_vehicle_id)
    assert vehicle is not None and vehicle.latest_state is not None
    signals = build_vehicle_state(
        vehicle.id,
        vehicle.latest_state,
        is_simulated=True,
        stale_after=timedelta(minutes=15),
        now=now,
    ).signals
    assert signals.soc_percent == 80.0  # charged at home last night
    assert signals.range_km is not None and signals.odometer_km is not None
    assert signals.is_charging is False
    assert signals.cable_connected is True
    assert signals.charging_status_detail == "NOT_CHARGING"


def test_seed_plan_is_matched_through_the_real_pipeline(db_session: Session) -> None:
    summary = _seed(db_session)

    trip = db_session.get(PlannedTrip, summary.trip_id)
    assert trip is not None
    assert trip.plan_status == "feasible" and trip.saved_at is not None and trip.is_simulated
    assert trip.origin["label"] == "Frederick, MD" and trip.destination["label"] == "Toronto, ON"
    stops = trip.plan_payload["stops"]
    assert len(stops) >= 2

    chain = (
        db_session.execute(select(ObservedTrip).where(ObservedTrip.planned_trip_id == trip.id))
        .scalars()
        .all()
    )
    # One leg per charging stop, plus the last one.
    assert len(chain) == len(stops) + 1
    assert summary.plans_matched == 1

    kinds = (
        db_session.execute(
            select(PredictionResult.kind).where(PredictionResult.vehicle_id == summary.vehicle_id)
        )
        .scalars()
        .all()
    )
    assert kinds.count("plan") == 1
    assert kinds.count("leg") == summary.legs_created

    flags = set(
        db_session.execute(
            select(ObservedTrip.quality_flag).where(ObservedTrip.vehicle_id == summary.vehicle_id)
        ).scalars()
    )
    assert flags == {"high", "medium", "low"}  # the demo shows every quality badge


def test_seed_is_repeatable_and_replaces_the_account(db_session: Session) -> None:
    first = _seed(db_session)
    db_session.add(AccountDeletion(user_id=DEMO_USER_ID))
    db_session.flush()
    second = _seed(db_session)

    assert db_session.get(Vehicle, first.vehicle_id) is None
    assert db_session.get(Vehicle, first.second_vehicle_id) is None
    vehicles = (
        db_session.execute(select(Vehicle).where(Vehicle.user_id == DEMO_USER_ID)).scalars().all()
    )
    assert {v.id for v in vehicles} == {second.vehicle_id, second.second_vehicle_id}
    assert (
        second.telemetry_rows,
        second.legs_created,
        second.second_vehicle_telemetry_rows,
    ) == (first.telemetry_rows, first.legs_created, first.second_vehicle_telemetry_rows)
    assert db_session.get(AccountDeletion, DEMO_USER_ID) is None
    profile = db_session.get(Profile, DEMO_USER_ID)
    assert profile is not None and profile.display_name == "Demo Driver"


def test_seed_leaves_other_accounts_alone(db_session: Session) -> None:
    real = _add_real_vehicle(db_session)
    real_telemetry = db_session.execute(
        text("SELECT count(*) FROM vehicle_telemetry WHERE vehicle_id = :v"), {"v": real.id}
    ).scalar_one()

    _seed(db_session)
    _seed(db_session)  # a re-run deletes only the demo account's rows

    db_session.expire_all()
    kept = db_session.get(Vehicle, real.id)
    assert kept is not None and kept.user_id == REAL_USER_ID and not kept.is_simulated
    assert db_session.get(UserPreferences, REAL_USER_ID) is not None
    assert db_session.get(Profile, REAL_USER_ID) is not None
    assert (
        db_session.execute(
            text("SELECT count(*) FROM vehicle_telemetry WHERE vehicle_id = :v"), {"v": real.id}
        ).scalar_one()
        == real_telemetry
    )
    demo_vehicles = db_session.execute(
        select(Vehicle).where(Vehicle.user_id == DEMO_USER_ID)
    ).scalars()
    assert all(v.is_simulated for v in demo_vehicles)


def test_seed_refuses_an_account_with_real_data(db_session: Session) -> None:
    _add_real_vehicle(db_session, user_id=DEMO_USER_ID)
    with pytest.raises(seed_demo.SeedRefused, match="real"):
        _seed(db_session)
    assert (
        db_session.execute(
            text("SELECT count(*) FROM vehicles WHERE user_id = :u AND is_simulated"),
            {"u": DEMO_USER_ID},
        ).scalar_one()
        == 0
    )


def test_seed_refuses_any_account_but_the_demo_one(db_session: Session) -> None:
    with pytest.raises(seed_demo.SeedRefused, match="DEMO_USER_ID is not set"):
        seed_demo.seed(db_session, user_id=DEMO_USER_ID, settings=make_settings(), now=SEED_NOW)
    with pytest.raises(seed_demo.SeedRefused, match="isn't DEMO_USER_ID"):
        seed_demo.seed(db_session, user_id=REAL_USER_ID, settings=DEMO_SETTINGS, now=SEED_NOW)
    assert db_session.get(Profile, REAL_USER_ID) is None


def test_target_must_name_the_database() -> None:
    url = make_url("postgresql+psycopg://u:p@db.example.com:5432/demo")
    seed_demo.check_target(url, "db.example.com/demo")
    for wrong in ("db.example.com/postgres", "localhost/demo", "demo"):
        with pytest.raises(seed_demo.SeedRefused, match="--target"):
            seed_demo.check_target(url, wrong)


def test_cli_refuses_before_connecting(capsys: pytest.CaptureFixture[str]) -> None:
    args = ["--user-id", str(DEMO_USER_ID), "--target", "localhost/chargewaze_demo"]
    live = make_settings(database_url="postgresql+psycopg://u:p@localhost:1/chargewaze_demo")
    assert seed_demo.main(args, settings_factory=lambda: live) == 2
    assert "DEMO_USER_ID" in capsys.readouterr().err

    demo = make_settings(
        demo_user_id=DEMO_USER_ID,
        database_url="postgresql+psycopg://u:p@hosted.example.com:5432/postgres",
    )
    assert seed_demo.main(args, settings_factory=lambda: demo) == 2
    assert "--target" in capsys.readouterr().err


# ---------------------------------------------------------------------------
# Auth guard: the shared demo password can't be changed (Codex review, PR #73)
# ---------------------------------------------------------------------------

OTHER_AUTH_USER = "5e7a0000-0000-4000-8000-000000000003"


def _fake_supabase_auth(db: Session, *user_ids: str) -> None:
    """The ``auth.users`` columns the guard reads, inside the test's rolled-back transaction."""

    db.execute(text("CREATE SCHEMA auth"))
    db.execute(
        text(
            "CREATE TABLE auth.users (id uuid PRIMARY KEY, email text, encrypted_password text,"
            " email_change text DEFAULT '', phone text, phone_change text DEFAULT '',"
            " last_sign_in_at timestamptz)"
        )
    )
    for user_id in user_ids:
        db.execute(
            text(
                "INSERT INTO auth.users (id, email, encrypted_password)"
                " VALUES (CAST(:id AS uuid), :email, 'bcrypt-hash')"
            ),
            {"id": user_id, "email": f"{user_id}@example.test"},
        )


def _update_fails(db: Session, statement: str, **params: Any) -> bool:
    savepoint = db.begin_nested()
    try:
        db.execute(text(statement), params)
    except DBAPIError as exc:
        savepoint.rollback()
        assert "sign-in details are locked" in str(exc)
        return True
    savepoint.rollback()
    return False


def test_no_auth_schema_means_no_guard(db_session: Session) -> None:
    assert _seed(db_session).auth_guard is False


def test_seed_locks_the_demo_users_credentials(db_session: Session) -> None:
    _fake_supabase_auth(db_session, str(DEMO_USER_ID), OTHER_AUTH_USER)
    assert _seed(db_session).auth_guard is True

    demo = {"id": str(DEMO_USER_ID)}
    for column, value in [
        ("encrypted_password", "visitor-chosen-hash"),
        ("email", "visitor@example.test"),
        ("email_change", "visitor@example.test"),
        ("phone", "+15550100"),
        ("phone_change", "+15550100"),
    ]:
        assert _update_fails(
            db_session, f"UPDATE auth.users SET {column} = :v WHERE id = :id", v=value, **demo
        ), column

    # Sign-ins still record themselves, and other users are untouched.
    assert not _update_fails(
        db_session, "UPDATE auth.users SET last_sign_in_at = now() WHERE id = :id", **demo
    )
    assert not _update_fails(
        db_session,
        "UPDATE auth.users SET encrypted_password = 'new' WHERE id = :id",
        id=OTHER_AUTH_USER,
    )

    # A re-run replaces the trigger rather than failing on it.
    assert _seed(db_session).auth_guard is True


def test_seed_refuses_a_user_id_missing_from_supabase_auth(db_session: Session) -> None:
    _fake_supabase_auth(db_session, OTHER_AUTH_USER)
    with pytest.raises(seed_demo.SeedRefused, match="not a user in this project's Supabase Auth"):
        _seed(db_session)
    assert db_session.get(Profile, DEMO_USER_ID) is None
