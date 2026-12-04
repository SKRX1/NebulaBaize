"""Shell MCP server: run commands, with a deny list (pure std lib)."""
from __future__ import annotations

import os
import re
import subprocess
import sys
import tempfile
import threading
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "runtime"))  # config_loader.find_git
from _mcp_base import McpServerBase, smart_decode

DENY = ["rm -rf", "del /s /q", "rmdir /s", "shutil.rmtree", ":(){ :|:& };:"]

# Real absolute path (drive letter / UNC / POSIX root) -- a bare leaf name is not one.
_ABS_RE = re.compile(r"^(?:[a-zA-Z]:[\\/]|[\\/]{2}|/)")

# Default cap for a single command. 30s is the fast-fail default: ordinary commands
# finish in <5s and a hung one must not stall the whole agent. Long-but-legitimate tasks
# (model calls, builds, installs) can raise it per call through the `timeout` argument,
# up to _MAX_TIMEOUT. Keep _MAX_TIMEOUT below the executor's mcp.timeout_s in
# config/mcp_servers.json, otherwise the transport gives up before this server answers.
_TIMEOUT = 30


def _env_int(name, default, lo, hi):
    """Read an integer from the environment, clamped to [lo, hi], falling back to
    `default` on missing/blank/non-numeric. Lets an operator raise a ceiling
    (e.g. the per-call timeout cap) without editing code."""
    try:
        v = int(os.environ.get(name, "").strip())
    except (TypeError, ValueError):
        return default
    return max(lo, min(v, hi))


# _MAX_TIMEOUT is NOT a baked literal: it reads STRATA_SHELL_MAX_TIMEOUT (seconds) so
# an operator can lift the ceiling for genuinely slow suites (full regression, bundle,
# model warm-up) without editing code -- default 300, clamped to [30, 3600] so a
# mistyped env cannot make it absurd. It MUST stay strictly below the executor's
# mcp.timeout_s in config/mcp_servers.json (currently 330): if the ceiling meets or
# exceeds the transport timeout, the gateway drops the call first and this server never
# reports its own timeout. Raise BOTH together leaving a margin, then reload the shell
# subprocess to apply.
_MAX_TIMEOUT = _env_int("STRATA_SHELL_MAX_TIMEOUT", 300, 30, 3600)
# Raised 800KB -> 2MB (2026-10-26): daily outputs almost never reach 2MB, so truncation
# -- and with it the multi-byte-boundary mojibake -- basically never fires now. The
# _trim_incomplete_utf8_tail guard below covers the rare case it does.
_MAX_OUTPUT_BYTES = 2_000_000


def _trim_incomplete_utf8_tail(data: bytes) -> bytes:
    """Drop a trailing INCOMPLETE UTF-8 multi-byte sequence so the decoder always sees
    whole characters.

    This runs ONLY on a truncated capture (see the truncation path in call_tool). A
    truncation can land mid-character; if the surviving bytes happen to also be valid
    GBK, smart_decode's GBK fallback would win and return a whole-segment mojibake
    (the 2026-10-26 finding: "星云智能体" truncated by 1 byte -> "鏄熶簯鏅鸿兘浣"). Trimming
    the dangling lead+continutions back to the last whole character keeps smart_decode
    on its UTF-8-first path. Complete sequences -- and whole non-UTF8 (GBK) captures --
    are returned untouched.

    Expected length by UTF-8 lead byte:
        0xC0-0xDF -> 2, 0xE0-0xEF -> 3, 0xF0-0xF7 -> 4 (RFC 3629).
    """
    if not data:
        return data
    n = len(data)
    i = n - 1
    while i >= 0 and (data[i] & 0xC0) == 0x80:   # walk back over continuation bytes
        i -= 1
    if i < 0:
        return data                              # all continuation -- pass through
    lead = data[i]
    if lead < 0x80:
        return data                              # plain ASCII -- always complete
    expected = (2 if lead < 0xE0 else            # 110xxxxx -> 2-byte
                3 if lead < 0xF0 else            # 1110xxxx -> 3-byte
                4)                               # 11110xxx -> 4-byte
    if (n - i) >= expected:
        return data                              # last char is whole -- nothing to trim
    return data[:i]                              # trim the incomplete trailing char


