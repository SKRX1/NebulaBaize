# -*- coding: utf-8 -*-
# 方案A 门禁（后端）：用 fake-self 直调 _api_store，真测通用 KV 的 GET 空态 / POST 增量 merge /
# null 删除哨兵 / 非 dict 400 / 非法 method 405 / 落盘持久化。落盘路径用 STRATA_UI_STATE 隔离到 temp。
# 纯离线、不依赖网络。锁：load-bearing 差分 = 移除 merge（改成整体覆盖）后「第二次 POST 单键」必丢首键。
import io, os, sys, json, tempfile
sys.stdout.reconfigure(encoding="utf-8")
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RT = os.path.join(HERE, "runtime")
sys.path.insert(0, RT)
_tmp = os.path.join(tempfile.mkdtemp(), "ui_state.json")
os.environ["STRATA_UI_STATE"] = _tmp

import http_server as hs  # noqa: E402

checks = 0
def ok(c, m):
    global checks
    assert c, m
    checks += 1

class FakeSelf:
    """替 BaseHTTPRequestHandler 提供 _read_json/_json：捕获响应、喂 POST body。"""
    def __init__(self, body=None):
        self._body = body if body is not None else {}
        self.resp = None
    def _read_json(self):
        return self._body
    def _json(self, code, payload):
        self.resp = (code, payload)

def call(method, body=None):
    fs = FakeSelf(body)
    hs.GatewayHandler._api_store(fs, method)
    return fs.resp

# 1) GET 空态（无文件）-> state = {}，正常 200
os.path.exists(_tmp) and os.remove(_tmp)
code, p = call("GET")
ok(code == 200, "GET 200 on no-file")
ok(p["state"] == {}, "GET empty state when no file")

# 2) POST 一批键 -> 全部落盘
code, p = call("POST", {"sessions": [{"id": "a"}], "apikey": "sk-1", "theme": "dark"})
ok(code == 200, "POST 200")
disk = json.loads(io.open(_tmp, encoding="utf-8").read())
ok(disk == {"sessions": [{"id": "a"}], "apikey": "sk-1", "theme": "dark"}, "POST persists batch")

# 3) 增量 merge：再 POST 一个单键，不动已有键（load-bearing：若端点整体覆盖则首键会丢）
code, p = call("POST", {"sampling": {"max": 1}})
disk = json.loads(io.open(_tmp, encoding="utf-8").read())
ok(set(disk.keys()) == {"sessions", "apikey", "theme", "sampling"}, "POST merges without clobbering")

# 4) null 删除哨兵：{"apikey": null} 删除该键，其余保留
code, p = call("POST", {"apikey": None})
disk = json.loads(io.open(_tmp, encoding="utf-8").read())
ok("apikey" not in disk, "null value deletes the key")
ok(set(disk.keys()) == {"sessions", "theme", "sampling"}, "delete keeps the rest")

# 5) GET 读回全部
code, p = call("GET")
ok(p["state"] == disk, "GET returns full persisted doc")

# 6) POST 非 dict body -> 400
code, p = call("POST", ["not", "a", "dict"])
ok(code == 400, "POST non-dict -> 400")

# 7) 非法 method -> 405
code, p = call("DELETE")
ok(code == 405, "bad method -> 405")

# 8) 原子写：POST 后不留 .tmp 残留
ok(not os.path.exists(_tmp + ".tmp"), "atomic replace leaves no .tmp")

print("STORE-ENDPOINT: ALL %d CHECKS PASSED" % checks)
