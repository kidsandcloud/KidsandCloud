const fs = require('fs');
const path = require('path');

function safeReplace(filePath, target, replacement) {
  let content = fs.readFileSync(filePath, 'utf8');
  const normalizedContent = content.replace(/\r\n/g, '\n');
  const normalizedTarget = target.replace(/\r\n/g, '\n');
  const normalizedReplacement = replacement.replace(/\r\n/g, '\n');
  if (normalizedContent.includes(normalizedReplacement)) {
    console.log(`Already applied in ${filePath}`);
    return;
  }
  if (!normalizedContent.includes(normalizedTarget)) {
    console.error(`Target not found in ${filePath}!`);
    console.error('Target preview:', normalizedTarget.substring(0, 100));
    process.exit(1);
  }
  const isCrlf = content.includes('\r\n');
  const updatedNormalized = normalizedContent.replace(normalizedTarget, normalizedReplacement);
  const finalContent = isCrlf ? updatedNormalized.replace(/\n/g, '\r\n') : updatedNormalized;
  fs.writeFileSync(filePath, finalContent, 'utf8');
  console.log(`Updated ${filePath}`);
}

function updatePairedFiles(relPath, target, replacement) {
  const file1 = path.resolve(__dirname, '..', relPath);
  const file2 = path.resolve(__dirname, '..', 'frontend', relPath);
  safeReplace(file1, target, replacement);
  if (fs.existsSync(file2)) {
    safeReplace(file2, target, replacement);
  }
}

// 1. cart-drawer.js
console.log('--- Updating cart-drawer.js ---');
const cartDrawerTarget = `    body.innerHTML = cart.map((item, idx) => {
      if (!item) return '';
      const isRealImage = function (url) {
        return typeof url === 'string' &&
          url.trim().length > 0 &&
          !url.includes('placeholder-spice.svg') &&
          !url.includes('data:image/svg+xml');
      };
      const prodMatch = cachedProds.find(p => p && (
        (p.id && item.id && String(p.id).trim().toLowerCase() === String(item.id).trim().toLowerCase()) ||
        (p.name && item.name && String(p.name).trim().toLowerCase() === String(item.name).trim().toLowerCase())
      ));
      let imgSrc = null;
      if (prodMatch && isRealImage(prodMatch.image || prodMatch.imageUrl)) {
        imgSrc = prodMatch.image || prodMatch.imageUrl;
      } else if (isRealImage(item.image || item.imageUrl)) {
        imgSrc = item.image || item.imageUrl;
      } else {
        imgSrc = '/assets/images/ilampiraikitchens.png';
      }`;

const cartDrawerRepl = `    body.innerHTML = cart.map((item, idx) => {
      if (!item) return '';
      const isRealImage = function (url) {
        return typeof url === 'string' &&
          url.trim().length > 0 &&
          !url.includes('placeholder-spice.svg') &&
          !url.includes('data:image/svg+xml');
      };
      let imgSrc = isRealImage(item.image || item.imageUrl) ? (item.image || item.imageUrl) : null;
      if (!imgSrc && typeof getLiveProductList === 'function') {
        const liveProds = getLiveProductList();
        const prodMatch = (liveProds || []).find(p => p && p.id && item.id && String(p.id).trim().toLowerCase() === String(item.id).trim().toLowerCase());
        if (prodMatch && isRealImage(prodMatch.image || prodMatch.imageUrl)) {
          imgSrc = prodMatch.image || prodMatch.imageUrl;
        }
      }
      if (!imgSrc) {
        imgSrc = '/assets/images/ilampiraikitchens.png';
      }`;

updatePairedFiles('js/cart-drawer.js', cartDrawerTarget, cartDrawerRepl);

// 2. cart.js
console.log('--- Updating cart.js ---');
const cartTarget = `    cartTableBody.innerHTML = CartState.cart.map((item, idx) => {
      const prodMatch = (activeProds || []).find(p => p && (
        (p.id && item.id && String(p.id).trim().toLowerCase() === String(item.id).trim().toLowerCase()) ||
        (p.name && item.name && String(p.name).trim().toLowerCase() === String(item.name).trim().toLowerCase())
      ));

      let imgSrc = null;
      if (prodMatch && isRealImg(prodMatch.image || prodMatch.imageUrl)) {
        imgSrc = prodMatch.image || prodMatch.imageUrl;
      } else if (isRealImg(item.image || item.imageUrl)) {
        imgSrc = item.image || item.imageUrl;
      } else {
        imgSrc = 'assets/images/ilampiraikitchens.png';
      }`;

