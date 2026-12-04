$cssFiles = @(
    "ilampirai-kitchens/frontend/css/style.css",
    "ilampirai-kitchens/css/style.css"
)

foreach ($filePath in $cssFiles) {
    if (Test-Path $filePath) {
        $content = [System.IO.File]::ReadAllText((Resolve-Path $filePath).Path, [System.Text.Encoding]::UTF8)
        $norm = $content -replace "\r\n", "`n"
        
        # 1. Update .products-grid and .product-card base sizing
        $targetGrid = @'
.products-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 24px;
}

.product-card {
  background: var(--bg-surface);
  border-radius: var(--radius-md);
  border: 1px solid var(--border-light);
  overflow: hidden;
  box-shadow: var(--shadow-sm);
  transition: var(--transition);
  display: flex;
  flex-direction: column;
  position: relative;
}
'@ -replace "\r\n", "`n"

        $replaceGrid = @'
.products-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(190px, 230px));
  gap: 20px;
}

.product-card {
  background: var(--bg-surface);
  border-radius: var(--radius-md);
  border: 1px solid var(--border-light);
  overflow: hidden;
  box-shadow: var(--shadow-sm);
  transition: var(--transition);
  display: flex;
  flex-direction: column;
  position: relative;
  max-width: 240px;
  width: 100%;
}
'@ -replace "\r\n", "`n"

        if ($norm.Contains($targetGrid)) {
            $norm = $norm.Replace($targetGrid, $replaceGrid)
            Write-Host "Updated .products-grid & .product-card in $filePath"
        } else {
            Write-Host "WARNING: targetGrid not found in $filePath"
        }

        # 2. Update .product-image-wrap min-height to max-height on desktop
        $targetWrap = @'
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
'@ -replace "\r\n", "`n"

        $replaceWrap = @'
.product-image-wrap {
  background: #fdfaf8;
  width: 100%;
  aspect-ratio: 3 / 4 !important;
  max-height: 270px;
  height: auto !important;
  min-height: unset;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  overflow: hidden;
  cursor: pointer;
  padding: 0 !important;
}
'@ -replace "\r\n", "`n"

        if ($norm.Contains($targetWrap)) {
            $norm = $norm.Replace($targetWrap, $replaceWrap)
            Write-Host "Updated .product-image-wrap in $filePath"
        } else {
            Write-Host "WARNING: targetWrap not found in $filePath"
        }

        # 3. Update .product-content padding & typography on desktop
        $targetContent = @'
.product-content {
  padding: 20px;
  display: flex;
  flex-direction: column;
  flex: 1;
}

.product-category-label {
  font-size: 12px;
  font-weight: 600;
  text-transform: uppercase;
  color: var(--primary);
  margin-bottom: 6px;
}

.product-title {
  font-size: 17px;
  font-weight: 700;
  color: var(--text-main);
  line-height: 1.3;
  margin-bottom: 8px;
  cursor: pointer;
  transition: var(--transition);
}
'@ -replace "\r\n", "`n"

        $replaceContent = @'
.product-content {
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  flex: 1;
}

.product-category-label {
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  color: var(--primary);
  margin-bottom: 4px;
}

.product-title {
  font-size: 15px;
  font-weight: 700;
  color: var(--text-main);
  line-height: 1.3;
  margin-bottom: 6px;
  cursor: pointer;
  transition: var(--transition);
}
'@ -replace "\r\n", "`n"

        if ($norm.Contains($targetContent)) {
            $norm = $norm.Replace($targetContent, $replaceContent)
            Write-Host "Updated .product-content in $filePath"
        } else {
            Write-Host "WARNING: targetContent not found in $filePath"
        }

        # 4. In mobile query (max-width: 768px), ensure max-width: none !important for 2-column layout
        $targetMobileCard = @'
  .product-card {
    border-radius: var(--radius-sm);
    min-width: 0;
    overflow: hidden;
  }

  .product-image-wrap {
    aspect-ratio: 3 / 4 !important;
    height: auto !important;
    min-height: unset;
    padding: 0 !important;
  }
'@ -replace "\r\n", "`n"

        $replaceMobileCard = @'
  .product-card {
    border-radius: var(--radius-sm);
    min-width: 0;
    max-width: none !important;
    overflow: hidden;
  }

  .product-image-wrap {
    aspect-ratio: 3 / 4 !important;
    height: auto !important;
    max-height: none !important;
    min-height: unset;
    padding: 0 !important;
  }
'@ -replace "\r\n", "`n"

        if ($norm.Contains($targetMobileCard)) {
            $norm = $norm.Replace($targetMobileCard, $replaceMobileCard)
            Write-Host "Updated mobile product-card in $filePath"
        } else {
            Write-Host "WARNING: targetMobileCard not found in $filePath"
        }

        # 5. Update skeleton-img aspect ratio to 3/4
        $targetSkel = "aspect-ratio: 1;"
        $replaceSkel = "aspect-ratio: 3 / 4;"
        if ($norm.Contains($targetSkel)) {
            $norm = $norm.Replace($targetSkel, $replaceSkel)
            Write-Host "Updated skeleton-img in $filePath"
        }

        $crlf = $norm -replace "`n", "`r`n"
        [System.IO.File]::WriteAllText((Resolve-Path $filePath).Path, $crlf, [System.Text.Encoding]::UTF8)
    }
}
Write-Host "COMPLETED SIZING UPDATE"
