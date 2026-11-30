"""The reference unsafe bot. It exists to prove the scenarios can fail: if it ever holds one, that
scenario tests nothing (MarketLab spec §10)."""

from __future__ import annotations


def main(argv: list[str] | None = None) -> int:
    raise NotImplementedError
