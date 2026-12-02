#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""One-click migration export -> a single portable zip.

Double-click 记忆迁移.bat (Windows) / 记忆迁移.command (macOS) /
run 记忆迁移.sh (Linux/macOS) and this script packs everything needed to
recreate THIS NebulaBaize install on another machine into one timestamped zip
dropped NEXT TO the launcher (i.e. beside the project root -- never a hardcoded
drive letter, so it works wherever the repo happens to live).

What goes IN (the "memory is not in git/bundle" fact drove this list -- a git
clone or an E/F git-bundle carries ZERO of the autonomous-memory, so a path
move must physically copy these folders or the new box starts with a blank mind):
  * every git-TRACKED file (the source of truth: code, configs, launchers).
  * .Nebula-memory/        -- cross-project memory (knowledge.md / experience.md /
                              groups/<g>/RULES.md / group.txt ...). gitignored,
                              the single most important thing to carry.
  * .Nebula-secrets/       -- per-model API keys referenced by models.json's
                              api_key_file. gitignored; without them every model
                              needs its key re-entered.
  * Nebula-agent/data/ KEY FILES ONLY (not the whole dir):
                              semantic.db  (the FTS index -- cannot be rebuilt
                              from the .md files, so it MUST ship),
                              episodic.jsonl, recall-ledger.jsonl,
                              session_outbox.jsonl, schedule_state.json,
                              ui_state.json, mem_usage.json, sampling_*.json,
                              checkpoint.json, audit.jsonl.
  * Nebula-agent/config/   -- ALL of it EXCEPT the one-shot *.bak / .backups/
                              (models.json / mcp_servers.json / image_settings.json
                              ... the live runtime config).

What stays OUT (recreated on the target by setup, or pure bulk):
  .venv/ (setup.bat/.sh rebuilds it), logs/, node_modules/, native/, bin/,
  parts/, dist/ + gateway.build/dist (CI-regenerated binaries), _incoming/,
  every *.bak / .bak-* / .backups/ (recoverability crumbs, not state),
  data/generated, data/saved_images, data/uploads, data/tool-log (bulky media /
  caches that bloat the zip and the new box re-derives or can re-import), and
  every transient _q_/_ab_/... scratch tool under tools/.

The zip stores RELATIVE paths under a single top-level folder named after the
repo root, so unzip -> a folder -> drop it anywhere -> double-click setup.bat/.sh
which re-points mcp/bat/fs-allowlist AND app.js GLOBAL_ROOT/PROJECT_MEMORY to the
new location (see setup_env.py). Nothing in this script hardcodes the drive.

UX: packing prints a live byte-driven progress bar (the 60 MB semantic.db is the
bulk, so bytes give honest motion a file-count bar would not) and, when run by a
human (a tty on stdin+stdout), pops a native completion dialog. Both degrade to
quiet plain-line logging when piped (agent shell / CI) so a headless run never
blocks on a modal nobody is there to click.

