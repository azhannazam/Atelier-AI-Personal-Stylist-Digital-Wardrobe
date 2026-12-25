# Keeps the shared copy of Atelier running (see docs/SHARING.md). Started at login by the
# "Atelier shared server" scheduled task (install-autostart.ps1). Safe to run by hand too.
#  - waits for the database (Docker Desktop starts it at login), however long that takes
#  - does nothing if something already listens on port 3200
#  - restarts the server if it stops; output goes to logs\shared.log
$ErrorActionPreference = "Stop"
$root = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
Set-Location -LiteralPath $root
New-Item -ItemType Directory -Force -Path "logs" | Out-Null
$log = Join-Path $root "logs\shared.log"

function Write-Log($msg) { Add-Content -LiteralPath $log -Value ("[{0:yyyy-MM-dd HH:mm:ss}] [autostart] {1}" -f (Get-Date), $msg) }
function Test-Port($port) {
  $c = New-Object System.Net.Sockets.TcpClient
  try { $c.Connect("127.0.0.1", $port); return $true } catch { return $false } finally { $c.Dispose() }
}

function Limit-Log {
  if ((Test-Path -LiteralPath $log) -and (Get-Item -LiteralPath $log).Length -gt 5MB) {
    Move-Item -LiteralPath $log -Destination "$log.old" -Force
  }
}
Limit-Log

if (Test-Port 3200) { Write-Log "Port 3200 is already in use; not starting another copy."; exit 0 }

Write-Log "Waiting for the database on 127.0.0.1:5433..."
$waited = 0
while (-not (Test-Port 5433)) {
  Start-Sleep -Seconds 5
  $waited += 5
  if ($waited % 900 -eq 0) { Write-Log "Still waiting for the database after $($waited / 60) minutes. Is Docker Desktop running?" }
}
Start-Sleep -Seconds 5  # give Postgres a moment to accept connections after the port opens

if (-not (Test-Path -LiteralPath ".next-shared\BUILD_ID")) { Write-Log "No shared build. Run: npm run build:shared"; exit 1 }

while ($true) {
  Limit-Log
  Write-Log "Starting the shared server."
  # Relative paths only: the project path contains '&', which cmd would treat as a separator.
  & cmd.exe /d /c "node scripts\start-shared.mjs >> logs\shared.log 2>&1"
  Write-Log "Shared server stopped (exit code $LASTEXITCODE). Restarting in 15 seconds."
  Start-Sleep -Seconds 15
  if (Test-Port 3200) { Write-Log "Something else took port 3200; stopping the keep-alive loop."; exit 0 }
}
