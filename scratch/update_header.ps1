$root = "c:\Users\lavan\Downloads\ilampirai-kitchens-20261123T163223Z-1-001\ilampirai-kitchens"
$frontend = "$root\frontend"
$targets = @($root, $frontend)

$lumiSections = @'
  <!-- ===================== ANNOUNCEMENT TOP BAR ===================== -->
  <div class="top-announcement">
    <div class="top-announcement-inner">
      <span>🍃 Free Shipping on Orders Over ₹799 | Soft Styles for Brighter Tomorrows</span>
      <span>🤍 Gentle Care for Baby &amp; Mother</span>
    </div>
  </div>

  <!-- ===================== NAVIGATION HEADER ===================== -->
  <header class="site-navbar">
    <div class="container nav-container">
      <!-- Mobile Left Controls: Hamburger Menu -->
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

      <!-- Centered Navigation Links -->
      <nav class="main-nav-bar">
        <ul class="nav-links" id="mainHeaderNavLinks">
          <li><a href="/" class="nav-link active" style="border-bottom: 2px solid #586c53; font-weight: 700; color: #2d2019;">Home</a></li>
          <li><a href="/catalog.html" class="nav-link">Shop</a></li>
          <li><a href="/catalog.html?filter=new" class="nav-link">New Arrivals</a></li>
          <li><a href="/catalog.html?filter=collections" class="nav-link">Collections</a></li>
          <li><a href="/shippingpolicy.html" class="nav-link">About</a></li>
        </ul>
      </nav>

      <!-- Right Nav Actions: Pill Search, Account, Cart -->
      <div class="nav-actions" style="display: flex; align-items: center; gap: 14px;">
        <div class="navbar-pill-search d-none-mobile" style="display: flex;">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#7a7269" stroke-width="2.2">
            <circle cx="11" cy="11" r="7.5"></circle>
            <line x1="21" y1="21" x2="16.5" y2="16.5"></line>
          </svg>
          <input type="text" id="navSearchInput" placeholder="Search for outfits, sets, more..." onkeydown="if(event.key==='Enter') window.location.href='/catalog.html?search=' + encodeURIComponent(this.value)">
        </div>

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
          <span class="badge-count" id="navCartCount" style="background: #586c53;">0</span>
        </a>
      </div>
    </div>
  </header>
'@

foreach ($dir in $targets) {
    $idxFile = "$dir\index.html"
    if (Test-Path $idxFile) {
        $c = [System.IO.File]::ReadAllText($idxFile, [System.Text.Encoding]::UTF8)
        
        # Replace announcement and header
        $regexHeader = '(?s)<!-- ===================== ANNOUNCEMENT TOP BAR ===================== -->.*?<!-- Mobile Side Drawer Navigation -->'
        $c = [System.Text.RegularExpressions.Regex]::Replace($c, $regexHeader, ($lumiSections + "`r`n`r`n  <!-- Mobile Side Drawer Navigation -->"))
        
        [System.IO.File]::WriteAllText($idxFile, $c, [System.Text.Encoding]::UTF8)
        Write-Host "Updated Header in: $idxFile"
    }
}
