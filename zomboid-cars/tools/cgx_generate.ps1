param([string]$Car = "gr86")
$base = "F:\OpenCode Project\Domande\zomboid-cars"
$raw  = Join-Path $base "work\$Car\raw.glb"
if (Test-Path -LiteralPath $raw) {
    Write-Output "cache: $raw esiste, generazione saltata"
    exit 0
}
$ref  = Join-Path $base "refs\$Car.jpg"
if (-not (Test-Path -LiteralPath $ref)) { Write-Error "riferimento mancante: $ref"; exit 2 }
New-Item -ItemType Directory -Force (Join-Path $base "work\$Car") | Out-Null
& "D:\trellis-studio\runtime\trellis-cli.exe" $ref $raw --res 512 --models "D:\trellis-studio\models" --bg-removal birefnet -s 42 2>&1 |
    Tee-Object -FilePath (Join-Path $base "work\$Car\trellis.log")
exit $LASTEXITCODE