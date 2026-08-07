param(
  [switch]$SkipBuild
)

$ErrorActionPreference = "Stop"

$projectDirectory = Split-Path -Parent $PSScriptRoot
$launcher = Join-Path $PSScriptRoot "start-windows.ps1"
$startupDirectory = [Environment]::GetFolderPath("Startup")
$shortcutPath = Join-Path $startupDirectory "Smart Buzzer Dashboard.lnk"

if (-not $SkipBuild) {
  Write-Host "Building the optimized production dashboard..."
  Push-Location $projectDirectory
  try {
    & npm.cmd run build
    if ($LASTEXITCODE -ne 0) {
      throw "The production build failed. Startup was not installed."
    }
  }
  finally {
    Pop-Location
  }
}

$shell = New-Object -ComObject WScript.Shell
$shortcut = $shell.CreateShortcut($shortcutPath)
$shortcut.TargetPath = "powershell.exe"
$shortcut.Arguments = "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$launcher`""
$shortcut.WorkingDirectory = $projectDirectory
$shortcut.Description = "Start the optimized Smart Buzzer dashboard"
$shortcut.Save()

Write-Host "Installed '$shortcutPath'. It will run when $env:USERNAME logs in."
Write-Host "Starting it now..."
& $launcher
