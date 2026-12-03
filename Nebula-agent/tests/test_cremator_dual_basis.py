# -*- coding: utf-8 -*-
"""Backend contract lock for the CREMATOR dual-basis (per-session vs machine-wide) stats.
The fold-ledger panel shows THIS conversation's savings as the main figure and the machine-wide
cumulative total only as a de-emphasised secondary note. This locks that split at the API
(stats live inline in _api_ledger's GET branch; sid parsing is there too):
  P1  records WITHOUT a sid count ONLY in the global stats, never in any per-session bucket
  P2  GET ?sid=X returns stats.session that counts ONLY sid==X records (id-dedup, tail-wins)
  P3  a conversation with NO records -> stats.session all-zero (the "start from 0" semantics)
  P4  sid is optional: a POST without it succeeds and stays backward-compatible
  P5  global stats.saved_bytes is the total, unaffected by sid partitioning
Expected saved bytes use the SAME _cremator_saved the backend uses, so this never drifts if the
elision placeholder length changes. Run:  python -X utf8 tests/test_cremator_dual_basis.py
"""
import sys, io, os, json, importlib.util, tempfile
sys.stdout=io.open(sys.stdout.fileno(), mode="w", encoding="utf-8", errors="replace")
HERE=os.path.dirname(os.path.abspath(__file__))
ROOT=os.path.dirname(HERE)
sys.path.insert(0, os.path.join(ROOT, "runtime"))
FAILS=[]
def check(lbl, cond, extra=""):
    print(("  OK   " if cond else "  FAIL ")+lbl+(("  "+extra) if extra else ""))
    if not cond: FAILS.append(lbl)
from cremator import net_saved_bytes
def saved_of(items):  # items: list of (id, kind, body), already deduped by caller intent
    return net_saved_bytes([{"id":i,"kind":k,"body":b} for (i,k,b) in items])
spec=importlib.util.spec_from_file_location("http_server", os.path.join(ROOT,"runtime","http_server.py"))
hs=importlib.util.module_from_spec(spec); spec.loader.exec_module(hs)
tmp=tempfile.mkdtemp(prefix="cremdual_")
hs.LEDGER=os.path.join(tmp,"recall-ledger.jsonl")
class FakeSelf:
    def __init__(self): self.sent=None; self.path="/api/ledger"
    def _read_json(self): return getattr(self,"_body",None)
    def _json(self, code, obj): self.sent=(code,obj)
_api_ledger=hs.GatewayHandler._api_ledger
def POST(sid, rid, body):
    fs=FakeSelf(); fs._body={"entry":{"id":rid,"kind":"dedup","tool":"x","body":body}}
    if sid is not None: fs._body["entry"]["sid"]=sid
    _api_ledger(fs,"POST"); return fs.sent
def GET(sid=None):
    fs=FakeSelf(); fs.path="/api/ledger?n=200"+(("&sid="+sid) if sid else "")
    _api_ledger(fs,"GET"); return fs.sent

print("=== P4: POST with/without sid succeeds (backward-compat) ===")
c,o=POST(None,"a1","X"*5000); check("POST no-sid -> 200 ok", c==200 and o.get("ok"))
c,o=POST("convA","a2","Y"*6000); check("POST sid=convA -> 200 ok", c==200 and o.get("ok"))
c,o=POST("convB","a3","Z"*7000); check("POST sid=convB -> 200 ok", c==200 and o.get("ok"))
c,o=POST("convA","a2","Y2"*4000); check("POST same id convA again (tail-wins) -> 200", c==200)

print("\n=== P1/P5: global stats counts ALL distinct ids, ignores sid partitioning ===")
c,o=GET(); stats=o["stats"]
exp_total=saved_of([("a1","dedup","X"*5000),("a2","dedup","Y2"*4000),("a3","dedup","Z"*7000)])
check("global distinct==3 (a2 tail-wins newest)", stats["distinct"]==3, str(stats["distinct"]))
check("global saved_bytes == total (same _cremator_saved)", stats["saved_bytes"]==exp_total, f"{stats['saved_bytes']} vs {exp_total}")
check("no session key when no sid requested", "session" not in stats)

print("\n=== P2: GET ?sid=convA -> session = ONLY convA records (a1 no-sid & convB excluded) ===")
c,o=GET("convA"); sA=o["stats"].get("session") or {}
exp_A=saved_of([("a2","dedup","Y2"*4000)])
check("session present distinct==1", sA.get("distinct")==1, str(sA))
check("session.saved == ONLY convA a2", sA.get("saved_bytes")==exp_A, f"{sA.get('saved_bytes')} vs {exp_A}")
check("convB/a1 not in convA session (< total)", sA.get("saved_bytes",0) < exp_total)

print("\n=== P3: unseen conversation -> session all-zero (new chat starts from 0) ===")
c,o=GET("convZ"); sZ=o["stats"].get("session") or {}
check("unknown sid -> session {0,0}", sZ.get("distinct")==0 and sZ.get("saved_bytes")==0, str(sZ))

print("\n"+("CREMATOR DUAL-BASIS: ALL PASS" if not FAILS else "CREMATOR DUAL-BASIS: %d FAILED"%len(FAILS)))
for f in FAILS: print("  - "+f)
sys.exit(1 if FAILS else 0)
