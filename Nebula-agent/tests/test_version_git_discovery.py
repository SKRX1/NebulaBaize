"""test_version_git_discovery.py — 锁 /api/version 的 git 发现器：PATH 缺 Git 段时仍经
注册表（GitForWindows InstallPath）兜底找到真实 git.exe。

锁生产源码原文（test_code_hygiene 同类 grab-source）：抓 http_server.py 里那段
"shutil.which 失败 → 注册表兜底" 块（git = shutil.which("git") 起、至下一行
`if git:` 之前），注入 which 恒返 None 的假 shutil 后 exec，断言 git 仍解析到磁盘上
真实存在的可执行文件。

DECOY：剥掉整段兜底（只留 which 行）→ git 必须停在 None，证兜底 load-bearing
（本机 git 在 E:、ProgramFiles 指 C:，故硬编码安装根/仅靠 PATH 都会 miss，只有注册表能拿）。

本机实测：git 在 E:\\Program Files\\Git，注册表 HKLM\\Software\\GitForWindows InstallPath
= E:\\Program Files\\Git（见会话）。若 CI/无 Git 安装环境跑此锁，则 which 即便 None、
注册表也无键 → 兜底返回 None，此时跳过 exec 断言（skipif 见下）。"""
import os, re, shutil, textwrap, importlib.util, glob

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)  # Nebula-agent/
SRC = os.path.join(ROOT, "runtime", "http_server.py")

START = '            git = shutil.which("git")\n'
END = '\n            if git:\n'  # 外层 if git:（带换行精确锚，避开块内 24 空格缩进的 if git:）


def _grab_block():
    src = open(SRC, "rb").read().decode("utf-8", "replace").replace("\r\n", "\n")
    i = src.index(START)
    j = src.index(END, i)
    return src[i:j + 1]  # 含 START 行到外层 break 末尾（j 落在 END 的前导换行处，+1 保留它）


def test_source_has_registry_fallback():
    blk = _grab_block()
    assert 'git = shutil.which("git")' in blk
    assert "if git is None:" in blk
    assert "GitForWindows" in blk and "InstallPath" in blk


def test_discovery_finds_real_git_when_path_empty():
    # 环境前置：本机确有 git（否则整段无意义，跳过）
    real = shutil.which("git")
    reg_git = _registry_git()
    if not real and not reg_git:
        import pytest; pytest.skip("no git install on this machine")

    blk = _grab_block()
    body = textwrap.dedent(blk)

    class _FakeShutil:
        def which(self, _cmd):  # 模拟 detached worker：PATH 里没有 git
            return None

    ns = {"shutil": _FakeShutil(), "os": os}
    exec(body, ns)  # 块内部 import winreg 走真实环境
    got = ns.get("git")
    assert got, "discovery returned no git even though a real install exists"
    assert os.path.isfile(got), "discovered path is not an executable: %r" % got


def test_decoy_strip_fallback_leaves_git_none():
    # 仅当本机确有 git 时 DECOY 才有意义
    if not (shutil.which("git") or _registry_git()):
        import pytest; pytest.skip("no git install")
    blk = _grab_block()
    # 把 "if git is None:" 起到块尾整段删掉，只留 which 行
    stripped = blk.split("if git is None:")[0]
    assert 'git = shutil.which("git")' in stripped
    assert "if git is None:" not in stripped
    body = textwrap.dedent(stripped)

    class _FakeShutil:
        def which(self, _cmd): return None

    ns = {"shutil": _FakeShutil(), "os": os}
    exec(body, ns)
    assert ns.get("git") is None  # 无兜底 → 停在 None（证明兜底是唯一可达路径）


def _registry_git():
    try:
        import winreg
    except ImportError:
        return None
    for hive in (winreg.HKEY_LOCAL_MACHINE, winreg.HKEY_CURRENT_USER):
        try:
            with winreg.OpenKey(hive, r"Software\GitForWindows") as k:
                ip, _ = winreg.QueryValueEx(k, "InstallPath")
        except OSError:
            continue
        for sub in (os.path.join("cmd", "git.exe"), os.path.join("bin", "git.exe")):
            cand = os.path.join(ip, sub)
            if os.path.isfile(cand):
                return cand
    return None
