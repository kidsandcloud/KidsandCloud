$root = "c:\Users\lavan\Downloads\ilampirai-kitchens-20261123T163223Z-1-001\ilampirai-kitchens"
$frontend = "$root\frontend"
$targets = @($root, $frontend)

# 1. Update css/style.css in both targets
foreach ($dir in $targets) {
    $cssFile = "$dir\css\style.css"
    if (Test-Path $cssFile) {
        $c = [System.IO.File]::ReadAllText($cssFile, [System.Text.Encoding]::UTF8)
        
        # Replace :root palette
        $oldPalette = @"
  /* Color Palette */
  --primary: #be185d; /* Petal Rose */
  /* Deep Culinary Green */
  --primary-hover: #9d174d;
  --primary-light: #fdf2f8;
  --primary-glow: rgba(190, 24, 93, 0.18);

  --accent-gold: #f59e0b;
  /* Saffron Gold */
  --accent-orange: #ea580c;
  /* Turmeric/Spice Orange */
  --accent-light: #fffbeb;

  --danger: #ef4444;
  --danger-light: #fef2f2;
  --success: #10b981;
  --info: #0284c7;

  /* Neutrals */
  --bg-page: #ffffff;
  --bg-surface: #ffffff;
  --bg-subtle: #edf6f1;
  --text-main: #19241e;
  --text-muted: #5f7467;
  --text-light: #8e9f94;
  --border-light: #e5ece7;
  --border-focus: #22c55e;
"@

        $newPalette = @"
  /* Color Palette — Pure Minimalist White Luxury */
  --primary: #0f172a; /* Deep Charcoal Black */
  --primary-hover: #1e293b;
  --primary-light: #f8fafc; /* Crisp Off-White */
  --primary-glow: rgba(15, 23, 42, 0.08);

  --accent-gold: #0f172a;
  --accent-orange: #334155;
  --accent-light: #f8fafc;

  --danger: #ef4444;
  --danger-light: #fef2f2;
  --success: #10b981;
  --info: #0284c7;

  /* Neutrals */
  --bg-page: #ffffff; /* Fully White */
  --bg-surface: #ffffff; /* Fully White */
  --bg-subtle: #f8fafc;
  --text-main: #0f172a;
  --text-muted: #64748b;
  --text-light: #94a3b8;
  --border-light: #e2e8f0;
  --border-focus: #0f172a;
"@
        if ($c.Contains($oldPalette)) {
            $c = $c.Replace($oldPalette, $newPalette)
        } else {
            # Fallback direct replacements
            $c = $c.Replace('--primary: #be185d;', '--primary: #0f172a;')
            $c = $c.Replace('--primary-hover: #9d174d;', '--primary-hover: #1e293b;')
            $c = $c.Replace('--primary-light: #fdf2f8;', '--primary-light: #f8fafc;')
            $c = $c.Replace('rgba(190, 24, 93, 0.18)', 'rgba(15, 23, 42, 0.08)')
            $c = $c.Replace('--bg-subtle: #edf6f1;', '--bg-subtle: #f8fafc;')
            $c = $c.Replace('--text-main: #19241e;', '--text-main: #0f172a;')
            $c = $c.Replace('--text-muted: #5f7467;', '--text-muted: #64748b;')
            $c = $c.Replace('--text-light: #8e9f94;', '--text-light: #94a3b8;')
            $c = $c.Replace('--border-light: #e5ece7;', '--border-light: #e2e8f0;')
            $c = $c.Replace('--border-focus: #22c55e;', '--border-focus: #0f172a;')
        }

        # Update top-announcement background
        $c = $c.Replace('background: linear-gradient(90deg, #166534, #15803d, #ea580c);', 'background: #0f172a;')
        $c = $c.Replace('linear-gradient(90deg, #881337, #9f1239, #be123c)', 'linear-gradient(90deg, #0f172a, #1e293b, #334155)')
        $c = $c.Replace('box-shadow: 0 4px 14px rgba(21, 128, 61, 0.3);', 'box-shadow: 0 4px 14px rgba(15, 23, 42, 0.15);')

        [System.IO.File]::WriteAllText($cssFile, $c, [System.Text.Encoding]::UTF8)
        Write-Host "Updated CSS: $cssFile"
    }
}

