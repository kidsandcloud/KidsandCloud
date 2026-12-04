# 1. Update catalog.html and frontend/catalog.html
$catalogFiles = @(
    "ilampirai-kitchens/frontend/catalog.html",
    "ilampirai-kitchens/catalog.html"
)

$targetFilterHtml = @'
          <div class="filter-group">
            <h3 class="filter-title">Filter by Pack Size / Weight</h3>
            <div class="filter-options">
              <label class="filter-checkbox">
                <input type="checkbox" class="filter-weight" value="100g"> 100g Pack
              </label>
              <label class="filter-checkbox">
                <input type="checkbox" class="filter-weight" value="250g"> 250g Pack
              </label>
              <label class="filter-checkbox">
                <input type="checkbox" class="filter-weight" value="500g"> 500g Pack
              </label>
              <label class="filter-checkbox">
                <input type="checkbox" class="filter-weight" value="1kg"> 1kg Family Pack
              </label>
              <label class="filter-checkbox">
                <input type="checkbox" class="filter-weight" value="Combo Box"> Combo Gift Box
              </label>
            </div>
          </div>
'@ -replace "\r\n", "`n"

$replacementFilterHtml = @'
          <div class="filter-group">
            <h3 class="filter-title">Filter by Clothing Size</h3>
            <div class="filter-options">
              <label class="filter-checkbox">
                <input type="checkbox" class="filter-weight" value="0"> Size 0 (Newborn)
              </label>
              <label class="filter-checkbox">
                <input type="checkbox" class="filter-weight" value="S"> Size S
              </label>
              <label class="filter-checkbox">
                <input type="checkbox" class="filter-weight" value="M"> Size M
              </label>
              <label class="filter-checkbox">
                <input type="checkbox" class="filter-weight" value="L"> Size L
              </label>
              <label class="filter-checkbox">
                <input type="checkbox" class="filter-weight" value="XL"> Size XL
              </label>
              <label class="filter-checkbox">
                <input type="checkbox" class="filter-weight" value="XXL"> Size XXL
              </label>
              <label class="filter-checkbox">
                <input type="checkbox" class="filter-weight" value="XXXL"> Size XXXL
              </label>
              <label class="filter-checkbox">
                <input type="checkbox" class="filter-weight" value="Other"> Other / Custom
              </label>
            </div>
          </div>
'@ -replace "\r\n", "`n"

foreach ($file in $catalogFiles) {
    if (Test-Path $file) {
        $content = [System.IO.File]::ReadAllText((Resolve-Path $file).Path, [System.Text.Encoding]::UTF8)
        $norm = $content -replace "\r\n", "`n"
        if ($norm.Contains($targetFilterHtml)) {
            $norm = $norm.Replace($targetFilterHtml, $replacementFilterHtml)
            $crlf = $norm -replace "`n", "`r`n"
            [System.IO.File]::WriteAllText((Resolve-Path $file).Path, $crlf, [System.Text.Encoding]::UTF8)
            Write-Host "Updated filter in $file"
        } else {
            Write-Host "WARNING: targetFilterHtml not found in $file"
        }
    }
}

# 2. Update catalog.js and frontend/js/catalog.js
$catalogJsFiles = @(
    "ilampirai-kitchens/frontend/js/catalog.js",
    "ilampirai-kitchens/js/catalog.js"
)

$targetJsFilter = @'
  // Weight filter
  const selectedSizeCheckboxes = Array.from(document.querySelectorAll('.filter-weight:checked')).map(cb => cb.value);
  if (selectedSizeCheckboxes.length > 0) {
    filtered = filtered.filter(p => {
      const variants = p.sizes || p.weights || [];
      return variants.some(v => selectedSizeCheckboxes.includes(v.size || v.weight));
    });
  }
'@ -replace "\r\n", "`n"

$replacementJsFilter = @'
  // Clothing Size filter
  const selectedSizeCheckboxes = Array.from(document.querySelectorAll('.filter-weight:checked')).map(cb => cb.value);
  if (selectedSizeCheckboxes.length > 0) {
    filtered = filtered.filter(p => {
      const variants = p.sizes || p.weights || [];
      return variants.some(v => matchClothingSize(v.size || v.weight, selectedSizeCheckboxes));
    });
  }
'@ -replace "\r\n", "`n"

$helperFunction = @'
// Helper function to match clothing sizes flexibly (e.g. S, M, L, XL, XXL, XXXL, 0/Newborn, Other)
function matchClothingSize(variantSize, selectedSizes) {
  if (!variantSize) return false;
  const v = String(variantSize).trim().toLowerCase();
  
  return selectedSizes.some(sel => {
    const s = String(sel).trim().toLowerCase();
    
    if (s === 'other') {
      const standardSingle = ['0', 'o', 'xs', 's', 'm', 'l', 'xl', 'xxl', 'xxxl', '2xl', '3xl'];
      return !standardSingle.includes(v);
    }
    
    if (s === '0' || s === 'o') {
      return v === '0' || v === 'o' || v.includes('0m') || v.includes('0-') || v.includes('newborn') || v.includes('birth');
    }
    
    if (s === 's') {
      return v === 's' || v.startsWith('s ') || v.includes('s to ') || v.includes('s-') || v === 'small';
    }
    
    if (s === 'm') {
      return v === 'm' || v.includes('s to ') || v.includes('to m') || v.includes('m-') || v === 'medium';
    }
    
    if (s === 'l') {
      return v === 'l' || v.includes('s to ') || v.includes('to l') || v.includes('to xl') || v.includes('l-') || v === 'large';
    }
    
    if (s === 'xl') {
      return v === 'xl' || v.includes('to xl') || v.includes('s to xl') || v.includes('xl-');
    }
    
    if (s === 'xxl') {
      return v === 'xxl' || v === '2xl';
    }
    
    if (s === 'xxxl') {
      return v === 'xxxl' || v === '3xl';
    }
    
    return v === s || v.includes(s);
  });
}

