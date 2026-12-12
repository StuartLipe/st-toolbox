# STUR Toolbox - launcher
# Uso: irm https://raw.githubusercontent.com/StuartLipe/st-toolbox/main/get.ps1 | iex
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
$ProgressPreference = 'SilentlyContinue'

$repo = 'StuartLipe/st-toolbox'
$base = Join-Path $env:LOCALAPPDATA 'STUR-Toolbox'
New-Item -ItemType Directory -Force -Path $base | Out-Null

Write-Host "STUR Toolbox - baixando..." -ForegroundColor Cyan

function Get-LatestAssetUrl($name) {
  try {
    $rel = Invoke-RestMethod "https://api.github.com/repos/$repo/releases/latest" -Headers @{ 'User-Agent' = 'STUR-Toolbox' }
    $asset = $rel.assets | Where-Object { $_.name -eq $name } | Select-Object -First 1
    if ($asset) { return $asset.browser_download_url }
  } catch {}
  return $null
}

function Download-File($url, $out) {
  $curl = Get-Command curl.exe -ErrorAction SilentlyContinue
  if ($curl) {
    & $curl.Source -L --fail --retry 3 -A "STUR-Toolbox" -o $out $url
    if ($LASTEXITCODE -eq 0 -and (Test-Path $out)) { return }
  }
  try {
    Start-BitsTransfer -Source $url -Destination $out -ErrorAction Stop
    if (Test-Path $out) { return }
  } catch {}
  Invoke-WebRequest -Uri $url -OutFile $out -UseBasicParsing -Headers @{ 'User-Agent' = 'STUR-Toolbox' } -MaximumRedirection 10
}

$exeUrl = Get-LatestAssetUrl 'STUR-Toolbox.exe'
$cfgUrl = Get-LatestAssetUrl 'config.json'
if (-not $exeUrl) { $exeUrl = "https://github.com/$repo/releases/latest/download/STUR-Toolbox.exe" }
if (-not $cfgUrl) { $cfgUrl = "https://github.com/$repo/releases/latest/download/config.json" }

$exe = Join-Path $base 'STUR-Toolbox.exe'
$cfg = Join-Path $base 'config.json'

Write-Host "Baixando STUR-Toolbox.exe..." -ForegroundColor DarkGray
Download-File $exeUrl $exe
Write-Host "Baixando config.json..." -ForegroundColor DarkGray
try { Download-File $cfgUrl $cfg } catch {}

if (!(Test-Path $exe)) { throw "Download falhou: $exe" }

Unblock-File -Path $exe -ErrorAction SilentlyContinue
Write-Host "Abrindo STUR Toolbox..." -ForegroundColor Green
Start-Process -FilePath $exe -WorkingDirectory $base