# 2. Update index.html hero background & USP marquee to fully white
foreach ($dir in $targets) {
    $idxFile = "$dir\index.html"
    if (Test-Path $idxFile) {
        $c = [System.IO.File]::ReadAllText($idxFile, [System.Text.Encoding]::UTF8)
        
        # Hero desktop wrapper
        $c = $c.Replace("background: #fbfdfc;", "background: #ffffff;")
        $c = $c.Replace("rgba(22, 101, 52, 0.08)", "rgba(0, 0, 0, 0.04)")
        $c = $c.Replace("rgba(0, 127, 84, 0.08)", "rgba(0, 0, 0, 0.06)")

        # USP marquee strip to clean white
        $c = $c.Replace("background: linear-gradient(180deg, #f4faf6 0%, #edf7f1 100%);", "background: #ffffff;")
        $c = $c.Replace("border-top: 1px solid rgba(0, 127, 84, 0.1);", "border-top: 1px solid #f1f5f9;")
        $c = $c.Replace("border-bottom: 1px solid rgba(0, 127, 84, 0.1);", "border-bottom: 1px solid #f1f5f9;")
        $c = $c.Replace("color: #432818;", "color: #0f172a;")
        $c = $c.Replace("color: #7a6857;", "color: #64748b;")
        $c = $c.Replace("border: 1px solid rgba(226, 212, 198, 0.6);", "border: 1px solid #e2e8f0;")
        $c = $c.Replace("box-shadow: 0 2px 6px rgba(90, 50, 20, 0.06);", "box-shadow: 0 2px 6px rgba(0, 0, 0, 0.04);")

        [System.IO.File]::WriteAllText($idxFile, $c, [System.Text.Encoding]::UTF8)
        Write-Host "Updated index.html: $idxFile"
    }
}

# 3. Replace stroke="#f43f5e" on all HTML files
foreach ($dir in $targets) {
    $htmlFiles = Get-ChildItem -Path $dir -Filter *.html -File
    foreach ($f in $htmlFiles) {
        $c = [System.IO.File]::ReadAllText($f.FullName, [System.Text.Encoding]::UTF8)
        if ($c.Contains('stroke="#f43f5e"')) {
            $c = $c.Replace('stroke="#f43f5e"', 'stroke="#0f172a"')
            [System.IO.File]::WriteAllText($f.FullName, $c, [System.Text.Encoding]::UTF8)
            Write-Host "Updated stroke color in: $($f.FullName)"
        }
    }
}

# 4. Clean up admin.html Meta ads card
foreach ($dir in $targets) {
    $admFile = "$dir\admin.html"
    if (Test-Path $admFile) {
        $c = [System.IO.File]::ReadAllText($admFile, [System.Text.Encoding]::UTF8)
        $c = $c.Replace('background: #fdf2f8; border: 1px solid #fbcfe8;', 'background: #f8fafc; border: 1px solid #e2e8f0;')
        $c = $c.Replace('color: #9d174d;', 'color: #0f172a;')
        $c = $c.Replace('color: #be185d;', 'color: #0f172a;')
        $c = $c.Replace('color: #ec4899;', 'color: #64748b;')
        $c = $c.Replace('linear-gradient(90deg, #881337, #9f1239, #be123c)', 'linear-gradient(90deg, #0f172a, #1e293b, #334155)')
        [System.IO.File]::WriteAllText($admFile, $c, [System.Text.Encoding]::UTF8)
        Write-Host "Updated admin.html: $admFile"
    }
}

Write-Host "White theme applied successfully."
