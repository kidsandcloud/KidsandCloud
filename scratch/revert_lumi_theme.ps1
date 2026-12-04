$root = "c:\Users\lavan\Downloads\ilampirai-kitchens-20261123T163223Z-1-001\ilampirai-kitchens"
$frontend = "$root\frontend"
$targets = @($root, $frontend)

# 1. Strip Lumi theme CSS additions from style.css
$marker = "/* ==========================================================================`r`n   LUMIBABY / PETALS ORGANIC SAGE & CREAM THEME EXTENSIONS"
$markerUnix = "/* ==========================================================================\n   LUMIBABY / PETALS ORGANIC SAGE & CREAM THEME EXTENSIONS"

foreach ($dir in $targets) {
    $cssFile = "$dir\css\style.css"
    if (Test-Path $cssFile) {
        $c = [System.IO.File]::ReadAllText($cssFile, [System.Text.Encoding]::UTF8)
        $idx = $c.IndexOf("LUMIBABY / PETALS ORGANIC SAGE & CREAM THEME EXTENSIONS")
        if ($idx -gt 0) {
            $prevComment = $c.LastIndexOf("/* ===", $idx)
            if ($prevComment -gt 0) {
                $c = $c.Substring(0, $prevComment).TrimEnd()
                [System.IO.File]::WriteAllText($cssFile, $c, [System.Text.Encoding]::UTF8)
                Write-Host "Reverted CSS extensions in: $cssFile"
            }
        }
    }
}

# 2. Revert index.html header and body back to pure white minimalist layout
$cleanHeader = @'
  <!-- ===================== ANNOUNCEMENT TOP BAR ===================== -->
  <div class="top-announcement">
    <span>Welcome to Petals: Use code <strong>PETALS10</strong> for 10% OFF! Free shipping across India on orders above ₹799!</span>
  </div>

  <!-- ===================== NAVIGATION HEADER ===================== -->
  <header class="site-navbar">
    <div class="container nav-container">
      <!-- Mobile Left Controls: Hamburger Menu + Search -->
      <div class="mobile-nav-left">
        <button class="mobile-header-btn mobile-menu-btn" id="mobileMenuBtn" onclick="toggleMobileMenu(true)"
          aria-label="Open Navigation Menu">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
            <line x1="3" y1="8" x2="21" y2="8"></line>
            <line x1="3" y1="16" x2="21" y2="16"></line>
          </svg>
        </button>
      </div>

      <!-- Brand Logo -->
      <a href="/" class="brand-logo" aria-label="Petals Home">
        <img src="/assets/images/petals-logo.svg" alt="Petals" style="height: 48px; width: auto; object-fit: contain;">
      </a>

      <!-- Live Search -->
      <div class="nav-search">
        <div class="search-input-wrapper">
          <span class="search-icon">&#128269;</span>
          <input type="text" id="navSearchInput" placeholder="Search newborn jablas, baby rompers, feeding kurtis, swaddles...">
        </div>
      </div>

      <!-- Nav Links -->
      <nav class="main-nav-bar">
        <ul class="nav-links" id="mainHeaderNavLinks">
          <li><a href="/" class="nav-link active">Home</a></li>
          <li><a href="/catalog.html" class="nav-link">All Products</a></li>
        </ul>
      </nav>

      <!-- Nav Actions (Search, Sign In, Cart) -->
      <div class="nav-actions">
        <!-- Search Icon Button -->
        <button class="action-btn nav-search-btn" id="navSearchBtn" title="Search Products" onclick="openSearchModal()" aria-label="Search" style="border: none !important; background: transparent !important; box-shadow: none !important;">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="11" cy="11" r="7.5"></circle>
            <line x1="21" y1="21" x2="16.5" y2="16.5"></line>
          </svg>
        </button>

        <!-- Customer Sign In / Account -->
        <a href="/login.html" id="navAccountBtn" class="action-btn nav-login-btn" title="Sign In" aria-label="Sign In">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
            <circle cx="12" cy="7" r="4"></circle>
          </svg>
        </a>

        <!-- Shopping Cart -->
        <a href="/cart.html" id="navCartBtn" class="action-btn nav-cart-btn" title="Shopping Cart" aria-label="Shopping Cart" onclick="if(window.openCartDrawer){window.openCartDrawer(event);return false;}else{window.location.href='/cart.html';return false;}">
          <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="7" width="18" height="15" rx="3" ry="3"></rect>
            <path d="M8 7V5a4 4 0 0 1 8 0v2"></path>
          </svg>
          <span class="badge-count" id="navCartCount">0</span>
        </a>
      </div>
    </div>
  </header>
