#requires -Version 5.1
<#
  Initialise une instance PostgreSQL 15 locale et isolée pour le prototype.
  - Cluster dédié dans .pgdata (ignoré par Git)
  - Port 55432 pour ne pas toucher au service PostgreSQL existant
  - Rôles séparés : uxello_migrator (DDL) et uxello_app (runtime)
  - Trois bases : dev, test, demo
  Aucun secret n'est affiché. Les identifiants sont écrits dans .env.local.
#>
param(
  [string]$Port = "55432",
  [string]$PgBin = $env:PG_BIN
)

$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$DataDir = Join-Path $ProjectRoot ".pgdata"
$LogFile = Join-Path $DataDir "server.log"
$EnvFile = Join-Path $ProjectRoot ".env.local"
$AdminPwFile = Join-Path $DataDir "admin.pw"

if (-not $PgBin) {
  $PgBin = "C:\Program Files\PostgreSQL\15\bin"
}
if (-not (Test-Path (Join-Path $PgBin "initdb.exe"))) {
  throw "Binaires PostgreSQL introuvables dans $PgBin. Définissez PG_BIN."
}

function New-Secret([int]$Length = 40) {
  $chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789"
  $bytes = New-Object byte[] ($Length)
  $rng = [Security.Cryptography.RNGCryptoServiceProvider]::Create()
  try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
  -join ($bytes | ForEach-Object { $chars[$_ % $chars.Length] })
}

function Invoke-Psql([string]$Password, [string]$Database, [string]$Sql) {
  $previous = $env:PGPASSWORD
  $env:PGPASSWORD = $Password
  try {
    $output = & (Join-Path $PgBin "psql.exe") -h localhost -p $Port -U uxello_admin -d $Database -w -v ON_ERROR_STOP=1 -tAc $Sql 2>&1
    if ($LASTEXITCODE -ne 0) { throw "psql a échoué : $output" }
    return (($output | Out-String).Trim())
  } finally {
    $env:PGPASSWORD = $previous
  }
}

function Test-DatabaseExists([string]$Password, [string]$DbName) {
  $result = Invoke-Psql $Password "postgres" "SELECT 1 FROM pg_database WHERE datname = '$DbName'"
  return ($result -eq "1")
}

function Set-Role([string]$Password, [string]$RoleName, [string]$RolePassword) {
  $exists = Invoke-Psql $Password "postgres" "SELECT 1 FROM pg_roles WHERE rolname = '$RoleName'"
  if ($exists -eq "1") {
    Invoke-Psql $Password "postgres" "ALTER ROLE $RoleName LOGIN PASSWORD '$RolePassword'" | Out-Null
  } else {
    Invoke-Psql $Password "postgres" "CREATE ROLE $RoleName LOGIN PASSWORD '$RolePassword'" | Out-Null
  }
}

New-Item -ItemType Directory -Force -Path $DataDir | Out-Null

$isInitialized = Test-Path (Join-Path $DataDir "PG_VERSION")
$adminPassword = $null

if (-not $isInitialized) {
  Write-Host "Initialisation du cluster PostgreSQL isolé..."
  $adminPassword = New-Secret 48
  $pwFile = Join-Path $env:TEMP ("uxello-initdb-" + [Guid]::NewGuid().ToString("N") + ".pw")
  Set-Content -Path $pwFile -Value $adminPassword -NoNewline -Encoding ascii
  try {
    & (Join-Path $PgBin "initdb.exe") -D $DataDir -U uxello_admin -A scram-sha-256 --pwfile=$pwFile -E UTF8 --locale=C
    if ($LASTEXITCODE -ne 0) { throw "initdb a échoué." }
  } finally {
    Remove-Item -Force $pwFile -ErrorAction SilentlyContinue
  }
  Set-Content -Path $AdminPwFile -Value $adminPassword -NoNewline -Encoding ascii
} else {
  if (Test-Path $AdminPwFile) {
    $adminPassword = (Get-Content $AdminPwFile -Raw).Trim()
  } else {
    throw "Cluster existant mais $AdminPwFile introuvable. Utilisez un mot de passe administrateur connu."
  }
}

$null = & (Join-Path $PgBin "pg_ctl.exe") -D $DataDir status 2>&1
$isRunning = ($LASTEXITCODE -eq 0)
if (-not $isRunning) {
  Write-Host "Démarrage du cluster sur le port $Port..."
  & (Join-Path $PgBin "pg_ctl.exe") -D $DataDir -l $LogFile -o "-p $Port -c listen_addresses=localhost" start
  if ($LASTEXITCODE -ne 0) { throw "Impossible de démarrer PostgreSQL. Consultez $LogFile." }
  Start-Sleep -Seconds 2
}

