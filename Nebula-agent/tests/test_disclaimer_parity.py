# -*- coding: utf-8 -*-
"""disclaimer_parity 判据差分锁（纯 stdlib，无外部依赖）。

每条判据都用单变量差分证它 load-bearing（基线全绿，翻转一维，结果随之翻红）。
与三件套的另两处复用同一真相源：tools/disclaimer_parity.py（本地/CI 跑它）+
本测试（锁判据本身）。

  S1 真实仓库自举（直接 import tools/disclaimer_parity 跑 main）     -> rc=0 全绿
  S2 P2 编号节不对称（英文少一条编号节）                              -> 必红
  S3 P3 顶栏互链坏（中文档去掉指英文的链接）                          -> 必红
  S4 P4 README 入口断线（中文 README 去掉 disclaimer 链接）           -> 必红
  S5 P1 一侧文件为空（英文免责声明空）                                -> 必红

Run: python -X utf8 tools/test_disclaimer_parity.py   （从 Nebula-agent 目录跑）
     或直接 python -X utf8 tests/test_disclaimer_parity.py（脚本自定位 tools/）
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))            # tests/
ROOT = os.path.dirname(HERE)                                  # Nebula-agent
sys.path.insert(0, os.path.join(ROOT, "tools"))
import disclaimer_parity as G  # noqa: E402

FAILURES = []


def check(label, cond, extra=""):
    print("  " + ("OK   " if cond else "FAIL ") + label + (" " + extra if extra else ""))
    if not cond:
        FAILURES.append(label)


def load(p):
    return G.load_text(os.path.join(ROOT, "..", p)) if not os.path.isabs(p) else G.load_text(p)


# 基线 = 读真实磁盘四文件（仓库根级）
GH_ROOT = os.path.dirname(ROOT)
zh = load(os.path.join(GH_ROOT, "DISCLAIMER.md"))
en = load(os.path.join(GH_ROOT, "DISCLAIMER.en.md"))
rz = load(os.path.join(GH_ROOT, "README.md"))
ren = load(os.path.join(GH_ROOT, "README.en.md"))


def run(zh_, en_, rz_, ren_):
    return G.run_checks(zh_, en_, rz_, ren_)


print("=== S1: 真实仓库自举 = ALL GREEN（判据基线）===")
base_findings = run(zh, en, rz, ren)
check("S1 真实磁盘四文件跑判据 -> 零发现（全绿基线）", base_findings == [], "findings=%s" % (base_findings,))
# 基线须非空（确保真读到文件，非路径错致全 None 假绿）
check("S1 基线四文件都非空（证明确实读到、非路径错误）",
      all([zh, en, rz, ren]), "zh=%s en=%s rz=%s ren=%s" % (bool(zh), bool(en), bool(rz), bool(ren)))

print("=== S2: P2 编号节不对称（英文少一条）-> 必红 ===")
# 从真实英文文本删掉第一条编号节标题 -> 中英编号集合不等 -> P2 红
import re as _re
en2 = en
first = sorted(G.section_set(en))[0]
en2 = _re.sub(r"^##\s+%s\..*$" % first, "(removed)", en, count=1, flags=_re.M)
f2 = run(zh, en2, rz, ren)
check("S2 英文删一条编号节 -> 必含 P2 不对称发现", any("不对称" in w for _t, w in f2), "findings=%s" % (f2,))
check("S2-vs-S1 差分 load-bearing（唯一改动=英文少一条编号节）", bool(f2) and base_findings == [])

print("=== S3: P3 顶栏互链坏（中文档去掉指英文的链接）-> 必红 ===")
zh3 = zh.replace("[English](DISCLAIMER.en.md)", "[English](broken.md)")
f3 = run(zh3, en, rz, ren)
check("S3 中文档顶栏互链被破坏 -> 必含 P3 互链发现",
      any("互链" in w for _t, w in f3), "findings=%s" % (f3,))
check("S3-vs-S1 差分 load-bearing（唯一改动=中文顶栏链接目标）", bool(f3) and base_findings == [])

print("=== S4: P4 README 入口断线（中文 README 去掉 disclaimer 链接）-> 必红 ===")
rz4 = rz.replace("](DISCLAIMER.md)", "](NOPE.md)")
f4 = run(zh, en, rz4, ren)
check("S4 中文 README 入口链接被断 -> 必含 P4 README 发现",
      any("README" in t and "免责" in w or "DISCLAIMER.md" in w for t, w in f4 if "README" in t),
      "findings=%s" % (f4,))
check("S4-vs-S1 差分 load-bearing（唯一改动=中文 README 链接目标）", bool(f4) and base_findings == [])

print("=== S5: P1 一侧文件为空（英文免责声明空）-> 必红 ===")
f5 = run(zh, "", rz, ren)
check("S5 英文免责声明设为空 -> 必含 P1 缺失/为空发现",
      any("为空" in w or "缺失" in w for _t, w in f5), "findings=%s" % (f5,))
check("S5-vs-S1 差分 load-bearing（唯一改动=英文免责声明内容置空）", bool(f5) and base_findings == [])

print("=== S6: 真实仓库 main() 自举返回 0（CI 入口）===")
rc = G.main([])
check("S6 main([]) 对真实仓库返回 0（全绿）", rc == 0, "rc=%s" % rc)

print("\n%s" % ("DISCLAIMER-GATE-TEST: ALL GREEN" if not FAILURES else "FAILURES: %s" % FAILURES))
sys.exit(1 if FAILURES else 0)
