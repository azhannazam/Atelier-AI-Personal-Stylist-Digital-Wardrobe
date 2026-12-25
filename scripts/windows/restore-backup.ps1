# Restores an Atelier backup made by backup.ps1. This REPLACES the current data.
#   powershell -ExecutionPolicy Bypass -File scripts\windows\restore-backup.ps1 -From "<backup folder>" -Yes
#
# Stop the shared server AND the dev server first (see docs/SHARING.md, "Restoring").
# Nothing live changes until everything is ready, and each step can be undone:
#   1. a fresh backup of the current state (safety net)
#   2. the photos are extracted next to the live folder, the database into a new database
#   3. the live photos folder is moved aside to storage.before-restore-<time>
#   4. the restored photos take its place
#   5. the databases swap names: the old one is kept as atelier_before_restore_<time>
# If a step fails, the earlier ones are undone. Because the restore goes into a fresh
# database, it works even if the schema has changed since the backup.
#
# To test a backup without touching anything, restore it elsewhere (both are required):
#   -Database restore_test -StorageDir C:\some\empty\folder     (then drop restore_test)
param(
  [Parameter(Mandatory = $true)][string]$From,
  [switch]$Yes,
  [string]$Database = "atelier",
  [string]$StorageDir
)
$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "env.ps1")
$root = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
# ATELIER_DB_CONTAINER is only for testing these scripts against a throwaway container.
$container = if ($env:ATELIER_DB_CONTAINER) { $env:ATELIER_DB_CONTAINER } else { "atelier-db" }
$live = ($Database -eq "atelier")

