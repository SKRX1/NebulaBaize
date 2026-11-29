"""
Dual-drive bundle backup entry point -- thin forwarder to backup-bundle.py.

Why: the sibling workspace (E:/Nebula/星云交易系统, the Nebula trading system) standardises on the name
"_dual_backup.py" for its E/F dual-drive bundle tool. This repo's authoritative
tool is the git-tracked "backup-bundle.py" (it does the E primary + F independent-
drive mirror, self-verifies via clone rehearsal + MD5, and prunes to keep-N).
To keep cross-workspace commands identical WITHOUT touching the stable tracked
tool, this is a one-liner forwarder: it passes every argv straight through to
backup-bundle.py in the same directory (same interpreter) and propagates its
exit code unchanged. No business logic lives here -- so a rename or behaviour
change is always owned by backup-bundle.py alone (single source of truth).

Usage (identical to backup-bundle.py):
  python tools/_dual_backup.py [DEST_DIR] [--keep N] [--no-mirror]
"""
import os
import sys
import subprocess


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    target = os.path.join(here, "backup-bundle.py")
    if not os.path.isfile(target):
        sys.stderr.write("_dual_backup.py: forwarder target missing: %s\n" % target)
        return 2
    # Inherit stdout/stderr (no capture) so the child's real-time progress and its
    # Chinese backup paths stream straight through; forward argv verbatim; propagate rc.
    return subprocess.call([sys.executable, target] + sys.argv[1:])


if __name__ == "__main__":
    sys.exit(main())
