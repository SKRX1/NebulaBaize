# -*- coding: utf-8 -*-
# C hot/cold step-2 后端门禁：GET /api/mem-usage 用 fake-self 直调 _api_mem_usage，
# 真测 GET 读账本 / GET 无文件兜底 {} / GET 坏 json 兜底 / 非 dict 兜底 / 非法 method 405。
# 落盘路径用 STRATA_MEM_USAGE 隔离到 temp，纯离线、不依赖网络、绝不碰真实 data/mem_usage.json。
import io, os, sys, json, tempfile
sys.stdout.reconfigure(encoding="utf-8")
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RT = os.path.join(HERE, "runtime")
sys.path.insert(0, RT)
_tmp = os.path.join(tempfile.mkdtemp(), "mem_usage.json")
os.environ["STRATA_MEM_USAGE"] = _tmp

import http_server as hs  # noqa: E402

checks = 0
def ok(c, m):
    global checks
    assert c, m
    checks += 1

class FakeSelf:
    def __init__(self):
        self.resp = None
    def _json(self, code, payload):
        self.resp = (code, payload)

def call(method):
    fs = FakeSelf()
    hs.GatewayHandler._api_mem_usage(fs, method)
    return fs.resp

# 1) GET 无文件 -> usage={} (cold start: 前端会把所有行判冷 -> 整体折叠)
os.path.exists(_tmp) and os.remove(_tmp)
code, p = call("GET")
ok(code == 200, "GET code 200")
ok(p["ok"] is True and p["usage"] == {}, "GET no-file -> usage {}")

# 2) GET 读回真实账本（含 sem:1 记录）
ledger = {"sem:1": {"hits": 3, "first_ts": 1000, "last_ts": 2000, "t": "GBK BOM test line"}}
io.open(_tmp, "w", encoding="utf-8").write(json.dumps(ledger))
code, p = call("GET")
ok(code == 200 and p["usage"] == ledger, "GET returns ledger verbatim")

# 3) GET 坏 json -> 兜底 {}（ValueError 路径不抛）
io.open(_tmp, "w", encoding="utf-8").write("{not json")
code, p = call("GET")
ok(code == 200 and p["usage"] == {}, "GET corrupt json -> usage {}")

# 4) GET 内容是 list（非 dict）-> 兜底 {}
io.open(_tmp, "w", encoding="utf-8").write("[1,2,3]")
code, p = call("GET")
ok(code == 200 and p["usage"] == {}, "GET non-dict -> usage {}")

# 5) 非 GET -> 405
code, p = call("POST")
ok(code == 405, "POST -> 405 (ledger is read-only to the browser)")

print("MEM-USAGE-ENDPOINT: ALL %d CHECKS PASSED" % checks)
