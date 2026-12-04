$root = "c:\Users\lavan\Downloads\ilampirai-kitchens-20261123T163223Z-1-001\ilampirai-kitchens"
$frontend = "$root\frontend"
$targets = @($root, $frontend)

# 1. Clean up HTML files
$htmlReplacements = @{
    'https://www.facebook.com/p/ilampirai-Kitchens-61580327131242/' = 'https://www.facebook.com/petalsclothing/'
    'Ilampirai Admin App' = 'Petals Admin App'
    'placeholder="e.g. Sambar &amp; Rasam Powders / Rice Mix Items"' = 'placeholder="e.g. Newborn Sleepsuits / Nursing Dresses"'
    'placeholder="e.g. Sambar & Rasam Powders / Rice Mix Items"' = 'placeholder="e.g. Newborn Sleepsuits / Nursing Dresses"'
    'placeholder="e.g. sambar-rasam-powders"' = 'placeholder="e.g. newborn-sleepsuits"'
    'placeholder="🍲 / 🌶️ / 🥣 / 🫙 / 🎁"' = 'placeholder="👶 / 🍼 / 🌸 / 👗 / 🎁"'
    'alt="IK Admin"' = 'alt="Petals Admin"'
}

foreach ($dir in $targets) {
    $htmlFiles = Get-ChildItem -Path $dir -Filter *.html -File
    foreach ($f in $htmlFiles) {
        $content = [System.IO.File]::ReadAllText($f.FullName, [System.Text.Encoding]::UTF8)
        $changed = $false
        foreach ($k in $htmlReplacements.Keys) {
            if ($content.Contains($k)) {
                $content = $content.Replace($k, $htmlReplacements[$k])
                $changed = $true
            }
        }
        
        # Replace search chips in search modals if present
        $oldChips = '<a href="/catalog.html?search=sambar" class="search-modal-chip" onclick="closeSearchModal()">Sambar'
        if ($content.Contains($oldChips)) {
            $chipsRegex = '(?s)<div class="search-modal-chips">.*?</div>'
            $newChips = @"
<div class="search-modal-chips">
            <a href="/catalog.html?search=romper" class="search-modal-chip" onclick="closeSearchModal()">Baby Romper</a>
            <a href="/catalog.html?search=newborn" class="search-modal-chip" onclick="closeSearchModal()">Newborn Bodysuits</a>
            <a href="/catalog.html?search=nursing" class="search-modal-chip" onclick="closeSearchModal()">Nursing Dresses</a>
            <a href="/catalog.html?search=cotton" class="search-modal-chip" onclick="closeSearchModal()">Organic Cotton</a>
          </div>
"@
            $content = [System.Text.RegularExpressions.Regex]::Replace($content, $chipsRegex, $newChips)
            $changed = $true
        }

        if ($changed) {
            [System.IO.File]::WriteAllText($f.FullName, $content, [System.Text.Encoding]::UTF8)
            Write-Host "Updated HTML: $($f.FullName)"
        }
    }
}

# 2. Clean up Manifest & SW
$pwaReplacements = @{
    '/assets/images/ilampirai-favicon.png' = '/assets/images/petals-logo.svg'
    'assets/images/ilampirai-favicon.png' = 'assets/images/petals-logo.svg'
}

foreach ($dir in $targets) {
    $pwaFiles = @("$dir\admin-manifest.json", "$dir\admin-manifest.webmanifest", "$dir\admin-sw.js")
    foreach ($path in $pwaFiles) {
        if (Test-Path $path) {
            $c = [System.IO.File]::ReadAllText($path, [System.Text.Encoding]::UTF8)
            $changed = $false
            foreach ($k in $pwaReplacements.Keys) {
                if ($c.Contains($k)) {
                    $c = $c.Replace($k, $pwaReplacements[$k])
                    $changed = $true
                }
            }
            if ($changed) {
                [System.IO.File]::WriteAllText($path, $c, [System.Text.Encoding]::UTF8)
                Write-Host "Updated PWA config: $path"
            }
        }
    }
}

# 3. Clean up JS files
$jsGeneralReplacements = @{
    'ILAMPIRAI KITCHENS — STOREFRONT LOGIC (HTML, CSS, JS)' = 'PETALS — STOREFRONT APPAREL LOGIC'
    'ILAMPIRAI KITCHENS — GOOGLE AUTHENTICATION LOGIC' = 'PETALS — GOOGLE AUTHENTICATION LOGIC'
    'ILAMPIRAI KITCHENS — CATALOG PAGE LOGIC' = 'PETALS — BABY & MOTHER CATALOG PAGE LOGIC'
    'ILAMPIRAI KITCHENS — CUSTOMER DASHBOARD CONTROLLER' = 'PETALS — CUSTOMER DASHBOARD CONTROLLER'
    'ILAMPIRAI KITCHENS — CORE ROUTING & SECURITY SHIELD' = 'PETALS — ROUTING & SECURITY SHIELD'
    'ILAMPIRAI KITCHENS — Customer Order Tracking Logic' = 'PETALS — Customer Order Tracking Logic'
    'ILAMPIRAI KITCHENS' = 'PETALS'
    'Try searching for "Sambar", "Chettinad", "Turmeric", or "Podi".' = 'Try searching for "Romper", "Bodysuit", "Maternity", or "Cotton".'
    'Try searching for "Sambar", "Podi", or "Combo".' = 'Try searching for "Romper", "Bodysuit", or "Nursing Dress".'
    'Search by spice name, masala, podi...' = 'Search baby clothes, newborn wear, nursing kurti...'
    '🌿 Selected Podi Varieties' = '🌸 Selected Garment Items'
    'Customize Your Podi Combo' = 'Customize Your Mom & Baby Matching Combo'
    'Combo Selection & Podi Varieties Management' = 'Mom & Baby Matching Sets Management'
    'Auto-filled 12 traditional podi varieties!' = 'Auto-filled 12 baby & mother apparel styles!'
    'your favorite podi pack' = 'your baby & maternity garment'
    'Ilampirai Spice Pack' = 'Petals Garment Pack'
    'Ilampirai Special' = 'Petals Special'
    'Ilampirai Flavors' = 'Petals Collection'
    'assets/images/ilampirai-favicon.png' = 'assets/images/petals-logo.svg'
    'Vallari Podi - 100g' = 'Organic Cotton Newborn Romper (0-3M)'
    'Heritage Sambar Masala' = 'Mom & Baby Matching Floral Set'
    'Curry Leaf Rice Mix Podi' = 'Maternity & Concealed Nursing Maxi Dress'
    "Best authentic traditional podi. Zero artificial preservatives and grandma's time-tested spice ratio." = "Super soft 100% organic cotton! Gentle on baby skin and the concealed nursing zip is a lifesaver."
}

foreach ($dir in $targets) {
    $jsFiles = Get-ChildItem -Path "$dir\js" -Filter *.js -File
    foreach ($f in $jsFiles) {
        $c = [System.IO.File]::ReadAllText($f.FullName, [System.Text.Encoding]::UTF8)
        $changed = $false
        foreach ($k in $jsGeneralReplacements.Keys) {
            if ($c.Contains($k)) {
                $c = $c.Replace($k, $jsGeneralReplacements[$k])
                $changed = $true
            }
        }
        if ($changed) {
            [System.IO.File]::WriteAllText($f.FullName, $c, [System.Text.Encoding]::UTF8)
            Write-Host "Updated JS: $($f.FullName)"
        }
    }
}

Write-Host "Batch cleanup completed."
