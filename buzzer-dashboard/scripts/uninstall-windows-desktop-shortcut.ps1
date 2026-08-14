$ErrorActionPreference = "Stop"

$desktopDirectory = [Environment]::GetFolderPath("Desktop")
$shortcutPath = Join-Path $desktopDirectory "Start Smart Buzzer.lnk"
$stopShortcutPath = Join-Path $desktopDirectory "Stop Smart Buzzer.lnk"

$removed = $false

foreach ($path in @($shortcutPath, $stopShortcutPath)) {
  if (Test-Path -LiteralPath $path) {
    Remove-Item -LiteralPath $path -Force
    Write-Host "Removed '$path'."
    $removed = $true
  }
}

if (-not $removed) {
  Write-Host "Smart Buzzer desktop shortcuts are not installed."
}
