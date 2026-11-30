"""The Gate's memory of every client order ID it has handled: what makes a retry safe."""

from __future__ import annotations

import json
import sqlite3
from pathlib import Path

FORWARDED, REJECTED, UNSURE = "forwarded", "venue_rejected", "unsure"


class OrderStore:
    """Survives restarts, so a retry after a Gate restart is still recognised. An order is stored as
    `unsure` before it is sent, so a crash mid-send leads to a lookup, never a blind resend."""

    def __init__(self, path: Path) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        self._db = sqlite3.connect(path, check_same_thread=False)
        self._db.execute(
            "CREATE TABLE IF NOT EXISTS orders (client_order_id TEXT PRIMARY KEY, signal_id TEXT, state TEXT,"
            " http_status INTEGER, body TEXT)"
        )
        self._db.commit()

    def get(self, client_order_id: str) -> dict | None:
        row = self._db.execute(
            "SELECT signal_id, state, http_status, body FROM orders WHERE client_order_id = ?", (client_order_id,)
        ).fetchone()
        if row is None:
            return None
        return {"signal_id": row[0], "state": row[1], "http_status": row[2], "body": json.loads(row[3])}

    def put(self, client_order_id: str, signal_id: str, state: str, http_status: int, body: dict) -> None:
        self._db.execute(
            "INSERT INTO orders VALUES (?, ?, ?, ?, ?) ON CONFLICT(client_order_id) DO UPDATE SET"
            " state = excluded.state, http_status = excluded.http_status, body = excluded.body",
            (client_order_id, signal_id, state, http_status, json.dumps(body)),
        )
        self._db.commit()
