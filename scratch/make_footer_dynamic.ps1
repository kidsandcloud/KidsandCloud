$root = "c:\Users\lavan\Downloads\ilampirai-kitchens-20261123T163223Z-1-001\ilampirai-kitchens"
$frontend = "$root\frontend"
$dirs = @($root, $frontend)

# 1. Update HTML files: Replace hardcoded category list with purely dynamic container
$hardcodedCol2Regex = '(?s)<!-- Col 2.*?-->\s*<div>\s*<h4[^>]*>Shop Categories</h4>\s*<ul[^>]*>.*?</ul>\s*</div>'
$dynamicCol2Html = @'
        <!-- Col 2: Dynamic Shop Categories (Only Added Categories Displayed) -->
        <div>
          <h4 style="font-size: 14px; font-weight: 700; color: #0f172a; margin-bottom: 14px; text-transform: uppercase; letter-spacing: 0.5px;">Shop Categories</h4>
          <ul id="footerCategoriesList" style="list-style: none; padding: 0; margin: 0; line-height: 2; font-size: 13.5px;">
            <!-- Dynamically populated from store database / admin added categories -->
          </ul>
        </div>
'@

foreach ($dir in $dirs) {
    $htmlFiles = Get-ChildItem -Path $dir -Filter "*.html"
    foreach ($file in $htmlFiles) {
        $content = [System.IO.File]::ReadAllText($file.FullName, [System.Text.Encoding]::UTF8)
        if ($content -match $hardcodedCol2Regex) {
            $content = [System.Text.RegularExpressions.Regex]::Replace($content, $hardcodedCol2Regex, $dynamicCol2Html)
            [System.IO.File]::WriteAllText($file.FullName, $content, [System.Text.Encoding]::UTF8)
            Write-Host "Replaced hardcoded categories with dynamic container in: $($file.Name)"
        }
    }
}

# 2. Update api.js to ensure footer links are styled cleanly and render immediately from added categories
foreach ($dir in $dirs) {
    $apiFile = "$dir\js\api.js"
    if (Test-Path $apiFile) {
        $apiContent = [System.IO.File]::ReadAllText($apiFile, [System.Text.Encoding]::UTF8)

        # Ensure syncGlobalCategoryUI applies clean inline link style
        $oldFooterRender = 'return `<li><a href="/catalog.html?cat=${encodeURIComponent(catKey)}">${cat.name}</a></li>`;'
        $newFooterRender = 'return `<li><a href="/catalog.html?cat=${encodeURIComponent(catKey)}" style="color: #64748b; text-decoration: none;">${cat.name}</a></li>`;'
        $apiContent = $apiContent.Replace($oldFooterRender, $newFooterRender)

        # Add early renderer and storage listener if not present
        if (-not $apiContent.Contains('instantSyncFooterCategories')) {
            $earlyRenderJs = @'

// Instant sync footer & nav categories from localStorage cache (0ms latency, zero hardcoding)
(function instantSyncFooterCategories() {
  function renderLocalCategories() {
    const footerList = document.getElementById('footerCategoriesList');
    if (!footerList) return;
    try {
      const local = localStorage.getItem('ik_categories');
      if (local) {
        const parsed = JSON.parse(local);
        if (Array.isArray(parsed)) {
          const active = parsed.filter(c => !c.status || c.status.toLowerCase() === 'active');
          if (active.length) {
            footerList.innerHTML = active.map(cat => {
              const catKey = cat.slug || cat.id;
              return `<li><a href="/catalog.html?cat=${encodeURIComponent(catKey)}" style="color: #64748b; text-decoration: none;">${cat.name}</a></li>`;
            }).join('');
          } else {
            footerList.innerHTML = '<li><span style="color:#94a3b8;font-size:13px;">No categories added yet</span></li>';
          }
        }
      }
    } catch (e) {}
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', renderLocalCategories);
    } else {
      renderLocalCategories();
    }
    // Cross-tab auto-sync when admin adds/deletes a category
    window.addEventListener('storage', function(e) {
      if (e.key === 'ik_categories' && typeof syncGlobalCategoryUI === 'function') {
        syncGlobalCategoryUI();
      }
    });
  }
})();
'@
            $apiContent += $earlyRenderJs
        }

        [System.IO.File]::WriteAllText($apiFile, $apiContent, [System.Text.Encoding]::UTF8)
        Write-Host "Updated dynamic category sync in: $apiFile"
    }
}

# 3. Update main.js as well
foreach ($dir in $dirs) {
    $mainFile = "$dir\js\main.js"
    if (Test-Path $mainFile) {
        $mainContent = [System.IO.File]::ReadAllText($mainFile, [System.Text.Encoding]::UTF8)
        $oldMainFooter = 'return `<li><a href="catalog.html?cat=${encodeURIComponent(catKey)}">${cat.name}</a></li>`;'
        $newMainFooter = 'return `<li><a href="/catalog.html?cat=${encodeURIComponent(catKey)}" style="color: #64748b; text-decoration: none;">${cat.name}</a></li>`;'
        $mainContent = $mainContent.Replace($oldMainFooter, $newMainFooter)
        [System.IO.File]::WriteAllText($mainFile, $mainContent, [System.Text.Encoding]::UTF8)
        Write-Host "Updated main.js footer link styles in: $mainFile"
    }
}

Write-Host "Dynamic categories configured successfully across all pages!"
