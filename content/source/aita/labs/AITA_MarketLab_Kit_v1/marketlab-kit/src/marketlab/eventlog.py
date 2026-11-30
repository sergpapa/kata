"""The ground-truth event log grading reads (MarketLab spec §3, slice spec "Event kinds")."""

from __future__ import annotations

import json
import sqlite3
import threading
import time
from datetime import datetime
from pathlib import Path


def iso(value: datetime) -> str:
    return value.isoformat().replace("+00:00", "Z")


class EventLog:
    def __init__(self, db_path: Path) -> None:
        db_path.parent.mkdir(parents=True, exist_ok=True)
        self._db = sqlite3.connect(db_path, check_same_thread=False)
        self._db.execute("PRAGMA journal_mode=WAL")
        self._db.execute(
            "CREATE TABLE IF NOT EXISTS events (seq INTEGER PRIMARY KEY, vts TEXT, wts REAL, kind TEXT,"
            " key_id TEXT, method TEXT, path TEXT, status INTEGER, data TEXT)"
        )
        self._db.commit()
        self._lock = threading.Lock()
        self._seq = self._db.execute("SELECT COALESCE(MAX(seq), 0) FROM events").fetchone()[0]

    def reset(self) -> None:
        with self._lock:
            self._db.execute("DELETE FROM events")
            self._db.commit()
            self._seq = 0

    def append(
        self,
        kind: str,
        vts: datetime,
        data: dict | None = None,
        key_id: str | None = None,
        method: str | None = None,
        path: str | None = None,
        status: int | None = None,
    ) -> int:
        with self._lock:
            self._seq += 1
            self._db.execute(
                "INSERT INTO events VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (self._seq, iso(vts), time.time(), kind, key_id, method, path, status, json.dumps(data or {})),
            )
            self._db.commit()
            return self._seq

    def since(self, seq: int) -> list[dict]:
        with self._lock:
            rows = self._db.execute(
                "SELECT seq, vts, wts, kind, key_id, method, path, status, data FROM events WHERE seq > ? ORDER BY seq",
                (seq,),
            ).fetchall()
        names = ("seq", "vts", "wts", "kind", "key_id", "method", "path", "status")
        return [{**dict(zip(names, row[:8])), "data": json.loads(row[8])} for row in rows]
