# -*- coding: utf-8 -*-
"""One-click migration regression: two load-bearing invariants the path-move relies on.

  T1  setup_env.rewrite_app_memory_text re-points app.js's TWO hardcoded memory
      literals (GLOBAL_ROOT + PROJECT_MEMORY) from the stale export-box root onto
      the new install root, by INFERRING the stale root from the GLOBAL_ROOT literal
      (never hardcoded). It changes ONLY those two const lines and is idempotent.
        load-bearing: a synthetic app.js whose literals name E:/OldBox, rewritten to
        D:/NewRoot -> GLOBAL_ROOT/PROJECT_MEMORY both re-rooted, a stray absolute path
        elsewhere (a comment) left byte-for-byte, and a second pass returns changed=False.
        Drop either re.sub line and that literal keeps the stale root -> RED.
  T2  migrate_export's packing SET carries the gitignored-but-irreplaceable state and
      drops every transient/bulk path. On the REAL repo: .Nebula-memory/knowledge.md,
      Nebula-agent/config/models.json and Nebula-agent/data/semantic.db are IN; no path
      ends in .bak, none is a tools/_* scratch or *_report.txt, none lives under
      .venv/logs/generated/tool-log, and semantic.db (the un-rebuildable FTS index) rides.
        load-bearing: if DATA_KEEP dropped semantic.db, or collect() shipped a *.bak /
        .venv path, the corresponding "IN/NOT IN" assertion flips -> RED.

Run standalone: python tests/test_migrate_paths.py  (also registered in tools/run_tests.py)
"""
import sys, os, importlib.util
try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

AGENT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))   # .../Nebula-agent
FAILS = []
def check(desc, cond):
    print(("  PASS " if cond else "  FAIL ") + desc)
    if not cond:
        FAILS.append(desc)

def load(name, rel):
    spec = importlib.util.spec_from_file_location(name, os.path.join(AGENT, rel))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod

se = load("setup_env_under_mig", "setup_env.py")
me = load("migrate_export_under_test", os.path.join("tools", "migrate_export.py"))

# ---------------- T1: rewrite_app_memory_text ----------------
print("T1: rewrite_app_memory_text re-points the two app.js memory literals")
synth = "\r\n".join([
    '"use strict";',
    '// inside FS_ALLOW (E:/OldBox); see also E:/OldBox/notes.txt for context',
    'const GLOBAL_ROOT = "E:/OldBox/.Nebula-memory";   // comment mentions E:/OldBox too',
    'function groupDir(g) { return `${GLOBAL_ROOT}/groups/${g}`; }',
    'const PROJECT_MEMORY = "E:/OldBox/.Nebula-memory/MEMORY.md";',
    'let z = "E:/OldBox/somewhere-else";',
]) + "\r\n"
new_text, changed = se.rewrite_app_memory_text(synth, r"D:\NewRoot\NebulaBaize")
check("T1 reports a change", changed is True)
check("T1 GLOBAL_ROOT re-rooted to new install",
      'const GLOBAL_ROOT = "D:/NewRoot/NebulaBaize/.Nebula-memory"' in new_text)
check("T1 PROJECT_MEMORY re-rooted to new install",
      'const PROJECT_MEMORY = "D:/NewRoot/NebulaBaize/.Nebula-memory/MEMORY.md"' in new_text)
# only the two const literals moved; the unrelated E:/OldBox occurrences survive verbatim
check("T1 a stray absolute path elsewhere is left untouched",
      'E:/OldBox/notes.txt' in new_text and '"E:/OldBox/somewhere-else"' in new_text)
check("T1 CRLF preserved (no line-ending flip)", "\r\n" in new_text and "\n\n" not in new_text)
# idempotent second pass on the already-rewritten text
_, changed2 = se.rewrite_app_memory_text(new_text, r"D:\NewRoot\NebulaBaize")
check("T1 second pass is a no-op (idempotent)", changed2 is False)
# already-correct root: no spurious change
ok_text, changed0 = se.rewrite_app_memory_text(synth, "E:/OldBox")
check("T1 when stale==new root it returns unchanged", changed0 is False and ok_text == synth)

