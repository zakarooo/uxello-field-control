#requires -Version 5.1
param(
  [string]$PgBin = $env:PG_BIN
)

$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$DataDir = Join-Path $ProjectRoot ".pgdata"

if (-not $PgBin) { $PgBin = "C:\Program Files\PostgreSQL\15\bin" }
if (-not (Test-Path (Join-Path $DataDir "PG_VERSION"))) {
  Write-Host "Aucun cluster local à arrêter."
  exit 0
}

& (Join-Path $PgBin "pg_ctl.exe") -D $DataDir stop -m fast
if ($LASTEXITCODE -ne 0) { throw "Échec de l'arrêt de PostgreSQL." }
Write-Host "PostgreSQL arrêté."
