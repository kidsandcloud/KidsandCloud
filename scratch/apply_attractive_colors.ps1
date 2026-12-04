$root = "c:\Users\lavan\Downloads\ilampirai-kitchens-20261123T163223Z-1-001\ilampirai-kitchens"
$frontend = "$root\frontend"
$targets = @($root, $frontend)

$marqueeTrackContent = @'
        <!-- Item 1: 100% Organic Cotton (Soft Rose) -->
        <div class="home-usp-item">
          <div class="home-usp-icon" aria-hidden="true" style="background: #fff1f2; border: 1.5px solid #fecdd3; color: #e11d48;">
            <span style="font-size: 20px;">🌸</span>
          </div>
          <div class="home-usp-text">
            <h4 class="home-usp-title">100% Pure Organic Cotton</h4>
            <p class="home-usp-desc">Ultra-soft &amp; gentle for newborn skin</p>
          </div>
        </div>

        <!-- Item 2: Baby-Safe Craftsmanship (Soft Sky Blue) -->
        <div class="home-usp-item">
          <div class="home-usp-icon" aria-hidden="true" style="background: #f0f9ff; border: 1.5px solid #bae6fd; color: #0284c7;">
            <span style="font-size: 20px;">👶</span>
          </div>
          <div class="home-usp-text">
            <h4 class="home-usp-title">Baby-Safe Craftsmanship</h4>
            <p class="home-usp-desc">Nickel-free snaps &amp; scratchless seams</p>
          </div>
        </div>

        <!-- Item 3: Concealed Feeding Access (Soft Lilac) -->
        <div class="home-usp-item">
          <div class="home-usp-icon" aria-hidden="true" style="background: #faf5ff; border: 1.5px solid #e9d5ff; color: #9333ea;">
            <span style="font-size: 20px;">🤱</span>
          </div>
          <div class="home-usp-text">
            <h4 class="home-usp-title">Concealed Nursing Access</h4>
            <p class="home-usp-desc">Dual invisible zips for feeding moms</p>
          </div>
        </div>

        <!-- Item 4: 7-Day Size Exchange (Soft Mint Emerald) -->
        <div class="home-usp-item">
          <div class="home-usp-icon" aria-hidden="true" style="background: #ecfdf5; border: 1.5px solid #a7f3d0; color: #059669;">
            <span style="font-size: 20px;">🔄</span>
          </div>
          <div class="home-usp-text">
            <h4 class="home-usp-title">Easy 7-Day Size Exchange</h4>
            <p class="home-usp-desc">Hassle-free fits &amp; exchanges</p>
          </div>
        </div>

        <!-- Item 5: Express All-India Shipping (Soft Honey Amber) -->
        <div class="home-usp-item">
          <div class="home-usp-icon" aria-hidden="true" style="background: #fffbeb; border: 1.5px solid #fde68a; color: #d97706;">
            <span style="font-size: 20px;">🚚</span>
          </div>
          <div class="home-usp-text">
            <h4 class="home-usp-title">Express Pan-India Delivery</h4>
            <p class="home-usp-desc">Sanitized delivery in 3-5 days</p>
          </div>
        </div>
'@

$newTopAnnounce = @'
  <div class="top-announcement" style="background: linear-gradient(90deg, #0f172a 0%, #1e293b 50%, #0f172a 100%);">
    <span>✨ Welcome to <strong>Petals</strong> &bull; Pure Organic Baby &amp; Mother Care &bull; Use code <strong style="background: #f59e0b; color: #fff; padding: 2px 8px; border-radius: 4px;">PETALS10</strong> for 10% OFF! Free shipping on ₹799+</span>
  </div>
'@

foreach ($dir in $targets) {
    $idx = "$dir\index.html"
    if (Test-Path $idx) {
        $c = [System.IO.File]::ReadAllText($idx, [System.Text.Encoding]::UTF8)
        
        # Replace announcement
        $regexAnnounce = '(?s)<div class="top-announcement">.*?</div>'
        $c = [System.Text.RegularExpressions.Regex]::Replace($c, $regexAnnounce, $newTopAnnounce)
        
        # Replace marquee tracks
        $fullMarqueeTracks = @"
      <div class="home-usp-track">
$marqueeTrackContent
      </div>
      <div class="home-usp-track" aria-hidden="true">
$marqueeTrackContent
      </div>
"@
        $regexTracks = '(?s)<div class="home-usp-track">.*?</div>\s*<div class="home-usp-track" aria-hidden="true">.*?</div>'
        $c = [System.Text.RegularExpressions.Regex]::Replace($c, $regexTracks, $fullMarqueeTracks)
        
        [System.IO.File]::WriteAllText($idx, $c, [System.Text.Encoding]::UTF8)
        Write-Host "Updated colorful pastel marquee and top bar in: $idx"
    }
}

# Update css/style.css with attractive baby & mother pastel badges and cart badge color
$cssEnhancements = @'

/* Attractive Baby & Mother Accents */
.badge-count, #navCartCount {
  background: #f43f5e !important;
  color: #ffffff !important;
  font-weight: 700 !important;
}

.category-card {
  transition: all 0.28s ease !important;
}
.category-card:hover {
  transform: translateY(-4px) !important;
  border-color: #fbcfe8 !important;
  box-shadow: 0 12px 28px rgba(244, 63, 94, 0.08) !important;
}

.product-card .product-badge {
  background: #fff7ed !important;
  color: #c2410c !important;
  border: 1px solid #fed7aa !important;
  font-weight: 700 !important;
}

.product-price, .price-current {
  color: #059669 !important;
  font-weight: 700 !important;
}
'@

foreach ($dir in $targets) {
    $cssFile = "$dir\css\style.css"
    if (Test-Path $cssFile) {
        Add-Content -Path $cssFile -Value $cssEnhancements -Encoding UTF8
        Write-Host "Added attractive color enhancements to: $cssFile"
    }
}
