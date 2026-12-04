$root = "c:\Users\lavan\Downloads\ilampirai-kitchens-20261123T163223Z-1-001\ilampirai-kitchens"
$frontend = "$root\frontend"
$targets = @($root, $frontend)

# 1. Update admin.js in both targets
foreach ($dir in $targets) {
    $f = "$dir\js\admin.js"
    if (Test-Path $f) {
        $c = [System.IO.File]::ReadAllText($f, [System.Text.Encoding]::UTF8)
        
        $oldPodiBlock = @"
      'Moringa Podi (முருங்கை கீரை பொடி)',
      'Pirandai Podi (பிரண்டை பொடி)',
      'Vallarai Podi (வல்லாரை பொடி)',
      'Sundaikkai Podi (சுண்டைக்காய் பொடி)',
      'Curry Leaves Podi (கருவேப்பிலை பொடி)',
      'Poondu / Garlic Podi (பூண்டு பொடி)',
      'Mudakathan Podi (முடக்கத்தான் பொடி)',
      'Thoothuvalai Podi (தூதுவளை பொடி)',
      'Mint / Pudina Podi (புதினா பொடி)',
      'Horse Gram / Kollu Podi (கொள்ளு பொடி)',
      'Coriander / Kothamalli Podi (கொத்தமல்லி பொடி)',
      'Karisalankanni Podi (கரிசலாங்கண்ணி பொடி)'
"@

        $newPodiBlock = @"
      'Newborn Kimono Bodysuit (0-3M)',
      'Organic Cotton Footie Sleepsuit (3-6M)',
      'Pastel Floral Romper (6-12M)',
      'Baby Boy Ribbed Cotton Set (3-6M)',
      'Baby Girl Frill Sleeve Frock (6-12M)',
      'Maternity Nursing Dress - Pink Blossom (M)',
      'Concealed Feeding A-Line Kurti - Sage (L)',
      'Mom & Baby Matching Co-ord Set (XL)',
      'Bamboo Cotton Swaddle Wrap',
      'Baby Muslin Washcloths & Bibs Set',
      'Pure Cotton Newborn Nappy Pack',
      'Baby Shower Deluxe Gift Hamper'
"@
        $c = $c.Replace($oldPodiBlock, $newPodiBlock)
        [System.IO.File]::WriteAllText($f, $c, [System.Text.Encoding]::UTF8)
        Write-Host "Updated admin.js: $f"
    }
}

# 2. Update api.js in both targets
foreach ($dir in $targets) {
    $f = "$dir\js\api.js"
    if (Test-Path $f) {
        $c = [System.IO.File]::ReadAllText($f, [System.Text.Encoding]::UTF8)
        $oldFallback = @"
        else if (n.includes('rasam')) p.image = 'assets/images/gallery/authentic_rasam_pot.jpg';
        else if (n.includes('paruppu') || c.includes('podi')) p.image = 'assets/images/gallery/paruppu_podi_ghee_rice.jpg';
"@
        $newFallback = @"
        else if (n.includes('mom') || c.includes('mother') || c.includes('maternity')) p.image = 'assets/images/placeholder-mom.svg';
        else if (n.includes('combo') || c.includes('matching') || c.includes('gift')) p.image = 'assets/images/placeholder-combo.svg';
        else p.image = 'assets/images/placeholder-baby.svg';
"@
        $c = $c.Replace($oldFallback, $newFallback)
        [System.IO.File]::WriteAllText($f, $c, [System.Text.Encoding]::UTF8)
        Write-Host "Updated api.js: $f"
    }
}

# 3. Update main.js in both targets
foreach ($dir in $targets) {
    $f = "$dir\js\main.js"
    if (Test-Path $f) {
        $c = [System.IO.File]::ReadAllText($f, [System.Text.Encoding]::UTF8)
        $oldFallbackM = @"
        else if (n.includes('rasam')) prodImg = 'assets/images/gallery/authentic_rasam_pot.jpg';
        else if (n.includes('paruppu') || c.includes('podi')) prodImg = 'assets/images/gallery/paruppu_podi_ghee_rice.jpg';
"@
        $newFallbackM = @"
        else if (n.includes('mom') || c.includes('mother') || c.includes('maternity')) prodImg = 'assets/images/placeholder-mom.svg';
        else if (n.includes('combo') || c.includes('matching') || c.includes('gift')) prodImg = 'assets/images/placeholder-combo.svg';
        else prodImg = 'assets/images/placeholder-baby.svg';
"@
        $c = $c.Replace($oldFallbackM, $newFallbackM)
        [System.IO.File]::WriteAllText($f, $c, [System.Text.Encoding]::UTF8)
        Write-Host "Updated main.js: $f"
    }
}

# 4. Update catalog.js comment in both targets
foreach ($dir in $targets) {
    $f = "$dir\js\catalog.js"
    if (Test-Path $f) {
        $c = [System.IO.File]::ReadAllText($f, [System.Text.Encoding]::UTF8)
        $c = $c.Replace('// Handle query params like ?cat=combos or ?search=sambar', '// Handle query params like ?cat=mom-baby-matching or ?search=romper')
        [System.IO.File]::WriteAllText($f, $c, [System.Text.Encoding]::UTF8)
        Write-Host "Updated catalog.js: $f"
    }
}

Write-Host "All remaining items updated."
