#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Rotate every *.jsonl in a directory (handle-safe). Wraps rotate_jsonl.rotate.

Scheduled daily so the live observation logs (rounds/turn/judge_stream/recycle-trace...)
cannot grow unbounded. A shell `for %f in (...) do ...` is fragile to escape/quote, so
the loop lives here in a dependency-free, TESTABLE tool instead.

Usage: python rotate_logs.py <dir> [--max-bytes N] [--keep K]
  Rotates every *.jsonl directly inside <dir>. Exits 0 even on per-file errors.
"""
from __future__ import annotations

import argparse
import os
import sys

# mirror server.py's dual-import path so this runs both as a package module and as a
# directly-invoked script (tools/ being sys.path[0]).
try:
    from rotate_jsonl import rotate
except ImportError:  # pragma: no cover
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from rotate_jsonl import rotate


def rotate_dir(d, max_bytes, keep):
    """Rotate each *.jsonl in d. Returns list of (filename, action)."""
    results = []
    for name in sorted(os.listdir(d)):
        if not name.endswith(".jsonl"):
            continue
        p = os.path.join(d, name)
        if not os.path.isfile(p):
            continue
        try:
            act = rotate(p, max_bytes, keep)
        except Exception as exc:  # one bad file must not abort the rest
            act = "error(%r)" % exc
        results.append((name, act))
    return results


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description="Rotate all live *.jsonl in a directory")
    ap.add_argument("dir", help="directory whose *.jsonl files should be rotated")
    ap.add_argument("--max-bytes", type=int, default=4194304,
                    help="rotate when a file exceeds this many bytes (default 4 MiB)")
    ap.add_argument("--keep", type=int, default=3,
                    help="how many timestamped history copies to keep per log (default 3)")
    args = ap.parse_args(argv)
    try:
        for name, act in rotate_dir(args.dir, args.max_bytes, max(1, args.keep)):
            print("ROTATE %s -> %s" % (name, act))
    except Exception as exc:
        print("ROTATE warn: %r" % exc, file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
