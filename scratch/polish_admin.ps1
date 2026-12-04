$adminFiles = @(
  "ilampirai-kitchens\admin.html",
  "ilampirai-kitchens\frontend\admin.html"
)

foreach ($af in $adminFiles) {
  if (Test-Path $af) {
    Write-Host "Polishing $af ..."
    $content = [System.IO.File]::ReadAllText((Resolve-Path $af), [System.Text.Encoding]::UTF8)
    $content = $content.Replace("AUTHENTIC SPICES & KITCHEN ADMIN HUB", "BABY & MOTHER CLOTHING ADMIN HUB")
    $content = $content.Replace("AUTHENTIC SPICES &amp; KITCHEN ADMIN HUB", "BABY &amp; MOTHER CLOTHING ADMIN HUB")
    $content = $content.Replace("Weight Options (e.g. 100g, 250g)", "Size &amp; Variant Options (e.g. 0-3M, M, L)")
    $content = $content.Replace("Weight Options", "Size &amp; Variant Options")
    $content = $content.Replace("Weight Tiers", "Size Tiers")
    $content = $content.Replace("Ingredients & Heritage", "Fabric &amp; Material Details")
    $content = $content.Replace("Ingredients", "Fabric &amp; Care Details")
    $content = $content.Replace("Spice", "Garment")
    $content = $content.Replace("spice", "garment")
    $content = $content.Replace("Podi", "Item")
    $content = $content.Replace("podi", "item")
    [System.IO.File]::WriteAllText((Resolve-Path $af), $content, [System.Text.Encoding]::UTF8)
  }
}

Write-Host "Polished admin.html!"
