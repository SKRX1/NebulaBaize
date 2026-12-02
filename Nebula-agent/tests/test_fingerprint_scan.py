# -*- coding: utf-8 -*-
# 星云白泽 (Nebula Baize) — original application layer. (c) 2026 时空象容 (Shikong Xiangrong)
# SPDX-License-Identifier: AGPL-3.0-only
# AGPL-3.0 public track + commercial dual-license from the copyright holder.
# 本测试是原创应用层文件，磁盘上同时含 SPDX 头 + 指纹常量成对（守 item3 约定，故被
# fingerprint_scan 自身扫盘时算「成对」不误判为孤儿）。
NB_APPLAYER_FINGERPRINT = "NB-APPLAYER-2026-FS01"   # 磁盘连续字面量；不参与逻辑，仅举证锚
"""test_fingerprint_scan.py —— fingerprint_scan 判据差分锁（纯 stdlib）。

把「应用层模块须 SPDX↔NB-APPLAYER 指纹成对」这道判据锁成 load-bearing：
  S1 配对正常（同一文件同时在 a/b）-> 无 issue。
  S2 单变量差分：把文件从 b 移除（它仍含 SPDX）-> 出现「意外孤儿」issue。
     （证明「成对判定」在起作用：去掉它孤儿就失明。这是 load-bearing。）
  S3 许可证本体（LICENSE 基名）在 a、不在 b -> 走白名单豁免，不算 issue。
  S4 反向差分：b 有、a 无 -> 报「有指纹无 SPDX（不成对）」issue。
  S5 真实仓库自举：main() 跑真实工作区必 rc=0（测试被 git 跟踪后真跑；pre-commit 时 SKIP）。
  S6 本测试文件自举配对：被跟踪时须在 a 且配对 b（自身头部+磁盘连续指纹常量），守 item3。

判据 run_checks 已拆成纯函数（接收已加载集合），与 scan/main 的 IO 解耦——三处复用同一真相源。

Run: python -X utf8 tests/test_fingerprint_scan.py
"""
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))   # Nebula-agent
sys.path.insert(0, os.path.join(ROOT, "tools"))
import fingerprint_scan as FS  # noqa: E402

# 拼接构造用于断言比对（与本文件磁盘上的连续头部/指纹常量互不干扰）。
SPDX = "SPDX-License-Identifier: " + "AGPL-3.0-only"
FP = "NB-APPLAYER-" + "2026-"
assert FS.SPDX_MARK == SPDX
assert FS.FP_MARK == FP

FAILURES = []


def check(label, cond, extra=""):
    print("  " + ("OK   " if cond else "FAIL ") + label + (" " + extra if extra else ""))
    if not cond:
        FAILURES.append(label)


def skipped(label, reason):
    print("  SKIP " + label + (" — " + reason if reason else ""))


print("=== S1: paired module (in both sets) -> no issue ===")
issues, stats = FS.run_checks({"serve/foo.py"}, {"serve/foo.py"})
check("paired file yields no issue", issues == [], "issues=%s" % (issues,))
check("stats reflect one paired module",
      stats["paired"] == 1 and stats["orphan"] == [] and stats["only_fp"] == [],
      "stats=%s" % stats)

print("=== S2: single-variable differential — drop from fingerprint set -> orphan appears ===")
base_issue, _ = FS.run_checks({"serve/foo.py"}, {"serve/foo.py"})
mut_issue, mut_stats = FS.run_checks({"serve/foo.py"}, set())   # 唯一翻转维度：b 移除它
check("differential: removing fingerprint turns it into an orphan issue",
      base_issue == [] and len(mut_issue) >= 1, "base=%s mut=%s" % (base_issue, mut_issue))
check("orphan listed in stats", mut_stats["orphan"] == ["serve/foo.py"],
      "orphan=%s" % mut_stats["orphan"])

print("=== S3: license body (basename LICENSE) is whitelisted, not an orphan ===")
lic_issue, lic_stats = FS.run_checks({"LICENSE"}, set())
check("LICENSE-without-fingerprint is exempt (no issue)", lic_issue == [], "issues=%s" % (lic_issue,))
check("exempt recorded in stats", lic_stats["exempt"] == ["LICENSE"], "exempt=%s" % lic_stats["exempt"])

print("=== S4: reverse differential — fingerprint without SPDX -> issue ===")
r_issue, r_stats = FS.run_checks(set(), {"serve/bar.py"})
check("fingerprint-without-spdx reported", len(r_issue) >= 1, "issues=%s" % (r_issue,))
check("only_fp recorded", r_stats["only_fp"] == ["serve/bar.py"], "only_fp=%s" % r_stats["only_fp"])

print("=== S5: real-repo self-boot is clean (rc=0) — runs once this test is git-tracked ===")
top = FS.git_toplevel(ROOT)
tracked = [p.replace("\\", "/") for p in FS.tracked_files(top)]
me = "Nebula-agent/tests/test_fingerprint_scan.py"
if me in tracked:
    rc = FS.main([])
    check("real repo fingerprint parity self-boot rc=0 (test tracked)", rc == 0, "rc=%s" % rc)
else:
    skipped("real-repo self-boot", "test not yet git-tracked (pre-commit); green post-commit")

print("=== S6: this test file carries paired SPDX+own-fingerprint (item3 dogfood) ===")
if me in tracked:
    # scan 排除的是 fingerprint_scan 自身，不排除测试文件；故测试文件应同时出现在 a 与 b。
    a, b = FS.scan(top, os.path.join(ROOT, "tools", "fingerprint_scan.py"))
    check("test file seen in SPDX set a", me in a, "present=%s" % (me in a,))
    check("test file paired in fingerprint set b", me in b, "present=%s" % (me in b,))
    iss, _ = FS.run_checks({me}, {me})
    check("test file alone yields no orphan/issue", iss == [], "issues=%s" % (iss,))
else:
    skipped("test-file self-pairing", "not yet git-tracked (pre-commit)")

print("\n%s" % ("FINGERPRINT-SCAN-TEST: ALL GREEN" if not FAILURES else "FAILURES: %s" % FAILURES))
sys.exit(1 if FAILURES else 0)
