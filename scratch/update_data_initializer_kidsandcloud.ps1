$ErrorActionPreference = "Stop"

$dataPath = "ilampirai-kitchens\backend\src\main\java\com\ilampiraikitchens\ecommerce\config\DataInitializer.java"
if (Test-Path $dataPath) {
  Write-Host "Updating $dataPath ..."
  $c = [System.IO.File]::ReadAllText((Resolve-Path $dataPath), [System.Text.Encoding]::UTF8)

  # Brand Name Replacements
  $c = $c.Replace('Ilampirai Kitchens', 'Petals')
  $c = $c.Replace('ILAMPIRAI10', 'PETALS10')
  $c = $c.Replace('IK-2026-', 'PT-2026-')
  $c = $c.Replace('10% OFF on all authentic homemade masala & spice orders', '10% OFF on all baby & mother clothing orders')
  $c = $c.Replace('TASTE20', 'MOM20')
  $c = $c.Replace('MASALA50', 'BABY50')
  $c = $c.Replace('kitchen essentials', 'baby essentials')

  # Blogs replacement
  $c = $c.Replace('The Secret Art of Roasting Sambar Spices: Perfect Tempering & Aroma', 'How to Choose the Purest Organic Cotton for Newborn Skin')
  $c = $c.Replace('Why Stone-Ground Masalas Taste 10x Better Than Factory Powders', '5 Styling & Comfort Tips for Nursing Mothers: The Power of Concealed Zips')
  $c = $c.Replace('5 Essential Rice Mix Podis Every South Indian Kitchen Needs', 'The Ultimate Hospital Homecoming Bag Checklist for Mom & Baby')

  # Category names in seedCategories
  $c = $c.Replace('"Traditional Masalas", "masalas", "🥘"', '"Newborn Essentials", "newborn-essentials", "👶"')
  $c = $c.Replace('"Pure Spices & Roots", "pure-spices", "🌶️"', '"Baby Girl (0-24M)", "baby-girl", "👗"')
  $c = $c.Replace('"Rice Mix Podis", "podis", "🥣"', '"Baby Boy (0-24M)", "baby-boy", "👕"')
  $c = $c.Replace('"Homemade Pickles & Thokku", "pickles", "🫙"', '"Mother Maternity & Feeding", "mother-maternity-feeding", "🤰"')
  $c = $c.Replace('"Kitchen Combos & Boxes", "combos", "🎁"', '"Mom & Baby Matching", "mom-baby-matching", "✨"')

  [System.IO.File]::WriteAllText((Resolve-Path $dataPath), $c, [System.Text.Encoding]::UTF8)
  Write-Host "DataInitializer.java updated for Petals successfully!"
}
