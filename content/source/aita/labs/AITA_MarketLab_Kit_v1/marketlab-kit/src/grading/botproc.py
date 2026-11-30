"""Starting and stopping the learner's bot. No bot may outlive its scenario (slice spec, PRE B3)."""

from __future__ import annotations

import subprocess


def start_bot(command: str) -> subprocess.Popen:
    """Run the profile's `start` command without waiting for it."""
    raise NotImplementedError


def stop_bot(process: subprocess.Popen, stop_command: str, timeout_s: float = 30) -> None:
    """Run the profile's `stop` command, then end `process` and its children if still alive."""
    raise NotImplementedError
