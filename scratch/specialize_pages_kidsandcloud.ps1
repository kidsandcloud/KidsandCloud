$ErrorActionPreference = "Stop"

$rootDirs = @(
  "ilampirai-kitchens",
  "ilampirai-kitchens\frontend"
)

foreach ($dir in $rootDirs) {
  # -------------------------------------------------------------
  # 1. Update index.html
  # -------------------------------------------------------------
  $indexPath = Join-Path $dir "index.html"
  if (Test-Path $indexPath) {
    Write-Host "Specializing $indexPath ..."
    $content = [System.IO.File]::ReadAllText((Resolve-Path $indexPath), [System.Text.Encoding]::UTF8)

    # Replace USP Items in Marquee
    $oldUspItems = @"
      <!-- Item 1: 100% Natural Ingredients -->
      <div class="home-usp-item">
        <div class="home-usp-icon" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M7 19C9.5 16 12.5 12 17 7" stroke="#438E2A" stroke-width="2" stroke-linecap="round" />
            <path d="M17 7C18.5 5 20 5.5 19.5 7.5C19 9.5 17 8.5 17 7Z" fill="#5EBA38" />
            <path d="M13.5 10.5C11.5 9 11 7 13 7C15 7 14.5 9.5 13.5 10.5Z" fill="#5EBA38" />
            <path d="M15 9C17 9 18.5 10.5 17.5 12C16.5 13.5 14.5 11 15 9Z" fill="#5EBA38" />
            <path d="M10.5 14C8.5 12.5 8 10.5 10 10.5C12 10.5 11.5 13 10.5 14Z" fill="#5EBA38" />
            <path d="M12 12.5C14 12.5 15.5 14 14.5 15.5C13.5 17 11.5 14.5 12 12.5Z" fill="#5EBA38" />
          </svg>
        </div>
        <div class="home-usp-text">
          <h4 class="home-usp-title">100% Authentic Quality</h4>
          <p class="home-usp-desc">Heirloom craft &amp; pure materials</p>
        </div>
      </div>
"@

    $newUspItems = @"
      <!-- Item 1: 100% Organic Cotton -->
      <div class="home-usp-item">
        <div class="home-usp-icon" aria-hidden="true" style="color: #db2777;">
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
"@

    # Replace the usp track items (there are 2 identical tracks for infinite marquee)
    $trackPattern = '<div class="home-usp-track"[^>]*>[\s\S]*?</div>\s*</div>'
    $newTrackHtml = @"
<div class="home-usp-track">
$newUspItems
</div>
<div class="home-usp-track" aria-hidden="true">
$newUspItems
</div>
"@
    $content = [System.Text.RegularExpressions.Regex]::Replace($content, '<div class="home-usp-marquee-wrapper">[\s\S]*?</div>\s*</section>', "<div class=`"home-usp-marquee-wrapper`">`n$newTrackHtml`n</div>`n</section>")

    # Replace Hero Banner Alt
    $content = $content -replace 'alt="Discover the Flavours of Tradition — Authentic Taste\. Natural Ingredients\."', 'alt="Petals — Gentle Comfort for Baby &amp; Mother. Pure Organic Cotton Newborn Wear, Baby Dresses &amp; Nursing Kurtis."'

    [System.IO.File]::WriteAllText((Resolve-Path $indexPath), $content, [System.Text.Encoding]::UTF8)
  }

  # -------------------------------------------------------------
  # 2. Update catalog.html
  # -------------------------------------------------------------
  $catalogPath = Join-Path $dir "catalog.html"
  if (Test-Path $catalogPath) {
    Write-Host "Specializing $catalogPath ..."
    $content = [System.IO.File]::ReadAllText((Resolve-Path $catalogPath), [System.Text.Encoding]::UTF8)

    # Title & Banner
    $content = $content -replace '<h1[^>]*>AUTHENTIC KITCHEN SPICES &amp; MASALAS</h1>', '<h1 style="font-family: var(--font-serif); font-size: 30px; font-weight: 700; margin: 0 0 6px; text-transform: uppercase; letter-spacing: 0.03em;">BABY &amp; MOTHER CLOTHING COLLECTION</h1>'
    $content = $content -replace 'Browse stone-ground masalas, rice mix podis, pure spices, and traditional kitchen combos', 'Discover pure organic cotton newborn wear, adorable baby girl &amp; boy collections, dual-zip feeding kurtis, and matching mom &amp; baby combos'

    # Filter by Pack Size / Weight -> Filter by Age & Size
    $oldFilterGroup = @"
          <div class="filter-group">
            <h3 class="filter-title">Filter by Pack Size / Weight</h3>
            <div class="filter-options">
              <label class="filter-checkbox">
                <input type="checkbox" class="filter-weight" value="100g"> 100g Pack
              </label>
              <label class="filter-checkbox">
                <input type="checkbox" class="filter-weight" value="250g"> 250g Pack
              </label>
              <label class="filter-checkbox">
                <input type="checkbox" class="filter-weight" value="500g"> 500g Pack
              </label>
              <label class="filter-checkbox">
                <input type="checkbox" class="filter-weight" value="1kg"> 1kg Family Pack
              </label>
              <label class="filter-checkbox">
                <input type="checkbox" class="filter-weight" value="Combo Box"> Combo Gift Box
              </label>
            </div>
          </div>
"@

    $newFilterGroup = @"
          <div class="filter-group">
            <h3 class="filter-title">Filter by Age &amp; Size</h3>
            <div class="filter-options">
              <label class="filter-checkbox">
                <input type="checkbox" class="filter-weight" value="0-3 Months"> 0-3 Months (Newborn)
              </label>
              <label class="filter-checkbox">
                <input type="checkbox" class="filter-weight" value="3-6 Months"> 3-6 Months
              </label>
              <label class="filter-checkbox">
                <input type="checkbox" class="filter-weight" value="6-12 Months"> 6-12 Months
              </label>
              <label class="filter-checkbox">
                <input type="checkbox" class="filter-weight" value="12-18 Months"> 12-18 Months
              </label>
              <label class="filter-checkbox">
                <input type="checkbox" class="filter-weight" value="18-24 Months"> 18-24 Months
              </label>
              <label class="filter-checkbox">
                <input type="checkbox" class="filter-weight" value="M (Bust 38)"> Mom Size M (Bust 38)
              </label>
              <label class="filter-checkbox">
                <input type="checkbox" class="filter-weight" value="L (Bust 40)"> Mom Size L (Bust 40)
              </label>
              <label class="filter-checkbox">
                <input type="checkbox" class="filter-weight" value="XL (Bust 42)"> Mom Size XL (Bust 42)
              </label>
              <label class="filter-checkbox">
                <input type="checkbox" class="filter-weight" value="XXL (Bust 44)"> Mom Size XXL (Bust 44)
              </label>
            </div>
          </div>
"@
    $content = $content.Replace($oldFilterGroup, $newFilterGroup)
    [System.IO.File]::WriteAllText((Resolve-Path $catalogPath), $content, [System.Text.Encoding]::UTF8)
  }

  # -------------------------------------------------------------
  # 3. Update product.html
  # -------------------------------------------------------------
  $prodPath = Join-Path $dir "product.html"
  if (Test-Path $prodPath) {
    Write-Host "Specializing $prodPath ..."
    $content = [System.IO.File]::ReadAllText((Resolve-Path $prodPath), [System.Text.Encoding]::UTF8)
    $content = $content -replace "Loading masala &amp; spice details\.\.\.", "Loading clothing details..."
    $content = $content -replace "Loading masala & spice details\.\.\.", "Loading clothing details..."
    $content = $content -replace "Authentic feedback and cooking notes from families cooking with Petals", "Verified feedback and sizing notes from loving parents and mothers shopping with Petals"
    $content = $content -replace "Authentic feedback and cooking notes", "Verified feedback and reviews from happy mothers"
    [System.IO.File]::WriteAllText((Resolve-Path $prodPath), $content, [System.Text.Encoding]::UTF8)
  }

  # -------------------------------------------------------------
  # 4. Update returnpolicy.html (Fashion & Baby Apparel Return/Exchange)
  # -------------------------------------------------------------
  $returnPath = Join-Path $dir "returnpolicy.html"
  if (Test-Path $returnPath) {
    Write-Host "Specializing $returnPath ..."
    $content = [System.IO.File]::ReadAllText((Resolve-Path $returnPath), [System.Text.Encoding]::UTF8)
    $content = $content -replace "Return and refund policy of Petals authentic masalas and spices", "7-Day Easy Size Exchange & Return Policy for Petals Baby & Mother Clothing"
    $content = $content -replace "7 Days Replacement Only", "7-Day Easy Size Exchange & Replacement"
    $content = $content -replace "Due to food safety and hygiene regulations, food products once opened cannot be returned", "We want you and your little one to be 100% happy with every outfit. If the size does not fit or you need an exchange, we offer a hassle-free 7-day size exchange policy"
    $content = $content -replace "Food Products (Non-Returnable Once Opened)", "Size & Fit Exchanges (7 Days from Delivery)"
    $content = $content -replace "Damaged or Tampered Package on Delivery", "Free Replacement for Any Manufacturing Defect"
    [System.IO.File]::WriteAllText((Resolve-Path $returnPath), $content, [System.Text.Encoding]::UTF8)
  }

  # -------------------------------------------------------------
  # 5. Update shippingpolicy.html
  # -------------------------------------------------------------
  $shipPath = Join-Path $dir "shippingpolicy.html"
  if (Test-Path $shipPath) {
    Write-Host "Specializing $shipPath ..."
    $content = [System.IO.File]::ReadAllText((Resolve-Path $shipPath), [System.Text.Encoding]::UTF8)
    $content = $content -replace "Shipping policy of Petals masalas, podis and combos", "Shipping Policy for Petals Baby & Mother Clothing"
    $content = $content -replace "Fresh stone-ground spices and podis are dispatched", "All baby clothes and mother maternity garments are thoroughly quality-checked, sanitized, and dispatched"
    [System.IO.File]::WriteAllText((Resolve-Path $shipPath), $content, [System.Text.Encoding]::UTF8)
  }
}

Write-Host "Completed page specialization for Petals Baby & Mother Clothing!"
