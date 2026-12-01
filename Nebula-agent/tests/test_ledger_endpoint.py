# -*- coding: utf-8 -*-
# CREMATOR layer-3 reversible fold-ledger backend gate. Drives _api_ledger with a fake self
# (provides _read_json/_json/path), isolating the on-disk JSONL to a temp path via STRATA_LEDGER.
# Offline, no network, no gateway. Locks:
#   L1 POST {entry:{id,...}} persists one line; GET ?id= returns the newest match (found:true)
#   L2 APPEND-ONLY (load-bearing): a second POST for a DIFFERENT id must not clobber the first;
#      re-POSTing the SAME id appends a new line (tail wins) and the older line is still on disk
#   L3 GET ?id= for an unknown id -> found:false (no 500, no crash)
#   L4 GET ?n= tails newest-first by insertion order (cap respected)
#   L5 POST with no id -> 400; POST non-dict -> 400; bad method -> 405
#   L6 body normalisation: a non-string body is JSON-stringified; a str body kept verbatim
#   L7 empty file GET -> entries:[] count:0 (no-file is a normal state)
import io, os, sys, json, tempfile
sys.stdout.reconfigure(encoding="utf-8")
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RT = os.path.join(HERE, "runtime")
sys.path.insert(0, RT)
_tmp = os.path.join(tempfile.mkdtemp(), "recall-ledger.jsonl")
os.environ["STRATA_LEDGER"] = _tmp

import http_server as hs  # noqa: E402

checks = 0
def ok(c, m):
    global checks
    assert c, m
    checks += 1

class FakeSelf:
    """Stand in for BaseHTTPRequestHandler: _read_json/_json/path capture + query parsing."""
    def __init__(self, body=None, path="/api/ledger"):
        self._body = body if body is not None else {}
        self.path = path
        self.resp = None
    def _read_json(self):
        return self._body
    def _json(self, code, payload):
        self.resp = (code, payload)

def call(method, body=None, path="/api/ledger"):
    fs = FakeSelf(body, path)
    hs.GatewayHandler._api_ledger(fs, method)
    return fs.resp

# 0) empty file GET -> entries []
if os.path.exists(_tmp):
    os.remove(_tmp)
code, p = call("GET", path="/api/ledger?n=10")
ok(code == 200, "GET empty 200")
ok(p.get("entries") == [] and p.get("count") == 0, "empty ledger -> entries:[] count:0 (L7)")

# L1) POST a record, then GET it back by id
code, p = call("POST", {"entry": {"id": "abc123", "kind": "dedup", "tool": "fs__read", "body": "BIGBODY-ONE"}})
ok(code == 200 and p.get("ok") and p.get("id") == "abc123", "POST 200 + echoes id")
code, p = call("GET", path="/api/ledger?id=abc123")
ok(code == 200 and p["found"] is True, "GET by id finds it")
ok(p["entry"]["body"] == "BIGBODY-ONE" and p["entry"]["tool"] == "fs__read", "GET returns the stored body verbatim")

# L6) body normalisation: a dict body -> JSON-stringified; id coerced to str
code, p = call("POST", {"entry": {"id": "objbody", "body": {"a": 1}}})
code, p = call("GET", path="/api/ledger?id=objbody")
ok(p["found"] and isinstance(p["entry"]["body"], str), "non-string body is JSON-stringified")
ok(json.loads(p["entry"]["body"]) == {"a": 1}, "stringified body round-trips")

# L2 APPEND-ONLY (load-bearing): a DIFFERENT id must not clobber the first; the first is still restorable
code, p = call("POST", {"entry": {"id": "def456", "kind": "seal", "tool": "websearch__search", "body": "MISS-TWO"}})
ok(code == 200, "second POST 200")
code, p = call("GET", path="/api/ledger?id=abc123")
ok(p["found"] and p["entry"]["body"] == "BIGBODY-ONE", "append-only: first record survives a second POST")
# re-POST the SAME id with a NEWER body -> tail wins, older line still physically present on disk
code, p = call("POST", {"entry": {"id": "abc123", "body": "BIGBODY-NEW"}})
code, p = call("GET", path="/api/ledger?id=abc123")
ok(p["entry"]["body"] == "BIGBODY-NEW", "tail-wins: same-id re-POST returns the newest body")
raw = io.open(_tmp, encoding="utf-8").read().splitlines()
ok(any("BIGBODY-ONE" in ln for ln in raw), "older same-id line stays on disk (truly append-only)")

# L3) unknown id -> found:false (not a 500)
code, p = call("GET", path="/api/ledger?id=nope-999")
ok(code == 200 and p["found"] is False and p["entry"] is None, "unknown id -> found:false (L3)")

# L4) GET ?n= tails, newest-first by insertion order, capped
code, p = call("GET", path="/api/ledger?n=2")
ok(code == 200 and p["count"] == 2, "GET ?n=2 returns 2 entries")
ids = [e["id"] for e in p["entries"]]
expect_ids = [json.loads(ln)["id"] for ln in raw[-2:]]   # the file's last 2 lines, in physical order
ok(ids == expect_ids, "tail == the last n physical lines in insertion order (L4)")

# L5) error branches
code, p = call("POST", {"entry": {"body": "no id"}})
ok(code == 400, "POST without id -> 400")
code, p = call("POST", ["not", "a", "dict"])
ok(code == 400, "POST non-dict body -> 400")
code, p = call("PUT")
ok(code == 405, "bad method (PUT) -> 405")

# L8 [one-click purge 2026-12-08] DELETE clears the ledger by sending it to the recycle bin --
#   never a physical delete. We monkeypatch the platform mover to a recorder (offline, no COM),
#   then prove: it is invoked on the ledger AND its rotation backup, returns ok:true, reports both
#   names in "cleared", and the on-disk files are NOT removed by the code path (the mover did the
#   moving, not os.remove). A decoy that neuters the mover would yield an empty cleared list.
_orig_mover = hs._recycle_send_to_bin
_seen = []
def _rec_mover(folder, name):
    _seen.append(name)
    return "OK"
hs._recycle_send_to_bin = _rec_mover
# stage a rotation backup next to the ledger so the loop visits both files
_bak = _tmp + ".1"
io.open(_bak, "w", encoding="utf-8").write(json.dumps({"id": "old-rot", "body": "x"}) + "\n")
code, p = call("DELETE")
hs._recycle_send_to_bin = _orig_mover
ok(code == 200 and p.get("ok") is True, "DELETE -> 200 ok:true")
_base = os.path.basename(_tmp)
_bakbase = os.path.basename(_bak)
ok(_base in p.get("cleared", []) and _bakbase in p.get("cleared", []),
   "cleared lists both the ledger and its .1 rotation backup")
ok(_seen and _base in _seen, "the recycle bin mover was actually invoked on the ledger (not os.remove)")
ok(os.path.exists(_tmp) and os.path.exists(_bak),
   "the code path never physically deletes (mover owns the move -> files persist when mover is mocked)")
_neuter_cleared = []  # decoy: if the mover is never called the cleared list stays empty
_orig2 = hs._recycle_send_to_bin
hs._recycle_send_to_bin = lambda folder, name: "WEIRD"   # an unrecognised verdict -> not counted
code, p = call("DELETE")
hs._recycle_send_to_bin = _orig2
ok(p.get("ok") is True and p.get("cleared") == [] and len(p.get("notes", [])) >= 1,
   "decoy: a non-OK mover verdict leaves cleared empty + records a note (load-bearing verdict check)")
print("LEDGER-ENDPOINT: ALL %d CHECKS PASSED" % checks)
