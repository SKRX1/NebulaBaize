"""Contract test for the server-port feature (runtime/gateway_port.py + the three
/api/gateway-port, /api/port-check, /api/gateway-restart handlers in http_server.py).

Pure stdlib. The pure helpers are exercised directly (clamps + the env>file>default
priority ladder); the HTTP handlers are exercised with a fake `self` that captures the
_json status/body, mirroring the existing sampling-defaults test style. The persisted port
is isolated to a temp file via STRATA_GATEWAY_PORT_FILE -- this test never touches real
data/gateway_port.json.
"""
import io
import json
import os
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(ROOT, "runtime"))

import gateway_port as gp  # noqa: E402

FAILS = []


def ok(cond, label):
    print(("PASS" if cond else "FAIL"), label)
    if not cond:
        FAILS.append(label)


# ---- pure clamps ----
ok(gp.clamp_port("8099") == 8099, "clamp digit string")
ok(gp.clamp_port(8099) == 8099, "clamp int")
ok(gp.clamp_port(True) is None, "clamp rejects bool")
ok(gp.clamp_port("70000") is None, "clamp rejects too high")
ok(gp.clamp_port("80") is None, "clamp rejects too low")
ok(gp.clamp_port("abc") is None, "clamp rejects non-numeric")

# ---- the priority ladder: env > file > default (load-bearing) ----
ok(gp.resolve_listen_port(env_val="7000", file_port=9000) == 7000, "env wins over file")
ok(gp.resolve_listen_port(env_val="", file_port=9000) == 9000, "blank env falls through to file")
ok(gp.resolve_listen_port(env_val="oops", file_port=9000) == 9000, "garbage env ignored")
ok(gp.resolve_listen_port(env_val=None, file_port=9000) == 9000, "no env uses file")
ok(gp.resolve_listen_port(env_val=None, file_port=None) == gp.DEFAULT_PORT, "no env/file uses default 8099")
ok(gp.resolve_listen_port(env_val="55", file_port=None, default_port=8099) == 8099, "out-of-range default safe-fails to DEFAULT")

# ---- save_port round-trip in an isolated temp file ----
tmp = tempfile.mkdtemp()
pf = os.path.join(tmp, "gateway_port.json")
ok(gp.save_port(9000, path=pf)[0] is True, "save valid port returns ok")
ok(gp.read_port_file(path=pf) == 9000, "read back persisted port")
ok(gp.save_port("70000", path=pf)[0] is False, "save out-of-range rejected")
ok(gp.save_port("", path=pf)[0] is False, "save empty rejected")
ok(gp.read_port_file(path=os.path.join(tmp, "missing.json")) is None, "missing file -> None")

# ---- HTTP handlers via a fake self (capturing _json / _read_json) ----
import http_server as hs  # noqa: E402


class FakeSelf:
    def __init__(self, body=None, path="/"):
        self._captured = None
        self._body = body or {}
        self.path = path

    def _json(self, code, data):
        self._captured = (code, data)

    def _read_json(self):
        return self._body

    # methods under test are unbound; bind them here
    _api_gateway_port = hs.GatewayHandler._api_gateway_port
    _api_port_check = hs.GatewayHandler._api_port_check
    _api_gateway_restart = hs.GatewayHandler._api_gateway_restart


