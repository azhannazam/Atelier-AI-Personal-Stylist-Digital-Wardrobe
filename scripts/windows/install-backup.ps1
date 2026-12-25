# Nightly Atelier backup at 03:00 (or as soon as the PC is on, if it was off or asleep then).
#   powershell -ExecutionPolicy Bypass -File scripts\windows\install-backup.ps1           install
#   powershell -ExecutionPolicy Bypass -File scripts\windows\install-backup.ps1 -Remove   remove
# Runs as you, with no window. No admin rights needed.
param([switch]$Remove, [string]$At = "03:00")
$ErrorActionPreference = "Stop"
$name = "Atelier nightly backup"

if ($Remove) {
  if (Get-ScheduledTask -TaskName $name -ErrorAction SilentlyContinue) {
    Unregister-ScheduledTask -TaskName $name -Confirm:$false
    Write-Output "Removed the '$name' task. Existing backups were kept."
  } else { Write-Output "No '$name' task to remove." }
  exit 0
}

$script = (Resolve-Path (Join-Path $PSScriptRoot "backup.ps1")).Path
# PowerShell directly (not via conhost --headless, which always reports success), so Task
# Scheduler sees a failed backup and retries it. A window may flash briefly at 03:00.
$action = New-ScheduledTaskAction -Execute "$env:WINDIR\System32\WindowsPowerShell\v1.0\powershell.exe" `
  -Argument "-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$script`""
$trigger = New-ScheduledTaskTrigger -Daily -At $At
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable `
  -ExecutionTimeLimit (New-TimeSpan -Hours 2) -MultipleInstances IgnoreNew `
  -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 15)
$principal = New-ScheduledTaskPrincipal -UserId "$env:USERDOMAIN\$env:USERNAME" -LogonType Interactive -RunLevel Limited
Register-ScheduledTask -TaskName $name -Action $action -Trigger $trigger -Settings $settings -Principal $principal `
  -Description "Backs up Atelier's database and photos every night. See docs/SHARING.md." -Force | Out-Null
Write-Output "Installed: '$name' runs daily at $At (or at the next chance if the PC was off), retrying up to 3 times. Log: logs\backup.log"