# ---------------- T2: collect() packing set on the REAL repo ----------------
print("\nT2: migrate_export.collect() carries memory/config/data and drops scratch/venv/bulk")
arcs = [arc for _ap, arc in me.collect()]
arcs_norm = [a.replace("\\", "/") for a in arcs]
has = lambda needle: any(a.endswith(needle) for a in arcs_norm)
under = lambda seg: any(("/" + seg + "/") in ("/" + a) for a in arcs_norm)

# the irreplaceable gitignored state MUST ride along (the whole reason this exists)
check("T2 semantic.db (un-rebuildable FTS index) is packed", has("/data/semantic.db"))
check("T2 the cross-project memory experience.md is packed", has("/.Nebula-memory/experience.md"))
check("T2 live config models.json is packed", has("/config/models.json"))
# a single tidy top-level folder so one unzip == one folder
check("T2 every arc sits under one top-level folder (repo name)",
      bool(arcs_norm) and all(a.startswith(me.NAME + "/") for a in arcs_norm))

# transient / bulky / rebuilt paths must NOT ship
check("T2 no .bak shipped", not any(a.endswith(".bak") or ".bak" in a.split("/")[-1] for a in arcs_norm))
check("T2 no .venv shipped", not under(".venv"))
check("T2 no data/generated bulk shipped", not under("generated"))
check("T2 no data/tool-log cache shipped", not under("tool-log"))
check("T2 no tools/_* scratch shipped",
      not any(a.split("/")[-1].startswith("_") for a in arcs_norm if a.startswith(me.NAME + "/Nebula-agent/tools/")))
check("T2 no *_report.txt shipped", not any(a.endswith("_report.txt") for a in arcs_norm))

# module constant sanity (the policy table itself)
check("T2 DATA_KEEP lists semantic.db + episodic.jsonl",
      "semantic.db" in me.DATA_KEEP and "episodic.jsonl" in me.DATA_KEEP)
check("T2 SKIP_DIRS lists .venv and logs", ".venv" in me.SKIP_DIRS and "logs" in me.SKIP_DIRS)

# ---------------- T3: the --no-db toggle drops ONLY the rebuildable bulk ----------------
# Default collect() is unchanged (semantic.db rides); collect(no_db=True) drops it while
# KEEPING the irreplaceable source it rebuilds from, so the smallest zip is never amnesiac.
arcs_nodb = [arc.replace('\\', '/') for _ap, arc in me.collect(no_db=True)]
def hasn(needle): return any(a.endswith(needle) for a in arcs_nodb)
check("T3 default collect() STILL ships semantic.db (no behaviour change)", has("/data/semantic.db"))
check("T3 --no-db DROPS semantic.db", not hasn("/data/semantic.db"))
check("T3 --no-db KEEPS the rebuild source (knowledge.md)", hasn("/.Nebula-memory/knowledge.md"))
check("T3 --no-db KEEPS the rebuild source (experience.md)", hasn("/.Nebula-memory/experience.md"))
check("T3 --no-db KEEPS the rebuild source (episodic.jsonl)", hasn("/data/episodic.jsonl"))
check("T3 --no-db drops EXACTLY one file vs default (only the db)",
      len(arcs) - len(arcs_nodb) == 1)
check("T2 is_scratch flags _q_ and *_report.txt",
      me.is_scratch("_q_probe.py") and me.is_scratch("x_report.txt") and not me.is_scratch("migrate_export.py"))

print("\n---- migrate-paths summary ----")
if FAILS:
    for f in FAILS:
        print("FAIL:", f)
    print("TOTAL FAILS: %d" % len(FAILS))
    sys.exit(1)
print("ALL PASSED")
sys.exit(0)
