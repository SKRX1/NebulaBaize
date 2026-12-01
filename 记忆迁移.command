#!/usr/bin/env bash
# macOS: first time, run  chmod +x 记忆迁移.command  once,
#        afterwards double-click it (it may need  right-click > Open  past Gatekeeper).
# ============================================================================
#  NebulaBaize one-click migration EXPORT (Linux / macOS).
#  Run  ./记忆迁移.sh   (or double-click the .command on macOS) to pack
#  everything that is NOT in git -- the autonomous memory (.Nebula-memory/), API
#  keys (.Nebula-secrets/), the semantic.db FTS index + key data files, plus all
#  tracked source/config -- into ONE zip dropped right next to this folder (no
#  hardcoded drive). Copy that zip to the new machine, unzip anywhere, then run
#  ./setup.sh to finish the install: it rebuilds the venv and re-points every
#  absolute path (mcp/bat/fs-allowlist + app.js GLOBAL_ROOT) to the new location.
# ============================================================================
set -u
export PYTHONUTF8=1
export PYTHONIOENCODING=utf-8

# double-clicked .command launches via Finder in a non-login shell that often
# lacks /usr/local & /opt/homebrew on PATH -- prepend the usual python homes.
export PATH="$PATH:/usr/local/bin:/opt/homebrew/bin:/usr/bin"

ROOT="$(cd "$(dirname "$0")" && pwd)"
PACK="$ROOT/Nebula-agent/tools/migrate_export.py"

if [ ! -f "$PACK" ]; then
    echo "[ERROR] 找不到 $PACK （仓库不完整？）"
    exit 1
fi

PY=""
for c in python3 python; do
    if [ -z "$PY" ] && command -v "$c" >/dev/null 2>&1 && "$c" -c 'import sys;sys.exit(0 if sys.version_info>=(3,8) else 1)' >/dev/null 2>&1; then
        PY="$c"
    fi
done

if [ -z "$PY" ]; then
    echo "[ERROR] 未找到 Python 3。请先安装（Linux: sudo apt install python3；macOS: brew install python）后重试。"
    exit 1
fi

# pass-through: ./记忆迁移.sh --no-db ships the smallest zip WITHOUT the
# semantic.db (rebuild it on the target by telling Nebula to do so).
# No args = default = ships the whole db (out-of-the-box recall).
echo "[migrate] using python: $PY"
"$PY" "$PACK" "$@"
