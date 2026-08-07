$ErrorActionPreference = "Stop"

$startupDirectory = [Environment]::GetFolderPath("Startup")
$shortcutPath = Join-Path $startupDirectory "Smart Buzzer Dashboard.lnk"

if (Test-Path -LiteralPath $shortcutPath) {
  Remove-Item -LiteralPath $shortcutPath -Force
  Write-Host "Removed '$shortcutPath'."
} else {
  Write-Host "Smart Buzzer startup is not installed."
}
