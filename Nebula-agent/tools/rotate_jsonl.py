#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Safe size-capped rotation for LIVE append logs that a running process keeps re-opening.

Why a separate tool from rotate_log.py:
  rotate_log.py does  os.replace(base -> base.1)  then recreates base. That is correct
  for a redirect-style log (the redirect re-opens the path), but WRONG for logs the
  gateway process appends to via a possibly-cached file handle: on Windows the rename
  can succeed (Python/CRT opens with share-all), yet if the gateway cached its fd it
  would then write into base.1 while a new empty base appears -- a split-brain write.

  This tool instead does the only handle-safe thing:  copy base -> timestamped history,
  then TRUNCATE base IN PLACE (never move/rename it). The gateway's append handle stays
  valid; an append-mode writer seeks to END each write, so after a truncate the next
  append starts at byte 0. No inode is ever moved, so no split-brain is possible.

Contract (mirrors the safety-by-construction spirit of rotate_log.py):
  - missing file        -> no-op
  - file under the cap  -> no-op (still trims stray history)
  - over the cap        -> archive a copy (timestamped suffix), truncate base to 0
  - keep at most `keep` history files (highest timestamp kept); delete the oldest
  - never raises: errors are reported on stderr but the process exits 0 so a rotation
    hiccup can never abort the scheduled task that calls it.

Usage: python rotate_jsonl.py <path> [--max-bytes N] [--keep K] [--stamp S]
  --stamp lets tests inject a deterministic suffix (default: strftime of now).
"""
from __future__ import annotations

import argparse
import os
import sys
import time


def _list_hist(path):
    base = os.path.basename(path)
    d = os.path.dirname(path) or "."
    out = []
    for n in os.listdir(d):
        if n == base or not n.startswith(base + "."):
            continue
        full = os.path.join(d, n)
        if os.path.isfile(full):
            out.append(n)
    # suffix = everything after "base." ; keep-history naming uses a sortable stamp
    return sorted(out)


def rotate(path, max_bytes, keep, stamp=None):
    """Handle-safe rotation: copy->archive then truncate in place. Returns an action string."""
    if max_bytes <= 0:
        return "disabled(max_bytes<=0)"
    if keep < 1:
        keep = 1
    if not os.path.isfile(path):
        return "skip(missing)"
    try:
        size = os.path.getsize(path)
    except OSError as exc:
        return "skip(stat-error:%s)" % exc
    base = os.path.basename(path)

    # Always enforce history count, even on a no-op rotation, so stray old copies get pruned.
    hist = _list_hist(path)

    if size <= max_bytes:
        # trim to keep, delete oldest (lexicographically smallest stamps are oldest)
        removed = 0
        while len(hist) > keep:
            try:
                os.remove(os.path.join(os.path.dirname(path) or ".", hist.pop(0)))
                removed += 1
            except OSError as exc:
                return "error(trim:%s)" % exc
        return "ok(size=%d<=cap=%d%s)" % (size, max_bytes, (", pruned=%d" % removed) if removed else "")

    stamp = stamp or time.strftime("%Y%m%d-%H%M%S")
    hist_path = "%s.%s" % (path, stamp)
    try:
        # 1) archive a full copy first (so the data is safely on disk before we shrink base)
        import shutil
        shutil.copyfile(path, hist_path)
        # 2) truncate base IN PLACE (do NOT move it) so any cached append handle stays valid
        with open(path, "w", encoding="utf-8"):
            pass
        # 3) prune history to newest `keep`
        hist = _list_hist(path)
        removed = 0
        while len(hist) > keep:
            try:
                os.remove(os.path.join(os.path.dirname(path) or ".", hist.pop(0)))
                removed += 1
            except OSError as exc:
                return "error(prune:%s)" % exc
        return "rotated(size=%d>cap=%d -> %s, pruned=%d, kept<=%d)" % (
            size, max_bytes, os.path.basename(hist_path), removed, keep)
    except OSError as exc:
        return "error(%s)" % exc


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description="Handle-safe live-log size rotation")
    ap.add_argument("path", help="log file to rotate")
    ap.add_argument("--max-bytes", type=int, default=4194304,
                    help="rotate when the file exceeds this many bytes (default 4 MiB)")
    ap.add_argument("--keep", type=int, default=3,
                    help="how many timestamped history files to keep (default 3)")
    ap.add_argument("--stamp", default=None, help="explicit history suffix (for tests)")
    args = ap.parse_args(argv)
    try:
        action = rotate(args.path, args.max_bytes, max(1, args.keep), stamp=args.stamp)
    except Exception as exc:  # never break a scheduled task over a rotation hiccup
        print("ROTATE warn: %r" % exc, file=sys.stderr)
        return 0
    print("ROTATE %s -> %s" % (args.path, action))
    return 0


if __name__ == "__main__":
    sys.exit(main())