const cartRepl = `    cartTableBody.innerHTML = CartState.cart.map((item, idx) => {
      let imgSrc = isRealImg(item.image || item.imageUrl) ? (item.image || item.imageUrl) : null;
      if (!imgSrc && typeof getLiveProductList === 'function') {
        const activeProds = getLiveProductList();
        const prodMatch = (activeProds || []).find(p => p && p.id && item.id && String(p.id).trim().toLowerCase() === String(item.id).trim().toLowerCase());
        if (prodMatch && isRealImg(prodMatch.image || prodMatch.imageUrl)) {
          imgSrc = prodMatch.image || prodMatch.imageUrl;
        }
      }
      if (!imgSrc) {
        imgSrc = 'assets/images/ilampiraikitchens.png';
      }`;

updatePairedFiles('js/cart.js', cartTarget, cartRepl);

// 3. checkout.js
console.log('--- Updating checkout.js ---');
const checkoutTarget = `      summaryElem.innerHTML = CheckoutState.cart.map((item, idx) => {
        const prodMatch = (cachedProds || []).find(p => p && (
          (p.id && item.id && String(p.id).trim().toLowerCase() === String(item.id).trim().toLowerCase()) ||
          (p.name && item.name && String(p.name).trim().toLowerCase() === String(item.name).trim().toLowerCase())
        ));
        const finalImg = (prodMatch && isRealImg(prodMatch.image || prodMatch.imageUrl) ? (prodMatch.image || prodMatch.imageUrl) : null) ||
                         (isRealImg(item.image || item.imageUrl) ? (item.image || item.imageUrl) : null) ||
                         'assets/images/ilampiraikitchens.png';`;

const checkoutRepl = `      summaryElem.innerHTML = CheckoutState.cart.map((item, idx) => {
        let finalImg = isRealImg(item.image || item.imageUrl) ? (item.image || item.imageUrl) : null;
        if (!finalImg && typeof getLiveProductList === 'function') {
          const cachedProds = (typeof CheckoutState !== 'undefined' && CheckoutState.products && CheckoutState.products.length)
            ? CheckoutState.products
            : getLiveProductList();
          const prodMatch = (cachedProds || []).find(p => p && p.id && item.id && String(p.id).trim().toLowerCase() === String(item.id).trim().toLowerCase());
          if (prodMatch && isRealImg(prodMatch.image || prodMatch.imageUrl)) {
            finalImg = prodMatch.image || prodMatch.imageUrl;
          }
        }
        if (!finalImg) {
          finalImg = 'assets/images/ilampiraikitchens.png';
        }`;

updatePairedFiles('js/checkout.js', checkoutTarget, checkoutRepl);

// 4. catalog.js
console.log('--- Updating catalog.js ---');
const catalogTarget = `    const liveMatch = (liveProds || []).find(p => p && (p.id === product.id || (p.name && product.name && p.name.trim().toLowerCase() === product.name.trim().toLowerCase())));`;
const catalogRepl = `    const liveMatch = (liveProds || []).find(p => p && p.id && product.id && String(p.id).trim().toLowerCase() === String(product.id).trim().toLowerCase());`;
updatePairedFiles('js/catalog.js', catalogTarget, catalogRepl);

// 5. main.js
console.log('--- Updating main.js ---');
updatePairedFiles('js/main.js', catalogTarget, catalogRepl);

// 6. product.js
console.log('--- Updating product.js ---');
const productTarget = `    const liveMatch = (liveProds || []).find(p => p && (p.id === prod.id || (p.name && prod.name && p.name.trim().toLowerCase() === prod.name.trim().toLowerCase())));`;
const productRepl = `    const liveMatch = (liveProds || []).find(p => p && p.id && prod.id && String(p.id).trim().toLowerCase() === String(prod.id).trim().toLowerCase());`;
updatePairedFiles('js/product.js', productTarget, productRepl);

console.log('ALL EXACT IMAGE FIXES APPLIED SUCCESSFULLY!');