# Paths are resolved against the folder you ran this from.
$From = [IO.Path]::GetFullPath($From.Trim().Trim('"').TrimEnd('\', '/'))
foreach ($f in "db.dump", "storage.tar") {
  if (-not (Test-Path -LiteralPath (Join-Path $From $f))) { throw "$From doesn't look like an Atelier backup (missing $f)." }
}
$liveStorage = Get-StorageDir $root
if ($live) {
  if ($StorageDir) { throw "-StorageDir is only for restoring somewhere else (with -Database)." }
  $StorageDir = $liveStorage
} else {
  if ($Database -notmatch '^[a-z][a-z0-9_]{0,40}$' -or $Database -in @("postgres", "template0", "template1") -or $Database -like "atelier_before_restore_*") {
    throw "Use a new name for a test restore, e.g. -Database restore_test."
  }
  if (-not $StorageDir) { throw "A test restore needs -StorageDir too (an empty folder), so the live photos aren't touched." }
  $StorageDir = [IO.Path]::GetFullPath($StorageDir.Trim().Trim('"')).TrimEnd('\', '/')
  if ($StorageDir -ieq $liveStorage -or $StorageDir.StartsWith("$liveStorage\", [StringComparison]::OrdinalIgnoreCase)) {
    throw "-StorageDir points at the live photos folder. Choose another folder for a test restore."
  }
}

if (-not $Yes) {
  Write-Output "This replaces database '$Database' and the photos in '$StorageDir' with the backup in:"
  Write-Output "  $From"
  Write-Output "Run again with -Yes to go ahead."
  exit 1
}

function Invoke-Sql([string]$Db, [string]$Sql) {
  Invoke-Native "SQL ($Sql)" { docker exec $container psql -U atelier -d $Db -v ON_ERROR_STOP=1 -tAc $Sql }
}

if ($live) {
  # (Skipped only when testing against a throwaway container, which no server uses.)
  foreach ($port in $(if ($container -eq "atelier-db") { 3200, 3100 } else { @() })) {
    if (Test-LocalPort $port) { throw "Something is running on port $port (the shared or dev server). Stop it first: see docs/SHARING.md, 'Restoring'." }
  }
  Write-Output "Taking a safety backup of the current data first..."
  & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot "backup.ps1") -Keep 1000
  if ($LASTEXITCODE -ne 0) { throw "The safety backup failed, so nothing was restored." }
}

$stamp = Get-Date -Format "yyyyMMdd_HHmmss"
$staging = "$StorageDir.restoring-$stamp"
$aside = "$StorageDir.before-restore-$stamp"
$newDb = if ($live) { "atelier_restoring_$stamp" } else { $Database }
$oldDb = "atelier_before_restore_$stamp"
$movedAside = $false

try {
  # 2a. Photos into a staging folder next to the target.
  New-Item -ItemType Directory -Force -Path $staging | Out-Null
  Invoke-Native "Extracting photos" { & "$env:WINDIR\System32\tar.exe" -xf (Join-Path $From "storage.tar") -C $staging } | Out-Null

  # 2b. Database into a brand-new database.
  Invoke-Sql "postgres" "DROP DATABASE IF EXISTS $newDb" | Out-Null
  Invoke-Sql "postgres" "CREATE DATABASE $newDb" | Out-Null
  Invoke-Native "Copying the dump" { docker cp (Join-Path $From "db.dump") "${container}:/tmp/atelier-restore.dump" } | Out-Null
  Invoke-Native "pg_restore" { docker exec $container pg_restore -U atelier -d $newDb --no-owner --exit-on-error --single-transaction /tmp/atelier-restore.dump } | Out-Null
  Invoke-Native "Cleanup" { docker exec $container rm -f /tmp/atelier-restore.dump } | Out-Null
  $counts = "$(Invoke-Sql $newDb "SELECT (SELECT count(*) FROM users) || ' users, ' || (SELECT count(*) FROM wardrobe_items) || ' items'")".Trim()

  # 3-4. Swap the photos folders.
  if (Test-Path -LiteralPath $StorageDir) {
    if (-not $live -and @(Get-ChildItem -LiteralPath $StorageDir -Force).Count -gt 0) { throw "-StorageDir isn't empty." }
    Move-Item -LiteralPath $StorageDir -Destination $aside
    $movedAside = $true
  }
  Move-Item -LiteralPath $staging -Destination $StorageDir

  # Test hook for the undo path; honoured only against a throwaway container.
  if ($env:ATELIER_RESTORE_FAIL_AT -eq "db-swap" -and $container -ne "atelier-db") { throw "Injected failure before the database swap" }

  # 5. Swap the databases (live only).
  if ($live) {
    Invoke-Sql "postgres" "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = 'atelier' AND pid <> pg_backend_pid()" | Out-Null
    Invoke-Sql "postgres" "ALTER DATABASE atelier RENAME TO $oldDb" | Out-Null
    try {
      Invoke-Sql "postgres" "ALTER DATABASE $newDb RENAME TO atelier" | Out-Null
    } catch {
      Invoke-Sql "postgres" "ALTER DATABASE $oldDb RENAME TO atelier" | Out-Null
      throw
    }
  }
} catch {
  $err = $_.Exception.Message
  # Undo: photos back, staging and the new database removed. The live database was only
  # replaced in the very last step, which undoes itself above.
  try { Invoke-Native "Cleanup" { docker exec $container rm -f /tmp/atelier-restore.dump } | Out-Null } catch {}
  if ($movedAside -and (Test-Path -LiteralPath $aside)) {
    if (Test-Path -LiteralPath $StorageDir) { Move-Item -LiteralPath $StorageDir -Destination "$staging.failed" -ErrorAction SilentlyContinue }
    Move-Item -LiteralPath $aside -Destination $StorageDir -ErrorAction SilentlyContinue
  }
  foreach ($d in $staging, "$staging.failed") { if (Test-Path -LiteralPath $d) { Remove-Item -LiteralPath $d -Recurse -Force -ErrorAction SilentlyContinue } }
  if ($live) { try { Invoke-Sql "postgres" "DROP DATABASE IF EXISTS $newDb" | Out-Null } catch {} }
  Write-Output "Restore FAILED and was undone: $err"
  exit 1
}

Write-Output "Restored $counts into '$Database', photos into $StorageDir"
if ($live) {
  Write-Output "The previous data is kept, in case you need it back:"
  Write-Output "  database: $oldDb   (remove later: docker exec atelier-db psql -U atelier -d postgres -c `"DROP DATABASE $oldDb`")"
  if ($movedAside) { Write-Output "  photos:   $aside" }
  Write-Output "Sign-ins, sessions and invites are as they were when the backup was made."
}
