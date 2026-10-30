param([string]$Car = "gr86", [switch]$SkipRender, [switch]$NoShrink)
$base = "F:\OpenCode Project\Domande\zomboid-cars"
$bl = "C:\Program Files\Blender Foundation\Blender 5.2\blender.exe"
$w = Join-Path $base "work\$Car"
$filt = "corpo:|facce vetro|sventagliate|facce=|normalizzato|dopo shrinkwrap|tagli:|finale:|liscio:|dimensioni|OK |FAIL|Traceback"

Write-Output "--- 1/6 loft"
& $bl --background --python "$base\tools\cgx_loft.py" -- $Car 2>&1 | Select-String -Pattern $filt | ForEach-Object { "    " + $_.Line.Trim() }
if ($NoShrink) {
    Write-Output "--- 2/6 shrinkwrap SALTATO (sezioni pure)"
    Copy-Item -LiteralPath "$w\body_loft.blend" -Destination "$w\body_loft_shrink.blend" -Force
} else {
    Write-Output "--- 2/6 shrinkwrap su blob denso"
    & $bl --background "$w\body_loft.blend" --python "$base\tools\cgx_shrinkwrap.py" -- $Car "$w\clean.blend" 2>&1 | Select-String -Pattern $filt | ForEach-Object { "    " + $_.Line.Trim() }
}
Write-Output "--- 3/6 passaruota"
& $bl --background "$w\body_loft_shrink.blend" --python "$base\tools\cgx_arches.py" -- $Car 0.375 2>&1 | Select-String -Pattern $filt | ForEach-Object { "    " + $_.Line.Trim() }
Write-Output "--- 4/6 regioni"
& $bl --background "$w\body_arches.blend" --python "$base\tools\cgx_details.py" -- $Car --normalize 2>&1 | Select-String -Pattern $filt | ForEach-Object { "    " + $_.Line.Trim() }
Write-Output "--- 5/6 vernice"
& $bl --background "$w\body_detail.blend" --python "$base\tools\cgx_texture.py" -- $Car --size 1024 2>&1 | Select-String -Pattern "rasterizzati|dilatazione|finale:|OK " | ForEach-Object { "    " + $_.Line.Trim() }
Write-Output "--- 6/6 superficie continua"
& $bl --background "$w\body_textured.blend" --python "$base\tools\cgx_smooth.py" -- $Car --mode angle --angle 32 2>&1 | Select-String -Pattern $filt | ForEach-Object { "    " + $_.Line.Trim() }
if (-not $SkipRender) {
    Write-Output "--- render"
    & $bl --background "$w\body_smooth.blend" --python "$base\tools\cgx_render_beauty.py" -- $Car final --keep 2>&1 | Select-String -Pattern "RENDERED" | ForEach-Object { "    " + $_.Line.Trim() }
}
Write-Output "catena completata"