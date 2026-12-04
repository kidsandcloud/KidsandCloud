$scanDirs = @(
    "c:\Users\lavan\Downloads\ilampirai-kitchens-20261123T163223Z-1-001\ilampirai-kitchens",
    "c:\Users\lavan\Downloads\ilampirai-kitchens-20261123T163223Z-1-001\ilampirai-kitchens\frontend"
)

$terms = @("ilampirai", "sambar", "kulambu", "rasam podi")
$findings = @()

foreach ($dir in $scanDirs) {
    $files = Get-ChildItem -Path $dir -Recurse -File | Where-Object {
        $_.Extension -in @(".html", ".js", ".json") -and 
        $_.FullName -notmatch "node_modules|\.git|target|scratch"
    }

    foreach ($file in $files) {
        $lines = Get-Content $file.FullName
        for ($i = 0; $i -lt $lines.Count; $i++) {
            $line = $lines[$i]
            foreach ($term in $terms) {
                if ($line -match "(?i)\b$term\b") {
                    $findings += [PSCustomObject]@{
                        File = $file.FullName.Replace("c:\Users\lavan\Downloads\ilampirai-kitchens-20261123T163223Z-1-001\", "")
                        Line = $i + 1
                        Term = $term
                        Snippet = $line.Trim().Substring(0, [Math]::Min(120, $line.Trim().Length))
                    }
                }
            }
        }
    }
}

if ($findings.Count -eq 0) {
    Write-Host "SUCCESS: Zero matches found for legacy terms in any HTML, JS, or JSON files!" -ForegroundColor Green
} else {
    Write-Host ("Found " + $findings.Count + " occurrences:") -ForegroundColor Yellow
    $findings | Format-Table -AutoSize
}