'@ -replace "\r\n", "`n"

foreach ($file in $catalogJsFiles) {
    if (Test-Path $file) {
        $content = [System.IO.File]::ReadAllText((Resolve-Path $file).Path, [System.Text.Encoding]::UTF8)
        $norm = $content -replace "\r\n", "`n"
        if ($norm.Contains($targetJsFilter)) {
            $norm = $helperFunction + $norm.Replace($targetJsFilter, $replacementJsFilter)
            $crlf = $norm -replace "`n", "`r`n"
            [System.IO.File]::WriteAllText((Resolve-Path $file).Path, $crlf, [System.Text.Encoding]::UTF8)
            Write-Host "Updated JS filter in $file"
        } else {
            Write-Host "WARNING: targetJsFilter not found in $file"
        }
    }
}

# 3. Update app.js and frontend/js/app.js
$appJsFiles = @(
    "ilampirai-kitchens/frontend/js/app.js",
    "ilampirai-kitchens/js/app.js"
)

foreach ($file in $appJsFiles) {
    if (Test-Path $file) {
        $content = [System.IO.File]::ReadAllText((Resolve-Path $file).Path, [System.Text.Encoding]::UTF8)
        $norm = $content -replace "\r\n", "`n"
        if ($norm.Contains($targetJsFilter)) {
            $norm = $helperFunction + $norm.Replace($targetJsFilter, $replacementJsFilter)
            $crlf = $norm -replace "`n", "`r`n"
            [System.IO.File]::WriteAllText((Resolve-Path $file).Path, $crlf, [System.Text.Encoding]::UTF8)
            Write-Host "Updated JS filter in $file"
        } else {
            Write-Host "WARNING: targetJsFilter not found in $file"
        }
    }
}

# 4. Update admin.html and frontend/admin.html
$adminFiles = @(
    "ilampirai-kitchens/frontend/admin.html",
    "ilampirai-kitchens/admin.html"
)

foreach ($file in $adminFiles) {
    if (Test-Path $file) {
        $content = [System.IO.File]::ReadAllText((Resolve-Path $file).Path, [System.Text.Encoding]::UTF8)
        $norm = $content -replace "\r\n", "`n"
        $norm = $norm.Replace("⚖️ Pack Size Variants & Pricing", "👕 Clothing Size Variants & Pricing")
        $norm = $norm.Replace("<span>Pack Size / Weight</span>", "<span>Clothing Size</span>")
        $norm = $norm.Replace("➕ Add Another Custom Pack Size", "➕ Add Another Clothing Size")
        $crlf = $norm -replace "`n", "`r`n"
        [System.IO.File]::WriteAllText((Resolve-Path $file).Path, $crlf, [System.Text.Encoding]::UTF8)
        Write-Host "Updated admin.html in $file"
    }
}

# 5. Update admin.js and frontend/js/admin.js
$adminJsFiles = @(
    "ilampirai-kitchens/frontend/js/admin.js",
    "ilampirai-kitchens/js/admin.js"
)

$targetAdminDefaultVariants = @'
function initDefaultProductVariants() {
  const container = document.getElementById('newProdVariantsList');
  if (!container) return;
  container.innerHTML = '';
  addVariantRow('newProd', '100g', 65, 85, 50);
  addVariantRow('newProd', '250g', 150, 190, 80);
  addVariantRow('newProd', '500g', 285, 360, 40);
  addVariantRow('newProd', '1kg', 540, 690, 20);
}
'@ -replace "\r\n", "`n"

$replacementAdminDefaultVariants = @'
function initDefaultProductVariants() {
  const container = document.getElementById('newProdVariantsList');
  if (!container) return;
  container.innerHTML = '';
  addVariantRow('newProd', '0', 299, 399, 50);
  addVariantRow('newProd', 'S', 349, 449, 50);
  addVariantRow('newProd', 'M', 399, 499, 50);
  addVariantRow('newProd', 'L', 449, 549, 50);
  addVariantRow('newProd', 'XL', 499, 599, 50);
}
'@ -replace "\r\n", "`n"

foreach ($file in $adminJsFiles) {
    if (Test-Path $file) {
        $content = [System.IO.File]::ReadAllText((Resolve-Path $file).Path, [System.Text.Encoding]::UTF8)
        $norm = $content -replace "\r\n", "`n"
        if ($norm.Contains($targetAdminDefaultVariants)) {
            $norm = $norm.Replace($targetAdminDefaultVariants, $replacementAdminDefaultVariants)
            Write-Host "Updated admin default variants in $file"
        }
        $norm = $norm.Replace('placeholder="Pack Size (e.g. 100g, 250g, 500g, 1kg)"', 'placeholder="Size (e.g. 0, S, M, L, XL, XXL, XXXL, Other)"')
        $norm = $norm.Replace("alert('At least one pack size variant is required!');", "alert('At least one clothing size variant is required!');")
        $crlf = $norm -replace "`n", "`r`n"
        [System.IO.File]::WriteAllText((Resolve-Path $file).Path, $crlf, [System.Text.Encoding]::UTF8)
    }
}

Write-Host "ALL UPDATES COMPLETE"
