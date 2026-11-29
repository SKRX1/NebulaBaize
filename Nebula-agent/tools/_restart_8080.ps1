# ASCII-only. Restart the 8080 engine worker so the edited strata-iq3_s.json (slots=12, mib=24576) loads.
# Dynamic discovery only (never hardcode the PID). Writes an on-disk report.
$ErrorActionPreference = 'SilentlyContinue'
$report = 'C:\Users\sk\strata_snapshots\_restart_8080_report.txt'
New-Item -ItemType Directory -Force -Path (Split-Path $report) | Out-Null
$log = @()
$log += "restart-8080 begin " + (Get-Date -Format o)

function Get-ListenerPid($port) {
  $c = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
  if ($c) { return ($c.OwningProcess | Select-Object -First 1) }
  return $null
}

$old = Get-ListenerPid 8080
$log += "old-listener-pid=" + $old

if ($old) {
  $pp = (Get-CimInstance Win32_Process -Filter "ProcessId=$old" -ErrorAction SilentlyContinue).ParentProcessId
  $log += "old-listener-parent=" + $pp
  Stop-Process -Id $old -Force -ErrorAction SilentlyContinue
  $log += "killed-listener=" + $old
} else {
  $log += "no 8080 listener to kill"
}

# poll up to ~20s for a new listener (launcher self-respawn)
$new = $null
for ($i = 0; $i -lt 20; $i++) {
  Start-Sleep -Seconds 1
  $n = Get-ListenerPid 8080
  if ($n -and ($n -ne $old)) { $new = $n; break }
}
$log += "new-listener-pid=" + $new

# verify the new params actually loaded via /metrics
try {
  $m = Invoke-RestMethod -Uri 'http://127.0.0.1:8080/metrics' -TimeoutSec 8
  $log += "AFTER slots=" + $m.engine.conversation_cache_slots + " mib=" + $m.engine.conversation_cache_mib
} catch {
  $log += "metrics-after ERR " + $_.Exception.Message
}
$log += "restart-8080 end " + (Get-Date -Format o)
$log | Set-Content -Path $report -Encoding ASCII
Write-Output ($log -join "`n")
