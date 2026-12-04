const fs = require('fs');
const path = require('path');

function updateBoth(relPath, transformFn) {
  const p1 = path.resolve(__dirname, '..', relPath);
  const p2 = path.resolve(__dirname, '..', 'frontend', relPath);

  if (fs.existsSync(p1)) {
    const c1 = fs.readFileSync(p1, 'utf8');
    const u1 = transformFn(c1);
    if (u1 !== c1) {
      fs.writeFileSync(p1, u1, 'utf8');
      console.log(`Updated ${p1}`);
    }
  }

  if (fs.existsSync(p2)) {
    const c2 = fs.readFileSync(p2, 'utf8');
    const u2 = transformFn(c2);
    if (u2 !== c2) {
      fs.writeFileSync(p2, u2, 'utf8');
      console.log(`Updated ${p2}`);
    }
  }
}

// 1. cart-drawer.js
updateBoth('js/cart-drawer.js', content => {
  return content.replace(
    /let imgSrc = null;[\s\S]*?imgSrc = '\/assets\/images\/ilampiraikitchens\.png';\s*\}/,
    `const staticImg = (item.id && typeof STATIC_PRODUCT_IMAGES !== 'undefined' && STATIC_PRODUCT_IMAGES[item.id]) ||
                        (item.name && typeof STATIC_PRODUCT_NAME_IMAGES !== 'undefined' && STATIC_PRODUCT_NAME_IMAGES[item.name.trim().toLowerCase()]) ||
                        (typeof window !== 'undefined' && window.STATIC_PRODUCT_IMAGES && window.STATIC_PRODUCT_IMAGES[item.id]) ||
                        (typeof window !== 'undefined' && window.STATIC_PRODUCT_NAME_IMAGES && window.STATIC_PRODUCT_NAME_IMAGES[item.name?.trim().toLowerCase()]);
      let imgSrc = null;
      if (prodMatch && isRealImage(prodMatch.image || prodMatch.imageUrl)) {
        imgSrc = prodMatch.image || prodMatch.imageUrl;
      } else if (isRealImage(item.image || item.imageUrl)) {
        imgSrc = item.image || item.imageUrl;
      } else if (isRealImage(staticImg)) {
        imgSrc = staticImg;
      } else {
        imgSrc = '/assets/images/ilampiraikitchens.png';
      }`
  );
});

// 2. cart.js
updateBoth('js/cart.js', content => {
  return content.replace(
    /let imgSrc = null;[\s\S]*?imgSrc = 'assets\/images\/ilampiraikitchens\.png';\s*\}/,
    `const staticImg = (item.id && typeof STATIC_PRODUCT_IMAGES !== 'undefined' && STATIC_PRODUCT_IMAGES[item.id]) ||
                        (item.name && typeof STATIC_PRODUCT_NAME_IMAGES !== 'undefined' && STATIC_PRODUCT_NAME_IMAGES[item.name.trim().toLowerCase()]) ||
                        (typeof window !== 'undefined' && window.STATIC_PRODUCT_IMAGES && window.STATIC_PRODUCT_IMAGES[item.id]) ||
                        (typeof window !== 'undefined' && window.STATIC_PRODUCT_NAME_IMAGES && window.STATIC_PRODUCT_NAME_IMAGES[item.name?.trim().toLowerCase()]);
      let imgSrc = null;
      if (prodMatch && isRealImg(prodMatch.image || prodMatch.imageUrl)) {
        imgSrc = prodMatch.image || prodMatch.imageUrl;
      } else if (isRealImg(item.image || item.imageUrl)) {
        imgSrc = item.image || item.imageUrl;
      } else if (isRealImg(staticImg)) {
        imgSrc = staticImg;
      } else {
        imgSrc = '/assets/images/ilampiraikitchens.png';
      }`
  ).replace(
    /onerror="this\.onerror=null; this\.src='assets\/images\/ilampiraikitchens\.png';"/g,
    `onerror="this.onerror=null; this.src='/assets/images/ilampiraikitchens.png';"`
  );
});