& (Join-Path $PgBin "pg_isready.exe") -h localhost -p $Port -U uxello_admin | Out-Host

# Réutiliser les secrets existants si .env.local contient déjà les URLs.
$migratorPassword = $null
$appPassword = $null
if (Test-Path $EnvFile) {
  $envContent = Get-Content $EnvFile
  $migrationLine = $envContent | Where-Object { $_ -match '^MIGRATION_DATABASE_URL=' } | Select-Object -First 1
  $appLine = $envContent | Where-Object { $_ -match '^DATABASE_URL=' } | Select-Object -First 1
  if ($migrationLine -match '://uxello_migrator:([^@]+)@') { $migratorPassword = $Matches[1] }
  if ($appLine -match '://uxello_app:([^@]+)@') { $appPassword = $Matches[1] }
}
if (-not $migratorPassword) { $migratorPassword = New-Secret 40 }
if (-not $appPassword) { $appPassword = New-Secret 40 }
$authSecret = $null
if (Test-Path $EnvFile) {
  $authLine = Get-Content $EnvFile | Where-Object { $_ -match '^BETTER_AUTH_SECRET=' } | Select-Object -First 1
  if ($authLine -match '^BETTER_AUTH_SECRET=(.+)$') { $authSecret = $Matches[1] }
}
if (-not $authSecret) { $authSecret = New-Secret 64 }

Set-Role $adminPassword "uxello_migrator" $migratorPassword
Set-Role $adminPassword "uxello_app" $appPassword

$databases = @("uxello_field_dev", "uxello_field_test", "uxello_field_demo")
foreach ($db in $databases) {
  if (-not (Test-DatabaseExists $adminPassword $db)) {
    Write-Host "Création de la base $db..."
    $previous = $env:PGPASSWORD
    $env:PGPASSWORD = $adminPassword
    try {
      & (Join-Path $PgBin "createdb.exe") -h localhost -p $Port -U uxello_admin -w -O uxello_migrator $db
      if ($LASTEXITCODE -ne 0) { throw "createdb a échoué pour $db" }
    } finally {
      $env:PGPASSWORD = $previous
    }
  }
}

foreach ($db in $databases) {
  $grants = "GRANT CONNECT ON DATABASE $db TO uxello_app; GRANT USAGE ON SCHEMA public TO uxello_app; ALTER DEFAULT PRIVILEGES FOR ROLE uxello_migrator IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO uxello_app; ALTER DEFAULT PRIVILEGES FOR ROLE uxello_migrator IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO uxello_app;"
  $previous = $env:PGPASSWORD
  $env:PGPASSWORD = $adminPassword
  try {
    & (Join-Path $PgBin "psql.exe") -h localhost -p $Port -U uxello_admin -d $db -w -v ON_ERROR_STOP=1 -c $grants 2>&1 | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Attribution des droits échouée sur $db" }
  } finally {
    $env:PGPASSWORD = $previous
  }
}

$envContent = @"
# Généré par scripts/db-bootstrap.ps1 — NE JAMAIS COMMITER
APP_ENV=dev
BETTER_AUTH_URL=http://localhost:3000
BETTER_AUTH_SECRET=$authSecret
DATABASE_URL=postgresql://uxello_app:$appPassword@localhost:$Port/uxello_field_dev
MIGRATION_DATABASE_URL=postgresql://uxello_migrator:$migratorPassword@localhost:$Port/uxello_field_dev
TEST_DATABASE_URL=postgresql://uxello_migrator:$migratorPassword@localhost:$Port/uxello_field_test
TEST_APP_DATABASE_URL=postgresql://uxello_app:$appPassword@localhost:$Port/uxello_field_test
DEMO_DATABASE_URL=postgresql://uxello_migrator:$migratorPassword@localhost:$Port/uxello_field_demo
DB_PORT=$Port
"@
[IO.File]::WriteAllText($EnvFile, $envContent, (New-Object Text.UTF8Encoding($false)))

Write-Host ""
Write-Host "PostgreSQL isolé prêt sur localhost:$Port"
Write-Host "Bases : uxello_field_dev, uxello_field_test, uxello_field_demo"
Write-Host "Identifiants écrits dans .env.local (non commité)."
Write-Host "Administration : .pgdata/admin.pw (ne pas commiter)."
