param([string]$Car = "gr86", [switch]$SkipRender)
$base = "F:\OpenCode Project\Domande\zomboid-cars"
$bl = "C:\Program Files\Blender Foundation\Blender 5.2\blender.exe"
$w = Join-Path $base "work\$Car"
$filt = "corpo:|facce vetro|sventagliate|facce=|normalizzato|dopo shrinkwrap|tagli:|finale:|dimensioni|sottoporta:|OK |FAIL|Error|Traceback"

Write-Output "--- 1/4 loft"
& $bl --background --python "$base\tools\cgx_loft.py" -- $Car 2>&1 | Select-String -Pattern $filt | ForEach-Object { "    " + $_.Line.Trim() }

Write-Output "--- 2/4 shrinkwrap su blob denso"
& $bl --background "$w\body_loft.blend" --python "$base\tools\cgx_shrinkwrap.py" -- $Car "$w\clean.blend" 2>&1 | Select-String -Pattern $filt | ForEach-Object { "    " + $_.Line.Trim() }

Write-Output "--- 3/4 passaruota"
& $bl --background "$w\body_loft_shrink.blend" --python "$base\tools\cgx_arches.py" -- $Car 0.375 2>&1 | Select-String -Pattern $filt | ForEach-Object { "    " + $_.Line.Trim() }

Write-Output "--- 4/4 regioni"
& $bl --background "$w\body_arches.blend" --python "$base\tools\cgx_details.py" -- $Car --normalize 2>&1 | Select-String -Pattern $filt | ForEach-Object { "    " + $_.Line.Trim() }

if (-not $SkipRender) {
    Write-Output "--- render"
    & $bl --background "$w\body_detail.blend" --python "$base\tools\cgx_render_beauty.py" -- $Car build 2>&1 | Select-String -Pattern "RENDERED" | ForEach-Object { "    " + $_.Line.Trim() }
}
Write-Output "catena completata"