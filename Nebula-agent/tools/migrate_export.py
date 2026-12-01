#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""One-click migration export -> a single portable zip.

Double-click 星云白泽迁移.bat (Windows) / 星云白泽迁移.command (macOS) /
run 星云白泽迁移.sh (Linux/macOS) and this script packs everything needed to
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
    "sampling_defaults.json", "sampling_snapshot.json", "checkpoint.json", "audit.jsonl",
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


def collect():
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


def build_zip(out_dir):
    if not os.path.isdir(out_dir):
        os.makedirs(out_dir, exist_ok=True)
    stamp = time.strftime("%Y%m%d-%H%M%S")
    zpath = os.path.join(out_dir, "%s-migrate-%s.zip" % (NAME, stamp))
    n = 0
    with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for ap, arc in collect():
            try:
                zf.write(ap, arc.replace("\\", "/"))
                n += 1
            except OSError as e:
                log("[migrate] SKIP %s (%s)" % (arc, e))
    return zpath, n


def main():
    out_dir = sys.argv[1] if len(sys.argv) > 1 else ROOT
    log("[migrate] packing from: " + ROOT)
    zpath, n = build_zip(out_dir)
    size = os.path.getsize(zpath)
    log("[migrate] wrote %d files -> %s (%.1f MB)" % (n, zpath, size / 1048576.0))
    log("")
    log("迁移包已生成: " + zpath)
    log("拷到新机 -> 解压到任意路径(勿写死盘) -> 双击 setup.bat / setup.sh 自动装好新路径。")
    return 0


if __name__ == "__main__":
    sys.exit(main())
