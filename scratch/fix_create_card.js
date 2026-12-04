const fs = require('fs');
const path = require('path');

function updateCardFunc(relPath, stateName) {
  const filePath = path.resolve(__dirname, relPath);
  let code = fs.readFileSync(filePath, 'utf8');
  const hasCRLF = code.includes('\r\n');
  code = code.replace(/\r\n/g, '\n');

  const oldTarget = `function createProductCardHTML(prod) {
  const variants = prod.sizes || prod.weights || [];
  const defaultVariant = variants[0] || {};
  const isWishlisted = ${stateName}.wishlist.includes(prod.id);
  const prodImg = prod.image || prod.imageUrl;
  const mediaHtml = prodImg
    ? \`<img src="\${prodImg}" alt="\${prod.name}" class="product-card-img" loading="lazy" decoding="async" onerror="this.onerror=null; this.src='assets/images/placeholder-spice.svg';">\`
    : \`<div class="product-emoji-icon">\${prod.emoji || '🥘'}</div>\`;`;

  const newReplacement = `function createProductCardHTML(prod, index = 0) {
  const variants = prod.sizes || prod.weights || [];
  const defaultVariant = variants[0] || {};
  const isWishlisted = ${stateName}.wishlist.includes(prod.id);
  const prodImg = prod.image || prod.imageUrl;
  const isAboveFold = (typeof index === 'number' && index < 4);
  const skeletonSvg = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 300'%3E%3Crect width='100%25' height='100%25' fill='%23f8fafc'/%3E%3C/svg%3E";

  const mediaHtml = prodImg
    ? (isAboveFold
        ? \`<img src="\${prodImg}" alt="\${prod.name}" class="product-card-img" decoding="async" fetchpriority="high" onerror="this.onerror=null; this.src='assets/images/placeholder-spice.svg';">\`
        : \`<img src="\${skeletonSvg}" data-src="\${prodImg}" alt="\${prod.name}" class="product-card-img ik-lazy-img" decoding="async" loading="lazy" onerror="this.onerror=null; this.src='assets/images/placeholder-spice.svg';">\`)
    : \`<div class="product-emoji-icon">\${prod.emoji || '🥘'}</div>\`;`;

  if (code.includes(oldTarget)) {
    code = code.replace(oldTarget, newReplacement);
    if (hasCRLF) code = code.replace(/\n/g, '\r\n');
    fs.writeFileSync(filePath, code, 'utf8');
    console.log('Successfully updated createProductCardHTML in:', relPath);
  } else {
    console.error('Target not found in:', relPath);
  }
}

updateCardFunc('../js/catalog.js', 'CatalogState');
updateCardFunc('../frontend/js/catalog.js', 'CatalogState');
updateCardFunc('../js/main.js', 'MainState');
updateCardFunc('../frontend/js/main.js', 'MainState');
