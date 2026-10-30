param([string]$Only = "")
$base = "F:\OpenCode Project\Domande\zomboid-cars"
$blender = "C:\Program Files\Blender Foundation\Blender 5.2\blender.exe"
$cars = @("m3","rs3","civic","corolla","s2000","mx5","i20n","golf","eclipse")
if ($Only -ne "") { $cars = $Only.Split(",") }
$log = Join-Path $base "work\_batch.log"
function Say($m) { $line = "[{0}] {1}" -f (Get-Date -Format "HH:mm:ss"), $m; Write-Output $line; Add-Content -LiteralPath $log -Value $line }

foreach ($car in $cars) {
    $raw = Join-Path $base "work\$car\raw.glb"
    $clean = Join-Path $base "work\$car\clean.blend"
    Say "=== $car ==="
    if (-not (Test-Path -LiteralPath $raw)) {
        Say "$car generazione..."
        & (Join-Path $base "tools\cgx_generate.ps1") -Car $car | Out-Null
    } else { Say "$car raw.glb in cache" }
    if (-not (Test-Path -LiteralPath $raw)) { Say "$car FALLITO: raw.glb assente"; continue }

    Say "$car stage2..."
    & $blender --background --python (Join-Path $base "tools\cgx_stage2.py") -- --car $car 2>&1 |
        Select-String -Pattern "weld:|scala:|stats:|dimensioni:|pivot:|OK |FAIL" | ForEach-Object { Say "  $($_.Line.Trim())" }
    if (-not (Test-Path -LiteralPath $clean)) { Say "$car FALLITO: clean.blend assente"; continue }

    Say "$car test stage2..."
    & $blender --background $clean --python (Join-Path $base "tests\test_stage2.py") -- --car $car 2>&1 |
        Select-String -Pattern "FAIL|TOTALE|ESITO" | ForEach-Object { Say "  $($_.Line.Trim())" }

    Say "$car silhouette..."
    & $blender --background $clean --python (Join-Path $base "tools\cgx_silhouette.py") -- --car $car 2>&1 |
        Select-String -Pattern "bbox:|OK|FAIL" | ForEach-Object { Say "  $($_.Line.Trim())" }
}
Say "BATCH COMPLETATO"