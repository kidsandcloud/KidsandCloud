$searchDir = "c:\Users\lavan\Downloads\ilampirai-kitchens-20261123T163223Z-1-001\petals"
$exts = @("*.html", "*.js", "*.json", "*.css", "*.properties", "*.sql")

Get-ChildItem -Path $searchDir -Include $exts -Recurse -File | ForEach-Object {
    $f = $_.FullName
    if ($f -match "\\\.git\\" -or $f -match "\\target\\" -or $f -match "\\node_modules\\") {
        return
    }
    $content = [System.IO.File]::ReadAllText($f)
    if ($content.Contains("'>-->")) {
        Write-Host "EXACT MATCH '>-->' in: $f"
    } elseif ($content.Contains(">-->")) {
        Write-Host "MATCH '>-->' in: $f"
    }
    if ($content.ToLower().Contains("test lavanya")) {
        Write-Host "MATCH 'test lavanya' in: $f"
    }
}
Write-Host "Search finished."
