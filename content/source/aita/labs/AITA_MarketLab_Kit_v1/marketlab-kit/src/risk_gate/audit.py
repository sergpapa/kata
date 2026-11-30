"""Append-only, hash-chained audit log (Risk Gate spec §9): a hand-edited record is detectable."""

from __future__ import annotations

from pathlib import Path


class AuditLog:
    def __init__(self, path: Path) -> None:
        raise NotImplementedError

    def append(self, record: dict) -> dict:
        """Add `seq`, `ts`, `prev_hash` and `hash` to `record`, write it, and return it."""
        raise NotImplementedError

    def records(self, since_seq: int = 0) -> list[dict]:
        raise NotImplementedError


def verify_audit(path: Path) -> bool:
    """True when every record's hash matches its content and the previous record's hash."""
    raise NotImplementedError
