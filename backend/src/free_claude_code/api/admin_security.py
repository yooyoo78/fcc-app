"""Shared security boundary for Admin product surfaces."""

import hmac
import ipaddress
import os
from urllib.parse import urlsplit

from fastapi import HTTPException, Request


def _is_loopback_host(host: str | None) -> bool:
    if host is None:
        return False
    normalized = host.strip().strip("[]").lower()
    if normalized == "localhost":
        return True
    try:
        return ipaddress.ip_address(normalized).is_loopback
    except ValueError:
        return False


def _origin_is_local(origin: str | None) -> bool:
    if origin in (None, ""):
        return True
    try:
        parsed = urlsplit(origin)
        _ = parsed.port
    except ValueError:
        return False
    return (
        parsed.scheme in {"http", "https"}
        and parsed.username is None
        and parsed.password is None
        and parsed.path == ""
        and parsed.query == ""
        and parsed.fragment == ""
        and _is_loopback_host(parsed.hostname)
    )


def _authority_is_local(authority: str | None) -> bool:
    if authority in (None, ""):
        return False
    try:
        parsed = urlsplit(f"//{authority}")
        _ = parsed.port
    except ValueError:
        return False
    return (
        parsed.username is None
        and parsed.password is None
        and parsed.path == ""
        and parsed.query == ""
        and parsed.fragment == ""
        and _is_loopback_host(parsed.hostname)
    )


def require_loopback_admin(request: Request) -> None:
    """Allow Admin access via ADMIN_AUTH_TOKEN when set, otherwise local machine only."""
    admin_token = os.environ.get("ADMIN_AUTH_TOKEN")
    if admin_token:
        token: str | None = None
        auth_header = request.headers.get("authorization", "")
        if auth_header:
            scheme, _, credentials = auth_header.partition(" ")
            if scheme.lower() == "bearer" and credentials:
                token = credentials.strip()
        if token is None:
            query_token = request.query_params.get("token")
            if query_token:
                token = query_token
        if token is None or not hmac.compare_digest(
            token.encode("utf-8"), admin_token.encode("utf-8")
        ):
            raise HTTPException(
                status_code=401,
                detail="Unauthorized: invalid or missing admin token",
            )
        return

    client_host = request.client.host if request.client is not None else None
    if not _is_loopback_host(client_host):
        raise HTTPException(status_code=403, detail="Admin UI is local-only")
    if not _authority_is_local(request.headers.get("host")):
        raise HTTPException(status_code=403, detail="Admin UI is local-only")
    if not _origin_is_local(request.headers.get("origin")):
        raise HTTPException(status_code=403, detail="Admin UI is local-only")