'@

$cleanMiddleAndFooter = @'
  <!-- ===================== VALUE PROPOSITIONS & TRUST BAR (CONTINUOUS INFINITE MARQUEE) ===================== -->
  <section class="home-usp-strip" aria-label="Customer Commitments and Guarantees">
    <div class="home-usp-marquee-wrapper">
      <div class="home-usp-track">
        <!-- Item 1: 100% Organic Cotton -->
        <div class="home-usp-item">
          <div class="home-usp-icon" aria-hidden="true" style="color: #0f172a;">
            <span style="font-size: 20px;">🌸</span>
          </div>
          <div class="home-usp-text">
            <h4 class="home-usp-title">100% Pure Organic Cotton</h4>
            <p class="home-usp-desc">Ultra-soft &amp; gentle for newborn skin</p>
          </div>
        </div>

        <!-- Item 2: Baby-Safe Craftsmanship -->
        <div class="home-usp-item">
          <div class="home-usp-icon" aria-hidden="true">
            <span style="font-size: 20px;">👶</span>
          </div>
          <div class="home-usp-text">
            <h4 class="home-usp-title">Baby-Safe Craftsmanship</h4>
            <p class="home-usp-desc">Nickel-free snaps &amp; scratchless seams</p>
          </div>
        </div>

        <!-- Item 3: Concealed Feeding Access -->
        <div class="home-usp-item">
          <div class="home-usp-icon" aria-hidden="true">
            <span style="font-size: 20px;">🤱</span>
          </div>
          <div class="home-usp-text">
            <h4 class="home-usp-title">Concealed Nursing Access</h4>
            <p class="home-usp-desc">Dual invisible zips for feeding moms</p>
          </div>
        </div>

        <!-- Item 4: 7-Day Size Exchange -->
        <div class="home-usp-item">
          <div class="home-usp-icon" aria-hidden="true">
            <span style="font-size: 20px;">🔄</span>
          </div>
          <div class="home-usp-text">
            <h4 class="home-usp-title">Easy 7-Day Size Exchange</h4>
            <p class="home-usp-desc">Hassle-free fits &amp; exchanges</p>
          </div>
        </div>

        <!-- Item 5: Express All-India Shipping -->
        <div class="home-usp-item">
          <div class="home-usp-icon" aria-hidden="true">
            <span style="font-size: 20px;">🚚</span>
          </div>
          <div class="home-usp-text">
            <h4 class="home-usp-title">Express Pan-India Delivery</h4>
            <p class="home-usp-desc">Sanitized delivery in 3-5 days</p>
          </div>
        </div>
      </div>
      <div class="home-usp-track" aria-hidden="true">
        <div class="home-usp-item">
          <div class="home-usp-icon" aria-hidden="true" style="color: #0f172a;">
            <span style="font-size: 20px;">🌸</span>
          </div>
          <div class="home-usp-text">
            <h4 class="home-usp-title">100% Pure Organic Cotton</h4>
            <p class="home-usp-desc">Ultra-soft &amp; gentle for newborn skin</p>
          </div>
        </div>

        <div class="home-usp-item">
          <div class="home-usp-icon" aria-hidden="true">
            <span style="font-size: 20px;">👶</span>
          </div>
          <div class="home-usp-text">
            <h4 class="home-usp-title">Baby-Safe Craftsmanship</h4>
            <p class="home-usp-desc">Nickel-free snaps &amp; scratchless seams</p>
          </div>
        </div>

        <div class="home-usp-item">
          <div class="home-usp-icon" aria-hidden="true">
            <span style="font-size: 20px;">🤱</span>
          </div>
          <div class="home-usp-text">
            <h4 class="home-usp-title">Concealed Nursing Access</h4>
            <p class="home-usp-desc">Dual invisible zips for feeding moms</p>
          </div>
        </div>

        <div class="home-usp-item">
          <div class="home-usp-icon" aria-hidden="true">
            <span style="font-size: 20px;">🔄</span>
          </div>
          <div class="home-usp-text">
            <h4 class="home-usp-title">Easy 7-Day Size Exchange</h4>
            <p class="home-usp-desc">Hassle-free fits &amp; exchanges</p>
          </div>
        </div>

        <div class="home-usp-item">
          <div class="home-usp-icon" aria-hidden="true">
            <span style="font-size: 20px;">🚚</span>
          </div>
          <div class="home-usp-text">
            <h4 class="home-usp-title">Express Pan-India Delivery</h4>
            <p class="home-usp-desc">Sanitized delivery in 3-5 days</p>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- ===================== CATEGORIES SECTION ===================== -->
  <section class="section home-categories-section" style="padding: 42px 0 46px; background: #ffffff !important; border-bottom: 1px solid #f0f4f1;">
    <div class="container">
      <div class="section-header" style="justify-content: center !important; text-align: center !important; margin-bottom: 24px;">
        <div class="section-title-wrap" style="text-align: center !important; width: 100% !important;">
          <h2 style="font-family: 'Cormorant Garamond', Georgia, serif !important; font-weight: 700 !important; font-size: clamp(28px, 4.2vw, 38px) !important; color: #0f172a !important; text-transform: none !important; letter-spacing: 0.01em !important; margin: 0 auto !important; line-height: 1.2 !important; text-align: center !important;">Shop by Category</h2>
        </div>
      </div>

      <div class="categories-grid" id="homeCategoriesGrid">
        <!-- Dynamically rendered via js/main.js from Api.getCategories() -->
      </div>
      <div style="text-align: center; margin-top: 28px;">
        <a href="/catalog.html" class="btn btn-secondary" style="display: inline-flex; align-items: center; gap: 8px; font-weight: 600; padding: 12px 28px; border-radius: 999px; text-decoration: none; box-shadow: 0 2px 8px rgba(0,0,0,0.06);">
          <span>View All Products</span>
          <span style="font-size: 16px;">&rarr;</span>
        </a>
      </div>
    </div>
  </section>

  <!-- ===================== BESTSELLERS APPAREL ===================== -->
  <section class="section"
    style="background: #fff; border-top: 1px solid var(--border-light); border-bottom: 1px solid var(--border-light);">
    <div class="container">
      <div class="section-header" style="justify-content: center !important; text-align: center !important; margin-bottom: 24px;">
        <div class="section-title-wrap" style="text-align: center !important; width: 100% !important;">
          <h2 style="font-family: 'Cormorant Garamond', Georgia, serif !important; font-weight: 700 !important; font-size: clamp(28px, 4.2vw, 38px) !important; color: #0f172a !important; text-transform: none !important; letter-spacing: 0.01em !important; margin: 0 auto !important; line-height: 1.25 !important; text-align: center !important;">Bestselling Baby &amp; Mother Essentials</h2>
        </div>
      </div>

      <div class="products-grid" id="featuredCombosGrid">
        <!-- Dynamically populated via js/main.js -->
      </div>
      <div style="text-align: center; margin-top: 28px;">
        <a href="/catalog.html" class="btn btn-primary" style="display: inline-flex; align-items: center; gap: 8px; font-weight: 600; padding: 13px 32px; border-radius: 999px; text-decoration: none; box-shadow: 0 4px 14px rgba(15, 23, 42, 0.2);">
          <span>Explore Complete Catalog</span>
          <span style="font-size: 16px;">&rarr;</span>
        </a>
      </div>
    </div>
  </section>

  <!-- ===================== REAL CUSTOMER REVIEWS CAROUSEL ===================== -->
  <section class="section home-reviews-section inaiyan-reviews-block"
    style="background: #ffffff; border-top: 1px solid var(--border-light); border-bottom: 1px solid var(--border-light); position: relative; overflow: hidden; padding: 36px 0 40px;">
    
    <div class="container" style="position: relative; z-index: 2;">
      <div class="inaiyan-reviews-header">
        <div class="inaiyan-reviews-title-wrap">
          <span class="inaiyan-reviews-eyebrow" style="color: #64748b; font-size: 12px; font-weight: 700; letter-spacing: 1.5px; text-transform: uppercase;">LOVED BY OVER 15,000+ MOTHERS</span>
          <h2 class="inaiyan-reviews-heading" style="color: #0f172a;">What Loving Parents Say</h2>
        </div>

        <div class="carousel-nav-arrows">
          <button type="button" class="carousel-nav-btn" id="reviewPrevBtn" aria-label="Previous Reviews"
            title="Previous Reviews">←</button>
          <button type="button" class="carousel-nav-btn" id="reviewNextBtn" aria-label="Next Reviews"
            title="Next Reviews">→</button>
        </div>
      </div>

      <div class="reviews-carousel-track" id="homeReviewsCarousel" role="region" aria-label="Customer Reviews Carousel">
        <!-- Dynamically rendered via js/main.js from Api.getApprovedCustomerReviews() -->
        <div style="padding: 30px; text-align: center; color: var(--text-muted); width: 100%;">Loading verified customer
          reviews...</div>
      </div>
    </div>
  </section>

  <!-- ===================== FOOTER ===================== -->
  <footer class="site-footer" style="background: #ffffff; border-top: 1px solid #e2e8f0; padding: 48px 0 24px;">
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
            <li><a href="/login.html" style="color: #64748b; text-decoration: none;">My Account</a></li>
          </ul>
        </div>
        <!-- Col 4 -->
        <div>
          <h4 style="font-size: 14px; font-weight: 700; color: #0f172a; margin-bottom: 14px; text-transform: uppercase; letter-spacing: 0.5px;">Contact Us</h4>
          <p style="font-size: 13.5px; color: #64748b; line-height: 1.6; margin: 0 0 10px;">
            📞 <strong>+91 6381901047</strong><br>
            ✉️ <strong>support@petalsclothing.shop</strong><br>
            📍 Tamil Nadu, India
          </p>
        </div>
      </div>
      <div style="border-top: 1px solid #f1f5f9; padding-top: 20px; display: flex; justify-content: space-between; align-items: center; font-size: 12.5px; color: #94a3b8; flex-wrap: wrap; gap: 10px;">
        <div>&copy; 2026 Petals Clothing. All rights reserved.</div>
        <div>Pure Organic Comfort for Baby &amp; Mother</div>
      </div>
    </div>
  </footer>
