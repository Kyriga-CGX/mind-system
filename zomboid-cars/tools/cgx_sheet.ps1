param([string]$Cars = "gr86,m3,rs3,civic,corolla,s2000,mx5,i20n,golf,eclipse", [string]$View = "side")
$base = "F:\OpenCode Project\Domande\zomboid-cars"
Add-Type -AssemblyName System.Drawing
$keys = $Cars.Split(",")
$cw = 600; $ch = 300
$cols = 2
$rows = [math]::Ceiling($keys.Count / $cols)
$bmp = New-Object System.Drawing.Bitmap ($cw*$cols), ($ch*$rows)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.Clear([System.Drawing.Color]::FromArgb(22,22,26))
$f = New-Object System.Drawing.Font('Segoe UI',15,[System.Drawing.FontStyle]::Bold)
for ($i=0; $i -lt $keys.Count; $i++) {
  $k = $keys[$i]
  $p = Join-Path $base "work\$k\silhouette_$View.png"
  $x = ($i % $cols) * $cw; $y = [math]::Floor($i / $cols) * $ch
  $g.DrawString($k, $f, [System.Drawing.Brushes]::White, ($x+10), ($y+4))
  if (-not (Test-Path -LiteralPath $p)) { continue }
  $img = [System.Drawing.Image]::FromFile($p)
  $s = [math]::Min(($cw-16)/$img.Width, ($ch-40)/$img.Height)
  $g.DrawImage($img, $x+8, $y+32, [int]($img.Width*$s), [int]($img.Height*$s))
  $img.Dispose()
}
$g.Dispose()
$out = Join-Path $base "work\_sheet_$View.png"
$bmp.Save($out, [System.Drawing.Imaging.ImageFormat]::Png)
$bmp.Dispose()
"sheet: $out"