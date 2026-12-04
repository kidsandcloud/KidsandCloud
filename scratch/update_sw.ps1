$swFiles = @(
  "ilampirai-kitchens\admin-sw.js",
  "ilampirai-kitchens\frontend\admin-sw.js"
)

foreach ($sf in $swFiles) {
  if (Test-Path $sf) {
    Write-Host "Updating $sf ..."
    $c = [System.IO.File]::ReadAllText((Resolve-Path $sf), [System.Text.Encoding]::UTF8)
    $c = $c.Replace("Ilampirai Kitchens Admin", "Petals Admin")
    $c = $c.Replace("ik-admin-app-v1", "petals-admin-app-v2")
    $c = $c.Replace("/assets/images/ilampiraikitchens.png", "/assets/images/petals-logo.svg")
    [System.IO.File]::WriteAllText((Resolve-Path $sf), $c, [System.Text.Encoding]::UTF8)
  }
}

Write-Host "Updated service worker!"
