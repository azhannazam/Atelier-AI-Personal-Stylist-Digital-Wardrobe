# Shared helpers for the Windows ops scripts (dot-sourced).

# Reads NAME from .env: NAME=value, NAME="value" or NAME='value', optional "export " and a
# trailing # comment. Returns $null when it isn't set.
function Get-EnvValue([string]$Name, [string]$Root) {
  $file = Join-Path $Root ".env"
  if (-not (Test-Path -LiteralPath $file)) { return $null }
  foreach ($line in [IO.File]::ReadAllLines($file)) {
    $m = [regex]::Match($line, "^\s*(?:export\s+)?$Name\s*=\s*(?:`"([^`"]*)`"|'([^']*)'|([^#\s][^#]*?))?\s*(?:#.*)?$")
    if ($m.Success) {
      foreach ($g in 1, 2, 3) { if ($m.Groups[$g].Success) { return $m.Groups[$g].Value } }
      return ""
    }
  }
  return $null
}

function Get-StorageDir([string]$Root) {
  $s = Get-EnvValue "STORAGE_DIR" $Root
  if (-not $s) { $s = "./storage" }
  if (-not [IO.Path]::IsPathRooted($s)) { $s = Join-Path $Root $s }
  return [IO.Path]::GetFullPath($s).TrimEnd('\', '/')
}

function Get-BackupDir([string]$Root) {
  $d = Get-EnvValue "BACKUP_DIR" $Root
  if (-not $d) { $d = Join-Path $env:USERPROFILE "Atelier Backups" }
  if (-not [IO.Path]::IsPathRooted($d)) { $d = Join-Path $Root $d }
  return [IO.Path]::GetFullPath($d).TrimEnd('\', '/')
}

function Test-LocalPort([int]$Port) {
  $c = New-Object System.Net.Sockets.TcpClient
  try { $c.Connect("127.0.0.1", $Port); return $true } catch { return $false } finally { $c.Dispose() }
}

# Runs a native command, returns its stdout, throws with its output if it fails.
function Invoke-Native([string]$What, [scriptblock]$Command) {
  # PowerShell 5.1 turns redirected native stderr into errors; with "Stop" the first line would throw.
  $ErrorActionPreference = "Continue"
  $out = & $Command 2>&1 | ForEach-Object { "$_" }
  if ($LASTEXITCODE -ne 0) { throw "$What failed: $($out -join ' ')" }
  return $out
}

function Write-Utf8NoBom([string]$Path, [string]$Text) {
  [IO.File]::WriteAllText($Path, $Text, (New-Object System.Text.UTF8Encoding($false)))
}
