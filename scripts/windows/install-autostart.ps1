# Starts the shared copy of Atelier automatically when you log in to Windows.
#   powershell -ExecutionPolicy Bypass -File scripts\windows\install-autostart.ps1            install
#   powershell -ExecutionPolicy Bypass -File scripts\windows\install-autostart.ps1 -Remove    remove
# Runs as you, only while you're logged in, with no visible window. No admin rights needed.
param([switch]$Remove, [switch]$StartNow)
$ErrorActionPreference = "Stop"
$name = "Atelier shared server"

if ($Remove) {
  if (Get-ScheduledTask -TaskName $name -ErrorAction SilentlyContinue) {
    Stop-ScheduledTask -TaskName $name -ErrorAction SilentlyContinue
    Unregister-ScheduledTask -TaskName $name -Confirm:$false
    Write-Output "Removed the '$name' task. (A server it already started keeps running until you log out or stop it.)"
  } else { Write-Output "No '$name' task to remove." }
  exit 0
}

$runner = (Resolve-Path (Join-Path $PSScriptRoot "run-shared.ps1")).Path
# conhost --headless runs PowerShell with no window at all (a hidden PowerShell window still flashes).
$action = New-ScheduledTaskAction -Execute "$env:WINDIR\System32\conhost.exe" `
  -Argument "--headless powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"$runner`""
$trigger = New-ScheduledTaskTrigger -AtLogOn -User "$env:USERDOMAIN\$env:USERNAME"
$trigger.Delay = "PT30S"  # let Docker Desktop and Tailscale start first
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
  -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew -StartWhenAvailable
$principal = New-ScheduledTaskPrincipal -UserId "$env:USERDOMAIN\$env:USERNAME" -LogonType Interactive -RunLevel Limited

Register-ScheduledTask -TaskName $name -Action $action -Trigger $trigger -Settings $settings -Principal $principal `
  -Description "Keeps the shared copy of Atelier running on 127.0.0.1:3200 for Tailscale Funnel. See docs/SHARING.md." -Force | Out-Null
Write-Output "Installed: '$name' starts at login. Logs: logs\shared.log"
if ($StartNow) { Start-ScheduledTask -TaskName $name; Write-Output "Started it now." }
