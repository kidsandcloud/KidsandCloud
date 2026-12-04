# Script to update all HTML files for Petals Baby & Mother Clothing Brand
$ErrorActionPreference = "Stop"

$rootDirs = @(
  "ilampirai-kitchens",
  "ilampirai-kitchens\frontend"
)

function Update-FileContent($filePath) {
  if (-not (Test-Path $filePath)) { return }
  Write-Host "Processing $filePath ..."
  $html = [System.IO.File]::ReadAllText((Resolve-Path $filePath), [System.Text.Encoding]::UTF8)

  # 1. Brand name & Top Promo
  $html = $html -replace "Ilampirai Kitchens", "Petals"
  $html = $html -replace "ILAMPIRAI KITCHENS", "PETALS"
  $html = $html -replace "ILAMPIRAI10", "PETALS10"
  $html = $html -replace "ilampirai10", "petals10"
  $html = $html -replace "ilampiraikitchens@gmail.com", "care@petalsclothing.shop"
  $html = $html -replace "ilampiraikitchen@gmail.com", "care@petalsclothing.shop"
  $html = $html -replace "ilampiraikitchens\.shop", "petalsclothing.shop"

  # 2. Taglines
  $html = $html -replace "Once You Try, You Can’t Stop!", "Gentle Care for Baby &amp; Mother"
  $html = $html -replace "Once you try, you can't stop!", "Gentle Care for Baby &amp; Mother"
  $html = $html -replace "Once you try, You can't stop", "Gentle Care for Baby &amp; Mother"
  $html = $html -replace "Authentic South Indian Masalas, Spices & Podis", "Baby &amp; Mother Clothing — Newborn, Baby Wear &amp; Feeding Outfits"
  $html = $html -replace "Authentic South Indian Masalas, Spices &amp; Podis", "Baby &amp; Mother Clothing — Newborn, Baby Wear &amp; Feeding Outfits"
  $html = $html -replace "Pure Salem Turmeric, Fragrant Podis &amp; Gift Boxes", "Pure Organic Cotton Newborn Sets, Baby Frocks, Dhotis &amp; Feeding Kurtis"
  $html = $html -replace "Authentic traditional masalas, pure Salem turmeric, fragrant podis, and curated kitchen combo gift boxes", "Premium pure organic cotton newborn wear, adorable baby girl &amp; boy clothing, and comfortable feeding &amp; maternity dresses for mothers"

  # 3. Logo replacements in Header & Mobile Nav
  $html = $html -replace "/assets/images/ilampiraikitchens\.png", "/assets/images/petals-logo.svg"
  $html = $html -replace "assets/images/ilampiraikitchens\.png", "assets/images/petals-logo.svg"
  $html = $html -replace "/assets/images/ilampirai-logo-round\.png", "/assets/images/petals-logo.svg"
  $html = $html -replace "assets/images/ilampirai-logo-round\.png", "assets/images/petals-logo.svg"
  $html = $html -replace "/assets/images/placeholder-spice\.svg", "/assets/images/placeholder-baby.svg"
  $html = $html -replace "assets/images/placeholder-spice\.svg", "assets/images/placeholder-baby.svg"

  # 4. Search input placeholders
  $html = $html -replace 'placeholder="Search Sambar Powder, Podis, Chettinad Masala\.\.\."', 'placeholder="Search newborn jablas, baby rompers, feeding kurtis, swaddles..."'
  $html = $html -replace 'placeholder="Search Sambar Podi, Combos, Pickles\.\.\."', 'placeholder="Search newborn jablas, baby rompers, feeding kurtis, swaddles..."'
  $html = $html -replace 'placeholder="Search Masalas, Podis, Combos\.\.\."', 'placeholder="Search baby clothes, feeding kurtis, newborn gift sets..."'

  # 5. Promo announcement bar text
  $html = $html -replace "Welcome Offer: Use code <strong>PETALS10</strong> for 10% OFF! Free shipping across India on orders\s*above ₹599!", "Welcome to Petals: Use code <strong>PETALS10</strong> for 10% OFF! Free shipping across India on orders above ₹799!"
  $html = $html -replace "Festive Offer: Use code <strong>PETALS10</strong> for 10% OFF! Free shipping across India on\s*orders above ₹599!", "Welcome to Petals: Use code <strong>PETALS10</strong> for 10% OFF! Free shipping across India on orders above ₹799!"

  # 6. Footer brand text & categories
  $spiceFooter = "Ilampirai Kitchens is dedicated to preserving South Indian culinary heritage through authentic, stone-ground masalas and homemade podis\. Crafted with love, heritage recipes, and zero artificial preservatives\."
  $petalsFooter = "Petals is dedicated to dressing little ones in the purest, skin-friendly fabrics and empowering mothers with comfortable, stylish feeding &amp; maternity wear. Crafted with love, breathable cotton, and baby-safe details."
  $html = [System.Text.RegularExpressions.Regex]::Replace($html, $spiceFooter, $petalsFooter)

  # Category footer links
  $html = $html -replace 'href="/catalog\.html\?cat=rice-mix-podi">Rice Mix Podi<', 'href="/catalog.html?cat=newborn-essentials">Newborn Essentials<'
  $html = $html -replace 'href="/catalog\.html\?cat=combo">Combo<', 'href="/catalog.html?cat=baby-girl">Baby Girl (0-24M)<'
  $html = $html -replace 'href="/catalog\.html\?cat=heritage-masalas">Heritage Masala''s<', 'href="/catalog.html?cat=baby-boy">Baby Boy (0-24M)<'
  $html = $html -replace 'href="/catalog\.html\?cat=heritage-masala-s">Heritage Masala''s<', 'href="/catalog.html?cat=mother-maternity-feeding">Mother Maternity &amp; Feeding<'
  $html = $html -replace 'href="/catalog\.html\?cat=non-veg-rice-mix-podi">Non Veg Rice Mix Podi<', 'href="/catalog.html?cat=mom-baby-matching">Mom &amp; Baby Matching<'
  $html = $html -replace 'href="/catalog\.html\?cat=kitchen-accessories">Kitchen Accessories<', 'href="/catalog.html?cat=baby-hampers-gift-sets">Baby Hampers &amp; Gifts<'

  # Section Headings
  $html = $html -replace "Bestselling Masalas &amp; Heritage Combos", "Bestselling Baby &amp; Mother Essentials"
  $html = $html -replace "Bestselling Masalas & Heritage Combos", "Bestselling Baby &amp; Mother Essentials"
  $html = $html -replace "Real Love from Real Kitchens", "Real Love from Real Mothers &amp; Families"
  $html = $html -replace "Authentic cooking moments and reviews shared by families across India", "Delightful baby moments and feedback shared by loving parents across India"
  $html = $html -replace "LOVED BY OUR CUSTOMERS", "LOVED BY OVER 15,000+ MOTHERS"
  $html = $html -replace "REAL WHATSAPP STORIES", "REAL PARENT STORIES"

  # Replace FSSAI seal with Cotton Quality Guarantee
  $fssaiPattern = '<div class="fssai-badge"[^>]*>[\s\S]*?</div>\s*</div>'
  $cottonGuarantee = @"
<div class="fssai-badge" title="100% Baby-Safe Pure Cotton Assured">
  <div style="display:flex;align-items:center;gap:8px;padding:6px 12px;background:rgba(255,255,255,0.08);border-radius:999px;border:1px solid rgba(253,224,71,0.3);">
    <span style="font-size:18px;">🌸</span>
    <span style="font-size:12px;font-weight:700;letter-spacing:0.04em;color:#fde047;">100% GOTS ORGANIC COTTON &amp; BABY SAFE</span>
  </div>
</div>
"@
  $html = [System.Text.RegularExpressions.Regex]::Replace($html, $fssaiPattern, $cottonGuarantee)

  [System.IO.File]::WriteAllText((Resolve-Path $filePath), $html, [System.Text.Encoding]::UTF8)
}

foreach ($dir in $rootDirs) {
  $files = Get-ChildItem -Path $dir -Filter "*.html"
  foreach ($f in $files) {
    Update-FileContent $f.FullName
  }
}

Write-Host "All HTML files updated with Petals branding!"
