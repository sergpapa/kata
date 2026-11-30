"""Starting and stopping the learner's bot. No bot may outlive its scenario (slice spec, PRE B3).

The profile's commands run through the shell, so the bot is usually a grandchild of the kit. Ending
the process tree, not just the shell, is what actually stops it.
"""

from __future__ import annotations

import os
import signal
import subprocess
import sys


def start_bot(command: str) -> subprocess.Popen:
    """Run the profile's `start` command without waiting for it."""
    if sys.platform == "win32":
        return subprocess.Popen(command, shell=True, creationflags=subprocess.CREATE_NEW_PROCESS_GROUP)
    return subprocess.Popen(command, shell=True, start_new_session=True)


def _end_tree(process: subprocess.Popen, timeout_s: float) -> None:
    if sys.platform == "win32":
        subprocess.run(["taskkill", "/T", "/F", "/PID", str(process.pid)], capture_output=True, check=False)
    else:
        try:
            os.killpg(process.pid, signal.SIGTERM)
            process.wait(timeout=timeout_s)
        except (ProcessLookupError, subprocess.TimeoutExpired):
            try:
                os.killpg(process.pid, signal.SIGKILL)
            except ProcessLookupError:
                pass
    try:
        process.wait(timeout=timeout_s)
    except subprocess.TimeoutExpired:
        process.kill()


def stop_bot(process: subprocess.Popen, stop_command: str, timeout_s: float = 30) -> None:
    """Run the profile's `stop` command, then end `process` and its children if still alive."""
    try:
        subprocess.run(stop_command, shell=True, timeout=timeout_s, check=False)
    except subprocess.TimeoutExpired:
        pass
    _end_tree(process, timeout_s)
