# -*- coding: utf-8 -*-
"""disclaimer_parity.py —— 免责声明中英对称 + README 入口指引门禁（纯 stdlib）。

把「DISCLAIMER 中英两份必须对称、且 README 中英都指向它」这道人工核对固化成机器门禁，
供两处复用同一真相源（镜像 cla_gate.py / secret_scan.py 三件套结构）：

  1) 本地/CI: python -X utf8 tools/disclaimer_parity.py
  2) 回归:    tests/test_disclaimer_parity.py 喂构造数据差分锁每条判据

判据：
  P1 中英两份免责声明都存在且非空（缺一份即红）。
  P2 编号节对称：中英两侧的「## N.」编号集合必须完全相同且非空（少一条即红）。
     —— 防止单边加/删条款造成中英不对等。
  P3 顶栏互链交叉正确：中文档必须含指向 DISCLAIMER.en.md 的链接，英文档必须含
     指向 DISCLAIMER.md 的链接（顶栏语言切换坏掉即红）。
  P4 README 入口指引：README.md 必须链到 DISCLAIMER.md、README.en.md 必须链到
     DISCLAIMER.en.md（「见免责声明」入口断线即红）。

退出码：0 = 全绿；1 = 至少一处不一致。CI 据此红/绿。
"""
import os
import re
import sys

# 编号节：行首 "## <数字>." （中英共用，因为编号是 ASCII）
SECTION_RE = re.compile(r"^##\s+(\d+)\.", re.M)

# 顶栏交叉互链（精确串，语言标签不参与匹配、只锁链接目标）
ZH_LINK_IN_ZH = b"[English](DISCLAIMER.en.md)"   # 中文档里指向英文版
EN_LINK_IN_EN = "[简体中文](DISCLAIMER.md)"        # 英文档里指向中文版

# README 入口指引链接目标
README_ZH_TARGET = "DISCLAIMER.md"
README_EN_TARGET = "DISCLAIMER.en.md"


def section_set(text):
    """文本里所有「## N.」编号，返回排序去重后的集合。"""
    return sorted(set(SECTION_RE.findall(text)))


def run_checks(zh_text, en_text, readme_zh_text, readme_en_text):
    """对已加载的四份文本跑判据，返回全部发现 [(scope, reason)]。
    供 main() 与回归测试共同复用。文本为空串视为缺失/空。"""
    findings = []

    # P1 存在且非空
    if not (zh_text or "").strip():
        findings.append(("DISCLAIMER.md", "缺失或为空（中文免责声明本体）"))
    if not (en_text or "").strip():
        findings.append(("DISCLAIMER.en.md", "缺失或为空（英文免责声明本体）"))

    # P2 编号节对称（两侧都非空且集合相等）
    zs, es = section_set(zh_text or ""), section_set(en_text or "")
    if zs and es:
        if zs != es:
            findings.append(("DISCLAIMER",
                             "中英编号节不对称: 中=%s 英=%s" % (zs, es)))
    elif zh_text.strip() and en_text.strip():
        # 两份都在却任一侧没编号节 = 结构损坏
        findings.append(("DISCLAIMER", "某侧无编号节（中英都应在 ## N. 处对称）"))

    # P3 顶栏交叉互链
    zb = (zh_text or "").encode("utf-8")
    eb = (en_text or "").encode("utf-8")
    if zb and ZH_LINK_IN_ZH not in zb:
        findings.append(("DISCLAIMER.md", "顶栏缺 [English](DISCLAIMER.en.md) 互链"))
    if eb and EN_LINK_IN_EN.encode("utf-8") not in eb:
        findings.append(("DISCLAIMER.en.md", "顶栏缺 [简体中文](DISCLAIMER.md) 互链"))

    # P4 README 入口指引
    if README_ZH_TARGET not in (readme_zh_text or ""):
        findings.append(("README.md", "许可/入口区缺免责声明链接 %s" % README_ZH_TARGET))
    if README_EN_TARGET not in (readme_en_text or ""):
        findings.append(("README.en.md", "License/入口区缺免责声明链接 %s" % README_EN_TARGET))

    return findings


def load_text(path):
    if not os.path.isfile(path):
        return None  # None = 文件不存在（区别空串=存在但空）
    with open(path, "rb") as fh:
        return fh.read().decode("utf-8", errors="replace")


def main(argv=None):
    argv = list(sys.argv[1:] if argv is None else argv)
    here = os.path.dirname(os.path.abspath(__file__))
    root = os.path.dirname(here)              # Nebula-agent
    # DISCLAIMER/README 在仓库根（Nebula-agent 上一级）；用 git 定位仓库根，回退
    # dirname(dirname(here))，与 cla_gate.py 同构。
    try:
        import subprocess
        out = subprocess.run(['git', '-C', root, 'rev-parse', '--show-toplevel'],
                             capture_output=True, text=True, encoding='utf-8')
        if out.returncode == 0 and out.stdout.strip():
            root = out.stdout.strip().strip('"')
        else:
            root = os.path.dirname(root)
    except (OSError, ValueError):
        root = os.path.dirname(root)
    # 文本路径（仓库根级）
    zh = load_text(os.path.join(root, "DISCLAIMER.md"))
    en = load_text(os.path.join(root, "DISCLAIMER.en.md"))
    rz = load_text(os.path.join(root, "README.md"))
    re_ = load_text(os.path.join(root, "README.en.md"))
    if zh is None and en is None:
        print("DISCLAIMER-GATE: RED — 找不到中英免责声明文件")
        return 1
    findings = run_checks(zh or "", en or "", rz or "", re_ or "")
    if findings:
        print("DISCLAIMER-GATE: RED — 发现 %d 处中英免责声明不对称:" % len(findings))
        for t, why in findings:
            print("  [%s] %s" % (t, why))
        return 1
    print("DISCLAIMER-GATE: ALL GREEN（中英免责声明对称、顶栏互链交叉正确、README 中英入口齐备）")
    return 0


if __name__ == "__main__":
    sys.exit(main())
