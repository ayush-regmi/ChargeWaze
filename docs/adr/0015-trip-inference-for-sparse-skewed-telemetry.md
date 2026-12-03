# ADR 0015: Trip inference for sparse, per-signal-stamped telemetry

- Status: accepted
- Date: 2026-12-03
- Deciders: project lead (P7-F10 plan approval)
- Amends: [`phase5_plan.md`](../phase5_plan.md) D8 and §4.1 step 7 (Phase 5 quality rules)

## Context

Phase 5 designed trip inference before anyone had measured the real car's event cadence ([`phase5_plan.md`](../phase5_plan.md) §2.1). Production data from the owner's 2026 Toyota bZ (2026-11-21 to 2026-12-02) shows:

- The car reports **about every 10 minutes while driving and nothing while parked**, so there are gaps of hours.
- **Each signal carries its own provider timestamp.** In one delivery the SoC can be seconds or minutes off the odometer, in either direction (e.g. odometer 04:43:32, SoC 04:43:45; odometer 16:23:18, SoC 16:20:38).

With the Phase 5 rules, all 28 inferred legs were `low` / `needs_review`, almost all with `soc_missing` and `start_time_bounded`, so Analytics, which only counts `auto` and `confirmed` legs (D12), showed nothing. There were two causes:

1. **Boundary SoC.** Two consecutive legs share one odometer reading. The SoC bounds added after PR #39 (a leg's start SoC can't be before the previous leg's end, and its end SoC can't be after the next leg's start) only accepted a SoC reading stamped **exactly** at that shared reading. A 13 s skew put the reading outside both legs' windows, so both lost it.
2. **Parked time counted as staleness.** Start age was `start_time_latest − soc_start_recorded_at`. For a bounded start (a moving odometer pair more than 20 minutes apart), that counted the hours the car sat parked before the drive. Every leg after a park was `soc_reading_stale`, and over 6 hours it could not even be `medium`.

## Decision

We will match SoC to odometer readings with a small tolerance and measure SoC age only over time the car could have been driving or charging:

1. **Own SoC.** Each odometer reading may claim one SoC reading as its own: the nearest SoC reading within `soc_match_tolerance_minutes` (default **5**) whose nearest odometer reading is this one, and with no charging session starting or ending between the two timestamps. Ties go to the earlier reading. A leg's start and end use their reading's own SoC first. Otherwise the Phase 5 rule applies unchanged, bounds included. The end SoC must be later than the start SoC.
2. **Age over the leg's own readings.** Start age is measured from the leg's first odometer reading (`start_time`), not `start_time_latest`. If the SoC reading is older than that, time inside a run of stationary, not-charging odometer readings ending at `start_time` doesn't count. End age works the same way after `end_time`. The thresholds don't change: 15 min for `high`, 360 min for `medium`.
3. **`start_time_bounded` still blocks `high`.** A bounded leg with good SoC is `medium` (`review_status = auto`), so it counts in Analytics. The start time really is uncertain, and plan matching (D4, ±2 h) depends on it.

Why 5 minutes: it covers the skews seen in production (up to 2 min 40 s). It is under half the ~10-minute driving cadence, so the nearest-reading rule can't reach the next delivery. It is a quarter of `stop_split_minutes` (20), so a claimed reading can never come from a leg that a stop separated from this one.

Why a tolerance instead of matching by delivery (`vehicle_telemetry.source_event_id`): the engine's `Reading` has no event id, and adding one changes the loader in another module. Simulated and manual rows have no event id. A Smartcar redelivery arrives with a new event id. The tolerance gives the same result for every source.

Why parked time isn't staleness: energy is SoC at the leg's first reading minus SoC at its last, and distance is the odometer change between the same two readings. Both cover the same window, so the energy matches the distance however long the car sat before leaving. What age is meant to catch is a SoC reading taken while the car may have been moving or charging, and the parked part of the window is neither.

## Consequences

- On the production pattern, a drive after a park gets its energy and is `medium`. A drive that starts from a stationary reading (an exact start) with fresh SoC can be `high`. A drive with ΔSoC < 4 (most short drives, because SoC is whole percent) stays `low`.
- §5 example 2 (key-off only) changes from `low` to `medium` for both legs (ΔSoC 5). That example's text said a 14 h SoC age made the leg `low`, because the energy includes overnight drain. **We accept that drain now counts as driving energy.** A parked, not-charging bZ loses well under 1 SoC point overnight, which is within the ±1-point resolution already in `energy_kwh_uncertainty`. Cabin preconditioning while parked would also be counted; we don't model it.
- §5 example 4 leg Y loses `soc_reading_stale` and stays `medium`.
- Legs whose odometer gap contains both driving and a charge (five of the 28 production legs) stay sealed with `soc_increased` and no energy. The readings can't separate the two, so this is correct.
- **Known limitation:** if `is_charging` is stamped a few seconds *after* the odometer reading of the same delivery, the charge still overlaps the next leg's first pair, and that leg is sealed. The production legs don't show this today. Fixing it would need the same tolerance on charging boundaries in the leg-cutting step.
- The tolerance is configurable like the other trip settings: `TRIPS_SOC_MATCH_TOLERANCE_MINUTES` (`trips_soc_match_tolerance_minutes` in `config.py`, default 5, at most 30).
- Existing legs keep their old flags until they are rebuilt: `POST /api/v1/observed-trips/recompute {"vehicle_id": …, "full": true}` while signed in as the owner. Confirmed and rejected legs stay frozen.

## Alternatives considered

- **Match by delivery (`source_event_id`).** More exact when it works, but needs a loader and `Reading` change in another module, and fails for simulated, manual and redelivered rows. Reopen if per-signal skew ever exceeds the driving cadence.
- **Raise `high_max_soc_age_minutes` / `medium_max_soc_age_minutes`.** That would also accept genuinely stale readings taken while driving. It treats the symptom, not the cause.
- **Let a parked-gap bounded start be `high`.** We can't prove the gap was all parking (the car could have driven slowly with no reports), and matching uses the start time. `medium` is enough for Analytics.
- **Cap how much parked time is forgiven (e.g. 24 h).** Not needed for the data seen. Reopen if leg backtests (D9) show bounded legs after long parks running systematically high.

## References

- [`phase5_plan.md`](../phase5_plan.md) D1, D8, D12, §4.1, §5 examples 2 and 4
- [ADR 0009](0009-in-process-post-ingest-hook-for-trip-inference.md): inference runs after each webhook
- [`smartcar-v3-notes.md`](../smartcar-v3-notes.md) §7: signals on the 2026 bZ
- `services/api/app/modules/trips/inference.py`, `services/api/tests/trips/test_inference.py` (P7-F10 section)
