$root = "c:\Users\lavan\Downloads\ilampirai-kitchens-20261123T163223Z-1-001\ilampirai-kitchens"

$files = @(
    "$root\frontend\admin.html",
    "$root\frontend\cart.html",
    "$root\frontend\catalog.html",
    "$root\frontend\checkout.html",
    "$root\frontend\index.html",
    "$root\frontend\product.html",
    "$root\frontend\returnpolicy.html",
    "$root\frontend\js\admin.js",
    "$root\frontend\js\api.js",
    "$root\frontend\js\cart.js",
    "$root\frontend\js\catalog.js",
    "$root\frontend\js\dashboard.js",
    "$root\frontend\js\main.js",
    "$root\frontend\js\product.js"
)

foreach ($f in $files) {
    if (Test-Path $f) {
        Write-Host "=== $f ==="
        Select-String -Path $f -Pattern 'ilampirai|kitchen' -CaseSensitive:$false | ForEach-Object {
            Write-Host "$($_.LineNumber): $($_.Line.Trim())"
        }
    }
}