def _denied(cmd: str) -> bool:
    low = cmd.lower()
    return any(d in low for d in DENY)


# --- self-suicide guard (2026-11): kill-class commands whose target PID sits in OUR
# OWN ancestry must run DETACHED, never synchronously here -- killing the host tree
# severs the very stream that reports the result (the "wrote half then channel died"
# root cause). CIM walk proven on this machine (Toolhelp32 snapshot lists empty here,
# do NOT use it). Only a kill command WITH a parseable target PID pays the CIM cost.
_KILL_ACTION_RE = re.compile(
    r"taskkill\b.*?/pid\s+(\d+)"
    r"|stop-process\b.*?-id\s+(\d+)"
    r"|os\.kill\(\s*(\d+)"
    r"|\bkill\s+(\d+)\b", re.IGNORECASE)


def _kill_target_pids(cmd: str) -> set:
    """PIDs a kill-style command would terminate (empty -> guard pays no CIM cost)."""
    pids = set()
    for m in _KILL_ACTION_RE.finditer(cmd):
        for g in m.groups():
            if g and g.isdigit():
                pids.add(int(g))
    return pids


def _my_ancestry() -> set:
    """CIM parent-chain walk from THIS process up to the root (set of ints).
    Proven working on this machine; same mechanism as tools/_restart_8099.ps1.
    Called ONLY when a kill command names a target PID, so the CIM cost is rare."""
    ps = ('$cur=[System.Diagnostics.Process]::GetCurrentProcess().Id;$chain=@($cur);'
          'while($p=(Get-CimInstance Win32_Process -Filter "ProcessId=$cur" '
          '-EA SilentlyContinue)){$cur=$p.ParentProcessId;'
          'if(-not $cur -or $chain -contains $cur){break};$chain+=$cur};'
          'Write-Output ($chain -join \',\')')
    try:
        r = subprocess.run(['powershell', '-NoProfile', '-Command', ps],
                             capture_output=True, text=True, timeout=8,
                             stdin=subprocess.DEVNULL)
    except Exception:
        return set()
    line = (r.stdout or "").strip().splitlines()[-1] if (r.stdout or "").strip() else ""
    out = set()
    for tok in line.replace(",", " ").split():
        if tok.isdigit():
            out.add(int(tok))
    return out


def _self_suicide_guard(cmd: str):
    """Return a refusal note if this kill command targets a PID in OUR ancestry
    (would sever our own reporting stream); else None (run normally).
    Kill unrelated PIDs and kill my own spawned descendants -> None (allowed)."""
    targets = _kill_target_pids(cmd)
    if not targets:
        return None
    anc = _my_ancestry()
    hit = targets & anc
    if not hit:
        return None
    return ("error: SELF-SUICIDE GUARD -- this kill targets PID(s) "
            + str(sorted(hit)) + " which are in THIS shell process's ancestry. "
            "Running it synchronously here kills the tree that reports the result, "
            "so the turn dies mid-answer. Run it DETACHED instead (Start-Process "
            "Bypass, e.g. tools/_restart_8099.ps1) and read its on-disk report in a "
            "separate call.")

def _unbalanced_quotes(cmd: str) -> bool:
    """True when double quotes are an odd count -> the shell would enter a continuation
    / hang waiting for the close quote. The classic trigger is a trailing backslash
    just before a closing quote (\") which escapes it. We run such commands anyway
    (the new stdin=DEVNULL makes them self-resolve), but flag them for the model."""
    return cmd.count('"') % 2 == 1


