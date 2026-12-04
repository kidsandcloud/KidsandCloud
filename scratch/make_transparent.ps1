Add-Type -AssemblyName System.Drawing
$file = (Get-Item 'frontend/assets/images/user-login-icon.png').FullName
$bmp = New-Object System.Drawing.Bitmap($file)
$w = $bmp.Width
$h = $bmp.Height
Write-Host "Width: $w, Height: $h"
$bg = $bmp.GetPixel(0, 0)
Write-Host "BG: R=$($bg.R), G=$($bg.G), B=$($bg.B)"

# Create a transparent version
$outBmp = New-Object System.Drawing.Bitmap($w, $h, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
for ($y = 0; $y -lt $h; $y++) {
    for ($x = 0; $x -lt $w; $x++) {
        $p = $bmp.GetPixel($x, $y)
        # Check if pixel is close to background beige color
        $diff = [Math]::Abs([int]$p.R - [int]$bg.R) + [Math]::Abs([int]$p.G - [int]$bg.G) + [Math]::Abs([int]$p.B - [int]$bg.B)
        if ($diff -lt 50) {
            $outBmp.SetPixel($x, $y, [System.Drawing.Color]::FromArgb(0, 0, 0, 0))
        } else {
            # Make the line crisp dark charcoal
            $alpha = [Math]::Min(255, [Math]::Max(0, [int]((255 - $p.R + 255 - $p.G + 255 - $p.B) / 3 * 2.5)))
            if ($alpha -gt 200) { $alpha = 255 }
            $outBmp.SetPixel($x, $y, [System.Drawing.Color]::FromArgb($alpha, 45, 55, 72))
        }
    }
}
$bmp.Dispose()
$outPath1 = (Get-Item 'frontend/assets/images/').FullName + '\user-icon-transparent.png'
$outPath2 = (Get-Item 'assets/images/').FullName + '\user-icon-transparent.png'
$outBmp.Save($outPath1, [System.Drawing.Imaging.ImageFormat]::Png)
$outBmp.Save($outPath2, [System.Drawing.Imaging.ImageFormat]::Png)
$outBmp.Dispose()
Write-Host "Saved transparent user icon to $outPath1 and $outPath2"
