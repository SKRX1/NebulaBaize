#星云白泽 (Nebula Baize) — original application layer. (c) 2026 时空象容 (Shikong Xiangrong)
#SPDX-License-Identifier: AGPL-3.0-only
"""Server-listen-port source of truth for the standalone gateway.

The port a gateway binds to is decided at process START (ThreadingHTTPServer binds once);
it is not a hot-reloadable setting. This module is the single place that decides WHICH port
a process should bind to, so the running gateway, a restarted gateway, and the frontend all
agree on one answer.

Source of truth = a gitignored runtime file (data/gateway_port.json), mirroring the
sampling_defaults.json pattern: env override > persisted file > supplied default. The
default stays 8099, so an untouched install (and run_standalone.bat's literal `--port 8099`)
behaves exactly as before -- the file only ever changes when the user opts in via the UI.

Pure standard library. The pure helpers here (clamp_port / read_port_file /
resolve_listen_port) take their inputs so the behavior is unit-testable without touching
disk; the io wrappers (effective_port / save_port / port_is_free) sit on top of them.
"""
from __future__ import annotations

import json
import os
import socket
from config_loader import project_root as _project_root

ROOT = _project_root(__file__)

DEFAULT_PORT = 8099
PORT_MIN = 1024            # below this is privileged / well-known on most OSes
PORT_MAX = 65535


def port_file_path() -> str:
    """Location of the persisted port. Overridable for tests / multi-instance via env,
    same convention as the other runtime-state files (STRATA_SAMPLING_DEFAULTS et al.)."""
    return os.environ.get("STRATA_GATEWAY_PORT_FILE",
                          os.path.join(ROOT, "data", "gateway_port.json"))


def clamp_port(raw):
    """Return an int port in [PORT_MIN, PORT_MAX] or None if `raw` is not a valid port.

    Accepts an int or a digit string; rejects bools, non-numeric, and out-of-range values.
    """
    if isinstance(raw, bool):           # bool is an int subclass; never a real port
        return None
    try:
        n = int(str(raw).strip())
    except (TypeError, ValueError):
        return None
    if n < PORT_MIN or n > PORT_MAX:
        return None
    return n


def read_port_file(path=None):
    """Return the persisted port from `path`, or None if absent/corrupt/out-of-range."""
    path = path or port_file_path()
    try:
        with open(path, "r", encoding="utf-8") as fh:
            doc = json.load(fh)
    except (OSError, ValueError):
        return None
    if not isinstance(doc, dict):
        return None
    return clamp_port(doc.get("port"))


def resolve_listen_port(default_port=DEFAULT_PORT, env_val=None, file_port=None):
    """Pick the port a process should bind to: env > file > default.

    Pure: callers pass the raw env value and the file-read port so the priority ladder is
    unit-testable. An invalid env value is ignored (falls through), so a typo in STRATA_PORT
    can never wedge the gateway onto a bogus port.
    """
    env_port = clamp_port(os.environ.get("STRATA_PORT") if env_val is None else env_val)
    if env_port is not None:
        return env_port
    if file_port is not None:
        return file_port
    d = clamp_port(default_port)
    return d if d is not None else DEFAULT_PORT


def effective_port(default_port=DEFAULT_PORT):
    """Resolve for the CURRENT process using the real env + file on disk."""
    return resolve_listen_port(default_port=default_port,
                               env_val=os.environ.get("STRATA_PORT"),
                               file_port=read_port_file())


def save_port(port, path=None):
    """Validate + persist `port`. Returns (ok, valid_port_or_None, message)."""
    p = clamp_port(port)
    if p is None:
        return (False, None, f"port must be an integer in [{PORT_MIN}, {PORT_MAX}]")
    path = path or port_file_path()
    try:
        os.makedirs(os.path.dirname(path), exist_ok=True)
        tmp = path + ".tmp"
        with open(tmp, "w", encoding="utf-8") as fh:
            json.dump({"port": p}, fh)
            fh.write("\n")
        os.replace(tmp, path)
    except OSError as e:
        return (False, p, f"cannot write port file: {e}")
    return (True, p, "")


def port_is_free(port, host="127.0.0.1", timeout=0.4) -> bool:
    """True if NOTHING is currently serving on `host:port` (so we could take it).

    We probe by CONNECTING, not by bind(): with SO_REUSEADDR a bind can succeed even while
    another process already listens on the same host:port (the exact "another copy of this
    project took 8099" case the user hit), so bind would falsely report a busy port as free.
    A successful TCP connect means something is listening -> the port is in use. A refused
    (or immediately-failing) connect on loopback means it is free.
    """
    p = clamp_port(port)
    if p is None:
        return False
    # socket is a context manager (py3.2+): the with closes it, so there is no bare
    # except/finally pass to trip the test_code_hygiene silent-swallow ratchet.
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(timeout)
        try:
            s.connect((host, p))   # connects => a server is answering => NOT free
            return False
        except OSError:
            return True            # refused / unreachable => free to bind

# attribution anchor; not used by any logic (fingerprint_scan pairs this with the SPDX header)
_NB_FINGERPRINT = "NB-APPLAYER-2026-gatewayport"