def _looks_background(cmd: str) -> bool:
    """True when the command launches a detached child (`start /b` / `start ""`).

    Such a child outlives this call, so its output can never come back through the
    capture. The result must point the caller at the log file instead of letting the
    model wait on it (the old `start /b ... & ping ... & type log` loop).
    """
    low = cmd.lower()
    if "start " not in low:
        return False
    return "/b" in low or 'start ""' in low


def _timeout_note(cmd: str, tmo: int) -> str:
    note = f"error: command timed out after {tmo}s and was killed."
    if _looks_background(cmd):
        note += (" Background child detected (`start /b`): it keeps running after this "
                 "call returns and its output is not captured here. Do NOT wait on it "
                 "with `ping`/sleep loops -- redirect it to a log file and read that "
                 "file in a separate call, or run the work in the foreground.")
    else:
        nxt = min(max(tmo * 4, 60), _MAX_TIMEOUT)
        note += (f" If the task legitimately needs longer, re-run ONCE with timeout={nxt}. "
                 "Do not retry the same command repeatedly.")
    if _unbalanced_quotes(cmd):
        note += (" (unbalanced double quotes: a trailing backslash before a \" escapes it "
                 "-- drop the trailing backslash on the path)")
    return note


def _kill_tree(pid: int) -> None:
    """Kill a process and its whole tree (Windows). Popen.kill() only kills the direct
    child, so a `start /b` grandchild (e.g. a long-running model-call script) would keep
    running forever after we report the shell command as "timed out" -- a silent leak
    that also holds file/port handles. taskkill /T reaps the entire subtree."""
    try:
        subprocess.run(["taskkill", "/F", "/T", "/PID", str(pid)],
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=10)
    except Exception:
        try:
            os.kill(pid, 9)
        except Exception:
            pass


