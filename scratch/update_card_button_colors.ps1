# 1. Update style.css files
$cssFiles = @(
    "ilampirai-kitchens/frontend/css/style.css",
    "ilampirai-kitchens/css/style.css"
)

$cardButtonStyles = @'

/* Product Card Action Buttons (Add vs View) — Mom & Baby Boutique Styling */
.product-card-footer .btn-card-add,
.product-card-footer button.btn {
  background: linear-gradient(135deg, #fb7185 0%, #e11d48 100%) !important;
  color: #ffffff !important;
  border: none !important;
  border-radius: 8px !important;
  font-weight: 700 !important;
  font-size: 13px !important;
  padding: 6px 14px !important;
  box-shadow: 0 3px 10px rgba(244, 63, 94, 0.28) !important;
  transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1) !important;
  display: inline-flex !important;
  align-items: center !important;
  gap: 4px !important;
  cursor: pointer !important;
}

.product-card-footer .btn-card-add:hover,
.product-card-footer button.btn:hover {
  background: linear-gradient(135deg, #e11d48 0%, #be123c 100%) !important;
  transform: translateY(-2px) !important;
  box-shadow: 0 5px 14px rgba(244, 63, 94, 0.4) !important;
}

.product-card-footer .btn-card-view,
.product-card-footer a.btn {
  background: linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%) !important;
  color: #ffffff !important;
  border: none !important;
  border-radius: 8px !important;
  font-weight: 700 !important;
  font-size: 13px !important;
  padding: 6px 16px !important;
  box-shadow: 0 3px 10px rgba(124, 58, 237, 0.28) !important;
  transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1) !important;
  text-decoration: none !important;
  display: inline-flex !important;
  align-items: center !important;
  cursor: pointer !important;
}

.product-card-footer .btn-card-view:hover,
.product-card-footer a.btn:hover {
  background: linear-gradient(135deg, #7c3aed 0%, #5b21b6 100%) !important;
  transform: translateY(-2px) !important;
  box-shadow: 0 5px 14px rgba(124, 58, 237, 0.4) !important;
}
'@

foreach ($file in $cssFiles) {
    if (Test-Path $file) {
        $content = [System.IO.File]::ReadAllText((Resolve-Path $file).Path, [System.Text.Encoding]::UTF8)
        if (-not $content.Contains("btn-card-add")) {
            $content += $cardButtonStyles
            [System.IO.File]::WriteAllText((Resolve-Path $file).Path, $content, [System.Text.Encoding]::UTF8)
            Write-Host "Appended card button styles to $file"
        }
    }
}

# 2. Update JS files for Add buttons
$addJsFiles = @(
    "ilampirai-kitchens/frontend/js/catalog.js",
    "ilampirai-kitchens/js/catalog.js",
    "ilampirai-kitchens/frontend/js/main.js",
    "ilampirai-kitchens/js/main.js",
    "ilampirai-kitchens/frontend/js/app.js",
    "ilampirai-kitchens/js/app.js"
)

foreach ($file in $addJsFiles) {
    if (Test-Path $file) {
        $content = [System.IO.File]::ReadAllText((Resolve-Path $file).Path, [System.Text.Encoding]::UTF8)
        $norm = $content -replace "\r\n", "`n"
        $target = '<button class="btn btn-primary btn-sm" onclick="quickAddToCart('
        $replacement = '<button class="btn btn-card-add btn-primary btn-sm" onclick="quickAddToCart('
        if ($norm.Contains($target)) {
            $norm = $norm.Replace($target, $replacement)
            $crlf = $norm -replace "`n", "`r`n"
            [System.IO.File]::WriteAllText((Resolve-Path $file).Path, $crlf, [System.Text.Encoding]::UTF8)
            Write-Host "Updated Add button in $file"
        }
    }
}

# 3. Update product.js for View button
$productJsFiles = @(
    "ilampirai-kitchens/frontend/js/product.js",
    "ilampirai-kitchens/js/product.js"
)

foreach ($file in $productJsFiles) {
    if (Test-Path $file) {
        $content = [System.IO.File]::ReadAllText((Resolve-Path $file).Path, [System.Text.Encoding]::UTF8)
        $norm = $content -replace "\r\n", "`n"
        $target = 'class="btn btn-primary btn-sm" style="text-decoration: none;">' + "`n              View"
        $replacement = 'class="btn btn-card-view btn-primary btn-sm" style="text-decoration: none;">' + "`n              View"
        if ($norm.Contains($target)) {
            $norm = $norm.Replace($target, $replacement)
            $crlf = $norm -replace "`n", "`r`n"
            [System.IO.File]::WriteAllText((Resolve-Path $file).Path, $crlf, [System.Text.Encoding]::UTF8)
            Write-Host "Updated View button in $file"
        }
    }
}

Write-Host "ALL CARD BUTTON COLORS COMPLETE"
