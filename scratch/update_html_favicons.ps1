$root = "c:\Users\lavan\Downloads\ilampirai-kitchens-20261123T163223Z-1-001\ilampirai-kitchens"
$frontend = "$root\frontend"
$dirs = @($root, $frontend)

# Copy petals-favicon.svg to root
Copy-Item "$frontend\assets\images\petals-favicon.svg" "$root\assets\images\petals-favicon.svg" -Force

$newFaviconBlock = @'
  <link rel="icon" type="image/svg+xml" href="/assets/images/petals-favicon.svg?v=10">
  <link rel="icon" type="image/png" sizes="32x32" href="/assets/images/favicon-32x32.png?v=10">
  <link rel="icon" type="image/png" sizes="16x16" href="/assets/images/favicon-16x16.png?v=10">
  <link rel="apple-touch-icon" sizes="180x180" href="/assets/images/apple-touch-icon.png?v=10">
  <link rel="shortcut icon" href="/assets/images/favicon.ico?v=10">
'@

$faviconPattern = '(?s)<link rel="(?:shortcut )?icon".*?favicon\.ico[^>]*>'

foreach ($dir in $dirs) {
    $htmlFiles = Get-ChildItem -Path $dir -Filter "*.html"
    foreach ($file in $htmlFiles) {
        $c = [System.IO.File]::ReadAllText($file.FullName, [System.Text.Encoding]::UTF8)
        if ($c -match $faviconPattern) {
            $c = [System.Text.RegularExpressions.Regex]::Replace($c, $faviconPattern, $newFaviconBlock)
            [System.IO.File]::WriteAllText($file.FullName, $c, [System.Text.Encoding]::UTF8)
            Write-Host "Updated favicon tags in: $($file.Name)"
        }
    }
}

Write-Host "All HTML files updated with Petals favicon!"
