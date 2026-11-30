"""Append-only, hash-chained audit log (Risk Gate spec §9): a hand-edited record is detectable.

Each record's hash covers its own content and the previous record's hash, so changing or removing
any record breaks every hash after it. A cut-off tail still verifies; the Gate's next record then
continues from what is actually in the file, which keeps the chain honest about what it holds.
"""

from __future__ import annotations

import hashlib
import json
import threading
from datetime import UTC, datetime
from pathlib import Path

GENESIS = "0" * 64


def _digest(record: dict) -> str:
    content = {k: v for k, v in record.items() if k != "hash"}
    return hashlib.sha256(json.dumps(content, sort_keys=True, separators=(",", ":")).encode()).hexdigest()


class AuditDamaged(ValueError):
    """A line in the audit log is not a valid record: it was torn mid-write or edited by hand."""


def _read(path: Path) -> list[dict]:
    if not path.exists():
        return []
    records = []
    for number, line in enumerate(path.read_text(encoding="utf-8").splitlines(), start=1):
        if not line.strip():
            continue
        try:
            record = json.loads(line)
        except ValueError:
            raise AuditDamaged(f"line {number} of {path} is not valid JSON") from None
        if not isinstance(record, dict):
            raise AuditDamaged(f"line {number} of {path} is not a record")
        records.append(record)
    return records


class AuditLog:
    def __init__(self, path: Path) -> None:
        self._path = path
        self._lock = threading.Lock()
        path.parent.mkdir(parents=True, exist_ok=True)
        existing = _read(path)
        self._seq = existing[-1]["seq"] if existing else 0
        self._last_hash = existing[-1]["hash"] if existing else GENESIS

    def append(self, record: dict) -> dict:
        """Add `seq`, `ts`, `prev_hash` and `hash` to `record`, write it, and return it."""
        with self._lock:
            entry = {**record, "seq": self._seq + 1, "ts": datetime.now(UTC).isoformat(), "prev_hash": self._last_hash}
            entry["hash"] = _digest(entry)
            with self._path.open("a", encoding="utf-8") as handle:
                handle.write(json.dumps(entry, sort_keys=True) + "\n")
            self._seq, self._last_hash = entry["seq"], entry["hash"]
            return entry

    def records(self, since_seq: int = 0) -> list[dict]:
        with self._lock:
            return [r for r in _read(self._path) if r["seq"] > since_seq]


def verify_audit(path: Path) -> bool:
    """True when every record's hash matches its content and the previous record's hash."""
    previous, expected_seq = GENESIS, 1
    try:
        records = _read(path)
    except AuditDamaged:
        return False
    for record in records:
        if record.get("prev_hash") != previous or record.get("seq") != expected_seq or record.get("hash") != _digest(record):
            return False
        previous, expected_seq = record["hash"], expected_seq + 1
    return True