// 3. checkout.js
updateBoth('js/checkout.js', content => {
  return content.replace(
    /const finalImg = \(prodMatch && isRealImg\(prodMatch\.image \|\| prodMatch\.imageUrl\)\s*\?[\s\S]*?'assets\/images\/ilampiraikitchens\.png';/,
    `const staticImg = (item.id && typeof STATIC_PRODUCT_IMAGES !== 'undefined' && STATIC_PRODUCT_IMAGES[item.id]) ||
                         (item.name && typeof STATIC_PRODUCT_NAME_IMAGES !== 'undefined' && STATIC_PRODUCT_NAME_IMAGES[item.name.trim().toLowerCase()]) ||
                         (typeof window !== 'undefined' && window.STATIC_PRODUCT_IMAGES && window.STATIC_PRODUCT_IMAGES[item.id]) ||
                         (typeof window !== 'undefined' && window.STATIC_PRODUCT_NAME_IMAGES && window.STATIC_PRODUCT_NAME_IMAGES[item.name?.trim().toLowerCase()]);
        const finalImg = (prodMatch && isRealImg(prodMatch.image || prodMatch.imageUrl) ? (prodMatch.image || prodMatch.imageUrl) : null) ||
                         (isRealImg(item.image || item.imageUrl) ? (item.image || item.imageUrl) : null) ||
                         (isRealImg(staticImg) ? staticImg : null) ||
                         '/assets/images/ilampiraikitchens.png';`
  ).replace(
    /onerror="this\.onerror=null; this\.src='assets\/images\/ilampiraikitchens\.png';"/g,
    `onerror="this.onerror=null; this.src='/assets/images/ilampiraikitchens.png';"`
  );
});

// 4. product.js
updateBoth('js/product.js', content => {
  return content.replace(
    /const mediaHtml = prod\.image[\s\S]*?: `<div class="product-emoji-icon" style="font-size: 64px;">\$\{prod\.emoji \|\| '🥘'\}<\/div>`;/,
    `const prodImg = prod.image || prod.imageUrl || (typeof window !== 'undefined' && window.STATIC_PRODUCT_IMAGES && window.STATIC_PRODUCT_IMAGES[prod.id]) || (typeof window !== 'undefined' && window.STATIC_PRODUCT_NAME_IMAGES && window.STATIC_PRODUCT_NAME_IMAGES[prod.name?.trim().toLowerCase()]);
    const mediaHtml = prodImg
      ? \`<img src="\${prodImg}" alt="\${prod.name}" class="product-card-img" loading="lazy" decoding="async" onerror="this.onerror=null; this.src='/assets/images/placeholder-spice.svg';">\`
      : \`<div class="product-emoji-icon" style="font-size: 64px;">\${prod.emoji || '🥘'}</div>\`;`
  ).replace(
    /<img src="\$\{prodImg\}" alt="\$\{prod\.name\}" class="detail-product-img" decoding="async" onerror="this\.onerror=null; this\.src='assets\/images\/placeholder-spice\.svg';">/,
    `<img src="\${prodImg}" alt="\${prod.name}" class="detail-product-img" decoding="async" fetchpriority="high" onerror="this.onerror=null; this.src='/assets/images/placeholder-spice.svg';">`
  );
});

// 5. catalog.js
updateBoth('js/catalog.js', content => {
  return content.replace(
    /onerror="this\.onerror=null; this\.src='assets\/images\/placeholder-spice\.svg';"/g,
    `onerror="this.onerror=null; this.src='/assets/images/placeholder-spice.svg';"`
  );
});

// 6. main.js
updateBoth('js/main.js', content => {
  return content.replace(
    /onerror="this\.onerror=null; this\.src='assets\/images\/placeholder-spice\.svg';"/g,
    `onerror="this.onerror=null; this.src='/assets/images/placeholder-spice.svg';"`
  );
});

console.log('Frontend image enhancements complete!');
