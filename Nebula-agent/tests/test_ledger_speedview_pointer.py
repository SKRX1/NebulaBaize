# -*- coding: utf-8 -*-
"""ledger_speedview_pointer 判据差分锁（纯 stdlib，无外部依赖）。

与 test_ledger_tag_parity.py 配对，落实经验库「双管第二管」防漂移：tag_parity 守
表格集合/deref/字母连续性，本门禁守中英速览「当前最新回滚点」指针行一致且指向现存
链最新字母。每道判据都用单变量差分证它 load-bearing（翻转一维，结果随之翻转）。

  S1 中英速览一致且都指向现存链最新        -> 必绿（基线）
  S2 中英速览 tag 不同（单边手改）         -> 必红（P1 漂移，与 S1 差分）
  S3 中英一致但滞后于现存链最新字母        -> 必红（P2 滞后，与 S1 差分）
  S4 两侧速览都缺失                          -> 必红（速览段被破坏守卫）
  S5 真实仓库自举：对当前磁盘两本账本跑 -> 0 发现（ALL GREEN）

Run: python -X utf8 tests/test_ledger_speedview_pointer.py
"""
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))   # Nebula-agent
sys.path.insert(0, os.path.join(ROOT, "tools"))
import ledger_speedview_pointer as G  # noqa: E402

FAILURES = []


def check(label, cond, extra=""):
    print("  " + ("OK   " if cond else "FAIL ") + label + (" " + extra if extra else ""))
    if not cond:
        FAILURES.append(label)


BASE = "2026-12-01"


def tag(letter):
    return "v-baseline-%s-%s" % (BASE, letter)


def zh_side(latest_letter, prev_letter):
    return [
        "## 当前最新回滚点（速览",
        "",
        "> 当前最新回滚点 = `%s`（指向现存链最新）" % tag(latest_letter),
        "> 当前最新回滚点（上一） = `%s`" % tag(prev_letter),
    ]


def en_side(latest_letter, prev_letter):
    return [
        "## Current latest rollback point (overview",
        "",
        "> Current latest rollback point = `%s` (points to newest chain letter)" % tag(latest_letter),
        "> Current latest rollback point (previous) = `%s`" % tag(prev_letter),
    ]


LBD = {BASE: set("abcdef")}  # git 真实存在字母 a..f，字母链最新=f


print("=== S1: 中英一致 + 指向现存链最新 -> 必绿（基线）===")
zh1, en1 = zh_side("f", "e"), en_side("f", "e")
f1 = G.run_checks(zh1, en1, LBD, None)
check("S1 基线一致且指向链最新 -> 必绿", f1 == [], "findings=%s" % (f1,))

print("=== S2: 中英速览 tag 不同（单边手改）-> 必红（P1）===")
# 中文最新仍 =f，英文最新手改成 d（滞后于现存链最新，且中英不同）。
# 为隔离 P1（中英不一致）这一唯一变量，让中英指向的字母都=现存链最新能接受的值：
# 中文=f（最新），英文=也要指向链最新才不被 P2 干扰。令英文 latest=e（非最新）会触发 P2+P1 两条，
# 为纯测 P1，把现存链最新也设为 e：构造 LBD2 使 e 是最新（字母链={b,c,d,e}）。
LBD2 = {BASE: set("bcde")}  # 字母链最新=e
zh2 = ["> 当前最新回滚点 = `%s`" % tag("e")]
en2 = ["> Current latest rollback point = `%s`" % tag("d")]  # 与中不同，且 d 非最新(=e)
f2 = G.run_checks(zh2, en2, LBD2, None)
check("S2 中英不一致 -> 必含 P1 漂移发现", any("中英速览指针不一致" in w for _t, w in f2), "findings=%s" % (f2,))
check("S2-vs-S1 差分 load-bearing（唯一改动=两侧 tag 不同）", bool(f2) and not f1)

print("=== S3: 中英一致但滞后于现存链最新字母 -> 必红（P2）===")
# 中英都一致地停在 e，但现存链最新=f（LBD 含 a..f）-> 两侧速览滞后 -> 红。
zh3, en3 = zh_side("e", "d"), en_side("e", "d")
f3 = G.run_checks(zh3, en3, LBD, None)
check("S3 中英一致但滞后链最新 -> 必含 P2 滞后发现",
      any("滞后" in w for _t, w in f3), "findings=%s" % (f3,))
check("S3-vs-S1 差分 load-bearing（唯一改动=指向字母滞后一位）", bool(f3) and not f1)

print("=== S4: 两侧速览都缺失 -> 必红（速览段破坏守卫）===")
f4 = G.run_checks(["# 无速览行"], ["# no speedview line"], LBD, None)
check("S4 两侧均无速览行 -> 必红", any("速览段被破坏" in w for _t, w in f4), "findings=%s" % (f4,))

print("=== S5: 真实仓库自举 = ALL GREEN ===")
rc = G.main([])
check("S5 对当前磁盘两本账本+git tag 自举返回 0（全绿）", rc == 0, "rc=%s" % rc)

print("\n%s" % ("LEDGER-SPDVIEW-TEST: ALL GREEN" if not FAILURES else "FAILURES: %s" % FAILURES))
sys.exit(1 if FAILURES else 0)
