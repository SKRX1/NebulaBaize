# -*- coding: utf-8 -*-
"""_gwtab_gate.py -- 自杀重启 8099 弹页去重契约的常驻静态门禁（纯 stdlib，不联网）。

背景：run_standalone.bat 的"只在首次启动弹浏览器页"守卫原本用 cmd 进程局部变量
GW_STARTED；看门狗(gw_watchdog)在整链被重建时会重新 spawn 一个全新 cmd，GW_STARTED
复位 → open_when_up.ps1 又弹一个标签，叠加用户原有标签 = 看着"打开了 2 个页面"。
修复(2026-11-29 commit e52f45f)是把守卫改成磁盘哨兵 .gw_opened.flag，三处协同：

  bat  (run_standalone.bat)   守卫行：if not exist "%ROOT%.gw_opened.flag" (  弹页
  ps1  (open_when_up.ps1)     成功开页后 Set-Content 写 .gw_opened.flag
  启动器(星云白泽.bat)        冷启动入口 del .gw_opened.flag（用户主动启动=弹一次）

三处是一个闭环，缺任一即破防（缺 bat 守卫 = 永不弹；缺 ps1 写 = 永不弹；缺启动器
删 = 重启后永不弹）。本门禁锁死这条闭环不被改回 GW_STARTED 旧形态。

每条正向锁都配一个"翻转即红"的变异差分，证明它 load-bearing。判据统一在归一化 LF
副本上判（bat/星云白泽.bat 是 CRLF、open_when_up.ps1 是 LF；needle 以 \n 收尾直判 CRLF
文件会假红，见经验库）。
"""
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))   # Nebula-agent
REPO = os.path.dirname(ROOT)                                          # repo root
FAILS = []


def ck(name, ok, detail=""):
    print("%-5s %s %s" % ("PASS" if ok else "FAIL", name, detail))
    if not ok:
        FAILS.append(name)


def rd(path):
    """读文本并归一化行尾为 LF（镜像 test_install_portable_paths 的镜像解码口径）。"""
    raw = open(path, "rb").read()
    try:
        txt = raw.decode("utf-8")
    except UnicodeDecodeError:
        txt = raw.decode("gbk", "replace")
    return txt.replace("\r\n", "\n")


BAT = os.path.join(ROOT, "run_standalone.bat")
PS1 = os.path.join(os.path.join(ROOT, "tools"), "open_when_up.ps1")
LAUNCHER = os.path.join(REPO, "星云白泽.bat")   # 冷启动一键入口(裸名=中文)

SENTINEL = ".gw_opened.flag"
OLD_GUARD_RE = r'if not defined\s+GW_STARTED'
NEW_GUARD = 'if not exist "%ROOT%' + SENTINEL + '" ('


def bat_has_new_guard(text):
    return NEW_GUARD in text


def bat_has_old_guard(text):
    return bool(re.search(OLD_GUARD_RE, text))


def ps1_writes_flag(text):
    return ("Set-Content" in text) and (SENTINEL in text)


def launcher_clears_flag(text):
    # 冷启动入口删除哨兵：del 行 + 命中 flag 名
    return bool(re.search(r'(?im)^\s*del\s+".*' + re.escape(SENTINEL), text))


