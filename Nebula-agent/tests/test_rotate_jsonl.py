# -*- coding: utf-8 -*-
"""Gate for tools/rotate_jsonl.py + tools/rotate_logs.py.

Core contract locked (handle-safe live-log rotation):
  R1 over-cap  -> base stays present AND size shrinks to 0 (truncate in place, not move)
  R2 history copy created with the full pre-truncate content (no data loss)
  R3 history count never exceeds keep (oldest pruned)
  R4 under-cap -> no-op (no new history), still trims stray old copies
  R5 missing   -> no-op skip(missing)
  R6 decoy differential proving copy-truncate (NOT os.replace) is load-bearing:
       a replace-style rotation MOVES base and recreates a new inode; a running
       append handle would then write to the moved file. We assert our rotate keeps
       the SAME inode (st_ino unchanged) where a replace would change it.
Runs on temp files only. exit 0 = green.
"""
import os, sys, shutil, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
from rotate_jsonl import rotate, _list_hist
from rotate_logs import rotate_dir

fails = 0
def chk(cond, label):
    global fails
    print(("PASS" if cond else "FAIL"), label)
    if not cond: fails += 1

def fresh(name="r.jsonl"):
    d = tempfile.mkdtemp()
    return d, os.path.join(d, name)

# R1 + R2: over cap -> truncate to 0 + history holds full prior content
d, base = fresh()
with open(base, "w", encoding="utf-8", newline="") as f:
    f.write("X"*100 + "\n")          # newline="" disables \n->\r\n so size is exact
before = os.path.getsize(base)
chk(before == 101, "R2-pre-size determinate 101 (got %d)" % before)
ino_before = os.stat(base).st_ino
act = rotate(base, 50, 3, stamp="h1")
hs = _list_hist(base)
chk("rotated" in act, "R1-act rotated")
chk(os.path.exists(base), "R1-base still present")
chk(os.path.getsize(base) == 0, "R1-base truncated to 0")
chk(hs == ["r.jsonl.h1"], "R2-history created")
chk(os.path.getsize(os.path.join(d, "r.jsonl.h1")) == before, "R2-history holds full pre-truncate bytes")

# R6 differential: same inode preserved (copy-truncate), NOT a moved/replaced inode
ino_after = os.stat(base).st_ino
chk(ino_before == ino_after, "R6-same inode after rotation (copy-truncate, not replace)")
# decoy: simulate a replace-style rotation -> inode WOULD change. Build a sibling.
d2, base2 = fresh("z.jsonl")
open(base2, "w", encoding="utf-8").write("Y"*100)
ino2 = os.stat(base2).st_ino
os.replace(base2, base2+".1")           # the WRONG (replace) mechanism
open(base2, "w", encoding="utf-8")      # recreate
chk(os.stat(base2).st_ino != ino2, "R6-decoy: replace-style WOULD change inode (differential bites)")

# R3: keep convergence — feed many rotations, history must cap at keep
d3, base3 = fresh("k.jsonl")
for i in range(6):
    open(base3, "w", encoding="utf-8").write("Q"*100)
    rotate(base3, 50, 3, stamp="s%d" % i)
chk(len(_list_hist(base3)) == 3, "R3-history capped at keep=3 (got %d)" % len(_list_hist(base3)))
# newest 3 stamps kept => s3,s4,s5
chk(_list_hist(base3) == ["k.jsonl.s3", "k.jsonl.s4", "k.jsonl.s5"], "R3-oldest pruned, newest kept")

# R4: under-cap no-op, but stray old history still pruned to keep
d4, base4 = fresh("u.jsonl")
for i in range(5):
    open(os.path.join(d4, "u.jsonl.s%d" % i), "w", encoding="utf-8").write("old")
open(base4, "w", encoding="utf-8").write("tiny")   # 4 bytes < cap
act4 = rotate(base4, 50, 3, stamp="never")
chk("ok(size" in act4, "R4-under-cap ok action")
chk(len(_list_hist(base4)) == 3, "R4-stray history still pruned to 3")
chk(not os.path.exists(os.path.join(d4, "u.jsonl.never")), "R4-no new history on no-op")

# R5: missing
d5, base5 = fresh("gone.jsonl")
act5 = rotate(base5, 50, 3)
chk(act5 == "skip(missing)", "R5-missing skip")

# rotate_dir wrapper: rotates every *.jsonl, skips non-jsonl, exits with per-file results
d6 = tempfile.mkdtemp()
for nm in ["a.jsonl", "b.jsonl", "skip.txt"]:
    open(os.path.join(d6, nm), "w", encoding="utf-8").write("Z"*100)
res = rotate_dir(d6, 50, 3)
names = sorted(n for n, _ in res)
chk(names == ["a.jsonl", "b.jsonl"], "RD-only *.jsonl handled (txt excluded)")
chk(all("rotated" in a for _, a in res), "RD-both jsonl rotated")
chk(os.path.getsize(os.path.join(d6, "skip.txt")) == 100, "RD-non-jsonl untouched")

# exit-code contract via main()
import rotate_logs
rc = rotate_logs.main([d6, "--max-bytes", "50", "--keep", "3"])
chk(rc == 0, "RD-main exit 0")

for d in [d, d2, d3, d4, d5, d6]:
    shutil.rmtree(d, ignore_errors=True)

print("\nROTATE-JSONL: TOTAL FAILS", fails)
sys.exit(1 if fails else 0)
