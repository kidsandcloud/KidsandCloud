$root = "c:\Users\lavan\Downloads\ilampirai-kitchens-20261123T163223Z-1-001\ilampirai-kitchens"

$extensions = @("*.html", "*.js", "*.json", "*.css", "*.webmanifest")
$filesToScan = Get-ChildItem -Path $root -Include $extensions -Recurse | Where-Object { $_.FullName -notmatch '\\(target|\.git|node_modules|scratch|backend)\\' }

$results = @()
foreach ($file in $filesToScan) {
    $matches = Select-String -Path $file.FullName -Pattern 'kitchen' -CaseSensitive:$false
    if ($matches) {
        $results += [PSCustomObject]@{
            File = $file.FullName.Replace($root, "")
            Count = $matches.Count
            FirstLine = $matches[0].Line.Trim()
        }
    }
}

$results | Format-Table -AutoSize