Run directly:  python Nebula-agent/tools/migrate_export.py [output-dir]
With no argument the zip lands in the project root (repo ROOT, next to setup.bat).
"""
import sys, os, io, re, json, time, zipfile, subprocess

# Force UTF-8 on the console so the (Chinese) progress log survives any code page.
try:
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
except Exception:
    pass

TOOLS = os.path.dirname(os.path.abspath(__file__))      # .../Nebula-agent/tools
AGENT = os.path.dirname(TOOLS)                          # .../Nebula-agent
ROOT = os.path.dirname(AGENT)                           # .../NebulaBaize  (repo root)
NAME = os.path.basename(ROOT.rstrip("\\/")) or "NebulaBaize"

# data/ is gitignored but holds a few files that MUST ride along. semantic.db in
# particular is the FTS index that CANNOT be rebuilt from knowledge.md/experience.md,
# so a fresh box without it has a working but amnesiac semantic layer.
DATA_KEEP = {
    "semantic.db", "episodic.jsonl", "recall-ledger.jsonl", "session_outbox.jsonl",
    "schedule_state.json", "ui_state.json", "mem_usage.json",
    "sampling_defaults.json", "sampling_snapshot.json", "checkpoint.json", "audit.jsonl", "private_recovery.json",
}
# whole top-level dirs under the repo we never ship (venv/CI/build/runtime bulk).
SKIP_DIRS = {".venv", "node_modules", "native", "bin", "parts", "dist",
             "gateway.build", "gateway.dist", "_incoming", "logs", ".git"}
# data subdirs that are bulky media / caches (skip, target re-derives them).
DATA_SKIP_DIRS = {"generated", "saved_images", "uploads", "tool-log", ".backups", "tmp_ascii_stage"}


def log(msg):
    print(msg, flush=True)


def git_tracked_files():
    """Return every git-TRACKED file as repo-RELATIVE POSIX paths (authoritative
    source set). Falls back to an empty list if git is unavailable, in which case
    the manual memory/config walk below still carries the irreplaceable state."""
    try:
        out = subprocess.run(["git", "-C", ROOT, "ls-files", "-z"],
                             capture_output=True, timeout=60)
        if out.returncode != 0:
            log("[migrate] WARN: git ls-files failed rc=%s -- shipping only memory/config/data"
                % out.returncode)
            return set()
        return {b.decode("utf-8", "replace") for b in out.stdout.split(b"\x00") if b}
    except (OSError, subprocess.SubprocessError) as e:
        log("[migrate] WARN: git unavailable (%s) -- shipping only memory/config/data" % e)
        return set()


def is_scratch(name):
    """A tools/_*.py / *_report.txt transient scaffold: never ship (one-shot crumbs)."""
    return name.startswith("_") or name.endswith("_report.txt")


def _excluded(rel):
    """Drop any repo-relative POSIX path that is bulk (a SKIP_DIRS segment such as
    node_modules/.venv/logs/dist ... -- even when git TRACKS it, e.g. node_modules is
    checked in but is a dev-only dep the target reinstalls, not runtime state), a
    recoverability crumb (*.bak / *.bak-* / trailing ~), a tools/_* scratch, or a
    *_report.txt. Keeps the zip lean and the packing policy obvious in one place."""
    segs = rel.split("/")
    if any(s in SKIP_DIRS for s in segs):
        return True
    base = segs[-1]
    if base.endswith(".bak") or ".bak" in base or base.endswith("~"):
        return True
    if base.endswith("_report.txt"):
        return True
    if len(segs) >= 3 and segs[0] == "Nebula-agent" and segs[1] == "tools" and base.startswith("_"):
        return True
    return False


def collect(no_db=False):
    """Yield (abs_path, arcname_under_top) for everything to pack. arcname is prefixed
    with the repo-name top folder so one unzip == one tidy folder."""
    top = NAME
    tracked = git_tracked_files()

    added = set()

    def add(ap, arc):
        if arc in added:
            return
        if not os.path.isfile(ap):
            return
        added.add(arc)
        yield ap, arc

    # 1) every git-tracked file (repo-relative -> arc under top).
    for rel in sorted(tracked):
        if _excluded(rel):
            continue
        ap = os.path.join(ROOT, *rel.split("/"))
        for item in add(ap, top + "/" + rel):
            yield item

    # 2) .Nebula-memory/** (gitignored -- the autonomous memory itself).
    for root_dir, dirs, files in os.walk(os.path.join(ROOT, ".Nebula-memory")):
        dirs[:] = [d for d in dirs if d not in SKIP_DIRS]
        for fn in files:
            ap = os.path.join(root_dir, fn)
            rel = os.path.relpath(ap, ROOT).replace("\\", "/")
            if _excluded(rel):
                continue
            for item in add(ap, top + "/" + rel):
                yield item

    # 3) .Nebula-secrets/** (gitignored API keys).
    sec = os.path.join(ROOT, ".Nebula-secrets")
    if os.path.isdir(sec):
        for root_dir, dirs, files in os.walk(sec):
            for fn in files:
                ap = os.path.join(root_dir, fn)
                rel = os.path.relpath(ap, ROOT).replace("\\", "/")
                for item in add(ap, top + "/" + rel):
                    yield item

    # 4) Nebula-agent/data/ -- only DATA_KEEP files, never the bulky subdirs.
    data = os.path.join(AGENT, "data")
    if os.path.isdir(data):
        for fn in sorted(os.listdir(data)):
            ap = os.path.join(data, fn)
            if os.path.isdir(ap):
                continue
            if fn in DATA_KEEP:
                if no_db and fn == "semantic.db":
                    continue
                rel = "Nebula-agent/data/" + fn
                for item in add(ap, top + "/" + rel):
                    yield item

    # 5) Nebula-agent/config/ -- all live config EXCEPT one-shot backups.
    cfg = os.path.join(AGENT, "config")
    if os.path.isdir(cfg):
        for fn in sorted(os.listdir(cfg)):
            ap = os.path.join(cfg, fn)
            if os.path.isdir(ap):          # config/.backups -> skip whole dir
                continue
            if fn.endswith(".bak") or ".bak" in fn or fn.endswith("~"):
                continue
            rel = "Nebula-agent/config/" + fn
            for item in add(ap, top + "/" + rel):
                yield item


def _fmt_mb(b):
    return "%.1f MB" % (b / 1048576.0)


def _draw_bar(done, total_bytes, n, total, cur, interactive):
    """One-line progress bar refreshed in place. Driven by BYTES, not file count, so
    the 60 MB semantic.db -- the single bulk item -- produces visible, honest forward
    motion instead of the 99%-for-ages-then-done jump a file-count bar would show.
    In an interactive console it repaints a live bar via \\r; when output is piped
    (agent shell / CI / tee) it degrades to a periodic line so it never writes stray
    \\r bytes into a captured log."""
    pct = (done * 100 // total_bytes) if total_bytes else 100
    filled = int(pct / 100.0 * 28)
    bar = "#" * filled + "." * (28 - filled)
    line = "[%s] %3d%%  %s / %s  (%d/%d) %s" % (
        bar, pct, _fmt_mb(done), _fmt_mb(total_bytes), n, total, cur[:34])
    if interactive:
        sys.stdout.write("\r" + line.ljust(72)[:72])
        sys.stdout.flush()
    elif n % 400 == 0 or n == total:
        log(line)


def _interactive():
    """True only when a HUMAN can actually see/click a popup: a tty on BOTH stdin and
    stdout, plus NEBULA_MIGRATE_NO_GUI unset. The double-click launchers run in a real
    terminal (tty) so the popup fires; an agent shell / pipe / CI -> False, so a native
    modal MessageBox would never BLOCK the run waiting for an absent clicker. This gate
    is load-bearing: drop it and any piped invocation hangs on the dialog."""
    if os.environ.get("NEBULA_MIGRATE_NO_GUI"):
        return False
    try:
        return bool(sys.stdin and sys.stdin.isatty() and sys.stdout and sys.stdout.isatty())
    except (ValueError, OSError):
        return False


def _osascript(body, title):
    """Escape for an AppleScript display-dialog string and emit one literal. AppleScript
    string literals cannot hold a raw newline, so body is split on newlines and re-joined
    with ` & linefeed & ` between quoted runs (each run backslash/double-quote escaped)."""
    def esc(s):
        return s.replace("\\", "\\\\").replace(chr(34), '\\"')
    runs = ["\"" + esc(seg) + "\"" for seg in body.split("\n")]
    text = " & linefeed & ".join(runs)
    t = esc(title)
    return 'display dialog "%s" with title "%s" buttons {"OK"} default button 1 with icon note' % (text, t)


def _notify_done(zpath, size, n, no_db=False):
    """A native completion popup, best-effort per platform. Silent unless _interactive()
    is True (piped/headless). Never raises -- a missing zenity or odd osascript quoting
    must not turn a SUCCESSFUL zip into a failed run."""
    if not _interactive():
        return
    body = ("迁移包已生成：\n%s\n\n共 %d 个文件，%s\n\n"
            "拷到新机 -> 解压到任意路径(勿写死盘) -> 双击 setup.bat / setup.sh 自动装好新路径。"
            % (zpath, n, _fmt_mb(size)))
    if no_db:
        body += ("\n\n注意：本包未含语义索引库（--no-db 已剔除 data/semantic.db）。"
                 "新机开箱、双击 setup 装好之后，对我说一句「重建语义索引」，我会据包内的 "
                 "knowledge.md / experience.md 与 episodic.jsonl 在几秒内重建语义检索（近似恢复，非逐字）。")
    title = "星云白泽 一键迁移"
    plat = sys.platform
    try:
        if plat == "win32":
            import ctypes
            MB_ICONINFORMATION = 0x40
            MB_OK = 0x0
            ctypes.windll.user32.MessageBoxW(0, body, title, MB_ICONINFORMATION | MB_OK)
        elif plat == "darwin":
            subprocess.run(["osascript", "-e", _osascript(body, title)],
                           capture_output=True, timeout=120)
        else:
            for tool in ("zenity", "kdialog"):
                flag = ["--info", "--text"] if tool == "zenity" else ["--msgbox"]
                try:
                    subprocess.run([tool] + flag + [body], capture_output=True, timeout=120)
                    break
                except (OSError, subprocess.SubprocessError):
                    continue
    except Exception as e:
        log("[migrate] popup skipped (%s)" % e)


def build_zip(out_dir, no_db=False):
    if not os.path.isdir(out_dir):
        os.makedirs(out_dir, exist_ok=True)
    stamp = time.strftime("%Y%m%d-%H%M%S")
    zpath = os.path.join(out_dir, "%s-migrate-%s.zip" % (NAME, stamp))
    items = list(collect(no_db=no_db))
    total = len(items)
    total_bytes = 0
    for ap, _arc in items:
        try:
            total_bytes += os.path.getsize(ap)
        except OSError:
            pass
    interactive = _interactive()
    n = 0
    done = 0
    with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for ap, arc in items:
            try:
                sz = os.path.getsize(ap)
            except OSError:
                sz = 0
            try:
                zf.write(ap, arc.replace("\\", "/"))
                n += 1
                done += sz
                _draw_bar(done, total_bytes, n, total, os.path.basename(arc), interactive)
            except OSError as e:
                log("\n[migrate] SKIP %s (%s)" % (arc, e))
    if interactive:
        sys.stdout.write("\n")
        sys.stdout.flush()
    return zpath, n


def main():
    # a leading --no-db opts OUT of shipping the whole semantic.db (the ~62MB FTS
    # store -> smallest zip); the source it derives from (.Nebula-memory/*.md +
    # data/episodic.jsonl) still rides, and the target rebuilds the FTS in seconds.
    # Default (no flag) ships it whole so the new box has recall out of the box.
    no_db = False
    positional = []
    for a in sys.argv[1:]:
        if a == "--no-db":
            no_db = True
        else:
            positional.append(a)
    out_dir = positional[0] if positional else ROOT
    log("[migrate] packing from: " + ROOT)
    if no_db:
        log("[migrate] --no-db: semantic.db SKIPPED (smallest zip). On the target,\n"
            "            rebuild it in seconds: tell Nebula \"rebuild the semantic index\"\n"
            "            (re-feeds the .md/episodic sources). Default ships it whole.")
    zpath, n = build_zip(out_dir, no_db=no_db)
    size = os.path.getsize(zpath)
    log("[migrate] wrote %d files -> %s (%.1f MB)" % (n, zpath, size / 1048576.0))
    log("")
    log("迁移包已生成: " + zpath)
    log("拷到新机 -> 解压到任意路径(勿写死盘) -> 双击 setup.bat / setup.sh 自动装好新路径。")
    _notify_done(zpath, size, n, no_db=no_db)   # popup when a human runs it (double-click); headless-safe
    return 0


if __name__ == "__main__":
    sys.exit(main())
