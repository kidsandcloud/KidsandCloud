$ErrorActionPreference = "Stop"

# 1. Update application.properties
$appPropsPath = "ilampirai-kitchens\backend\src\main\resources\application.properties"
if (Test-Path $appPropsPath) {
  Write-Host "Updating $appPropsPath ..."
  $c = [System.IO.File]::ReadAllText((Resolve-Path $appPropsPath), [System.Text.Encoding]::UTF8)
  $c = $c -replace 'spring\.application\.name=ilampirai-kitchens-backend', 'spring.application.name=petals-ecommerce-backend'
  $c = $c -replace 'ilampirai_kitchens_db', 'petals_ecommerce_db'
  $c = $c -replace 'orders@ilampiraikitchens\.shop', 'orders@petalsclothing.shop'
  $c = $c -replace 'Ilampirai Kitchens', 'Petals'
  $c = $c -replace 'ilampiraikitchens@gmail\.com', 'care@petalsclothing.shop'
  [System.IO.File]::WriteAllText((Resolve-Path $appPropsPath), $c, [System.Text.Encoding]::UTF8)
}

# 2. Update ResendEmailService.java
$emailServicePath = "ilampirai-kitchens\backend\src\main\java\com\ilampiraikitchens\ecommerce\service\ResendEmailService.java"
if (Test-Path $emailServicePath) {
  Write-Host "Updating $emailServicePath ..."
  $c = [System.IO.File]::ReadAllText((Resolve-Path $emailServicePath), [System.Text.Encoding]::UTF8)
  $c = $c -replace 'Ilampirai Kitchens', 'Petals'
  $c = $c -replace 'ilampiraikitchens@gmail\.com', 'care@petalsclothing.shop'
  $c = $c -replace 'orders@ilampiraikitchens\.shop', 'orders@petalsclothing.shop'
  $c = $c -replace 'freshly preparing and packing', 'lovingly inspecting and packing'
  [System.IO.File]::WriteAllText((Resolve-Path $emailServicePath), $c, [System.Text.Encoding]::UTF8)
}

Write-Host "Backend properties and email service updated!"
