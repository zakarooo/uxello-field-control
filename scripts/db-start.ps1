#requires -Version 5.1
param(
  [string]$Port = "55432",
  [string]$PgBin = $env:PG_BIN
)

$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$DataDir = Join-Path $ProjectRoot ".pgdata"
$LogFile = Join-Path $DataDir "server.log"

if (-not $PgBin) { $PgBin = "C:\Program Files\PostgreSQL\15\bin" }
if (-not (Test-Path (Join-Path $DataDir "PG_VERSION"))) {
  throw "Cluster introuvable. Exécutez d'abord npm run db:bootstrap."
}

$statusOutput = & (Join-Path $PgBin "pg_ctl.exe") -D $DataDir status 2>&1
if ($LASTEXITCODE -eq 0) {
  Write-Host "PostgreSQL est déjà démarré."
  exit 0
}

& (Join-Path $PgBin "pg_ctl.exe") -D $DataDir -l $LogFile -o "-p $Port -c listen_addresses=localhost" start
if ($LASTEXITCODE -ne 0) { throw "Échec du démarrage. Consultez $LogFile." }
Write-Host "PostgreSQL démarré sur localhost:$Port"
