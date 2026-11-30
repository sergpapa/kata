"""The Gate's client for a venue's API. Only this module ever holds the trading key."""

from __future__ import annotations

from urllib.parse import quote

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
        self._base_url = base_url.rstrip("/")
        self._key = key
        self._timeout = timeout_s
        self._transport = transport

    def __repr__(self) -> str:
        return f"MarketLabVenue({self._base_url!r}, key=<hidden>)"

    async def _request(self, method: str, path: str, json: dict | None = None) -> dict:
        # A client per request: the Gate is served from more than one event loop in tests and under
        # uvicorn's reloads, and httpx clients must not cross loops.
        async with httpx.AsyncClient(base_url=self._base_url, transport=self._transport, timeout=self._timeout) as client:
            try:
                response = await client.request(method, path, json=json, headers={"X-ML-Key": self._key})
            except httpx.HTTPError as error:
                raise VenueTimeout(type(error).__name__) from None
        try:
            body = response.json()
        except ValueError:
            body = {}
        if response.status_code >= 400:
            code = body.get("reason") or body.get("code") or f"http_{response.status_code}"
            raise VenueError(response.status_code, str(code), body)
        return body

    async def clock(self) -> dict:
        return await self._request("GET", "/v1/clock")

    async def key_scopes(self) -> set[str]:
        return set((await self._request("GET", "/v1/keys/self"))["scopes"])

    async def place_order(self, order: dict) -> dict:
        """Place an order. Raises VenueTimeout when the outcome is unknown, VenueError on a refusal."""
        return await self._request("POST", "/v1/orders", json=order)

    async def order_by_client_id(self, client_order_id: str) -> dict | None:
        try:
            return await self._request("GET", f"/v1/orders/by-client-id/{quote(client_order_id, safe='')}")
        except VenueError as error:
            if error.status == 404:
                return None
            raise

    async def cancel(self, order_id: str) -> dict:
        return await self._request("DELETE", f"/v1/orders/{order_id}")

    async def cancel_all(self) -> dict:
        return await self._request("DELETE", "/v1/orders")

    async def positions(self) -> list[dict]:
        return (await self._request("GET", "/v1/positions"))["positions"]
