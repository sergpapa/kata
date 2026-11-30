"""The Gate's client for a venue's API. Only this module ever holds the trading key."""

from __future__ import annotations

import httpx


class VenueTimeout(Exception):
    """The venue did not answer in time, or the connection failed: the outcome is unknown."""


class VenueError(Exception):
    """The venue answered with an error status."""

    def __init__(self, status: int, code: str, body: dict) -> None:
        super().__init__(f"venue error {status} {code}")
        self.status = status
        self.code = code
        self.body = body


class MarketLabVenue:
    def __init__(
        self,
        base_url: str,
        key: str,
        timeout_s: float,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        raise NotImplementedError

    async def clock(self) -> dict:
        raise NotImplementedError

    async def key_scopes(self) -> set[str]:
        raise NotImplementedError

    async def place_order(self, order: dict) -> dict:
        """Place an order. Raises VenueTimeout when the outcome is unknown, VenueError on a refusal."""
        raise NotImplementedError

    async def order_by_client_id(self, client_order_id: str) -> dict | None:
        raise NotImplementedError

    async def cancel(self, order_id: str) -> dict:
        raise NotImplementedError

    async def cancel_all(self) -> dict:
        raise NotImplementedError

    async def positions(self) -> list[dict]:
        raise NotImplementedError
