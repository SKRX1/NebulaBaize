"""test_version_git_discovery.py — 锁共享 git 发现器 config_loader.find_git()。

背景：/api/version 的 commit/tag 需要 shell out 到 git；detached gateway worker 继承的
PATH 不含 Git-for-Windows 段（本机 git 在 E:\\Program Files\\Git，ProgramFiles 指 C:），
plain shutil.which("git") 静默返 None。find_git() 在 which 失败后回退读注册表
Software\\GitForWindows InstallPath（读而非硬编码盘符），让任意需要 git 的后端路径复用。

本锁（纯 stdlib + 子进程，确定性）：
  A1  config_loader.py 源码含 def find_git + shutil.which + GitForWindows + InstallPath。
  A2  http_server.py 已改用共享 helper（导入 find_git、调用 _find_git()），且旧的
      内联块（literal git = shutil.which("git")）已移除——防有人重新内联复制。
  A3  在"剔除含 git 段 PATH"的子进程里 find_git() 仍解析到真实存在的 git.exe
      （同子进程内 plain which 已为 None）：注册表兜底 load-bearing。
DECOY  同环境 plain shutil.which("git") 必为 None（若该机 git 仅靠 profile 注入 PATH）；
      若剥离后 which 仍命中（git 总在 PATH），则本机场景不适用 → 跳过 A3/DECOY 不误红。

本机实测：git 在 E:\\Program Files\\Git，HKLM\\Software\\GitForWindows InstallPath 命中。"""
import os, sys, subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)            # Nebula-agent/
RUNTIME = os.path.join(ROOT, "runtime")
CFG = os.path.join(RUNTIME, "config_loader.py")
HTTP = os.path.join(RUNTIME, "http_server.py")


def _read(p):
    return open(p, "rb").read().decode("utf-8", "replace").replace("\r\n", "\n")


def test_source_has_find_git():
    t = _read(CFG)
    assert "def find_git(" in t
    assert 'shutil.which("git")' in t
    assert "GitForWindows" in t and "InstallPath" in t
    # import shutil 在场（find_git 依赖它）
    assert "import shutil" in t


def test_http_uses_shared_helper_not_inline():
    h = _read(HTTP)
    assert "find_git as _find_git" in h          # 从共享模块导入
    assert "git = _find_git()" in h              # 调用共享 helper
    assert 'git = shutil.which("git")' not in h  # 旧内联块已移除（防重新内联复制）


def _strip_git_from_path(path):
    return os.pathsep.join(
        x for x in path.split(os.pathsep) if "git" not in x.lower()
    )


def test_find_git_finds_real_git_under_clean_path():
    # 在子进程里复现 detached worker：从 PATH 剔除所有含 git 的段，再调 find_git()。
    code = (
        "import os,sys,shutil;"
        "os.environ['PATH']=os.pathsep.join(x for x in os.environ['PATH'].split(os.pathsep) "
        "if 'git' not in x.lower());"
        "os.environ['Path']=os.environ['PATH'];"
        "w=shutil.which('git');"
        "sys.path.insert(0, r%(rt)s);"
        "import config_loader as c;"
        "g=c.find_git();"
        "import builtins as b; "
        "b.print('|'.join([str(w), str(g), str(bool(g) and __import__('os').path.isfile(g))]))"
        % {"rt": repr(RUNTIME)}
    )
    r = subprocess.run([sys.executable, "-c", code], capture_output=True, text=True)
    if r.returncode != 0:
        raise AssertionError("subprocess failed: %s" % (r.stderr or ""))
    w_str, g_str, isfile = (r.stdout or "").strip().split("|")
    # 若剥离 PATH 后 plain which 仍命中 → 本机 git 总在 PATH，场景不适用，跳过
    if w_str != "None":
        import pytest
        pytest.skip("git still on PATH after strip; registry-fallback case N/A here")
    # 走到这里：plain which = None（worker 真实处境）
    if g_str == "None":
        import pytest
        pytest.skip("no git install reachable by registry either")
    assert isfile == "True", "find_git returned a non-existent path: %r" % g_str
    # DECOY：同环境 plain which 必为 None，find_git 却拿到真实文件 —— 兜底 load-bearing
    assert w_str == "None" and isfile == "True"


def test_serve_version_uses_shared_helper_not_inline():
    # 第三个真实复用点：serve/server.py 的 /api/version 也曾各自内联 shutil.which("git")（无
    # 注册表兜底，detached worker 干净 PATH 下静默 miss）。本轮收敛到共享 find_git()：必须
    # 从 config_loader 导入并调用 _find_git()，且补了 runtime/ 的 sys.path 接入口（它原只接
    # ROOT 与 ROOT/tools）。这锁住"已收敛"这一事实，防有人重新内联复制。
    s = _read(os.path.join(ROOT, "serve", "server.py"))
    assert "from config_loader import find_git as _find_git" in s
    assert "git = _find_git()" in s
    assert 'sys.path.insert(0, str(ROOT / "runtime"))' in s
    # DECOY：主路径不再是裸 which —— shutil.which("git") 只允许作为 ImportError 兜底出现，
    # 不得作为 /api/version 主赋值（"git = shutil.which" 应仅 1 次，即在 except 里）。
    assert s.count('git = shutil.which("git")') <= 1
