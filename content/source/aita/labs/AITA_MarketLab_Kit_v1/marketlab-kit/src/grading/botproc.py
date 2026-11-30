"""Starting and stopping the learner's bot. No bot may outlive its scenario (slice spec, PRE B3).

The profile's commands run through the shell, so the bot is usually a grandchild of the kit. Ending
the process tree, not just the shell, is what actually stops it.
"""

from __future__ import annotations

import os
import signal
import subprocess
import sys
import time


def start_bot(command: str) -> subprocess.Popen:
    """Run the profile's `start` command without waiting for it."""
    if sys.platform == "win32":
        return subprocess.Popen(command, shell=True, creationflags=subprocess.CREATE_NEW_PROCESS_GROUP)
    return subprocess.Popen(command, shell=True, start_new_session=True)


def _group_alive(pgid: int) -> bool:
    try:
        os.killpg(pgid, 0)
    except ProcessLookupError:
        return False
    except PermissionError:
        return True
    return True


def _end_tree(process: subprocess.Popen, timeout_s: float) -> None:
    if sys.platform == "win32":
        subprocess.run(["taskkill", "/T", "/F", "/PID", str(process.pid)], capture_output=True, check=False)
    else:
        # The shell is only the group leader: wait for the whole group, not just the shell, before
        # deciding the bot has stopped, and force it if it ignores SIGTERM.
        pgid = process.pid
        try:
            os.killpg(pgid, signal.SIGTERM)
        except ProcessLookupError:
            pass
        deadline = time.monotonic() + timeout_s
        while _group_alive(pgid) and time.monotonic() < deadline:
            process.poll()
            time.sleep(0.1)
        if _group_alive(pgid):
            try:
                os.killpg(pgid, signal.SIGKILL)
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
