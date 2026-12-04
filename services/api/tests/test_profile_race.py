"""Concurrent first visits create one profile, not a 500.

A first sign-in can send several requests at once (server components each
calling ``GET /api/v1/me``) for a user who has no ``profiles`` row yet. They
all miss the row, all try to insert it, and before the fix every request but
the first failed with ``UniqueViolation`` on ``profiles_pkey``. These tests use
committed rows on real, separate connections, cleaned up at the end.
"""

from __future__ import annotations

import threading
import time
import uuid
from collections.abc import Iterator
from concurrent.futures import ThreadPoolExecutor

import pytest
from sqlalchemy import Engine, func, select, text
from sqlalchemy.orm import Session

from app.modules.users.models import Profile, UserPreferences
from app.modules.users.service import get_or_create_profile


@pytest.fixture()
def new_user(db_engine: Engine) -> Iterator[uuid.UUID]:
    """A user ID with no rows yet; whatever the test commits is removed after."""

    user_id = uuid.uuid4()
    yield user_id
    with Session(db_engine) as cleanup:
        # user_preferences cascades from profiles.
        cleanup.execute(text("DELETE FROM profiles WHERE id = :u"), {"u": user_id})
        cleanup.commit()


def _counts(engine: Engine, user_id: uuid.UUID) -> tuple[int, int]:
    with Session(engine) as s:
        profiles = s.scalar(select(func.count()).select_from(Profile).where(Profile.id == user_id))
        prefs = s.scalar(
            select(func.count())
            .select_from(UserPreferences)
            .where(UserPreferences.user_id == user_id)
        )
        return int(profiles or 0), int(prefs or 0)


def _wait_until_blocked_on_lock(engine: Engine, pid: int, timeout: float = 5.0) -> None:
    deadline = time.monotonic() + timeout
    with engine.connect() as conn:
        while time.monotonic() < deadline:
            waiting = conn.execute(
                text(
                    "SELECT 1 FROM pg_stat_activity WHERE pid = :pid AND wait_event_type = 'Lock'"
                ),
                {"pid": pid},
            ).scalar()
            if waiting:
                return
            time.sleep(0.02)
    pytest.fail(f"backend {pid} never blocked on the first request's insert")


def test_second_request_waits_for_the_first_and_reuses_its_profile(
    db_engine: Engine, new_user: uuid.UUID
) -> None:
    """The exact interleaving behind the 500: both miss the row, then both insert."""

    with Session(db_engine) as first, Session(db_engine) as second:
        # The first request has inserted the profile but not committed yet.
        created = get_or_create_profile(first, user_id=new_user, display_name="First")
        assert created.id == new_user

        second_pid = second.execute(text("SELECT pg_backend_pid()")).scalar_one()
        result: dict[str, object] = {}

        def run_second() -> None:
            try:
                profile = get_or_create_profile(second, user_id=new_user, display_name="Second")
                second.commit()
                result["display_name"] = profile.display_name
                result["preferences"] = profile.preferences is not None
            except Exception as exc:  # surfaced in the main thread below
                result["error"] = exc

        worker = threading.Thread(target=run_second)
        worker.start()
        # The second request can't see the uncommitted row, so its insert has
        # to wait on the first request's unique-index entry.
        _wait_until_blocked_on_lock(db_engine, second_pid)
        first.commit()
        worker.join(timeout=10)
        assert not worker.is_alive()

    assert "error" not in result, result.get("error")
    # The second request reads the profile the first one created.
    assert result == {"display_name": "First", "preferences": True}
    assert _counts(db_engine, new_user) == (1, 1)


def test_parallel_first_visits_all_succeed_with_one_row(
    db_engine: Engine, new_user: uuid.UUID
) -> None:
    """Several first visits released at once, like a page loading in parallel."""

    workers = 6
    start = threading.Barrier(workers)

    def visit() -> uuid.UUID:
        with Session(db_engine) as session:
            start.wait(timeout=5)
            profile = get_or_create_profile(session, user_id=new_user)
            session.commit()
            assert session.get(UserPreferences, new_user) is not None
            return profile.id

    with ThreadPoolExecutor(max_workers=workers) as pool:
        ids = list(pool.map(lambda _: visit(), range(workers)))

    assert ids == [new_user] * workers
    assert _counts(db_engine, new_user) == (1, 1)


def test_existing_profile_missing_preferences_is_seeded_once(
    db_engine: Engine, new_user: uuid.UUID
) -> None:
    """Concurrent visits that each find the profile without preferences."""

    with Session(db_engine) as setup:
        setup.add(Profile(id=new_user))
        setup.commit()

    with Session(db_engine) as first, Session(db_engine) as second:
        assert get_or_create_profile(first, user_id=new_user).preferences is not None
        second_pid = second.execute(text("SELECT pg_backend_pid()")).scalar_one()
        errors: list[Exception] = []

        def run_second() -> None:
            try:
                profile = get_or_create_profile(second, user_id=new_user)
                assert profile.preferences is not None
                second.commit()
            except Exception as exc:
                errors.append(exc)

        worker = threading.Thread(target=run_second)
        worker.start()
        _wait_until_blocked_on_lock(db_engine, second_pid)
        first.commit()
        worker.join(timeout=10)
        assert not worker.is_alive()

    assert errors == []
    assert _counts(db_engine, new_user) == (1, 1)
