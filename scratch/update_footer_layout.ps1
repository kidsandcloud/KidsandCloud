# 1. Update style.css files
$cssFiles = @(
    "ilampirai-kitchens/frontend/css/style.css",
    "ilampirai-kitchens/css/style.css"
)

$footerCss = @'

/* Footer Grid Main — 4-Column Desktop, 2-Column Side-by-Side Mobile */
.footer-grid-main {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 36px;
  margin-bottom: 40px;
}

@media (max-width: 768px) {
  .footer-grid-main {
    grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
    gap: 24px 16px !important;
    margin-bottom: 28px !important;
  }

  .footer-grid-main > div:nth-child(1) {
    grid-column: 1 / -1 !important;
    margin-bottom: 4px;
  }

  .footer-grid-main > div:nth-child(2) {
    grid-column: 1 / 2 !important;
  }

  .footer-grid-main > div:nth-child(3) {
    grid-column: 2 / 3 !important;
  }

  .footer-grid-main > div:nth-child(4) {
    grid-column: 1 / -1 !important;
    margin-top: 10px;
  }
}
'@

foreach ($file in $cssFiles) {
    if (Test-Path $file) {
        $content = [System.IO.File]::ReadAllText((Resolve-Path $file).Path, [System.Text.Encoding]::UTF8)
        if (-not $content.Contains("footer-grid-main")) {
            $content += $footerCss
            [System.IO.File]::WriteAllText((Resolve-Path $file).Path, $content, [System.Text.Encoding]::UTF8)
            Write-Host "Appended footer-grid-main CSS to $file"
        }
    }
}

# 2. Update HTML files
$htmlFiles = @(
    "ilampirai-kitchens/frontend/index.html",
    "ilampirai-kitchens/index.html",
    "ilampirai-kitchens/frontend/catalog.html",
    "ilampirai-kitchens/catalog.html",
    "ilampirai-kitchens/frontend/product.html",
    "ilampirai-kitchens/product.html",
    "ilampirai-kitchens/frontend/cart.html",
    "ilampirai-kitchens/cart.html",
    "ilampirai-kitchens/frontend/checkout.html",
    "ilampirai-kitchens/checkout.html",
    "ilampirai-kitchens/frontend/dashboard.html",
    "ilampirai-kitchens/dashboard.html",
    "ilampirai-kitchens/frontend/login.html",
    "ilampirai-kitchens/login.html",
    "ilampirai-kitchens/frontend/track-order.html",
    "ilampirai-kitchens/track-order.html"
)

foreach ($file in $htmlFiles) {
    if (Test-Path $file) {
        $content = [System.IO.File]::ReadAllText((Resolve-Path $file).Path, [System.Text.Encoding]::UTF8)
        
        # 1. Update Customer Care heading to Quick Links
        $content = $content.Replace(">Customer Care</h4>", ">Quick Links</h4>")
        
        # 2. Update 7-Day Size Exchange to Return Policy
        $content = $content.Replace(">7-Day Size Exchange</a>", ">Return Policy</a>")
        
        # 3. Add footer-grid-main class to footer container
        $oldGridStyle = '<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 36px; margin-bottom: 40px;">'
        $newGridStyle = '<div class="footer-grid-main" style="margin-bottom: 40px;">'
        $content = $content.Replace($oldGridStyle, $newGridStyle)
        
        [System.IO.File]::WriteAllText((Resolve-Path $file).Path, $content, [System.Text.Encoding]::UTF8)
        Write-Host "Updated footer in $file"
    }
}

Write-Host "ALL FOOTER UPDATES COMPLETE"
