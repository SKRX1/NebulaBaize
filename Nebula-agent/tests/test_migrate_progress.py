# -*- coding: utf-8 -*-
"""Migration UX gate: the progress bar + completion popup added for double-click feel.

  T1  _fmt_mb renders MB with one decimal.
        load-bearing: dropping the /1048576 keeps a byte value looking like MB -> RED.
  T2  _draw_bar is BYTES-driven and fills the bar at completion. With interactive=True
      it repaints stdout; done==total_bytes paints "100%" and a full 28-# bar, and a
      half-byte feed is ~50%. Proves the bar keys on bytes (the 60 MB semantic.db is the
      bulk, so a byte bar moves honestly where a file-count bar would jump 99%->done).
        load-bearing: switch pct to a file-count basis and the 100%-at-full-bytes check
        flips. And interactive=False must write NOTHING to stdout (piped-safe).
  T3  _interactive gates the popup on a real human terminal: NEBULA_MIGRATE_NO_GUI=1
      forces False even with fake ttys; unset + real ttys -> True; a non-tty stdin
      (piped / agent shell / CI) -> False. THE gate that stops a headless run hanging
      on a modal nobody clicks.
        load-bearing: drop the env check and the forced-off case flips to True.
  T4  _osascript emits an AppleScript display-dialog whose multi-line body is joined
      with ` & linefeed & ` (AppleScript strings cannot hold a raw newline) and whose
      quotes/backslashes are escaped. A raw newline inside one quoted run would crash
      every macOS popup.
        load-bearing: pass a single-line body and the linefeed join disappears -> RED.

Run standalone: python tests/test_migrate_progress.py  (also in tools/run_tests.py)
"""
import sys, os, io, types, importlib.util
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

me = load("migrate_export_progress", os.path.join("tools", "migrate_export.py"))

# ---------------- T1: _fmt_mb ----------------
print("T1: _fmt_mb renders MB")
check("T1 1048576 bytes -> 1.0 MB", me._fmt_mb(1048576) == "1.0 MB")
check("T1 100 bytes -> 0.0 MB (not a raw byte count)", me._fmt_mb(100) == "0.0 MB")
check("T1 30 MB round-trips", me._fmt_mb(30 * 1048576) == "30.0 MB")

# ---------------- T2: _draw_bar is byte-driven ----------------
print("\nT2: _draw_bar byte-driven progress bar")
real = sys.stdout
def capture(fn, *a, **k):
    buf = io.StringIO(); sys.stdout = buf
    try:
        fn(*a, **k)
    finally:
        sys.stdout = real
    return buf.getvalue()

full = capture(me._draw_bar, 1048576 * 60, 1048576 * 60, 4478, 4478, "semantic.db", True)
check("T2 done==total paints 100%", "100%" in full)
check("T2 a full run fills the 28-wide bar with #", "#" * 28 in full)
half = capture(me._draw_bar, 1048576 * 30, 1048576 * 60, 2239, 4478, "x.json", True)
check("T2 a half-BYTE feed reads 50% (byte basis, not file basis)", " 50%" in half)
# differential proof of the byte basis: many files done but only 1 byte of 60 MB -> ~0%.
# A file-count bar would already show 99%+ here; the byte bar honestly shows 0%.
near = capture(me._draw_bar, 1, 1048576 * 60, 4477, 4478, "tiny.txt", True)
check("T2 near-final file COUNT but near-zero BYTES reads 0% (load-bearing byte basis)",
      "  0%" in near and "100%" not in near)
# piped mode writes nothing to stdout (so a captured agent log stays clean)
piped = capture(me._draw_bar, 1048576 * 30, 1048576 * 60, 7, 4478, "x.json", False)
check("T2 interactive=False writes nothing to stdout (piped-safe)", piped == "")
check("T2 interactive=True uses an in-place \\r repaint", "\r" in full)

# ---------------- T3: _interactive gate ----------------
print("\nT3: _interactive gate (double-click fires, headless stays silent)")

class _Tty(io.StringIO):
    def isatty(self):
        return True

def _run_interactive(stdin_isatty, stdout_isatty, env):
    saved_in, saved_out = sys.stdin, sys.stdout
    saved_env = os.environ.get("NEBULA_MIGRATE_NO_GUI")
    sys.stdin = _Tty(); sys.stdin.isatty = lambda: stdin_isatty
    sys.stdout = _Tty(); sys.stdout.isatty = lambda: stdout_isatty
    try:
        if env is None:
            os.environ.pop("NEBULA_MIGRATE_NO_GUI", None)
        else:
            os.environ["NEBULA_MIGRATE_NO_GUI"] = env
        return me._interactive()
    finally:
        sys.stdin, sys.stdout = saved_in, saved_out
        if saved_env is None:
            os.environ.pop("NEBULA_MIGRATE_NO_GUI", None)
        else:
            os.environ["NEBULA_MIGRATE_NO_GUI"] = saved_env

check("T3 a real tty stdin+stdout -> True (double-click shows the popup)",
      _run_interactive(True, True, None) is True)
check("T3 a piped (non-tty) stdin -> False (agent shell / CI never blocks on a modal)",
      _run_interactive(False, True, None) is False)
check("T3 NEBULA_MIGRATE_NO_GUI=1 forces False even with full ttys (opt-out)",
      _run_interactive(True, True, "1") is False)

# ---------------- T4: _osascript multi-line escaping ----------------
print("\nT4: _osascript joins multi-line body with `& linefeed &` + escapes quotes")
script = me._osascript("line1\nline2 with \"quotes\" and \\ backslash", "T i t l e")
check("T4 multi-line body is joined with ` & linefeed & ` (no raw newline in a string run)",
      " & linefeed & " in script)
# every AppleScript string literal must be a balanced quoted run; count is even
check("T4 balanced double-quote pairs in the emitted command", script.count(chr(34)) % 2 == 0)
check("T4 it emits an osascript `display dialog ... with icon note`",
      script.startswith("display dialog") and "with icon note" in script)
check("T4 title is carried into the command", "T i t l e" in script)
# differential: a single-line body has no newline, so no linefeed join appears
single = me._osascript("one line only", "T")
check("T4 single-line body emits NO linefeed join (proves the join is newline-driven)",
      " & linefeed & " not in single)

print("\n---- migrate-progress summary ----")
if FAILS:
    for f in FAILS:
        print("FAIL:", f)
    print("TOTAL FAILS: %d" % len(FAILS))
    sys.exit(1)
print("ALL PASSED")
sys.exit(0)
