$ErrorActionPreference = "Stop"

$projectDirectory = Split-Path -Parent $PSScriptRoot
$dashboardPort = if ($env:PORT) { [int]$env:PORT } else { 80 }
$hostUrl = "http://localhost:$dashboardPort/host"
$jumbotronUrl = "http://localhost:$dashboardPort/jumbotron"
$logDirectory = Join-Path $projectDirectory ".startup-logs"
$edgeProfileRoot = Join-Path $env:LOCALAPPDATA "SmartBuzzer"
$stdoutLog = Join-Path $logDirectory "server.log"
$stderrLog = Join-Path $logDirectory "server-error.log"
$pidFile = Join-Path $logDirectory "dashboard.pid"

New-Item -ItemType Directory -Path $logDirectory -Force | Out-Null

function Test-DashboardPort {
  $client = [System.Net.Sockets.TcpClient]::new()
  try {
    $connect = $client.BeginConnect("127.0.0.1", $dashboardPort, $null, $null)
    return $connect.AsyncWaitHandle.WaitOne(250) -and $client.Connected
  }
  catch {
    return $false
  }
  finally {
    $client.Dispose()
  }
}

if (-not (Test-DashboardPort)) {
  $npm = (Get-Command npm.cmd -ErrorAction Stop).Source

  $null = Start-Process `
    -FilePath $npm `
    -ArgumentList @("run", "start") `
    -WorkingDirectory $projectDirectory `
    -WindowStyle Hidden `
    -RedirectStandardOutput $stdoutLog `
    -RedirectStandardError $stderrLog
}

$ready = $false
for ($attempt = 0; $attempt -lt 60; $attempt++) {
  if (Test-DashboardPort) {
    $ready = $true
    break
  }
  Start-Sleep -Seconds 1
}

if ($ready) {
  $listenerPid = (Get-NetTCPConnection -LocalPort $dashboardPort -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty OwningProcess)
  if ($listenerPid) {
    Set-Content -LiteralPath $pidFile -Value $listenerPid -NoNewline
  }
}

if (-not $ready) {
  Add-Content -LiteralPath $stderrLog -Value "Dashboard did not become ready within 60 seconds."
  exit 1
}

$edgeCandidates = @(
  "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
  "C:\Program Files\Microsoft\Edge\Application\msedge.exe"
)
$edge = $edgeCandidates | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1

if ($edge) {
  Add-Type -AssemblyName System.Windows.Forms

  $screens = [System.Windows.Forms.Screen]::AllScreens
  $primaryScreen = $screens | Where-Object { $_.Primary } | Select-Object -First 1
  $secondaryScreen = $screens | Where-Object { -not $_.Primary } | Select-Object -First 1

  function Open-DashboardWindow {
    param(
      [string]$Url,
      [System.Windows.Forms.Screen]$Screen,
      [string]$ProfileName
    )

    $bounds = $Screen.WorkingArea
    $profile = Join-Path $edgeProfileRoot $ProfileName

    Start-Process -FilePath $edge -ArgumentList @(
      "--app=$Url",
      "--window-position=$($bounds.X),$($bounds.Y)",
      "--window-size=$($bounds.Width),$($bounds.Height)",
      "--start-maximized",
      "--no-first-run",
      "--user-data-dir=$profile"
    )
  }

  Open-DashboardWindow -Url $hostUrl -Screen $primaryScreen -ProfileName "HostProfile"

  if ($secondaryScreen) {
    Open-DashboardWindow -Url $jumbotronUrl -Screen $secondaryScreen -ProfileName "JumbotronProfile"
  }
} else {
  Start-Process $hostUrl
}
