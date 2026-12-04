$cssFiles = @(
    "ilampirai-kitchens/frontend/css/style.css",
    "ilampirai-kitchens/css/style.css"
)

$target1 = @'
.product-image-wrap {
  background: #f8fafc;
  height: 200px;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  overflow: hidden;
  cursor: pointer;
  padding: 12px 14px 6px 14px;
}

.product-card-img,
.product-image-wrap img {
  width: 100% !important;
  height: 100% !important;
  max-width: 100% !important;
  max-height: 100% !important;
  object-fit: contain !important;
  object-position: center !important;
  display: block !important;
  border-radius: 6px !important;
  content-visibility: auto;
  contain-intrinsic-size: 200px 200px;
  backface-visibility: hidden;
  transform: translateZ(0);
  transition: transform 0.35s ease;
}

.product-card:hover .product-image-wrap img,
.product-card:hover .product-card-img {
  transform: scale(1.04);
}
'@

$replacement1 = @'
.product-image-wrap {
  background: #fdfaf8;
  width: 100%;
  aspect-ratio: 3 / 4 !important;
  height: auto !important;
  min-height: 260px;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  overflow: hidden;
  cursor: pointer;
  padding: 0 !important;
}

.product-card-img,
.product-image-wrap img {
  width: 100% !important;
  height: 100% !important;
  max-width: 100% !important;
  max-height: 100% !important;
  object-fit: cover !important;
  object-position: center top !important;
  display: block !important;
  border-radius: 0 !important;
  content-visibility: auto;
  contain-intrinsic-size: 300px 400px;
  backface-visibility: hidden;
  transform: translateZ(0);
  transition: transform 0.4s cubic-bezier(0.16, 1, 0.3, 1);
}

.product-card:hover .product-image-wrap img,
.product-card:hover .product-card-img {
  transform: scale(1.05);
}
'@

$targetMobile1 = @'
  .product-image-wrap {
    height: 150px;
    padding: 8px;
  }
'@

$replacementMobile1 = @'
  .product-image-wrap {
    aspect-ratio: 3 / 4 !important;
    height: auto !important;
    min-height: unset;
    padding: 0 !important;
  }
'@

$targetMobile2 = @'
  .product-image-wrap {
    height: 135px;
    padding: 6px;
  }
'@

$replacementMobile2 = @'
  .product-image-wrap {
    aspect-ratio: 3 / 4 !important;
    height: auto !important;
    min-height: unset;
    padding: 0 !important;
  }
'@

foreach ($filePath in $cssFiles) {
    if (Test-Path $filePath) {
        $content = [System.IO.File]::ReadAllText((Resolve-Path $filePath).Path, [System.Text.Encoding]::UTF8)
        
        # Normalize newlines for matching
        $normalizedContent = $content -replace "\r\n", "`n"
        $normT1 = $target1 -replace "\r\n", "`n"
        $normR1 = $replacement1 -replace "\r\n", "`n"
        $normTM1 = $targetMobile1 -replace "\r\n", "`n"
        $normRM1 = $replacementMobile1 -replace "\r\n", "`n"
        $normTM2 = $targetMobile2 -replace "\r\n", "`n"
        $normRM2 = $replacementMobile2 -replace "\r\n", "`n"
        
        if ($normalizedContent.Contains($normT1)) {
            $normalizedContent = $normalizedContent.Replace($normT1, $normR1)
            Write-Host "Updated main product-image-wrap in $filePath"
        } else {
            Write-Host "WARNING: target1 not matched in $filePath"
        }
        
        if ($normalizedContent.Contains($normTM1)) {
            $normalizedContent = $normalizedContent.Replace($normTM1, $normRM1)
            Write-Host "Updated mobile1 product-image-wrap in $filePath"
        } else {
            Write-Host "WARNING: targetMobile1 not matched in $filePath"
        }
        
        if ($normalizedContent.Contains($normTM2)) {
            $normalizedContent = $normalizedContent.Replace($normTM2, $normRM2)
            Write-Host "Updated mobile2 product-image-wrap in $filePath"
        } else {
            Write-Host "WARNING: targetMobile2 not matched in $filePath"
        }
        
        $crlfContent = $normalizedContent -replace "`n", "`r`n"
        [System.IO.File]::WriteAllText((Resolve-Path $filePath).Path, $crlfContent, [System.Text.Encoding]::UTF8)
    }
}

$jsFiles = @(
    "ilampirai-kitchens/frontend/js/catalog.js",
    "ilampirai-kitchens/js/catalog.js",
    "ilampirai-kitchens/frontend/js/main.js",
    "ilampirai-kitchens/js/main.js",
    "ilampirai-kitchens/frontend/js/product.js",
    "ilampirai-kitchens/js/product.js",
    "ilampirai-kitchens/frontend/js/app.js",
    "ilampirai-kitchens/js/app.js"
)

foreach ($jsPath in $jsFiles) {
    if (Test-Path $jsPath) {
        $content = [System.IO.File]::ReadAllText((Resolve-Path $jsPath).Path, [System.Text.Encoding]::UTF8)
        $updated = $content.Replace("prod.emoji || '🥘'", "(prod.emoji && prod.emoji !== '🥘' ? prod.emoji : '👶')")
        $updated = $updated.Replace("prod.emoji || '??'", "(prod.emoji && prod.emoji !== '🥘' ? prod.emoji : '👶')")
        $updated = $updated.Replace("<div class=`"product-emoji-icon`">${prod.emoji}</div>", "<div class=`"product-emoji-icon`">${(prod.emoji && prod.emoji !== '🥘' ? prod.emoji : '👶')}</div>")
        if ($updated -ne $content) {
            [System.IO.File]::WriteAllText((Resolve-Path $jsPath).Path, $updated, [System.Text.Encoding]::UTF8)
            Write-Host "Updated emoji fallbacks in $jsPath"
        }
    }
}
Write-Host "DONE"
