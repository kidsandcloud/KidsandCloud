$root = "c:\Users\lavan\Downloads\ilampirai-kitchens-20261123T163223Z-1-001\ilampirai-kitchens"
$frontend = "$root\frontend"
$targets = @($root, $frontend)

$newAnnounce = @'
  <!-- ===================== ANNOUNCEMENT TOP BAR ===================== -->
  <div class="top-announcement">
    <div class="top-announcement-inner">
      <span>🍃 Free Shipping on Orders Over ₹799 | Soft Styles for Brighter Tomorrows</span>
      <span>🤍 Gentle Care for Baby &amp; Mother</span>
    </div>
  </div>
'@

foreach ($dir in $targets) {
    $htmlFiles = Get-ChildItem -Path $dir -Filter *.html -File | Where-Object { $_.Name -ne "index.html" -and $_.Name -ne "admin.html" }
    foreach ($f in $htmlFiles) {
        $c = [System.IO.File]::ReadAllText($f.FullName, [System.Text.Encoding]::UTF8)
        $regex = '(?s)<div class="top-announcement">.*?</div>'
        if ($c -match $regex) {
            $c = [System.Text.RegularExpressions.Regex]::Replace($c, $regex, $newAnnounce)
            [System.IO.File]::WriteAllText($f.FullName, $c, [System.Text.Encoding]::UTF8)
            Write-Host "Updated announcement in: $($f.FullName)"
        }
    }
}
