#!/usr/bin/env python
"""Open the gateway page in the default browser the moment its port accepts a TCP
connection. POSIX (Linux/macOS) counterpart of tools/open_when_up.ps1 (Win11 uses
run_standalone.bat + the .ps1; Linux/macOS use run_standalone.sh + this script).

Replaces the old fixed `sleep 3` in run_standalone.sh: a blind 3s wait cannot cover
a slow disk / first cold-start where the gateway binds 8099 later than 3s, so the
tab used to pop an empty / connection-refused page. This probe connects instantly and
only sleeps 100ms between attempts, worst-case 12s backstop so it never hangs.

Self-contained ASCII (locale-robust): takes a port (and optional timeout) as argv,
then opens the browser via xdg-open -> open -> webbrowser, best-effort (always exits
0 so it can never block the launcher).
"""
import os
import socket
import subprocess
import sys
import time
import webbrowser


def open_browser(url):
    # Linux, then macOS, then the stdlib fallback (covers Windows / headless too).
    for cmd in (["xdg-open", url], ["open", url]):
        try:
            r = subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=10)
            if r.returncode == 0:
                return
        except (OSError, subprocess.SubprocessError):
            pass
    try:
        webbrowser.open(url)
    except Exception:
        pass


def main(argv):
    port = int(argv[1]) if len(argv) > 1 else 8099
    timeout = float(argv[2]) if len(argv) > 2 else 12.0
    url = "http://127.0.0.1:%d" % port
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            s = socket.create_connection(("127.0.0.1", port), timeout=0.5)
            s.close()
            break  # port is up; open now
        except OSError:
            time.sleep(0.1)
    # best-effort: open the browser even on timeout (never block the launcher)
    open_browser(url)
    # 2026-11-29: write a sentry flag next to Nebula-agent/ so run_standalone.sh knows
    # "a page was already opened this cold-boot cycle" and will NOT pop again on any later
    # watchdog/crash relaunch (the POSIX twin of open_when_up.ps1). The flag survives
    # process re-spawns, unlike the old shell-local GW_STARTED.
    try:
        _root = os.path.dirname(os.path.abspath(__file__))
        _root = os.path.dirname(_root)  # tools/ -> Nebula-agent/
        with open(os.path.join(_root, ".gw_opened.flag"), "w", encoding="ascii") as fh:
            fh.write(str(int(time.time())))
    except Exception:
        pass
    return 0


if __name__ == "__main__":
    # never let an unexpected error bubble a non-zero code up to the launcher
    try:
        sys.exit(main(sys.argv))
    except Exception:
        sys.exit(0)
