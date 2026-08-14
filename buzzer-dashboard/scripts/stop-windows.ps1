$ErrorActionPreference = "Stop"

$projectDirectory = Split-Path -Parent $PSScriptRoot
$logDirectory = Join-Path $projectDirectory ".startup-logs"
$pidFile = Join-Path $logDirectory "dashboard.pid"

$targetPids = @()

if (Test-Path -LiteralPath $pidFile) {
  $pidText = (Get-Content -LiteralPath $pidFile -Raw).Trim()
  if ($pidText) {
    $targetPids += [int]$pidText
  }
}

$listenerPid = Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue |
  Select-Object -First 1 -ExpandProperty OwningProcess
if ($listenerPid) {
  $targetPids += [int]$listenerPid
}

$targetPids = $targetPids | Sort-Object -Unique

if (-not $targetPids) {
  Write-Host "No dashboard process is listening on port 8000."
  exit 0
}

foreach ($id in $targetPids) {
  try {
    $process = Get-Process -Id $id -ErrorAction Stop
    Stop-Process -Id $process.Id -Force
    Write-Host "Stopped dashboard process $($process.Id)."
  }
  catch {
    Write-Host "Dashboard process $id is not running."
  }
}

Remove-Item -LiteralPath $pidFile -Force -ErrorAction SilentlyContinue
