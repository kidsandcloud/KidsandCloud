# 1. Update style.css files
$cssFiles = @(
    "ilampirai-kitchens/frontend/css/style.css",
    "ilampirai-kitchens/css/style.css"
)

$targetDesktop = @'
.detail-main-display {
  background: #f8fafc;
  width: 100%;
  height: 380px;
  border-radius: var(--radius-md);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 120px;
  box-shadow: inset 0 2px 8px rgba(0, 0, 0, 0.04);
  overflow: hidden;
  position: relative;
  padding: 20px;
  border: 1px solid var(--border-light);
}

.detail-main-display img,
.detail-product-img {
  width: 100% !important;
  height: 100% !important;
  max-width: 100% !important;
  max-height: 100% !important;
  object-fit: contain !important;
  object-position: center !important;
  display: block !important;
  border-radius: 8px !important;
  image-rendering: -webkit-optimize-contrast;
}
'@ -replace "\r\n", "`n"

$replacementDesktop = @'
.detail-main-display {
  background: #fdfaf8;
  width: 100%;
  aspect-ratio: 3 / 4 !important;
  max-height: 540px;
  height: auto !important;
  border-radius: var(--radius-md);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 120px;
  box-shadow: inset 0 2px 8px rgba(0, 0, 0, 0.04);
  overflow: hidden;
  position: relative;
  padding: 0 !important;
  border: 1px solid var(--border-light);
}

.detail-main-display img,
.detail-product-img {
  width: 100% !important;
  height: 100% !important;
  max-width: 100% !important;
  max-height: 100% !important;
  object-fit: cover !important;
  object-position: center top !important;
  display: block !important;
  border-radius: var(--radius-md) !important;
  image-rendering: -webkit-optimize-contrast;
  transition: transform 0.4s ease;
}

.detail-main-display:hover img,
.detail-main-display:hover .detail-product-img {
  transform: scale(1.03);
}
'@ -replace "\r\n", "`n"

$targetMobile = @'
  .detail-main-display {
    height: 250px;
    padding: 12px;
    font-size: 76px;
    width: 100%;
  }
'@ -replace "\r\n", "`n"

$replacementMobile = @'
  .detail-main-display {
    aspect-ratio: 3 / 4 !important;
    height: auto !important;
    max-height: none !important;
    padding: 0 !important;
    font-size: 76px;
    width: 100%;
  }
'@ -replace "\r\n", "`n"

foreach ($file in $cssFiles) {
    if (Test-Path $file) {
        $content = [System.IO.File]::ReadAllText((Resolve-Path $file).Path, [System.Text.Encoding]::UTF8)
        $norm = $content -replace "\r\n", "`n"
        if ($norm.Contains($targetDesktop)) {
            $norm = $norm.Replace($targetDesktop, $replacementDesktop)
            Write-Host "Updated detail desktop in $file"
        } else {
            Write-Host "WARNING: targetDesktop not found in $file"
        }
        if ($norm.Contains($targetMobile)) {
            $norm = $norm.Replace($targetMobile, $replacementMobile)
            Write-Host "Updated detail mobile in $file"
        } else {
            Write-Host "WARNING: targetMobile not found in $file"
        }
        $crlf = $norm -replace "`n", "`r`n"
        [System.IO.File]::WriteAllText((Resolve-Path $file).Path, $crlf, [System.Text.Encoding]::UTF8)
    }
}

# 2. Update product.js files
$productJsFiles = @(
    "ilampirai-kitchens/frontend/js/product.js",
    "ilampirai-kitchens/js/product.js"
)

foreach ($file in $productJsFiles) {
    if (Test-Path $file) {
        $content = [System.IO.File]::ReadAllText((Resolve-Path $file).Path, [System.Text.Encoding]::UTF8)
        $updated = $content.Replace(
            '<span class="badge badge-success" style="margin-left: 10px;">Authentic Stone-Ground</span>',
            '<span class="badge badge-success" style="margin-left: 10px; background: #e0f2fe; color: #0369a1; border: 1px solid #bae6fd;">100% Pure Organic Cotton</span>'
        )
        $updated = $updated.Replace(
            'Fresh Batch Ready (${prod.stock || 25} packs available)',
            'In Stock (${prod.stock || 25} units available)'
        )
        $updated = $updated.Replace(
            '100% Pure &amp; Stone-Ground',
            '100% Pure &amp; Organic Cotton'
        )
        $updated = $updated.Replace(
            'Be the first home cook to share your authentic cooking experience with this stone-ground blend!',
            'Be the first parent to share your experience with this organic cotton clothing!'
        )
        if ($updated -ne $content) {
            [System.IO.File]::WriteAllText((Resolve-Path $file).Path, $updated, [System.Text.Encoding]::UTF8)
            Write-Host "Updated product.js in $file"
        }
    }
}

# 3. Update product.html files
$productHtmlFiles = @(
    "ilampirai-kitchens/frontend/product.html",
    "ilampirai-kitchens/product.html"
)

foreach ($file in $productHtmlFiles) {
    if (Test-Path $file) {
        $content = [System.IO.File]::ReadAllText((Resolve-Path $file).Path, [System.Text.Encoding]::UTF8)
        $updated = $content.Replace(
            'Verified feedback and sizing notes from loving parents and mothers shopping with Petals stone-ground spices',
            'Verified feedback and sizing notes from loving parents and mothers shopping with Petals organic baby & mother clothing'
        )
        if ($updated -ne $content) {
            [System.IO.File]::WriteAllText((Resolve-Path $file).Path, $updated, [System.Text.Encoding]::UTF8)
            Write-Host "Updated product.html in $file"
        }
    }
}

Write-Host "ALL UPDATES COMPLETE"
