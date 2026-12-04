$ErrorActionPreference = "Stop"

$allHtmlFiles = Get-ChildItem -Path "ilampirai-kitchens" -Filter "*.html" -Recurse | Where-Object { $_.FullName -notmatch "target|scratch|\.git" }

foreach ($file in $allHtmlFiles) {
  Write-Host "Deep cleaning $($file.FullName) ..."
  $c = [System.IO.File]::ReadAllText($file.FullName, [System.Text.Encoding]::UTF8)

  # Cart page cleanups
  $c = $c.Replace("Your Kitchen Cart is Currently Empty", "Your Petals Bag is Currently Empty")
  $c = $c.Replace("Explore our authentic stone-ground masalas, Salem turmeric, fragrant rice mix podis, and curated combo boxes to bring grandma's heritage taste to your dining table.", "Explore our ultra-soft organic cotton newborn wear, charming baby girl and boy outfits, and comfortable nursing &amp; feeding wear.")
  $c = $c.Replace("Explore Kitchen Staples", "Explore Baby &amp; Mother Collections")
  $c = $c.Replace("<th>Spice / Masala Product</th>", "<th>Baby &amp; Mother Garment</th>")
  $c = $c.Replace("<th>Pack Price</th>", "<th>Item Price</th>")
  $c = $c.Replace("← Add More Spices", "← Add More Outfits")
  $c = $c.Replace("Are you sure you want to remove all spices &amp; masalas from your cart?", "Are you sure you want to remove all items from your bag?")
  $c = $c.Replace("all spices &amp; masalas from your cart", "all items from your bag")

  # Admin page cleanups
  $c = $c.Replace("Masalas, items &amp; kitchen combos", "Baby &amp; Mother clothing collections")
  $c = $c.Replace("➕ Add New Masala & Kitchen Garment Product", "➕ Add New Baby / Mother Garment")
  $c = $c.Replace("➕ Add New Masala &amp; Kitchen Garment Product", "➕ Add New Baby / Mother Garment")
  $c = $c.Replace("Attach product photos and configure weight / pack size variants", "Attach garment photos and configure size / age variants")
  $c = $c.Replace("e.g. Grandma's Authentic Sambar Powder", "e.g. Organic Cotton Newborn Jabla Set (Pack of 3)")
  $c = $c.Replace("e.g. Garments & Masalas / Healthy Snacks", "e.g. Newborn Essentials / Baby Girl / Maternity")
  $c = $c.Replace("e.g. garments / combos / snacks", "e.g. newborn-essentials / baby-girl / mother-maternity-feeding")
  $c = $c.Replace("/assets/images/ilampirai-emblem.png", "/assets/images/petals-logo.svg")
  $c = $c.Replace("/assets/images/ilampirai-favicon.png", "/assets/images/petals-logo.svg")

  # Order success message cleanups
  $c = $c.Replace("Thank you for supporting Petals traditional culinary heritage", "Thank you for shopping with Petals Baby &amp; Mother Clothing")
  $c = $c.Replace("Thank you for supporting Ilampirai Kitchens traditional culinary heritage", "Thank you for shopping with Petals Baby &amp; Mother Clothing")

  # General cleanup
  $c = $c.Replace("traditional culinary heritage", "gentle baby &amp; mother fashion")
  $c = $c.Replace("culinary heritage", "baby &amp; mother care")

  [System.IO.File]::WriteAllText($file.FullName, $c, [System.Text.Encoding]::UTF8)
}

Write-Host "Deep cleaning completed across all HTML files!"
