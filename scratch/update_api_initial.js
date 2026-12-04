const fs = require('fs');
const path = require('path');

const mapping = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'saved_product_images.json'), 'utf8'));

// Read api.js
const apiPath = path.resolve(__dirname, '../js/api.js');
let apiContent = fs.readFileSync(apiPath, 'utf8');

// Find INITIAL_PRODUCTS in api.js
const match = apiContent.match(/const INITIAL_PRODUCTS = (\[.*?\]);/s);
if (!match) {
  console.error('Could not find INITIAL_PRODUCTS in api.js');
  process.exit(1);
}

const initialProducts = JSON.parse(match[1]);
console.log(`Found ${initialProducts.length} initial products`);

const nameMapping = {};

for (const p of initialProducts) {
  if (mapping[p.id]) {
    p.image = mapping[p.id];
    p.imageUrl = mapping[p.id];
  }
  // Ensure status is active
  p.status = 'active';
  p.active = true;
  if (p.name && p.image) {
    nameMapping[p.name.trim().toLowerCase()] = p.image;
  }
}

const newInitialProductsStr = JSON.stringify(initialProducts);
apiContent = apiContent.replace(match[0], `const INITIAL_PRODUCTS = ${newInitialProductsStr};`);

// Add STATIC_PRODUCT_IMAGES to window in api.js
const staticObjStr = JSON.stringify(mapping);
const staticNameObjStr = JSON.stringify(nameMapping);

const staticInject = `
// Static Preloaded Image Baselines for 0ms Zero-Latency Render
window.STATIC_PRODUCT_IMAGES = ${staticObjStr};
window.STATIC_PRODUCT_NAME_IMAGES = ${staticNameObjStr};
`;

if (!apiContent.includes('window.STATIC_PRODUCT_IMAGES =')) {
  apiContent = apiContent.replace('window.INITIAL_PRODUCTS = INITIAL_PRODUCTS;', `window.INITIAL_PRODUCTS = INITIAL_PRODUCTS;${staticInject}`);
} else {
  apiContent = apiContent.replace(/window\.STATIC_PRODUCT_IMAGES = .*?;/s, `window.STATIC_PRODUCT_IMAGES = ${staticObjStr};`);
  apiContent = apiContent.replace(/window\.STATIC_PRODUCT_NAME_IMAGES = .*?;/s, `window.STATIC_PRODUCT_NAME_IMAGES = ${staticNameObjStr};`);
}

fs.writeFileSync(apiPath, apiContent, 'utf8');
fs.writeFileSync(path.resolve(__dirname, '../frontend/js/api.js'), apiContent, 'utf8');
console.log('Successfully updated INITIAL_PRODUCTS and STATIC_PRODUCT_IMAGES in api.js and frontend/js/api.js');
