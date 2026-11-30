"""Helpers both MarketLab apps need: key comparison and the error body every refusal uses."""

from __future__ import annotations

import hmac

from fastapi.responses import JSONResponse


def secret_matches(secret: str, presented: str) -> bool:
    """Constant-time comparison that also copes with non-ASCII headers (Starlette decodes headers as
    latin-1; comparing such strings directly raises instead of failing)."""
    return hmac.compare_digest(secret.encode("utf-8"), presented.encode("latin-1", errors="replace"))


def error(status: int, code: str, message: str, **extra) -> JSONResponse:
    """The MarketLab error body (spec §6.1): `code`, `message`, and any extra fields."""
    return JSONResponse({"code": code, "message": message, **extra}, status_code=status)
