$root = "c:\Users\lavan\Downloads\ilampirai-kitchens-20261123T163223Z-1-001\ilampirai-kitchens"
$frontend = "$root\frontend"
$dirs = @($root, $frontend)

# 1. Update CSS in both locations
$cssAppend = @'

/* ==========================================================================
   FULLY WHITE STOREFRONT THEME (Petals Baby & Mother Clothing)
   All pages, sections, and footer set to pure white (#ffffff)
   All green waves, background gradients, and tinted section overlays removed
   ========================================================================== */
html, body, main, .main-content, .page-wrapper, .site-main,
.home-hero-section, .home-categories-section, .home-usp-strip,
.home-reviews-section, .home-featured-section, .catalog-layout,
.cart-page, .checkout-page, .dashboard-page, .track-page,
.section, .container-fluid {
  background-color: #ffffff !important;
  background: #ffffff !important;
}

/* Remove all wavy pseudo-elements and dark banners */
.site-footer::before,
.home-hero-section::before,
.home-hero-section::after,
.hero-banner::after,
.inaiyan-quote-watermark {
  display: none !important;
  content: none !important;
  height: 0 !important;
  opacity: 0 !important;
  visibility: hidden !important;
}

/* Pure White Clean Footer */
.site-footer {
  position: relative !important;
  margin-top: 0 !important;
  background-color: #ffffff !important;
  background: #ffffff !important;
  color: #64748b !important;
  border-top: 1px solid #e2e8f0 !important;
  padding: 48px 0 24px !important;
  font-size: 14px !important;
}

.site-footer h2,
.site-footer h3,
.site-footer h4,
.site-footer .footer-brand-title,
.site-footer .footer-col h4 {
  color: #0f172a !important;
  font-weight: 700 !important;
}

.site-footer p,
.site-footer a,
.site-footer .footer-links a,
.site-footer .footer-contact-item {
  color: #64748b !important;
}

.site-footer a:hover,
.site-footer .footer-links a:hover {
  color: #0f172a !important;
  padding-left: 3px;
}

.site-footer .footer-bottom {
  border-top: 1px solid #f1f5f9 !important;
  color: #94a3b8 !important;
  background: transparent !important;
  padding-top: 20px !important;
}

.fssai-badge {
  display: none !important;
}

/* Top announcement bar clean white */
.top-announcement {
  background: #ffffff !important;
  color: #334155 !important;
  border-bottom: 1px solid #e2e8f0 !important;
}
'@

foreach ($dir in $dirs) {
    $cssFile = "$dir\css\style.css"
    if (Test-Path $cssFile) {
        $cssContent = [System.IO.File]::ReadAllText($cssFile, [System.Text.Encoding]::UTF8)

        # Disable old site-footer::before directly in place
        $cssContent = $cssContent.Replace(".site-footer::before {`r`n  content: `"`";", ".site-footer::before {`r`n  display: none !important;`r`n  content: none !important;")
        $cssContent = $cssContent.Replace(".site-footer::before {`n  content: `"`";", ".site-footer::before {`n  display: none !important;`n  content: none !important;")

        # Change old background: #0f2d1c in .site-footer
        $cssContent = $cssContent.Replace("  background: #0f2d1c;`r`n  color: #d1ded6;", "  background: #ffffff !important;`r`n  color: #64748b !important;`r`n  border-top: 1px solid #e2e8f0 !important;")
        $cssContent = $cssContent.Replace("  background: #0f2d1c;`n  color: #d1ded6;", "  background: #ffffff !important;`n  color: #64748b !important;`n  border-top: 1px solid #e2e8f0 !important;")

        # Append overall white theme overrides
        $cssContent += $cssAppend
        [System.IO.File]::WriteAllText($cssFile, $cssContent, [System.Text.Encoding]::UTF8)
        Write-Host "Updated styles for pure white theme in: $cssFile"
    }
}

