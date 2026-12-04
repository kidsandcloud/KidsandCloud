Add-Type -AssemblyName System.Drawing

function Draw-PetalsIcon([int]$size, [string]$outputPath) {
    $bmp = New-Object System.Drawing.Bitmap $size, $size
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.Clear([System.Drawing.Color]::Transparent)
    
    $center = $size / 2.0
    $radius = $size * 0.46
    
    # Background circle
    $bgBrush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 255, 255, 255))
    $borderPen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(255, 226, 232, 240), [Math]::Max(1.0, $size * 0.03))
    
    $circleBox = New-Object System.Drawing.RectangleF ($center - $radius), ($center - $radius), ($radius * 2), ($radius * 2)
    $g.FillEllipse($bgBrush, $circleBox)
    $g.DrawEllipse($borderPen, $circleBox)
    
    # Petals: 5 petals around center
    $petalBrush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 15, 23, 42)) # #0f172a
    $petalRx = $size * 0.095
    $petalRy = $size * 0.175
    $petalDist = $size * 0.17
    
    for ($i = 0; $i -lt 5; $i++) {
        $angle = $i * 72.0
        $state = $g.Save()
        
        $g.TranslateTransform($center, $center)
        $g.RotateTransform($angle)
        
        # Draw vertical ellipse shifted upwards
        $pRect = New-Object System.Drawing.RectangleF (-$petalRx), (-$petalDist - $petalRy), ($petalRx * 2), ($petalRy * 2)
        $g.FillEllipse($petalBrush, $pRect)
        
        $g.Restore($state)
    }
    
    # Center white circle & dark dot
    $coreWhiteRadius = $size * 0.08
    $coreBrushWhite = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::White)
    $g.FillEllipse($coreBrushWhite, ($center - $coreWhiteRadius), ($center - $coreWhiteRadius), ($coreWhiteRadius * 2), ($coreWhiteRadius * 2))
    
    $coreDarkRadius = $size * 0.04
    $g.FillEllipse($petalBrush, ($center - $coreDarkRadius), ($center - $coreDarkRadius), ($coreDarkRadius * 2), ($coreDarkRadius * 2))
    
    $bmp.Save($outputPath, [System.Drawing.Imaging.ImageFormat]::Png)
    
    $bgBrush.Dispose()
    $borderPen.Dispose()
    $petalBrush.Dispose()
    $coreBrushWhite.Dispose()
    $g.Dispose()
    $bmp.Dispose()
    
    Write-Host "Generated: $outputPath ($size x $size)"
}

$dirs = @(
    "c:\Users\lavan\Downloads\ilampirai-kitchens-20261123T163223Z-1-001\ilampirai-kitchens\frontend\assets\images",
    "c:\Users\lavan\Downloads\ilampirai-kitchens-20261123T163223Z-1-001\ilampirai-kitchens\assets\images"
)

foreach ($d in $dirs) {
    if (Test-Path $d) {
        Draw-PetalsIcon 16 "$d\favicon-16x16.png"
        Draw-PetalsIcon 32 "$d\favicon-32x32.png"
        Draw-PetalsIcon 48 "$d\favicon-48x48.png"
        Draw-PetalsIcon 180 "$d\apple-touch-icon.png"
        Draw-PetalsIcon 192 "$d\favicon-192x192.png"
        Draw-PetalsIcon 512 "$d\favicon-512x512.png"
        Draw-PetalsIcon 256 "$d\ilampirai-logo-round.png" # Overwrite old crescent moon
        
        # Copy 32x32 as favicon.ico
        Copy-Item "$d\favicon-32x32.png" "$d\favicon.ico" -Force
    }
}

# Also copy favicon.ico to web root so /favicon.ico serves Petals icon
Copy-Item "c:\Users\lavan\Downloads\ilampirai-kitchens-20261123T163223Z-1-001\ilampirai-kitchens\frontend\assets\images\favicon.ico" "c:\Users\lavan\Downloads\ilampirai-kitchens-20261123T163223Z-1-001\ilampirai-kitchens\frontend\favicon.ico" -Force
Copy-Item "c:\Users\lavan\Downloads\ilampirai-kitchens-20261123T163223Z-1-001\ilampirai-kitchens\frontend\assets\images\favicon.ico" "c:\Users\lavan\Downloads\ilampirai-kitchens-20261123T163223Z-1-001\ilampirai-kitchens\favicon.ico" -Force

Write-Host "All Petals favicon PNGs and ICO successfully generated!"
