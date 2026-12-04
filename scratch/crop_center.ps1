Add-Type -AssemblyName System.Drawing
$file = (Get-Item 'frontend/assets/images/user-login-icon.png').FullName
$bmp = New-Object System.Drawing.Bitmap($file)
$w = $bmp.Width
$h = $bmp.Height
$bg = $bmp.GetPixel(0, 0)

$minX = $w; $maxX = 0; $minY = $h; $maxY = 0

for ($y = 0; $y -lt $h; $y++) {
    for ($x = 0; $x -lt $w; $x++) {
        $p = $bmp.GetPixel($x, $y)
        $diff = [Math]::Abs([int]$p.R - [int]$bg.R) + [Math]::Abs([int]$p.G - [int]$bg.G) + [Math]::Abs([int]$p.B - [int]$bg.B)
        if ($diff -gt 60) {
            if ($x -lt $minX) { $minX = $x }
            if ($x -gt $maxX) { $maxX = $x }
            if ($y -lt $minY) { $minY = $y }
            if ($y -gt $maxY) { $maxY = $y }
        }
    }
}
Write-Host "Bounds: minX=$minX, maxX=$maxX, minY=$minY, maxY=$maxY"
$iconW = $maxX - $minX + 1
$iconH = $maxY - $minY + 1
Write-Host "Icon size: ${iconW}x${iconH}"

# Create square padded transparent icon (e.g. 48x48)
$dim = [Math]::Max($iconW, $iconH) + 8
$outBmp = New-Object System.Drawing.Bitmap($dim, $dim, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$offsetX = [int](($dim - $iconW) / 2)
$offsetY = [int](($dim - $iconH) / 2)

for ($y = 0; $y -lt $iconH; $y++) {
    for ($x = 0; $x -lt $iconW; $x++) {
        $p = $bmp.GetPixel($minX + $x, $minY + $y)
        $diff = [Math]::Abs([int]$p.R - [int]$bg.R) + [Math]::Abs([int]$p.G - [int]$bg.G) + [Math]::Abs([int]$p.B - [int]$bg.B)
        if ($diff -gt 60) {
            $alpha = [Math]::Min(255, [Math]::Max(0, [int]((255 - $p.R + 255 - $p.G + 255 - $p.B) / 3 * 2.8)))
            if ($alpha -gt 180) { $alpha = 255 }
            $outBmp.SetPixel($offsetX + $x, $offsetY + $y, [System.Drawing.Color]::FromArgb($alpha, 45, 55, 72))
        }
    }
}
$bmp.Dispose()
$outPath1 = (Get-Item 'frontend/assets/images/').FullName + '\user-icon-centered.png'
$outPath2 = (Get-Item 'assets/images/').FullName + '\user-icon-centered.png'
$outBmp.Save($outPath1, [System.Drawing.Imaging.ImageFormat]::Png)
$outBmp.Save($outPath2, [System.Drawing.Imaging.ImageFormat]::Png)
$outBmp.Dispose()
Write-Host "Saved centered icon to $outPath1"
