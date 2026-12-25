# Backs up Atelier: the database (pg_dump, custom format) and the photos folder.
#   npm run backup                          run one now
#   npm run backup:install / backup:remove  nightly at 03:00 (see install-backup.ps1)
# Each run makes a dated folder in the backup location with db.dump, storage.tar and
# manifest.json, checks the dump, and keeps the newest $Keep backups.
# Backup location: BACKUP_DIR in .env, or "%USERPROFILE%\Atelier Backups" (outside the project,
# so deleting the project doesn't delete the backups). Restore with restore-backup.ps1.
# If a backup fails, LAST_BACKUP_FAILED.txt appears in the backup location (removed by the next
# successful backup) and the script exits non-zero so Task Scheduler retries it.
param([int]$Keep = 14)
$ErrorActionPreference = "Stop"
$root = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
. (Join-Path $PSScriptRoot "env.ps1")
Set-Location -LiteralPath $root
New-Item -ItemType Directory -Force -Path "logs" | Out-Null
$log = Join-Path $root "logs\backup.log"
function Write-Log($msg) {
  $line = "[{0:yyyy-MM-dd HH:mm:ss}] {1}" -f (Get-Date), $msg
  Add-Content -LiteralPath $log -Value $line
  Write-Output $line
}
if ($Keep -lt 1) { Write-Log "Backup FAILED: -Keep must be at least 1."; exit 1 }

# ATELIER_DB_CONTAINER is only for testing these scripts against a throwaway container.
$container = if ($env:ATELIER_DB_CONTAINER) { $env:ATELIER_DB_CONTAINER } else { "atelier-db" }
$dest = Get-BackupDir $root
$storage = Get-StorageDir $root
$failMarker = Join-Path $dest "LAST_BACKUP_FAILED.txt"
$stamp = Get-Date -Format "yyyy-MM-dd_HHmmss"
$target = Join-Path $dest $stamp
$partial = "$target.partial"

