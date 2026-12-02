# _e2e_verify_restart.ps1 -- persistent end-to-end verifier for the shared recovery-code
# bridge (POST /api/private-recovery/verify-code), ASCII-only, self-contained.
#
# It restarts the standalone gateway 8099 (kill the CURRENT listener; the launcher loop
# relaunches it -- PID discovered at RUNTIME via netstat, never hardcoded), then POSTs
# verify-code against the NEW listener to prove the bridge is LIVE and the comparison is
# load-bearing (wrong code -> ok:false), and, when a plaintext recovery code is supplied,
# proves the recognise leg too (correct code -> ok:true -> unlock).
#
# SELF-SUICIDE CAVEAT: this agent's own MCP subprocess hangs under the 8099 worker tree.
# When invoked BY the agent, run it DETACHED (Start-Process ... -File ...), otherwise the
# synchronous caller gets killed together with the listener it stops.
#
# Both legs run when plaintext is given; without it only the wrong-code differential runs
# (the true leg is left for the owner's plaintext, since the local store keeps only a hash).
#
#   Usage (detached):
#     powershell -NoProfile -ExecutionPolicy Bypass -File _e2e_verify_restart.ps1 [-DryRun]
#   Env for the plaintext leg (optional):
#     set E2E_RECOV_PLAIN=<owner recovery code plaintext>
#   Report: %USERPROFILE%\strata_snapshots\_e2e_verify_report.txt
param([switch]$DryRun)
$ErrorActionPreference = "SilentlyContinue"
$report = Join-Path $env:USERPROFILE "strata_snapshots\_e2e_verify_report.txt"
$dir = Split-Path $report -Parent
if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Force -Path $dir | Out-Null }
function Log($m) { $m | Out-File -Encoding ascii -Append $report }
"=== e2e start $(Get-Date -Format o) ===" | Out-File -Encoding ascii $report

function Get-Listener {
    foreach ($l in (netstat -ano | Select-String ":8099" | Select-String "LISTENING")) {
        $p = ($l -split '\s+')[-1]
        if ($p -match '^\d+$') { return [int]$p }
    }
    return $null
}

function Post-Code($label, $payload, $expect) {
    $r = Invoke-WebRequest -Uri "http://127.0.0.1:8099/api/private-recovery/verify-code" `
        -Method POST -ContentType "application/json" -Body $payload -UseBasicParsing
    $txt = $r.Content
    Log "TEST ${label}: sent=$payload -> $txt"
    if ($expect -eq "true")  { if ($txt -match '"ok"\s*:\s*true')  { Log "  VERDICT PASS" }  else { Log "  VERDICT FAIL (expected ok true)" } }
    if ($expect -eq "false") { if ($txt -match '"ok"\s*:\s*false') { Log "  VERDICT PASS" }  else { Log "  VERDICT FAIL (expected ok false)" } }
}

$old = Get-Listener
if (-not $old) { Log "ABORT: no listener on 8099 at start"; exit 1 }
Log "old-listener=$old dryrun=$DryRun"
if ($DryRun) { Log "VERDICT: DRY-RUN PASS (listener discovered, would kill+relaunch then POST)"; exit 0 }

Stop-Process -Id $old -Force
Log "killed-listener=$old"

$newPid = $null
for ($i = 0; $i -lt 30; $i++) {
    Start-Sleep -Seconds 1
    $c = Get-Listener
    if ($c -and $c -ne $old) { $newPid = $c; break }
}
if (-not $newPid) { Log "FAIL: no new distinct listener after 30s"; exit 1 }
Log "new-listener=$newPid (PID changed OK)"

# leg 1 (always): wrong-code differential -- proves endpoint LIVE on the new listener and
# the comparison is load-bearing (must answer false, not a constant-true fake green).
Post-Code "WRONGCODE" '{"code":"definitely-not-the-recovery-code-ZZZ"}' "false"

# leg 2 (only when plaintext supplied): the recognise leg -> ok:true -> unlock.
$plaintext = $env:E2E_RECOV_PLAIN
if ($plaintext) {
    $body = '{"code":"' + $plaintext + '"}'
    Post-Code "PLAINTEXT" $body "true"
} else {
    Log "PLAINTEXT: not provided (env E2E_RECOV_PLAIN empty) -> true leg left for owner plaintext"
}
"=== e2e done $(Get-Date -Format o) ===" | Out-File -Encoding ascii -Append $report
