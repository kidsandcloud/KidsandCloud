$targets = @(
  "c:\Users\lavan\Downloads\ilampirai-kitchens-20261123T163223Z-1-001\ilampirai-kitchens\css\style.css",
  "c:\Users\lavan\Downloads\ilampirai-kitchens-20261123T163223Z-1-001\ilampirai-kitchens\frontend\css\style.css"
)

foreach ($f in $targets) {
  if (Test-Path $f) {
    $text = [System.IO.File]::ReadAllText($f, [System.Text.Encoding]::UTF8)

    # 1. Category card image wrap styling: soft white with gentle pastel hover
    $oldImgWrap = @'
.category-card-img-wrap {
  width: 110px;
  height: 110px;
  min-width: 110px;
  min-height: 110px;
  border-radius: 50% !important;
  overflow: hidden;
  background: linear-gradient(135deg, #fdfbf7 0%, #f4eee6 100%);
  border: 4px solid #ffffff;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.08), 0 0 0 1.5px rgba(21, 128, 61, 0.22);
  display: flex;
  align-items: center;
  justify-content: center;
}

.category-card:hover .category-card-img-wrap {
  transform: translateY(-6px) scale(1.04);
  box-shadow: 0 14px 28px rgba(21, 128, 61, 0.22), 0 0 0 2.5px #15803d;
}
'@

    $newImgWrap = @'
.category-card-img-wrap {
  width: 110px;
  height: 110px;
  min-width: 110px;
  min-height: 110px;
  border-radius: 50% !important;
  overflow: hidden;
  background: #ffffff;
  border: 3px solid #f1f5f9;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.06);
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
}

.category-card:hover .category-card-img-wrap {
  transform: translateY(-6px) scale(1.04);
  border-color: #fda4af !important;
  box-shadow: 0 12px 24px rgba(244, 63, 94, 0.15), 0 0 0 2px #fecdd3;
}
'@

    $text = $text.Replace($oldImgWrap, $newImgWrap)

    # 2. Add extra attractive badges for baby & mom clothing
    $extraBadges = @'

/* Baby & Mother Dynamic Badges */
.badge-mom, .product-badge[data-badge="Mom's Choice"], .product-badge:contains("Mom") {
  background: #faf5ff !important;
  color: #9333ea !important;
  border: 1px solid #e9d5ff !important;
}

.product-badge {
  display: inline-block;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.3px;
  text-transform: uppercase;
}
'@

    $text += $extraBadges

    [System.IO.File]::WriteAllText($f, $text, [System.Text.Encoding]::UTF8)
    Write-Host "Updated styles in: $f"
  }
}
