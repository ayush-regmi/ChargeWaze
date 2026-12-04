"""Tests for ``PATCH /api/v1/me`` (display name, api §3.1e, P7-D8)."""

from __future__ import annotations

import uuid
from typing import Any

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.core.config import Settings, get_settings
from tests.conftest import TEST_USER_ID, make_token

DEMO_USER_ID = uuid.UUID("0de30000-0000-4000-8000-00000000d15b")


def _headers(key_material: Any, **claims: Any) -> dict[str, str]:
    return {"Authorization": f"Bearer {make_token(key_material, **claims)}"}


def _error(response: Any) -> dict[str, Any]:
    error: dict[str, Any] = response.json()["error"]
    return error


def test_patch_sets_display_name_and_returns_profile(client: TestClient, key_material) -> None:
    headers = _headers(key_material)
    response = client.patch("/api/v1/me", json={"display_name": "Road Tripper"}, headers=headers)
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["id"] == str(TEST_USER_ID)
    assert body["display_name"] == "Road Tripper"
    assert body["email"] == "driver@example.com"
    assert body["preferences"]["units"] == "imperial"

    again = client.get("/api/v1/me", headers=headers).json()
    assert again["display_name"] == "Road Tripper"
    assert again["created_at"] == body["created_at"]


def test_patch_trims_the_name(client: TestClient, key_material) -> None:
    response = client.patch(
        "/api/v1/me", json={"display_name": "  Ayush  "}, headers=_headers(key_material)
    )
    assert response.status_code == 200, response.text
    assert response.json()["display_name"] == "Ayush"


def test_saved_name_survives_provider_metadata(client: TestClient, key_material) -> None:
    google = _headers(key_material, user_metadata={"full_name": "From Google"})
    assert client.get("/api/v1/me", headers=google).json()["display_name"] == "From Google"

    client.patch("/api/v1/me", json={"display_name": "Mine"}, headers=google)
    assert client.get("/api/v1/me", headers=google).json()["display_name"] == "Mine"


def test_patch_creates_the_profile_on_first_call(client: TestClient, key_material) -> None:
    response = client.patch(
        "/api/v1/me", json={"display_name": "First"}, headers=_headers(key_material)
    )
    assert response.status_code == 200, response.text
    assert response.json()["preferences"]["preferred_networks"] == []


def test_max_length_is_accepted_after_trimming(client: TestClient, key_material) -> None:
    name = "x" * 128
    response = client.patch(
        "/api/v1/me", json={"display_name": f" {name} "}, headers=_headers(key_material)
    )
    assert response.status_code == 200, response.text
    assert response.json()["display_name"] == name


@pytest.mark.parametrize(
    "body",
    [
        {"display_name": ""},
        {"display_name": "   "},
        {"display_name": "x" * 129},
        {"display_name": None},
        {"display_name": 42},
        {},
        {"display_name": "Ok", "email": "x@example.com"},
    ],
    ids=["empty", "blank", "too-long", "null", "number", "missing", "extra-key"],
)
def test_patch_rejects_invalid_bodies(
    client: TestClient, key_material, body: dict[str, Any]
) -> None:
    headers = _headers(key_material)
    client.patch("/api/v1/me", json={"display_name": "Before"}, headers=headers)

    response = client.patch("/api/v1/me", json=body, headers=headers)
    assert response.status_code == 422, response.text
    assert _error(response)["code"] == "VALIDATION_ERROR"
    assert client.get("/api/v1/me", headers=headers).json()["display_name"] == "Before"


def test_patch_requires_authentication(client: TestClient) -> None:
    response = client.patch("/api/v1/me", json={"display_name": "Nobody"})
    assert response.status_code == 401
    assert _error(response)["code"] == "UNAUTHENTICATED"


def test_demo_account_is_read_only(app_with_db: FastAPI, client: TestClient, key_material) -> None:
    settings = Settings(
        _env_file=None,  # type: ignore[call-arg]
        app_env="test",
        rate_limit_enabled=False,
        demo_user_id=DEMO_USER_ID,
    )
    app_with_db.dependency_overrides[get_settings] = lambda: settings
    headers = _headers(key_material, sub=DEMO_USER_ID)

    before = client.get("/api/v1/me", headers=headers)
    assert before.status_code == 200, before.text

    response = client.patch("/api/v1/me", json={"display_name": "Hacked"}, headers=headers)
    assert response.status_code == 403, response.text
    assert _error(response)["code"] == "FORBIDDEN"
    assert _error(response)["details"] == {"reason": "DEMO_READ_ONLY"}
    assert (
        client.get("/api/v1/me", headers=headers).json()["display_name"]
        == before.json()["display_name"]
    )
