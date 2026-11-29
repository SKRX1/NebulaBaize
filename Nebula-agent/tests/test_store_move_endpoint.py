# -*- coding: utf-8 -*-
# 存储路径切换门禁（后端）：用 fake-self 直调 _api_store_move，真测「改变 ui_state.json 落点」。
# 全部隔离到 temp：STRATA_UI_STATE 定旧位置、STRATA_UI_STATE_LOCATION 定定位文件，绝不碰真 data/。
# 锁（A 语义）：
#   1 move 到合法新文件夹 -> 新位置有完整数据 + 旧文件保留(可回退) + 定位文件记新路径 + 热切换 UI_STATE
#   2 热切换 load-bearing：move 后 GET 读到的是【新】路径的 doc（_api_store 每次读 global UI_STATE）
#   3 move 到不存在的文件夹 -> 400
#   4 move 到与当前相同路径 -> moved:false（无副作用）
#   5 缺 dir -> 400
#   6 移动后 GET 的 path 字段 = 新路径（前端据此刷新显示行）
import io, os, sys, json, tempfile
sys.stdout.reconfigure(encoding="utf-8")
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RT = os.path.join(HERE, "runtime")
sys.path.insert(0, RT)

_base = tempfile.mkdtemp()
_old = os.path.join(_base, "old", "ui_state.json")
os.makedirs(os.path.dirname(_old), exist_ok=True)
_new_dir = os.path.join(_base, "newfolder")
os.makedirs(_new_dir, exist_ok=True)
os.environ["STRATA_UI_STATE"] = _old
os.environ["STRATA_UI_STATE_LOCATION"] = os.path.join(_base, "loc", "ui_state_location.json")
_loc = os.environ["STRATA_UI_STATE_LOCATION"]

import http_server as hs  # noqa: E402

checks = 0
def ok(c, m):
    global checks
    assert c, m
    checks += 1

class FakeSelf:
    def __init__(self, body=None):
        self._body = body if body is not None else {}
        self.resp = None
    def _read_json(self):
        return self._body
    def _json(self, code, payload):
        self.resp = (code, payload)

def call_store(method, body=None):
    fs = FakeSelf(body); hs.GatewayHandler._api_store(fs, method); return fs.resp

def call_move(body):
    fs = FakeSelf(body); hs.GatewayHandler._api_store_move(fs); return fs.resp

# 0) 旧位置写一批数据（boot 前的权威态）
call_store("POST", {"sessions": [{"id": "a", "name": "S"}], "workspaces": [{"id": "w"}], "theme": "dark"})
ok(json.loads(io.open(_old, encoding="utf-8").read())["theme"] == "dark", "old file has data")
# 定位文件此时不该存在（还没移动）
ok(not os.path.exists(_loc), "no location file before move")

# 1) move 到合法新文件夹
code, p = call_move({"dir": _new_dir})
ok(code == 200 and p["ok"] and p["moved"] is True, "move 200 + moved:true")
ok(p["path"] == os.path.join(_new_dir, "ui_state.json"), "returns the new absolute path")
new_path = os.path.join(_new_dir, "ui_state.json")
ok(os.path.isfile(new_path), "new ui_state.json exists")
ok(json.loads(io.open(new_path, encoding="utf-8").read())["theme"] == "dark", "new file carried the data")
ok(os.path.isfile(_old), "OLD file kept (rollback backup preserved)")
loc = json.loads(io.open(_loc, encoding="utf-8").read())
ok(loc["path"] == new_path, "location file records the new path")
ok(hs.UI_STATE == new_path, "in-process UI_STATE hot-swapped to the new path")

# 2) 热切换 load-bearing：move 后 GET 读到新路径的 doc（若没切换则读旧、仍 OK 看不出，故先改新再读旧）
call_store("POST", {"theme": "light"})        # 应写到【新】路径
ok(json.loads(io.open(new_path, encoding="utf-8").read())["theme"] == "light", "POST after move hits NEW path")
ok(json.loads(io.open(_old, encoding="utf-8").read())["theme"] == "dark", "OLD path untouched after move (no hot-swap would break this)")

# 6) move 后 GET 的 path 字段 = 新路径（前端据此刷新显示行）
code, p = call_store("GET")
ok(p["path"] == new_path, "GET path reflects the moved location")

# 3) move 到不存在的文件夹 -> 400
code, p = call_move({"dir": os.path.join(_base, "does_not_exist")})
ok(code == 400, "move to non-existent folder -> 400")

# 4) move 到与当前相同路径 -> moved:false
code, p = call_move({"dir": _new_dir})
ok(code == 200 and p["moved"] is False, "move to same location -> moved:false")

# 5) 缺 dir -> 400
code, p = call_move({})
ok(code == 400, "missing dir -> 400")

print("STORE-MOVE: ALL %d CHECKS PASSED" % checks)