# 2. Standardize Clean White Footer in all HTML files
$cleanFooterHtml = @'
  <!-- ===================== SITE FOOTER ===================== -->
  <footer class="site-footer" style="background: #ffffff !important; border-top: 1px solid #e2e8f0 !important; padding: 48px 0 24px !important;">
    <div class="container">
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 36px; margin-bottom: 40px;">
        <!-- Col 1 -->
        <div>
          <img src="/assets/images/petals-logo.svg" alt="Petals" style="height: 46px; width: auto; margin-bottom: 14px;">
          <p style="font-size: 13.5px; color: #64748b; line-height: 1.5;">
            Gentle luxury baby clothing &amp; concealed nursing maternity wear crafted from pure, certified organic cotton.
          </p>
        </div>
        <!-- Col 2 -->
        <div>
          <h4 style="font-size: 14px; font-weight: 700; color: #0f172a; margin-bottom: 14px; text-transform: uppercase; letter-spacing: 0.5px;">Shop Categories</h4>
          <ul style="list-style: none; padding: 0; margin: 0; line-height: 2; font-size: 13.5px;">
            <li><a href="/catalog.html?cat=newborn-essentials" style="color: #64748b; text-decoration: none;">Newborn Essentials</a></li>
            <li><a href="/catalog.html?cat=baby-girl" style="color: #64748b; text-decoration: none;">Baby Girl Outfits</a></li>
            <li><a href="/catalog.html?cat=baby-boy" style="color: #64748b; text-decoration: none;">Baby Boy Outfits</a></li>
            <li><a href="/catalog.html?cat=mother-maternity-feeding" style="color: #64748b; text-decoration: none;">Maternity &amp; Feeding</a></li>
          </ul>
        </div>
        <!-- Col 3 -->
        <div>
          <h4 style="font-size: 14px; font-weight: 700; color: #0f172a; margin-bottom: 14px; text-transform: uppercase; letter-spacing: 0.5px;">Customer Care</h4>
          <ul style="list-style: none; padding: 0; margin: 0; line-height: 2; font-size: 13.5px;">
            <li><a href="/track-order.html" style="color: #64748b; text-decoration: none;">Track Order</a></li>
            <li><a href="/returnpolicy.html" style="color: #64748b; text-decoration: none;">7-Day Size Exchange</a></li>
            <li><a href="/shippingpolicy.html" style="color: #64748b; text-decoration: none;">Shipping Policy</a></li>
            <li><a href="/dashboard.html" style="color: #64748b; text-decoration: none;">My Account</a></li>
          </ul>
        </div>
        <!-- Col 4 -->
        <div>
          <h4 style="font-size: 14px; font-weight: 700; color: #0f172a; margin-bottom: 14px; text-transform: uppercase; letter-spacing: 0.5px;">Contact Us</h4>
          <div style="font-size: 13.5px; color: #64748b; line-height: 1.8;">
            <p style="margin: 0;">📞 <strong style="color: #0f172a;">+91 6381901047</strong></p>
            <p style="margin: 0;">✉️ <a href="mailto:support@petalsclothing.shop" style="color: #64748b; text-decoration: none;">support@petalsclothing.shop</a></p>
            <p style="margin: 0;">📍 Tamil Nadu, India</p>
          </div>
        </div>
      </div>
      <div style="border-top: 1px solid #f1f5f9; padding-top: 20px; display: flex; justify-content: space-between; align-items: center; font-size: 12.5px; color: #94a3b8; flex-wrap: wrap; gap: 10px;">
        <div>&copy; 2026 Petals Clothing. All rights reserved.</div>
        <div>Pure Organic Comfort for Baby &amp; Mother</div>
      </div>
    </div>
  </footer>
'@

$footerRegex = '(?s)<!-- ===================== (?:SITE )?FOOTER ===================== -->.*?</footer>'

foreach ($dir in $dirs) {
    $htmlFiles = Get-ChildItem -Path $dir -Filter "*.html"
    foreach ($file in $htmlFiles) {
        $content = [System.IO.File]::ReadAllText($file.FullName, [System.Text.Encoding]::UTF8)
        if ($content -match $footerRegex) {
            $content = [System.Text.RegularExpressions.Regex]::Replace($content, $footerRegex, $cleanFooterHtml)
            [System.IO.File]::WriteAllText($file.FullName, $content, [System.Text.Encoding]::UTF8)
            Write-Host "Standardized clean white footer in: $($file.Name)"
        }
    }
}

Write-Host "All pages successfully updated with fully white background and wave removed!"