try {
  New-Item -ItemType Directory -Force -Path $dest | Out-Null
  if (-not (Test-Path -LiteralPath $storage)) { throw "Photos folder not found: $storage" }

  # Docker Desktop may still be starting (e.g. right after the PC wakes): wait up to 10 minutes.
  $deadline = (Get-Date).AddMinutes(10)
  while ($true) {
    $ErrorActionPreference = "Continue"
    docker exec $container pg_isready -U atelier -d atelier *> $null
    $ready = ($LASTEXITCODE -eq 0)
    $ErrorActionPreference = "Stop"
    if ($ready) { break }
    if ((Get-Date) -gt $deadline) { throw "The database container isn't running (is Docker Desktop started?)" }
    Start-Sleep -Seconds 15
  }

  New-Item -ItemType Directory -Force -Path $partial | Out-Null
  Write-Log "Backup started -> $target"

  # 1. Database. Dumped inside the container and copied out (piping binary through PowerShell
  #    would corrupt it), then checked: the dump lists its contents and the copy is the same size.
  Invoke-Native "pg_dump" { docker exec $container pg_dump -U atelier -d atelier -Fc -f /tmp/atelier-backup.dump } | Out-Null
  $dump = Join-Path $partial "db.dump"
  Invoke-Native "Copying the dump" { docker cp "${container}:/tmp/atelier-backup.dump" $dump } | Out-Null
  $entries = @(Invoke-Native "Dump check" { docker exec $container pg_restore --list /tmp/atelier-backup.dump }).Count
  $inside = [long]("$(Invoke-Native 'Dump size' { docker exec $container stat -c %s /tmp/atelier-backup.dump })".Trim())
  $dbSize = (Get-Item -LiteralPath $dump).Length
  if ($entries -lt 10 -or $dbSize -ne $inside) { throw "The dump failed its check ($entries entries, $dbSize of $inside bytes copied)" }
  Invoke-Native "Cleanup" { docker exec $container rm -f /tmp/atelier-backup.dump } | Out-Null

  $counts = "$(Invoke-Native 'Counting' { docker exec $container psql -U atelier -d atelier -tAc "SELECT (SELECT count(*) FROM users) || ',' || (SELECT count(*) FROM wardrobe_items)" })".Trim()
  $users, $items = $counts.Split(",")

  # 2. Photos, with Windows' built-in tar (photos are already compressed, so no gzip).
  $tar = Join-Path $partial "storage.tar"
  Invoke-Native "Archiving photos" { & "$env:WINDIR\System32\tar.exe" -cf $tar -C $storage . } | Out-Null
  $tarSize = (Get-Item -LiteralPath $tar).Length

  $manifest = [ordered]@{
    createdAt = (Get-Date).ToString("o"); users = [int]$users; wardrobeItems = [int]$items
    dbDumpBytes = $dbSize; storageTarBytes = $tarSize; dumpEntries = $entries
    restore = "powershell -ExecutionPolicy Bypass -File scripts\windows\restore-backup.ps1 -From `"$target`" -Yes"
  }
  Write-Utf8NoBom (Join-Path $partial "manifest.json") ($manifest | ConvertTo-Json)
  Rename-Item -LiteralPath $partial -NewName (Split-Path $target -Leaf)
  Write-Log ("Backup OK: {0} users, {1} items, database {2:N0} KB, photos {3:N0} KB" -f $users, $items, ($dbSize / 1KB), ($tarSize / 1KB))
  if (Test-Path -LiteralPath $failMarker) { Remove-Item -LiteralPath $failMarker -Force }

  # 3. Keep the newest $Keep. Only complete Atelier backups count or are ever deleted: a dated
  #    folder holding manifest.json and db.dump. Ordered by when they were made, not by name.
  $backups = Get-ChildItem -LiteralPath $dest -Directory |
    Where-Object { $_.Name -match '^\d{4}-\d{2}-\d{2}_\d{4}(\d{2})?$' -and (Test-Path -LiteralPath (Join-Path $_.FullName "manifest.json")) -and (Test-Path -LiteralPath (Join-Path $_.FullName "db.dump")) } |
    ForEach-Object {
      $made = $_.CreationTime
      try { $made = [datetime]((Get-Content -LiteralPath (Join-Path $_.FullName "manifest.json") -Raw | ConvertFrom-Json).createdAt) } catch {}
      [pscustomobject]@{ Dir = $_; Made = $made }
    } | Sort-Object Made -Descending
  foreach ($b in ($backups | Select-Object -Skip $Keep)) {
    Remove-Item -LiteralPath $b.Dir.FullName -Recurse -Force
    Write-Log "Removed old backup $($b.Dir.Name)"
  }
  # Leftovers of runs that were killed part-way.
  Get-ChildItem -LiteralPath $dest -Directory -Filter "*.partial" |
    Where-Object { $_.Name -match '^\d{4}-\d{2}-\d{2}_\d{4,6}\.partial$' -and $_.LastWriteTime -lt (Get-Date).AddDays(-1) } |
    ForEach-Object { Remove-Item -LiteralPath $_.FullName -Recurse -Force; Write-Log "Removed unfinished backup $($_.Name)" }
} catch {
  $msg = $_.Exception.Message
  Write-Log "Backup FAILED: $msg"
  if (Test-Path -LiteralPath $partial) { Remove-Item -LiteralPath $partial -Recurse -Force -ErrorAction SilentlyContinue }
  try { Invoke-Native "Cleanup" { docker exec $container rm -f /tmp/atelier-backup.dump } | Out-Null } catch {}
  try {
    New-Item -ItemType Directory -Force -Path $dest | Out-Null
    Write-Utf8NoBom $failMarker ("The Atelier backup failed at {0:yyyy-MM-dd HH:mm}:`r`n{1}`r`n`r`nSee logs\backup.log in the project. This file is removed by the next successful backup.`r`n" -f (Get-Date), $msg)
  } catch {}
  exit 1
}
