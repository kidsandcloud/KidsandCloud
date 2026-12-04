# 1. Update style.css files
$cssFiles = @(
    "ilampirai-kitchens/frontend/css/style.css",
    "ilampirai-kitchens/css/style.css"
)

$buttonStyles = @'

/* Product Detail CTA Buttons — Mom & Baby Boutique Styling */
.detail-cta-row .btn-detail-cart,
.detail-cta-row .btn-primary {
  background: linear-gradient(135deg, #fb7185 0%, #e11d48 100%) !important;
  color: #ffffff !important;
  border: none !important;
  border-radius: 12px !important;
  font-weight: 700 !important;
  font-size: 15.5px !important;
  padding: 13px 26px !important;
  letter-spacing: 0.3px !important;
  box-shadow: 0 4px 14px rgba(244, 63, 94, 0.28) !important;
  transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1) !important;
}

.detail-cta-row .btn-detail-cart:hover,
.detail-cta-row .btn-primary:hover {
  background: linear-gradient(135deg, #e11d48 0%, #be123c 100%) !important;
  transform: translateY(-2px) !important;
  box-shadow: 0 7px 22px rgba(244, 63, 94, 0.4) !important;
}

.detail-cta-row .btn-detail-buy,
.detail-cta-row .btn-accent {
  background: linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%) !important;
  color: #ffffff !important;
  border: none !important;
  border-radius: 12px !important;
  font-weight: 700 !important;
  font-size: 15.5px !important;
  padding: 13px 26px !important;
  letter-spacing: 0.3px !important;
  box-shadow: 0 4px 14px rgba(124, 58, 237, 0.28) !important;
  transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1) !important;
}

.detail-cta-row .btn-detail-buy:hover,
.detail-cta-row .btn-accent:hover {
  background: linear-gradient(135deg, #7c3aed 0%, #5b21b6 100%) !important;
  transform: translateY(-2px) !important;
  box-shadow: 0 7px 22px rgba(124, 58, 237, 0.4) !important;
}
'@

foreach ($file in $cssFiles) {
    if (Test-Path $file) {
        $content = [System.IO.File]::ReadAllText((Resolve-Path $file).Path, [System.Text.Encoding]::UTF8)
        if (-not $content.Contains("btn-detail-cart")) {
            $content += $buttonStyles
            [System.IO.File]::WriteAllText((Resolve-Path $file).Path, $content, [System.Text.Encoding]::UTF8)
            Write-Host "Appended button styles to $file"
        } else {
            Write-Host "Styles already present in $file"
        }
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
        $norm = $content -replace "\r\n", "`n"
        
        $targetButtons = @'
          <button class="btn btn-primary btn-lg" type="button" onclick="addDetailToCart(false)">
            🛒 Add to Cart
          </button>
          <button class="btn btn-accent btn-lg" type="button" onclick="addDetailToCart(true)">
            ⚡ Buy Now
          </button>
'@ -replace "\r\n", "`n"

        $replacementButtons = @'
          <button class="btn btn-detail-cart btn-primary btn-lg" type="button" onclick="addDetailToCart(false)">
            🛒 Add to Cart
          </button>
          <button class="btn btn-detail-buy btn-accent btn-lg" type="button" onclick="addDetailToCart(true)">
            ⚡ Buy Now
          </button>
'@ -replace "\r\n", "`n"

        if ($norm.Contains($targetButtons)) {
            $norm = $norm.Replace($targetButtons, $replacementButtons)
            $crlf = $norm -replace "`n", "`r`n"
            [System.IO.File]::WriteAllText((Resolve-Path $file).Path, $crlf, [System.Text.Encoding]::UTF8)
            Write-Host "Updated button classes in $file"
        } else {
            Write-Host "WARNING: targetButtons not found in $file"
        }
    }
}

Write-Host "BUTTON COLORS UPDATE COMPLETE"