def main():
    bat = rd(BAT)
    ps1 = rd(PS1)
    launcher = rd(LAUNCHER)
    rsh      = rd(os.path.join(ROOT, "run_standalone.sh"))          # POSIX 重启循环
    rpy      = rd(os.path.join(os.path.join(ROOT, "tools"), "open_when_up.py"))  # POSIX 弹页脚本
    rlaunch  = rd(os.path.join(REPO, "星云白泽.sh"))                   # POSIX 冷启动入口


    # ── A. bat 守卫是磁盘哨兵，且不再是进程局部 GW_STARTED 判定 ───────────
    ck("A1 run_standalone.bat guard uses the disk sentinel (not exist .gw_opened.flag)",
       bat_has_new_guard(bat))
    ck("A2 run_standalone.bat has NO 'if not defined GW_STARTED' guard (no regression)",
       not bat_has_old_guard(bat))

    # ── B. open_when_up.ps1 真的写该 flag（否则 bat 守卫永不弹） ──────────
    ck("B1 open_when_up.ps1 writes the sentinel after opening the page",
       ps1_writes_flag(ps1))

    # ── C. 冷启动入口删除该 flag（否则重启后永不弹页） ─────────────────────
    ck("C1 星云白泽.bat cold-boot entry deletes the sentinel (pop once on user launch)",
       launcher_clears_flag(launcher))

    # ── D. 变异差分：改回旧形态必须翻红，证明 A1/A2 load-bearing ───────────
    reverted = bat.replace(NEW_GUARD, 'if not defined GW_STARTED (', 1)
    ck("D1 MUTATION: reverting the guard to GW_STARTED turns A1 RED",
       bat_has_new_guard(bat) and not bat_has_new_guard(reverted))
    ck("D2 MUTATION: reverting the guard to GW_STARTED turns A2 RED",
       not bat_has_old_guard(bat) and bat_has_old_guard(reverted))

    # ps1 去掉写 flag 语句 -> B1 红
    ps1_noflag = re.sub(r'(?im)^\s*Set-Content[^\n]*' + re.escape(SENTINEL) + r'[^\n]*\n?', '', ps1)
    ck("D3 MUTATION: dropping the Set-Content write turns B1 RED",
       ps1_writes_flag(ps1) and not ps1_writes_flag(ps1_noflag))

    # 启动器去掉 del 行 -> C1 红
    launcher_noclear = re.sub(r'(?im)^\s*del\s+".*' + re.escape(SENTINEL) + r'[^\n]*\n?', '', launcher)
    ck("D4 MUTATION: dropping the cold-boot del turns C1 RED",
       launcher_clears_flag(launcher) and not launcher_clears_flag(launcher_noclear))

    # ── E. POSIX run_standalone.sh 守卫是磁盘哨兵，不再是 shell 局部 GW_STARTED ───
    import re as _re
    rsh_new = 'if [ ! -e "$ROOT/' + SENTINEL + '" ]; then'
    rsh_old = r'if \[ "\$GW_STARTED" = "0" \]'
    ck("E1 run_standalone.sh guard uses the disk sentinel (POSIX twin of A1)",
       rsh_new in rsh)
    ck("E2 run_standalone.sh has NO shell-local $GW_STARTED guard left (no regression)",
       not _re.search(rsh_old, rsh), "saw local GW_STARTED guard = %s" % bool(_re.search(rsh_old, rsh)))

    # ── F. open_when_up.py 写该 flag（否则 E1 守卫永不弹） ───────────────
    ck("F1 open_when_up.py writes the sentinel after opening the page (POSIX twin of B1)",
       (SENTINEL in rpy) and ("open(os.path.join" in rpy))

    # ── G. 星云白泽.sh 冷启动删 flag，且 rm 必须在 AGENT_DIR 赋值之后（防误删根级） ──
    rm_ok = bool(_re.search(r'(?im)^\s*rm\s+-f\s+".*' + _re.escape(SENTINEL), rlaunch))
    idx_assign = rlaunch.find('AGENT_DIR="$(cd')
    rm_lit = "rm -f \"$AGENT_DIR/" + SENTINEL
    idx_rm = rlaunch.find(rm_lit)
    ck("G1 星云白泽.sh cold-boot entry rm -f the sentinel (POSIX twin of C1)", rm_ok)
    ck("G2 星云白泽.sh rm runs AFTER AGENT_DIR is set (load-bearing: a swap deletes the root flag)",
       idx_assign >= 0 and idx_rm > idx_assign, "assign@%s rm@%s" % (idx_assign, idx_rm))

    # ── H. POSIX 变异差分：改回旧形态必须翻红，证明 E/F/G load-bearing ─────
    rsh_rev = rsh.replace(rsh_new, 'if [ "$GW_STARTED" = "0" ]; then', 1)
    ck("H1 MUTATION: reverting the .sh guard to $GW_STARTED turns E1 RED",
       (rsh_new in rsh) and (rsh_new not in rsh_rev))
    ck("H2 MUTATION: that revert re-introduces the local-var guard and turns E2 RED",
       (not _re.search(rsh_old, rsh)) and bool(_re.search(rsh_old, rsh_rev)))
    rpy_noflag = rpy.replace(SENTINEL, "NOPE", 1)
    ck("H3 MUTATION: stripping the flag write from open_when_up.py turns F1 RED",
       (SENTINEL in rpy) and (SENTINEL not in rpy_noflag))
    swapped = rlaunch.replace(rm_lit, "__RM__", 1)
    swapped = swapped.replace('AGENT_DIR="$(cd', rm_lit, 1)
    swapped = swapped.replace("__RM__", 'AGENT_DIR="$(cd', 1)
    ck("H4 MUTATION: swapping rm before AGENT_DIR assignment turns G2 RED",
       (idx_rm > idx_assign) and (swapped.find(rm_lit) < swapped.find('AGENT_DIR="$(cd')))


    print("\nGWTAB-GATE:", "ALL GREEN" if not FAILS else "RED: " + ", ".join(FAILS))
    sys.exit(0 if not FAILS else 1)


if __name__ == "__main__":
    main()
