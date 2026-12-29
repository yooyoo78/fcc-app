from fastapi.testclient import TestClient
import pytest

from tests.api.support import create_test_app


def test_admin_auth_token_allows_remote_requests_and_rejects_invalid(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("ADMIN_AUTH_TOKEN", "super-secret-token")
    app = create_test_app()
    remote_client = TestClient(
        app,
        base_url="https://api.example.com",
        client=("203.0.113.10", 54321),
    )

    # Missing token -> 401
    missing = remote_client.get(
        "/admin/api/status",
        headers={"Origin": "https://app.example.com"},
    )
    assert missing.status_code == 401
    assert missing.json()["detail"] == "Unauthorized: invalid or missing admin token"

    # Invalid bearer token -> 401
    bad_header = remote_client.get(
        "/admin/api/status",
        headers={
            "Authorization": "Bearer wrong-token",
            "Origin": "https://app.example.com",
        },
    )
    assert bad_header.status_code == 401

    # Invalid query token -> 401
    bad_query = remote_client.get("/admin/api/status?token=wrong-token")
    assert bad_query.status_code == 401

    # Valid bearer token from remote client/origin -> 200
    ok_header = remote_client.get(
        "/admin/api/status",
        headers={
            "Authorization": "Bearer super-secret-token",
            "Origin": "https://app.example.com",
        },
    )
    assert ok_header.status_code == 200

    # Valid query param token (SSE EventSource) from remote client/origin -> 200
    ok_query = remote_client.get(
        "/admin/api/status?token=super-secret-token",
        headers={"Origin": "https://app.example.com"},
    )
    assert ok_query.status_code == 200


def test_admin_loopback_check_still_enforced_when_token_unset_or_empty(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("ADMIN_AUTH_TOKEN", "")
    app = create_test_app()
    remote_client = TestClient(
        app,
        base_url="https://api.example.com",
        client=("203.0.113.10", 54321),
    )
    response = remote_client.get("/admin/api/status")
    assert response.status_code == 403


def test_admin_cors_middleware_origins(monkeypatch: pytest.MonkeyPatch) -> None:
    # Default origins include http://localhost:3000 and http://127.0.0.1:3000
    monkeypatch.delenv("ADMIN_CORS_ORIGINS", raising=False)
    default_client = TestClient(create_test_app())
    preflight = default_client.options(
        "/admin/api/status",
        headers={
            "Origin": "http://localhost:3000",
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": "Authorization,Content-Type",
        },
    )
    assert preflight.status_code == 200
    assert preflight.headers.get("access-control-allow-origin") == "http://localhost:3000"

    # Custom comma-separated origins with whitespace
    monkeypatch.setenv(
        "ADMIN_CORS_ORIGINS", " https://fcc.web.app , https://fcc.firebaseapp.com "
    )
    custom_client = TestClient(create_test_app())
    ok_custom = custom_client.options(
        "/admin/api/status",
        headers={
            "Origin": "https://fcc.web.app",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "Authorization",
        },
    )
    assert ok_custom.status_code == 200
    assert ok_custom.headers.get("access-control-allow-origin") == "https://fcc.web.app"

    # Wildcard origin
    monkeypatch.setenv("ADMIN_CORS_ORIGINS", "http://localhost:3000, *")
    wildcard_client = TestClient(create_test_app())
    ok_wild = wildcard_client.options(
        "/admin/api/status",
        headers={
            "Origin": "https://any.example.com",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert ok_wild.status_code == 200
    assert ok_wild.headers.get("access-control-allow-origin") == "*"
