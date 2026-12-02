# -*- coding: utf-8 -*-
"""ledger_speedview_pointer.py —— 账本「速览指针行」一致性门禁，拦截中英速览漂移。

与 ledger_tag_parity.py（守「已登记日内连续 + deref 全符 + 中英表格集合一致」）互补：
本脚本专锁账本顶部的「当前最新回滚点」速览指针行（经验库「双管第二管」防漂移）：

  判据 P1 中英一致：中文「当前最新回滚点 = <tag>」行与英文「Current latest rollback
        point = <tag>」行解析出的 tag 必须完全相同（防单边手改速览造成漂移）。
  判据 P2 指向现存链最新：速览 latest 指针必须 == 现存 git 该日 tag 字母链的最新字母。
        若账本已把某日登记进表（即该日在 letters_by_date 中非空），速览 latest 必须等于
        该日字母链排序后的最大字母（同业务日按字母 a-z 序，最大即最新）。

判据刻意只针对「速览指针行」这一对（中英各一），不重复 tag_parity 已锁的表格集合；
二者分工=表格集合归 tag_parity，速览指针归本脚本，合起来才是经验库要求的双管。

退出码：0 = 全绿；1 = 至少一处漂移。CI/回归据此红/绿。
"""
import os
import re
import sys
import subprocess

# 速览最新指针行（中英），须以引用符 > 开头，捕获其中的 baseline tag
LATEST_RE = re.compile(
    r"^>\s*(?:当前最新回滚点|Current latest rollback point)\s*=\s*`?(v-baseline-\d{4}-\d{2}-\d{2}-[a-z]{1,3})`?",
    re.I)
LETTER_RE = re.compile(r"^[a-z]{1,3}$")


def parse_speedview_latest(lines):
    """从单本账本文本行解析「速览最新回滚点」行的 tag（只认非『上一/previous』那条）。

    返回 tag 字符串；找不到返回 None。
    """
    latest = None
    for line in lines:
        # 跳过「上一/previous」降级行——它们是上一代，不是当前指针
        s = line
        low = s.lower()
        if "上一" in s or "(previous)" in low or "(上一)" in s:
            continue
        m = LATEST_RE.match(s)
        if m:
            latest = m.group(1)
            break
    return latest


def parse_latest_from_side(lines):
    """公开名（测试用）：返回该行 tag。"""
    return parse_speedview_latest(lines)


def latest_of_date(letters_by_date, date, suffixes):
    """给定该日 git 现存字母集合，返回 [最小..最大] 即最新字母。字母序最大=最新。"""
    letters = sorted(s for s in suffixes if LETTER_RE.match(s))
    if not letters:
        return None
    return letters[-1]


def run_checks(zh_lines, en_lines, letters_by_date, git_letters):
    """跑两道判据，返回全部发现 [(scope, reason)]。供 main() 与回归测试共同复用。
    letters_by_date: {date: set(该日 git 真实存在的字母后缀)}（与 tag_parity 同构）。
    git_letters: 兼容签名保留，未单独使用（速览只需字母集合已含在 letters_by_date）。
    """
    findings = []
    zh_latest = parse_speedview_latest(zh_lines)
    en_latest = parse_speedview_latest(en_lines)

    # P1 中英一致
    if zh_latest is None and en_latest is None:
        findings.append(("SPEEDVIEW", "中英账本均无速览最新行（疑似速览段被破坏）"))
        return findings
    if zh_latest != en_latest:
        findings.append(("SPEEDVIEW",
                         "中英速览指针不一致: 中=%s 英=%s" % (zh_latest, en_latest)))

    # P2 速览 latest 必须 == 现存字母链最新字母（只对账本已登记、即 letters 非空的日子判定）
    # 从任一侧最新 tag 反推它属于哪个日期，核对该日期现存字母链
    for tag, side in ((zh_latest, "中"), (en_latest, "英")):
        if not tag:
            continue
        m = re.match(r"v-baseline-(\d{4}-\d{2}-\d{2})-([a-z]{1,3})$", tag)
        if not m:
            continue
        date, suffix = m.group(1), m.group(2)
        exist = letters_by_date.get(date, set())
        if not exist:
            continue  # 该日 git 无 tag = 速览指向的是历史/已删，跳过（不误报）
        newest = latest_of_date(letters_by_date, date, exist)
        if newest is not None and newest != suffix:
            findings.append((tag,
                             "%s方速览 latest=%s 但现存 %s 日字母链最新=-%s（指针滞后/漂移）"
                             % (side, tag, date, newest)))
    return findings


def git_letters_by_date(root):
    """git 真实存在的 baseline tag，按日期聚成 {date: set(字母后缀)}。"""
    result = {}
    for tag in _git(["tag", "-l", "v-baseline-*"], root).splitlines():
        m = re.match(r"v-baseline-(\d{4}-\d{2}-\d{2})-([a-z]+)$", tag)
        if m:
            result.setdefault(m.group(1), set()).add(m.group(2))
    return result


def _git(args, root):
    try:
        r = subprocess.run(["git", "-C", root] + args, capture_output=True, text=True, encoding="utf-8")
        return (r.stdout or "").strip()
    except (OSError, ValueError):
        return ""


def load_lines(path):
    if not os.path.isfile(path):
        return []
    with open(path, "rb") as fh:
        raw = fh.read()
    return raw.decode("utf-8", errors="replace").splitlines()


def main(argv=None):
    here = os.path.dirname(os.path.abspath(__file__))
    root = _git(["rev-parse", "--show-toplevel"], os.path.dirname(here)) or os.path.dirname(os.path.dirname(here))
    zh = load_lines(os.path.join(root, "Nebula-agent", "docs", "baseline-tag-archive.md"))
    en = load_lines(os.path.join(root, "Nebula-agent", "docs", "baseline-tag-archive.en.md"))
    if not zh and not en:
        print("LEDGER-SPDVIEW: RED — 找不到中英账本（路径异常）")
        return 1
    letters = git_letters_by_date(root)
    findings = run_checks(zh, en, letters, None)
    if findings:
        print("LEDGER-SPDVIEW: RED — 发现 %d 处速览指针漂移:" % len(findings))
        for t, why in findings:
            print("  [%s] %s" % (t, why))
        return 1
    print("LEDGER-SPDVIEW: ALL GREEN（中英速览指针一致且指向现存链最新字母）")
    return 0


if __name__ == "__main__":
    sys.exit(main())
