# -*- coding: utf-8 -*-
# 星云白泽 (Nebula Baize) — original application layer. (c) 2026 时空象容 (Shikong Xiangrong)
# SPDX-License-Identifier: AGPL-3.0-only
# AGPL-3.0 public track + commercial dual-license from the copyright holder.
"""fingerprint_scan.py —— 举证指纹/版权头的【只读】一致性盘点工具（非门禁锁定）。

用途（一键扫描，供日后举证「他用了星云白泽原创代码」时快速核对锚点齐全）：
  * 扫 git 跟踪文件，收集含 SPDX 标识符的文件集合 A、含 NB-APPLAYER- 指纹常量的集合 B；
  * 报告成对情况：B\\A（有指纹无 SPDX）应为空；A\\B（有 SPDX 无指纹）里只有许可证本体
    （LICENSE）属预期豁免，其余算异常孤儿；
  * 这是【文本锚检索/盘点】，不锁定、不接 CI——所以不登记进 run_tests，返回码仅供人工核对。

判据与落点约定（与 tools/secret_scan.py 同族，但语义相反：那个锁凭据、这个数锚点）：
  * 每个应用层原创模块应「顶部 SPDX 版权头 + 一个不参与逻辑的举证指纹常量」成对存在；
  * 许可证本体文件（LICENSE）本就只含 SPDX 字段、不放指纹常量——写进白名单不误报。

纯 stdlib，无外部二进制。读中文路径按 utf-8 失败回退 gbk（镜像解码铁律）。扫描排除自身。
"""
import os
import sys
import subprocess

SPDX_MARK = "SPDX-License-Identifier: AGPL-3.0-only"
FP_MARK = "NB-APPLAYER-2026-"
# 含 SPDX 但合法不含指纹常量的文件（许可证本体）；按仓库相对路径 posix 形式比对。
LICENSE_EXEMPT = {"license"}   # 小写比对


def git_toplevel(start):
    try:
        out = subprocess.run(["git", "-C", start, "rev-parse", "--show-toplevel"],
                             capture_output=True, text=True, encoding="utf-8")
        if out.returncode == 0 and out.stdout.strip():
            return out.stdout.strip().strip('"')
    except (OSError, ValueError):
        pass
    return os.path.dirname(os.path.abspath(start))


def tracked_files(root):
    try:
        out = subprocess.run(["git", "-C", root, "ls-files", "-z"],
                             capture_output=True, text=True, encoding="utf-8")
        if out.returncode != 0:
            return []
        return [p for p in out.stdout.split("\0") if p]
    except (OSError, ValueError):
        return []


def read_text(full):
    """镜像解码：utf-8 失败回退 gbk（铁律：GBK 写出的文件读取侧也要镜像）。"""
    with open(full, "rb") as fh:
        raw = fh.read()
    if b"\0" in raw[:8192]:
        return None   # 二进制跳过
    try:
        return raw.decode("utf-8")
    except UnicodeDecodeError:
        return raw.decode("gbk", errors="replace")


def scan(root, selfpath):
    """返回 (含SPDX集合, 含指纹集合)，均为 posix 相对路径。扫描排除脚本自身。"""
    selfp = os.path.normpath(selfpath).lower()
    a, b = set(), set()
    for rel in tracked_files(root):
        norm = rel.replace("\\", "/")
        if os.path.normpath(os.path.join(root, rel)).lower() == selfp:
            continue   # 排除扫描脚本自身（自污染铁律）
        full = os.path.join(root, rel)
        if not os.path.isfile(full):
            continue
        text = read_text(full)
        if text is None:
            continue
        if SPDX_MARK in text:
            a.add(norm)
        if FP_MARK in text:
            b.add(norm)
    return a, b


def run_checks(a, b):
    """纯判据：输入已扫好的两个集合，返回 (问题列表, 统计dict)。与 main 的 IO 解耦。"""
    only_fp = sorted(b - a)                      # 有指纹无 SPDX：异常
    only_spdx = sorted(a - b)                    # 有SPDX无指纹
    exempt = sorted(p for p in only_spdx if os.path.basename(p).lower() in LICENSE_EXEMPT)
    orphan = sorted(p for p in only_spdx if os.path.basename(p).lower() not in LICENSE_EXEMPT)
    issues = []
    for p in orphan:
        issues.append("有 SPDX 无指纹(意外孤儿): %s" % p)
    for p in only_fp:
        issues.append("有指纹无 SPDX(不成对): %s" % p)
    stats = {"spdx": len(a), "fp": len(b), "paired": len(b),
             "exempt": exempt, "orphan": orphan, "only_fp": only_fp}
    return issues, stats


def main(argv=None):
    argv = list(sys.argv[1:] if argv is None else argv)
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    root = git_toplevel(root)
    if argv:
        root = argv[0]
    a, b = scan(root, os.path.abspath(__file__))
    issues, stats = run_checks(a, b)
    print("FINGERPRINT-SCAN  含SPDX=%d  含指纹=%d  成对=%d" % (
        stats["spdx"], stats["fp"], stats["paired"]))
    print("  许可证豁免(含SPDX无指纹,预期): %s" % (", ".join(stats["exempt"]) or "(无)"))
    print("  意外孤儿(有SPDX无指纹): %s" % (", ".join(stats["orphan"]) or "(无)"))
    print("  有指纹无SPDX(不成对): %s" % (", ".join(stats["only_fp"]) or "(无)"))
    if issues:
        print("FINGERPRINT-SCAN: %d 处需注意（只读盘点，非门禁）:" % len(issues))
        for it in issues:
            print("  - %s" % it)
        return 1
    print("FINGERPRINT-SCAN: OK — 所有应用层模块 SPDX↔指纹成对（LICENSE 属许可证本体豁免）")
    return 0


if __name__ == "__main__":
    sys.exit(main())
