$root = "c:\Users\lavan\Downloads\ilampirai-kitchens-20261123T163223Z-1-001\ilampirai-kitchens"

$extensions = @("*.html", "*.js", "*.css", "*.webmanifest")
$filesToScan = Get-ChildItem -Path $root -Include $extensions -Recurse | Where-Object { $_.FullName -notmatch '\\(target|\.git|node_modules|scratch|backend)\\' }

$matchesList = @()
foreach ($file in $filesToScan) {
    $lines = Select-String -Path $file.FullName -Pattern 'ilampirai|kitchen' -CaseSensitive:$false
    foreach ($m in $lines) {
        $matchesList += [PSCustomObject]@{
            File = $file.FullName.Replace($root, "")
            LineNumber = $m.LineNumber
            Text = $m.Line.Trim()
        }
    }
}

$matchesList | Format-Table -AutoSize
