$files = Get-ChildItem -Path "c:\Users\lavan\Downloads\ilampirai-kitchens-20261123T163223Z-1-001\ilampirai-kitchens" -Recurse -File | Where-Object { 
    $_.FullName -notmatch "node_modules|\.git|target|scratch" -and 
    $_.Extension -in @(".css", ".html", ".svg") 
}
$pinkHex = @("be185d", "9d174d", "fdf2f8", "fff1f2", "ffe4e6", "fbcfe8", "f43f5e", "881337", "pink")
foreach ($file in $files) {
    $c = Get-Content $file.FullName -Raw
    $found = @()
    foreach ($h in $pinkHex) {
        if ($c -match "(?i)$h") { $found += $h }
    }
    if ($found.Count -gt 0) {
        Write-Host ($file.FullName.Replace("c:\Users\lavan\Downloads\ilampirai-kitchens-20261123T163223Z-1-001\ilampirai-kitchens\", "") + " : " + ($found -join ", "))
    }
}
