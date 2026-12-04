$scanDirs = @(
    "c:\Users\lavan\Downloads\ilampirai-kitchens-20261123T163223Z-1-001\ilampirai-kitchens",
    "c:\Users\lavan\Downloads\ilampirai-kitchens-20261123T163223Z-1-001\ilampirai-kitchens\frontend"
)

$terms = @("ilampirai", "sambar", "kulambu", "rasam", "podi")
$results = @()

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
                    $results += "$($file.FullName):$($i+1): $($line.Trim())"
                    break
                }
            }
        }
    }
}

$results | Out-File "c:\Users\lavan\Downloads\ilampirai-kitchens-20261123T163223Z-1-001\ilampirai-kitchens\scratch\findings.txt" -Encoding utf8
Write-Host "Total findings: $($results.Count)"
