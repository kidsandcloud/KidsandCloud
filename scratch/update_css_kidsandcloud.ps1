$cssPaths = @(
  "ilampirai-kitchens\css\style.css",
  "ilampirai-kitchens\frontend\css\style.css"
)

foreach ($p in $cssPaths) {
  if (Test-Path $p) {
    Write-Host "Updating colors in $p ..."
    $content = [System.IO.File]::ReadAllText((Resolve-Path $p), [System.Text.Encoding]::UTF8)
    
    # Update Header Comment
    $content = $content -replace "ILAMPIRAI KITCHENS — MODERN E-COMMERCE DESIGN SYSTEM", "PETALS — BABY & MOTHER CLOTHING E-COMMERCE DESIGN SYSTEM"
    $content = $content -replace "Authentic South Indian Flavors, Traditional Masalas & Handcrafted Combos", "Pure Organic Cotton Newborn Wear, Baby Dresses & Maternity Nursing Essentials"

    # Soften Palette to Boutique Rose & Warm Gold
    $content = $content -replace '--primary: #15803d;', '--primary: #be185d; /* Petal Rose */'
    $content = $content -replace '--primary-hover: #166534;', '--primary-hover: #9d174d;'
    $content = $content -replace '--primary-light: #ecfdf5;', '--primary-light: #fdf2f8;'
    $content = $content -replace '--primary-glow: rgba\(22, 101, 52, 0\.2\);', '--primary-glow: rgba(190, 24, 93, 0.18);'

    [System.IO.File]::WriteAllText((Resolve-Path $p), $content, [System.Text.Encoding]::UTF8)
  }
}

Write-Host "Updated CSS styling for Petals brand!"