'@

foreach ($dir in $targets) {
    $idxFile = "$dir\index.html"
    if (Test-Path $idxFile) {
        $c = [System.IO.File]::ReadAllText($idxFile, [System.Text.Encoding]::UTF8)
        
        # 1. Revert header
        $regexHeader = '(?s)<!-- ===================== ANNOUNCEMENT TOP BAR ===================== -->.*?<!-- Mobile Side Drawer Navigation -->'
        $c = [System.Text.RegularExpressions.Regex]::Replace($c, $regexHeader, ($cleanHeader + "`r`n`r`n  <!-- Mobile Side Drawer Navigation -->"))

        # 2. Revert middle and footer
        $regexBody = '(?s)</section>\s*<!-- ===================== 1\. SHOP BY CATEGORY.*?</footer>'
        if ($c -match $regexBody) {
            $c = [System.Text.RegularExpressions.Regex]::Replace($c, $regexBody, ("</section>`r`n`r`n" + $cleanMiddleAndFooter))
        }

        [System.IO.File]::WriteAllText($idxFile, $c, [System.Text.Encoding]::UTF8)
        Write-Host "Reverted index.html in: $idxFile"
    }
}

# 3. Clean up all announcements in other HTML pages
$cleanAnnounce = @'
  <!-- ===================== ANNOUNCEMENT TOP BAR ===================== -->
  <div class="top-announcement">
    <span>Welcome to Petals: Use code <strong>PETALS10</strong> for 10% OFF! Free shipping across India on orders above ₹799!</span>
  </div>
'@

foreach ($dir in $targets) {
    $htmlFiles = Get-ChildItem -Path $dir -Filter *.html -File | Where-Object { $_.Name -ne "index.html" -and $_.Name -ne "admin.html" }
    foreach ($f in $htmlFiles) {
        $c = [System.IO.File]::ReadAllText($f.FullName, [System.Text.Encoding]::UTF8)
        $regex = '(?s)<div class="top-announcement">.*?</div>'
        if ($c -match $regex) {
            $c = [System.Text.RegularExpressions.Regex]::Replace($c, $regex, $cleanAnnounce)
            [System.IO.File]::WriteAllText($f.FullName, $c, [System.Text.Encoding]::UTF8)
        }
    }
}

Write-Host "Successfully reverted back to pure white minimalist design."
