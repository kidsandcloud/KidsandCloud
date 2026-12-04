$manifestFiles = @(
  "ilampirai-kitchens\admin-manifest.json",
  "ilampirai-kitchens\admin-manifest.webmanifest",
  "ilampirai-kitchens\frontend\admin-manifest.json",
  "ilampirai-kitchens\frontend\admin-manifest.webmanifest"
)

foreach ($mf in $manifestFiles) {
  if (Test-Path $mf) {
    Write-Host "Updating $mf ..."
    $c = [System.IO.File]::ReadAllText((Resolve-Path $mf), [System.Text.Encoding]::UTF8)
    $c = $c.Replace("Ilampirai Kitchens Admin", "Petals Admin")
    $c = $c.Replace("IK Admin", "Petals Admin")
    $c = $c.Replace("Merchant & Order Management Portal for Ilampirai Kitchens", "Merchant & Order Management Portal for Petals Baby & Mother Clothing")
    [System.IO.File]::WriteAllText((Resolve-Path $mf), $c, [System.Text.Encoding]::UTF8)
  }
}

Write-Host "Updated manifests!"
