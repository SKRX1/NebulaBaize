# Restart the STANDALONE gateway that owns THIS repo, onto its current listen port.
# Unlike _restart_8099.ps1 (which discovers whoever listens on 8099), this is fired
# DETACHED by the gateway itself (POST /api/gateway-restart) to relaunch after a port
# change, so:
#   * it locates THIS repo's gateway by its command line (runtime\gateway.py under the
#     directory this script lives in) -- not by a fixed port and not by a hardcoded PID.
#     Two copies of the project on different ports/paths are disambiguated by path.
#   * it does NOT abort on self-ancestry: a detached child killing its own parent worker
#     is exactly the intended self-restart.
#   * the parent (run_standalone.bat :loop, or the watchdog) relaunches it; the relaunched
#     process reads data/gateway_port.json in run_server and binds the NEW port.
# ASCII-only output + on-disk report + start grace. Usage:
#   powershell -NoProfile -ExecutionPolicy Bypass -File _restart_gateway.ps1 [-DryRun]
param([switch]$DryRun)
$ErrorActionPreference = "SilentlyContinue"
$report = Join-Path $env:USERPROFILE "strata_snapshots\_restart_gateway_report.txt"
$dir = Split-Path $report -Parent
if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Force -Path $dir | Out-Null }
function Log($msg) { $msg | Out-File -Encoding ascii -Append $report }

# The gateway we must restart is the runtime\gateway.py under THIS repo (this script sits in
# <repo>\tools\, so the repo root is the parent of our own directory).
$scriptDir = Split-Path $MyInvocation.MyCommand.Path -Parent
$repoRoot  = Split-Path $scriptDir -Parent
$gwPath    = Join-Path $repoRoot "runtime\gateway.py"
$gwPath    = (Resolve-Path -LiteralPath $gwPath).Path   # canonical, to match the cmdline
"start $(Get-Date -Format o)" | Out-File -Encoding ascii $report
Log "repoRoot=$repoRoot gwPath=$gwPath dryrun=$DryRun"

# ---- find this repo's gateway process(es) by command line, then the LISTENING one ----
$gwPids = @()
foreach ($proc in (Get-CimInstance Win32_Process -Filter "Name='python.exe'")) {
    if ($proc.CommandLine -and $proc.CommandLine -like "*$gwPath*" -and $proc.CommandLine -like "*--serve*") {
        $gwPids += [int]$proc.ProcessId
    }
}
if ($gwPids.Count -eq 0) {
    Log "ABORT: no --serve gateway process for this repo found on the command line"
    Log "VERDICT: CHECK (nothing to restart -- start it first, e.g. double-click the launcher)"; exit 1
}
Log "this-repo-gateway-pids: $($gwPids -join ',')"

$listening = @{}
foreach ($l in (netstat -ano | Select-String "LISTENING")) {
    $f = ($l -split '\s+')
    $lp = $f[-1]
    if ($lp -match '^\d+$' -and $gwPids -contains [int]$lp) { $listening[[int]$lp] = $true }
}
$listener = $null
foreach ($k in $listening.Keys) { $listener = $k }   # pick the worker holding the socket
if (-not $listener) {
    Log "ABORT: none of this repo's gateway pids is LISTENING (maybe still loading)"
    Log "VERDICT: CHECK"; exit 1
}
Log "listener=$listener"

$parent = (Get-CimInstance Win32_Process -Filter "ProcessId=$listener").ParentProcessId
Log "parent=$parent"

if ($DryRun) { Log "VERDICT: DRY-RUN PASS (listener+parent discovered, would kill $listener)"; exit 0 }

# ---- graceful relaunch: kill the worker; its parent (:loop / watchdog) respawns it ----
"grace-8s" | Out-File -Encoding ascii -Append $report
Start-Sleep -Seconds 8
Stop-Process -Id $listener -Force
Log "killed-listener: $listener"
Start-Sleep -Seconds 10
Log "VERDICT: FIRED (killed $listener; parent $parent relaunches onto the port file's value)"