def _workspace_cwd() -> str | None:
    """Run commands inside the user's CURRENT workspace.

    The host moves the active workspace to the end of the record file on every request, so
    the LAST absolute entry is the one the user is in now. The web UI's folder picker can
    only reveal a leaf name, so only *absolute* entries count. Without a workspace we return
    None and the command inherits the server's own cwd, exactly as before.

    This used to require *exactly one* recorded root, which never held after the user had
    opened a second workspace (the file is an append-only union that is never pruned) --
    so every `shell_exec` ran in the agent's install dir while the model believed it was in
    the project folder (2026-10-20: `CWD=E:\\WorkBuddy\\星云智能体\\strata-agent`).
    """
    af = os.environ.get("FS_ALLOW_FILE")
    if not af:
        return None
    roots = []
    try:
        with open(af, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if line and _ABS_RE.match(line):
                    roots.append(line)
    except OSError:
        return None
    for r in reversed(roots):                      # newest first
        if os.path.isdir(r):
            return r
    return None


def _detect_git_cmd_dir() -> str:
    """Windows: resolve a directory containing a usable git.exe, so the subprocesses this
    server spawns (gate scripts that shell out to `git`) can find git even when the
    daemon's PATH lacks it -- the root cause of the orphan-chain/skillhub PATH-type false
    red. Delegates discovery to the shared config_loader.find_git() (PATH lookup + the
    Git-for-Windows install registry, read not hardcoded), then returns that git.exe's
    containing directory -- on Windows that is the Git install\\cmd dir, which is what
    gets injected into a child PATH so `git` resolves. Returns "" when not resolvable
    (git nowhere found, or config_loader import failed; non-Windows with no git).
    """
    try:
        from config_loader import find_git as _find_git
    except ImportError:
        return ""   # config_loader not importable (no runtime/ on path): leave PATH untouched
    git = _find_git()
    if not git:
        return ""   # nothing found: leave PATH untouched (no-op), never crash
    d = os.path.dirname(git)
    return d if os.path.isdir(d) else ""


_GIT_CMD_DIR = _detect_git_cmd_dir()


def _child_env() -> dict:
    """The env for the command we run: force UTF-8 output from anything Python-based.

    Without this a nested `python -c "print('中文')"` writes GBK into the pipe, and a
    cmd.exe built-in writes the OEM codec; `smart_decode` copes with both, but pinning
    UTF-8 makes the whole chain agree on one encoding instead of guessing per command.
    """
    env = os.environ.copy()
    env["PYTHONUTF8"] = "1"
    env["PYTHONIOENCODING"] = "utf-8"
    if _GIT_CMD_DIR:
        p = env.get("PATH", "")
        parts = p.split(os.pathsep) if p else []
        if _GIT_CMD_DIR not in parts:
            env["PATH"] = (_GIT_CMD_DIR + os.pathsep + p) if p else _GIT_CMD_DIR
    return env


class ShellServer(McpServerBase):
    name = "shell"
    tools = [
        {"name": "exec",
         "description": (
             "运行一条 shell 命令并返回 stdout/stderr。命令在 `timeout` 秒后被杀死"
             f"（默认 {_TIMEOUT}，最大 {_MAX_TIMEOUT}）；对于耗时较长的任务"
             "（模型调用、构建、安装）请传入更大的 timeout，"
             "而不是后台运行后 `ping`/sleep 等待，那样永远拿不到可用输出。"),
         "inputSchema": {"type": "object",
                         "properties": {
                             "command": {"type": "string"},
                             "timeout": {"type": "integer",
                                         "description": f"seconds, 1-{_MAX_TIMEOUT}, "
                                                        f"default {_TIMEOUT}"},
                         },
                         "required": ["command"]}},
    ]

    def call_tool(self, name, args):
        if name != "exec":
            raise Exception(f"unknown tool: {name}")
        cmd = args.get("command", "")
        if _denied(cmd):
            return f"error: command blocked by sandbox deny list: {cmd}"

        # Self-suicide guard (2026-11): refuse a synchronous kill of our own ancestry.
        _guard = _self_suicide_guard(cmd)
        if _guard:
            return _guard

        # Per-call timeout: default _TIMEOUT, clamped to [1, _MAX_TIMEOUT]. Without this
        # the model had no way to run a legitimately slow task and fell back to
        # `start /b` + `ping` sleep loops, which burned the whole budget and then looped.
        try:
            _req = int(args.get("timeout", _TIMEOUT))
        except (TypeError, ValueError):
            _req = _TIMEOUT
        tmo = max(1, min(_req, _MAX_TIMEOUT))
        # A request ABOVE the ceiling is capped here (it has to be: bounded by the
        # gateway transport timeout), but surface that instead of swallowing it --
        # otherwise the model believes it got its longer budget and retries blindly
        # when the task is cut short. Tell it how to lift the ceiling.
        _clamped_note = "" if _req <= tmo else (
            "\n[warn] requested timeout %ds clamped to ceiling %ds (raise "
            "STRATA_SHELL_MAX_TIMEOUT + mcp.timeout_s together, leaving a margin, "
            "then reload the shell subprocess, to lift it)" % (_req, tmo))

        # Capture into temp FILES, not pipes. With a pipe, a background child started by
        # `start /b` inherits the write handle and keeps it open after the foreground
        # command returns -- `subprocess.run` then waits for an EOF that never comes, so
        # every "start /b ... & ping ... & type log" command burned its full timeout even
        # when the log was already written. A file handle has no EOF to wait on: wait()
        # returns as soon as the direct child exits.
        t0 = time.monotonic()
        try:
            with tempfile.TemporaryFile() as fo, tempfile.TemporaryFile() as fe:
                proc = subprocess.Popen(cmd, stdout=fo, stderr=fe, shell=True,
                                        env=_child_env(), cwd=_workspace_cwd(),
                                        stdin=subprocess.DEVNULL)
                # Stream stdout incrementally so a slow command shows live output in the
                # chat instead of blocking until it finishes. A background pump reads the
                # capture file and emits MCP progress notifications; the gateway forwards
                # them as SSE. The final authoritative result is still read whole below.
                stop = threading.Event()
                emitted = [False]
                pos = [0]

                def pump():
                    while not stop.is_set():
                        try:
                            fo.seek(pos[0])
                            chunk = fo.read()
                        except Exception:
                            chunk = b""
                        if chunk:
                            pos[0] += len(chunk)
                            emitted[0] = True
                            self.emit_progress(smart_decode(chunk))
                        if proc.poll() is not None:
                            if not emitted[0]:   # fast command: final result covers it
                                break
                            try:
                                fo.seek(pos[0])
                                rest = fo.read()
                            except Exception:
                                rest = b""
                            if rest:
                                pos[0] += len(rest)
                                self.emit_progress(smart_decode(rest))
                            break
                        time.sleep(0.3)

                thr = threading.Thread(target=pump, daemon=True)
                thr.start()
                # Poll instead of a single blocking `proc.wait`: it lets us honour a
                # cancellation (Stop button) mid-run and kill the whole process tree
                # immediately, instead of waiting for the timeout to expire.
                rc = None
                while True:
                    if self.cancelled():
                        _kill_tree(proc.pid)        # reaps start /b grandchildren too
                        stop.set()
                        thr.join(timeout=2)
                        return f"error: command cancelled by user: {cmd}"
                    try:
                        rc = proc.wait(timeout=0.1)
                        break
                    except subprocess.TimeoutExpired:
                        if time.monotonic() - t0 > tmo:
                            _kill_tree(proc.pid)    # reaps start /b grandchildren too
                            stop.set()
                            thr.join(timeout=2)
                            return _timeout_note(cmd, tmo) + _clamped_note
                        continue
                stop.set()
                thr.join(timeout=2)
                fo.seek(0)
                fe.seek(0)
                out_b = fo.read(_MAX_OUTPUT_BYTES + 1)
                err_b = fe.read(_MAX_OUTPUT_BYTES + 1)
                exit_code = rc
        except OSError as e:
            return f"error: could not run command: {e}"
        elapsed = time.monotonic() - t0

        # Decode whole captures normally; only a capture that actually got truncated is
        # trimmed to a clean UTF-8 boundary first. A whole capture is decoded as-is so a
        # genuine GBK (cmd.exe built-in) stream is never mangled -- trim only ever sees a
        # truncated UTF-8 stream (the only thing that can land mid-character).
        trunc = ""
        if len(out_b) > _MAX_OUTPUT_BYTES:
            text = smart_decode(_trim_incomplete_utf8_tail(out_b[:_MAX_OUTPUT_BYTES]))
            trunc += f"\n…[stdout truncated to {_MAX_OUTPUT_BYTES} bytes]"
        else:
            text = smart_decode(out_b)
        if len(err_b) > _MAX_OUTPUT_BYTES:
            err = smart_decode(_trim_incomplete_utf8_tail(err_b[:_MAX_OUTPUT_BYTES]))
            trunc += f"\n…[stderr truncated to {_MAX_OUTPUT_BYTES} bytes]"
        else:
            err = smart_decode(err_b)
        result = text + trunc + (("\n[stderr]\n" + err) if err.strip() else "")
        if exit_code != 0:
            result += f"\n[exit {exit_code}]"
        result += f"\n[elapsed {elapsed:.1f}s]"
        result += _clamped_note
        if _unbalanced_quotes(cmd):
            result += ("\n[warn] unbalanced double quotes in the command "
                       "(a trailing backslash escapes the closing quote)")
        if _looks_background(cmd):
            result += ("\n[warn] this command started a background child (`start /b`). "
                       "Its output is not captured here -- read the redirected log file "
                       "in a separate call instead of waiting on it.")
        return result


def main() -> int:
    """入口：源码版由 __main__ 调它；闭源产物里由 `gateway --server <name>` 调它。

    闭源版把 servers/*.py 编成 <name>.pyd（Nuitka --mode=module），扩展模块里
    `__name__` 是模块名而非 "__main__"，故必须由编译后的 gateway 显式调用本函数。
    """
    return ShellServer().run()


if __name__ == "__main__":
    sys.exit(main())
