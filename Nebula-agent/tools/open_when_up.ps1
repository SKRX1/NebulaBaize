# Open the gateway page in the default browser the moment its port accepts a TCP
# connection. Replaces the old `ping -n 4` delay in run_standalone.bat: a loopback
# ping on Windows measurably costs ~18.8s (large fixed per-packet cost), so the tab
# waited ~18s for a gateway that binds in ~0.36s. This probe connects instantly and
# only sleeps 100ms between attempts, worst-case 12s backstop so it never hangs.
# Self-contained ASCII (chcp-robust): takes -Port, optional -TimeoutSec.
param([int]$Port = 8099, [double]$TimeoutSec = 12)
$deadline = (Get-Date).AddSeconds($TimeoutSec)
$ok = $false
while ((Get-Date) -lt $deadline) {
    try {
        $c = New-Object System.Net.Sockets.TcpClient
        $c.Connect("127.0.0.1", $Port)
        $c.Close()
        $ok = $true
        break
    } catch {
        Start-Sleep -Milliseconds 100
    }
}
try { Start-Process "http://127.0.0.1:$Port" } catch {}
# exit 0 even on timeout (the browser open is best-effort, never block the launcher)
