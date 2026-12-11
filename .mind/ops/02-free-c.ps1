#Requires -RunAsAdministrator
$ErrorActionPreference = "Stop"

function FreeGB { [math]::Round((Get-PSDrive C).Free / 1GB, 1) }

$before = FreeGB
"Libero su C: prima = $before GB"
""

# --- 1. Pagefile: circa 30 GB gestiti dal sistema -> 16 GB fissi ---
$mm = "HKLM:\SYSTEM\CurrentControlSet\Control\Session Manager\Memory Management"
$current = (Get-ItemProperty -Path $mm).PagingFiles
"Pagefile attuale (registro): $current"
$ans = Read-Host "Imposto pagefile fisso 16 GB su C:? [s/N]"
if ($ans -eq "s") {
  Set-ItemProperty -Path $mm -Name PagingFiles -Value @("C:\pagefile.sys 16384 16384") -Type MultiString
  Write-Host "Pagefile impostato a 16384/16384 MB. Si applica al prossimo riavvio." -ForegroundColor Yellow
}

# --- 2. Ibernazione ---
$ans = Read-Host "Disattivo l'ibernazione (libera circa 12 GB, perdi la sospensione su disco)? [s/N]"
if ($ans -eq "s") {
  powercfg /h off
  Write-Host "Ibernazione disattivata." -ForegroundColor Yellow
}

# --- 3. Temp piu' vecchi di 7 giorni ---
$ans = Read-Host "Elimino i file in TEMP e C:\Windows\Temp piu' vecchi di 7 giorni? [s/N]"
if ($ans -eq "s") {
  foreach ($p in @($env:TEMP, "C:\Windows\Temp")) {
    Get-ChildItem -LiteralPath $p -Force -ErrorAction SilentlyContinue |
      Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-7) } |
      Remove-Item -Recurse -Force -ErrorAction SilentlyContinue
  }
  Write-Host "Temp pulita (i file in uso vengono saltati)." -ForegroundColor Yellow
}

# --- 4. Opzionale: component store di Windows (richiede tempo) ---
# Per analizzare:  Dism /Online /Cleanup-Image /AnalyzeComponentStore
# Per pulire:      Dism /Online /Cleanup-Image /StartComponentCleanup /ResetBase
# Nota: /ResetBase impedisce di disinstallare gli aggiornamenti gia' applicati.

""
"Libero su C: ora = $(FreeGB) GB (il pagefile cambia solo dopo il riavvio)"
