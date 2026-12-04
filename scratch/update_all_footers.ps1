$root = "c:\Users\lavan\Downloads\ilampirai-kitchens-20261123T163223Z-1-001\ilampirai-kitchens"
$frontend = "$root\frontend"
$dirs = @($root, $frontend)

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

$footerRegex = '(?s)(?:<!--\s*(?:SITE\s*)?FOOTER\s*-->\s*)?<footer class="site-footer".*?</footer>'

foreach ($dir in $dirs) {
    $htmlFiles = Get-ChildItem -Path $dir -Filter "*.html"
    foreach ($file in $htmlFiles) {
        $content = [System.IO.File]::ReadAllText($file.FullName, [System.Text.Encoding]::UTF8)
        if ($content -match $footerRegex) {
            $content = [System.Text.RegularExpressions.Regex]::Replace($content, $footerRegex, $cleanFooterHtml)
            [System.IO.File]::WriteAllText($file.FullName, $content, [System.Text.Encoding]::UTF8)
            Write-Host "Updated footer to clean white in: $($file.FullName)"
        }
    }
}
