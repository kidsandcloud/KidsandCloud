$ErrorActionPreference = "Stop"

$jsDirs = @(
  "ilampirai-kitchens\js",
  "ilampirai-kitchens\frontend\js"
)

foreach ($dir in $jsDirs) {
  # 1. Update product.js
  $prodJs = Join-Path $dir "product.js"
  if (Test-Path $prodJs) {
    Write-Host "Updating $prodJs ..."
    $c = [System.IO.File]::ReadAllText((Resolve-Path $prodJs), [System.Text.Encoding]::UTF8)
    $c = $c -replace 'Choose Pack Size / Weight:', 'Select Age / Size:'
    $c = $c -replace '🌿 100% Pure Ingredients &amp; Aroma Profile:', '🧵 Fabric, Material &amp; Care Details:'
    $c = $c -replace 'Pure traditional spices, stone-ground with zero preservatives or artificial colors\.', '100% Pure organic cotton and skin-friendly baby-safe fabric with zero harmful chemicals.'
    $c = $c -replace 'Ilampirai Kitchens', 'Petals'
    $c = $c -replace 'ilampiraikitchens', 'petalsclothing'
    [System.IO.File]::WriteAllText((Resolve-Path $prodJs), $c, [System.Text.Encoding]::UTF8)
  }

  # 2. Update main.js
  $mainJs = Join-Path $dir "main.js"
  if (Test-Path $mainJs) {
    Write-Host "Updating $mainJs ..."
    $c = [System.IO.File]::ReadAllText((Resolve-Path $mainJs), [System.Text.Encoding]::UTF8)
    $c = $c -replace 'Authentic handcrafted traditional kitchen essentials & recipes\.', 'Gentle, breathable organic cotton clothing for babies &amp; comfortable nursing outfits for mothers.'
    $c = $c -replace 'Ilampirai Kitchens', 'Petals'
    $c = $c -replace 'ilampiraikitchens', 'petalsclothing'

    # Replace reviews
    $oldReviews = @"
  const defaultReviewsFallback = [
    {
      id: 'rev-def-1',
      userName: 'Kulathumani Mani',
      rating: 5,
      headline: 'சூப்பர் taste 😋 👍',
      comment: 'Authentic village aroma, pure cold-pressed roasted ingredients. The whole family loved it!',
      productName: 'Vallari Podi - 100g'
    },
    {
      id: 'rev-def-2',
      userName: 'Elamaran Venkatachalam',
      rating: 5,
      headline: 'Top Notch Quality 👍',
      comment: "Best authentic traditional podi. Zero artificial preservatives and grandma's time-tested spice ratio.",
      productName: 'Heritage Sambar Masala'
    },
    {
      id: 'rev-def-3',
      userName: 'Nivetha Nivetha',
      rating: 5,
      headline: 'Fresh & Aromatic',
      comment: 'The product has been received so fast. All the products are very good, nicely packed with aroma intact.',
      productName: 'Curry Leaf Rice Mix Podi'
    },
    {
      id: 'rev-def-4',
      userName: 'Er Vinya Nagapushanam',
      rating: 5,
      headline: 'Genuine South Indian Craft',
      comment: 'Stone ground just like how my grandmother used to make in Kangeyam. Ordering again for festive gift boxes.',
      productName: 'Teakwood Cutting Board'
    }
  ];
"@

    $newReviews = @"
  const defaultReviewsFallback = [
    {
      id: 'rev-def-1',
      userName: 'Priya Raghavan',
      rating: 5,
      headline: 'So soft on my newborn baby! 💕',
      comment: 'The organic cotton jablas and swaddle wraps are incredibly soft. Zero skin rashes and the fabric becomes softer with each wash! Thank you Petals.',
      productName: 'Organic Cotton Newborn Jabla Set (Pack of 3)'
    },
    {
      id: 'rev-def-2',
      userName: 'Divya Karthik',
      rating: 5,
      headline: 'Best feeding kurti ever! 🌸',
      comment: 'The concealed side zips are truly invisible and make nursing so easy and discreet while traveling. The pure cotton fabric feels light and premium.',
      productName: 'Mother Pure Cotton Dual Zip Feeding Kurti'
    },
    {
      id: 'rev-def-3',
      userName: 'Ananya Sundaram',
      rating: 5,
      headline: 'Mom & Baby matching set was a hit!',
      comment: 'Ordered the matching celebration set for my daughter first birthday. Everyone in the family showered compliments! Exceptional stitching and fit.',
      productName: 'Mom & Baby Girl Coordinated Floral Set'
    },
    {
      id: 'rev-def-4',
      userName: 'Soundarya Ramesh',
      rating: 5,
      headline: 'Hassle-free velcro dhoti for baby boy',
      comment: 'The velcro waistband dhoti for my 1-year-old boy made dressing up for the festive pooja so quick! No fuss, no itching, totally comfortable.',
      productName: 'Baby Boy Soft Cotton Pattu Border Dhoti Set'
    }
  ];
"@
    $c = $c.Replace($oldReviews, $newReviews)
    [System.IO.File]::WriteAllText((Resolve-Path $mainJs), $c, [System.Text.Encoding]::UTF8)
  }

  # 3. Update cart-drawer.js
  $drawerJs = Join-Path $dir "cart-drawer.js"
  if (Test-Path $drawerJs) {
    Write-Host "Updating $drawerJs ..."
    $c = [System.IO.File]::ReadAllText((Resolve-Path $drawerJs), [System.Text.Encoding]::UTF8)
    $c = $c -replace "/assets/images/ilampiraikitchens\.png", "/assets/images/petals-logo.svg"
    $c = $c -replace "'Podi / Masala'", "'Baby & Mother Wear'"
    $c = $c -replace 'Ilampirai Kitchens', 'Petals'
    [System.IO.File]::WriteAllText((Resolve-Path $drawerJs), $c, [System.Text.Encoding]::UTF8)
  }

  # 4. Update cart.js
  $cartJs = Join-Path $dir "cart.js"
  if (Test-Path $cartJs) {
    Write-Host "Updating $cartJs ..."
    $c = [System.IO.File]::ReadAllText((Resolve-Path $cartJs), [System.Text.Encoding]::UTF8)
    $c = $c -replace "/assets/images/ilampiraikitchens\.png", "/assets/images/petals-logo.svg"
    $c = $c -replace 'Ilampirai Kitchens', 'Petals'
    $c = $c -replace 'ILAMPIRAI10', 'PETALS10'
    [System.IO.File]::WriteAllText((Resolve-Path $cartJs), $c, [System.Text.Encoding]::UTF8)
  }

  # 5. Update checkout.js
  $checkoutJs = Join-Path $dir "checkout.js"
  if (Test-Path $checkoutJs) {
    Write-Host "Updating $checkoutJs ..."
    $c = [System.IO.File]::ReadAllText((Resolve-Path $checkoutJs), [System.Text.Encoding]::UTF8)
    $c = $c -replace 'Ilampirai Kitchens', 'Petals'
    $c = $c -replace 'ilampiraikitchens', 'petalsclothing'
    $c = $c -replace 'ILAMPIRAI10', 'PETALS10'
    [System.IO.File]::WriteAllText((Resolve-Path $checkoutJs), $c, [System.Text.Encoding]::UTF8)
  }

  # 6. Update admin.js
  $adminJs = Join-Path $dir "admin.js"
  if (Test-Path $adminJs) {
    Write-Host "Updating $adminJs ..."
    $c = [System.IO.File]::ReadAllText((Resolve-Path $adminJs), [System.Text.Encoding]::UTF8)
    $c = $c -replace 'Ilampirai Kitchens', 'Petals'
    $c = $c -replace 'ILAMPIRAI10', 'PETALS10'
    $c = $c -replace 'Weight Option', 'Size / Age Option'
    $c = $c -replace 'Weight / Tier', 'Size / Age'
    $c = $c -replace 'Weight \(e\.g\. 100g\)', 'Size / Age (e.g. 0-3 Months, M)'
    [System.IO.File]::WriteAllText((Resolve-Path $adminJs), $c, [System.Text.Encoding]::UTF8)
  }
}

Write-Host "All JavaScript files updated successfully!"
