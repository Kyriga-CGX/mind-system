$ErrorActionPreference = "Stop"

# Va eseguito con OpenCode COMPLETAMENTE chiuso.
$running = Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.ProcessName -in @("OpenCode", "opencode-cli", "opencode-pty") }
if ($running) {
  Write-Host "OpenCode e' ancora aperto. Chiudi tutte le finestre e rilancia questo script." -ForegroundColor Red
  $running | Select-Object Id, ProcessName | Format-Table -AutoSize
  exit 1
}

$db = Join-Path $env:USERPROFILE ".local\share\opencode\opencode.db"
if (-not (Test-Path -LiteralPath $db)) {
  Write-Host "DB non trovato: $db" -ForegroundColor Red
  exit 1
}

$backupDir = "D:\backup-opencode"
New-Item -ItemType Directory -Path $backupDir -Force | Out-Null
$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$backup = Join-Path $backupDir "opencode-$stamp.db"

Write-Host "Copia di sicurezza in corso ($backup)..."
Copy-Item -LiteralPath $db -Destination $backup -Force
foreach ($sfx in @("-wal", "-shm")) {
  $src = "$db$sfx"
  if (Test-Path -LiteralPath $src) {
    Copy-Item -LiteralPath $src -Destination "$backup$sfx" -Force
  }
}
Write-Host "Copia completata." -ForegroundColor Green

$bun = Join-Path $env:USERPROFILE ".bun\bin\bun.exe"
if (-not (Test-Path -LiteralPath $bun)) {
  Write-Host "bun non trovato: $bun" -ForegroundColor Red
  exit 1
}

& $bun (Join-Path $PSScriptRoot "vacuum-opencode.mjs")
$code = $LASTEXITCODE
if ($code -ne 0) {
  Write-Host "VACUUM terminato con errore ($code). Il backup e' intatto in $backupDir." -ForegroundColor Red
  exit $code
}

Write-Host ""
Write-Host "Fatto. Apri OpenCode e controlla che le sessioni ci siano." -ForegroundColor Green
Write-Host "Solo dopo la verifica, cancella il backup: Remove-Item -Recurse '$backupDir'"
