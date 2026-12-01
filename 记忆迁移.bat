@echo off
chcp 65001 >nul
REM ============================================================================
REM  NebulaBaize one-click migration EXPORT (Windows).
REM  Double-click to pack everything that is NOT in git (the autonomous memory
REM  .Nebula-memory/, API keys .Nebula-secrets/, the semantic.db FTS index and
REM  key data files, plus all tracked source/config) into ONE zip dropped right
REM  next to this folder -- no hardcoded drive letter. Copy that zip to a new
REM  machine, unzip anywhere, then double-click setup.bat to finish the install
REM  (it re-points every absolute path, including app.js GLOBAL_ROOT, to the new
REM  location). The venv is NOT shipped - setup rebuilds it on the target.
REM ============================================================================
set "ROOT=%~dp0"
set "PACK=%ROOT%Nebula-agent\tools\migrate_export.py"

if not exist "%PACK%" (
  echo [ERROR] 找不到 %PACK% （仓库不完整？）
  pause
  exit /b 1
)

REM --- locate any python3 (migration packing is pure stdlib, no venv needed) ---
set "PY="
for /f "delims=" %%i in ('py -3 -c "import sys;print(sys.executable)" 2^>nul') do if not defined PY set "PY=%%i"
if not defined PY ( for /f "delims=" %%i in ('where python 2^>nul') do if not defined PY set "PY=%%i" )
if not defined PY ( for /f "delims=" %%i in ('where python3 2^>nul') do if not defined PY set "PY=%%i" )

if not defined PY (
  echo [ERROR] 未找到 Python。请先安装 Python 3.10+ 或先双击 setup.bat 建好 venv 后重试。
  pause
  exit /b 1
)

echo [migrate] using python: %PY%
REM   pass-through: `记忆迁移.bat --no-db` ships the smallest zip WITHOUT the
REM   semantic.db (rebuild it on the target by telling Nebula to do so).
REM   No args = default = ships the whole db (out-of-the-box recall).
"%PY%" "%PACK%" %*
echo.
pause
