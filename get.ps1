# STUR Toolbox - launcher (estilo Ghost Toolbox)
# Uso: irm https://raw.githubusercontent.com/StuartLipe/st-toolbox/main/get.ps1 | iex
$ErrorActionPreference = 'Stop'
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

$exeUrl = Get-LatestAssetUrl 'STUR-Toolbox.exe'
$cfgUrl = Get-LatestAssetUrl 'config.json'
if (-not $exeUrl) { $exeUrl = "https://github.com/$repo/releases/latest/download/STUR-Toolbox.exe" }
if (-not $cfgUrl) { $cfgUrl = "https://github.com/$repo/releases/latest/download/config.json" }

$exe = Join-Path $base 'STUR-Toolbox.exe'
$cfg = Join-Path $base 'config.json'

Invoke-WebRequest -Uri $exeUrl -OutFile $exe -UseBasicParsing -Headers @{ 'User-Agent' = 'STUR-Toolbox' }
try { Invoke-WebRequest -Uri $cfgUrl -OutFile $cfg -UseBasicParsing -Headers @{ 'User-Agent' = 'STUR-Toolbox' } } catch { Write-Host "config.json nao baixado (ok se ja existir)" -ForegroundColor Yellow }

Write-Host "Abrindo STUR Toolbox..." -ForegroundColor Green
Start-Process -FilePath $exe -WorkingDirectory $base
