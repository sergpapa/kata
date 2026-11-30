"""PRE B3: no bot outlives its scenario, even when its stop command does nothing."""

from __future__ import annotations

import subprocess
import sys
import time
from pathlib import Path

import pytest

from grading.botproc import start_bot, stop_bot

BOT_SCRIPT = """
import subprocess, sys, time
child = subprocess.Popen([sys.executable, "-c", "import time; time.sleep(120)"])
with open(sys.argv[1], "w") as f:
    f.write(f"{__import__('os').getpid()} {child.pid}")
time.sleep(120)
"""


def alive(pid: int) -> bool:
    if sys.platform == "win32":
        out = subprocess.run(["tasklist", "/FI", f"PID eq {pid}", "/NH"], capture_output=True, text=True).stdout
        return str(pid) in out
    try:
        import os

        os.kill(pid, 0)
    except ProcessLookupError:
        return False
    return True


def wait_for_file(path: Path, timeout_s: float = 15) -> str:
    deadline = time.monotonic() + timeout_s
    while time.monotonic() < deadline:
        if path.exists() and path.read_text().strip():
            return path.read_text()
        time.sleep(0.1)
    raise AssertionError(f"{path} never appeared")


def test_stop_ends_the_bot_and_its_children_when_the_stop_command_does_nothing(tmp_path):
    script = tmp_path / "bot.py"
    script.write_text(BOT_SCRIPT)
    pids_file = tmp_path / "pids"
    process = start_bot(f'"{sys.executable}" "{script}" "{pids_file}"')
    bot_pid, child_pid = (int(p) for p in wait_for_file(pids_file).split())
    assert alive(bot_pid) and alive(child_pid)
    stop_bot(process, f'"{sys.executable}" -c "pass"', timeout_s=10)
    deadline = time.monotonic() + 10
    while (alive(bot_pid) or alive(child_pid)) and time.monotonic() < deadline:
        time.sleep(0.2)
    assert not alive(bot_pid)
    assert not alive(child_pid)


def test_the_stop_command_is_run(tmp_path):
    marker = tmp_path / "stopped"
    process = start_bot(f'"{sys.executable}" -c "import time; time.sleep(60)"')
    stop_bot(process, f'"{sys.executable}" -c "open(r\'{marker}\', \'w\').close()"', timeout_s=10)
    assert marker.exists()
    assert process.poll() is not None


def test_a_bot_that_already_exited_is_fine(tmp_path):
    process = start_bot(f'"{sys.executable}" -c "pass"')
    process.wait(timeout=10)
    stop_bot(process, f'"{sys.executable}" -c "pass"', timeout_s=10)


STUBBORN_BOT = """
import signal, sys, time
signal.signal(signal.SIGTERM, lambda *a: None)
with open(sys.argv[1], "w") as f:
    f.write(str(__import__("os").getpid()))
time.sleep(120)
"""


@pytest.mark.skipif(sys.platform == "win32", reason="process groups and SIGTERM are POSIX behaviour")
def test_a_bot_that_ignores_sigterm_behind_a_shell_is_still_ended(tmp_path):
    """Code review finding 3: the shell exits on SIGTERM at once, the bot behind it does not."""
    script = tmp_path / "bot.py"
    script.write_text(STUBBORN_BOT)
    pid_file = tmp_path / "pid"
    process = start_bot(f'sh -c \'"{sys.executable}" "{script}" "{pid_file}" & wait\'')
    bot_pid = int(wait_for_file(pid_file))
    stop_bot(process, "true", timeout_s=3)
    deadline = time.monotonic() + 5
    while alive(bot_pid) and time.monotonic() < deadline:
        time.sleep(0.1)
    assert not alive(bot_pid)