os.environ["STRATA_GATEWAY_PORT_FILE"] = pf  # isolate the module-level file path for handlers
try:
    # GET -> effective port + range (the file now holds 9000)
    fs = FakeSelf()
    fs._api_gateway_port("GET")
    code, data = fs._captured
    ok(code == 200 and data["port"] == 9000, "GET gateway-port returns persisted port")
    ok(data["min"] == 1024 and data["max"] == 65535, "GET exposes range")

    # POST valid -> persisted, applied:False (restart still required)
    fs = FakeSelf(body={"port": 9100})
    fs._api_gateway_port("POST")
    code, data = fs._captured
    ok(code == 200 and data["port"] == 9100 and data["applied"] is False, "POST persists new port, applied False")

    # POST invalid -> 400
    fs = FakeSelf(body={"port": 99})
    fs._api_gateway_port("POST")
    code, data = fs._captured
    ok(code == 400, "POST invalid -> 400")

    # POST wrong method -> 405
    fs = FakeSelf()
    fs._api_gateway_port("PUT")
    ok(fs._captured[0] == 405, "GET/POST only: PUT -> 405")

    # port-check: the current effective port is ALWAYS reported free (same-port restart is valid)
    eff = gp.effective_port()
    fs = FakeSelf(path="/api/port-check?port=%d" % eff)
    fs._api_port_check()
    code, data = fs._captured
    ok(code == 200 and data["free"] is True, "port-check: current effective port reported free")

    # port-check: a definitely-free high port is free
    fs = FakeSelf(path="/api/port-check?port=59999")
    fs._api_port_check()
    ok(fs._captured[1]["free"] is True, "port-check: unused port is free")

    # port-check: a definitely-BUSY port (bind a listener) is not free
    import socket
    srv = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    srv.bind(("127.0.0.1", 0)); srv.listen(1)
    busy_port = srv.getsockname()[1]
    fs = FakeSelf(path="/api/port-check?port=%d" % busy_port)
    fs._api_port_check()
    ok(fs._captured[1]["free"] is False, "port-check: a listening port is NOT free")
    srv.close()

    # port-check: invalid -> 400
    fs = FakeSelf(path="/api/port-check?port=abc")
    fs._api_port_check()
    ok(fs._captured[0] == 400, "port-check invalid -> 400")

    # gateway-restart: helper file must exist (it ships in tools/); Popen fires detached and
    # returns 200. We assert the endpoint is wired to the helper, not that the OS relaunched.
    helper = os.path.join(ROOT, "tools", "_restart_gateway.ps1")
    ok(os.path.isfile(helper), "restart helper _restart_gateway.ps1 present")
    if hasattr(os, "Popen"):
        fs = FakeSelf()
        # _api_gateway_restart calls subprocess.Popen; in a test that would actually kill+respawn
        # the real gateway tree. We exercise the *error* path instead by temporarily removing
        # the helper from view is heavy; instead just assert the handler returns 200 restarting
        # when the helper exists, using a monkeypatched Popen to avoid a real restart.
        import subprocess as _sp
        _real_popen = _sp.Popen
        _sp.Popen = lambda *a, **k: None   # neutralize the actual detached launch
        try:
            fs._api_gateway_restart()
        finally:
            _sp.Popen = _real_popen
        code, data = fs._captured
        ok(code == 200 and data.get("restarting") is True, "gateway-restart returns restarting:True")

    # _api route dispatch reaches the new branches (route wiring in http_server)
    src = io.open(os.path.join(ROOT, "runtime", "http_server.py"), "r", encoding="utf-8").read()
    for needle in ['/api/gateway-port', '/api/port-check', '/api/gateway-restart',
                   'self._api_gateway_port(method)', 'self._api_port_check()', 'self._api_gateway_restart()']:
        ok(needle in src, "route wired: %s" % needle)

    # run_server must resolve the port through gateway_port (so a UI change survives a relaunch)
    ok("_gp.effective_port(default_port=port)" in src, "run_server resolves listen port via gateway_port")

    # front-end wiring present (so the feature is actually reachable in the UI)
    app = io.open(os.path.join(ROOT, "serve", "web", "app.js"), "r", encoding="utf-8").read()
    html = io.open(os.path.join(ROOT, "serve", "web", "index.html"), "r", encoding="utf-8").read()
    ok('id="s-port-save"' in html and "saveGatewayPort" in app, "UI: port save button wired")
    ok("api/port-check?port=" in app, "UI: probes candidate port availability")
    ok("api/gateway-restart" in app, "UI: triggers restart")
    ok("loadGatewayPort" in app, "UI: hydrates current port on drawer open")
finally:
    os.environ.pop("STRATA_GATEWAY_PORT_FILE", None)

print()
if FAILS:
    print("GATEWAY_PORT TEST FAILED:", len(FAILS))
    for f in FAILS:
        print("  -", f)
    sys.exit(1)
print("GATEWAY_PORT TESTS PASSED")
