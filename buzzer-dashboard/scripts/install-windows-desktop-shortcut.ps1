$ErrorActionPreference = "Stop"

$projectDirectory = Split-Path -Parent $PSScriptRoot
$launcher = Join-Path $PSScriptRoot "start-windows.ps1"
$stopLauncher = Join-Path $PSScriptRoot "stop-windows.ps1"
$desktopDirectory = [Environment]::GetFolderPath("Desktop")
$shortcutPath = Join-Path $desktopDirectory "Start Smart Buzzer.lnk"
$stopShortcutPath = Join-Path $desktopDirectory "Stop Smart Buzzer.lnk"

function New-DesktopShortcut {
  param(
    [string]$Path,
    [string]$Label,
    [string]$Target,
    [string]$Description,
    [string]$IconPath = $null
  )

  $shell = New-Object -ComObject WScript.Shell
  $shortcut = $shell.CreateShortcut($Path)
  $shortcut.TargetPath = "powershell.exe"
  $shortcut.Arguments = "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$Target`""
  $shortcut.WorkingDirectory = $projectDirectory
  $shortcut.Description = $Description

  if ($IconPath) {
    $shortcut.IconLocation = $IconPath
  }

  $shortcut.Save()
  Write-Host "Installed '$Path'."
}

$edgeCandidates = @(
  "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
  "C:\Program Files\Microsoft\Edge\Application\msedge.exe"
)
$edge = $edgeCandidates | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
$icon = if ($edge) { "$edge,0" } else { $null }

New-DesktopShortcut -Path $shortcutPath -Label "Smart Buzzer Dashboard" -Target $launcher -Description "Start or open the Smart Buzzer dashboard" -IconPath $icon
New-DesktopShortcut -Path $stopShortcutPath -Label "Smart Buzzer Dashboard - Stop" -Target $stopLauncher -Description "Stop the Smart Buzzer dashboard cleanly" -IconPath $icon

Write-Host "Double-click the dashboard shortcut to start it. Use the Stop shortcut to shut it down cleanly."
