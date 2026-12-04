const fs = require('fs');
const path = require('path');

const cleanProds = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'clean_initial_products.json'), 'utf8'));
const { productMap, nameMap } = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'product_image_paths.json'), 'utf8'));

const cleanCats = [
  {"id":"cat-1793296940203","name":"Rice Mix Podi","slug":"rice-mix-podi","icon":null,"image":"/assets/images/categories/rice-mix-podi.jpg","imageUrl":"/assets/images/categories/rice-mix-podi.jpg","status":"Active","description":""},
  {"id":"cat-1793427178134","name":"Combo","slug":"combo","icon":null,"image":"/assets/images/categories/combo.jpg","imageUrl":"/assets/images/categories/combo.jpg","status":"Active","description":""},
  {"id":"cat-1793429385493","name":"Heritage Masala's","slug":"heritage-masala-s","icon":null,"image":"/assets/images/categories/heritage-masala-s.jpg","imageUrl":"/assets/images/categories/heritage-masala-s.jpg","status":"Active","description":""},
  {"id":"cat-1794201843069","name":"Non Veg Rice Mix Podi","slug":"non-veg-rice-mix-podi","icon":null,"image":"/assets/images/categories/non-veg-rice-mix-podi.jpg","imageUrl":"/assets/images/categories/non-veg-rice-mix-podi.jpg","status":"Active","description":""},
  {"id":"cat-1794331900057","name":"Kitchen Accessories","slug":"kitchen-accessories","icon":null,"image":"/assets/images/categories/kitchen-accessories.jpg","imageUrl":"/assets/images/categories/kitchen-accessories.jpg","status":"Active","description":""}
];

const catMap = {
  "cat-1793296940203": "/assets/images/categories/rice-mix-podi.jpg",
  "rice-mix-podi": "/assets/images/categories/rice-mix-podi.jpg",
  "cat-1793427178134": "/assets/images/categories/combo.jpg",
  "combo": "/assets/images/categories/combo.jpg",
  "cat-1793429385493": "/assets/images/categories/heritage-masala-s.jpg",
  "heritage-masala-s": "/assets/images/categories/heritage-masala-s.jpg",
  "cat-1794201843069": "/assets/images/categories/non-veg-rice-mix-podi.jpg",
  "non-veg-rice-mix-podi": "/assets/images/categories/non-veg-rice-mix-podi.jpg",
  "cat-1794331900057": "/assets/images/categories/kitchen-accessories.jpg",
  "kitchen-accessories": "/assets/images/categories/kitchen-accessories.jpg"
};

function processApiFile(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');

  // 1. Replace INITIAL_PRODUCTS
  const prodsJson = JSON.stringify(cleanProds);
  content = content.replace(/const INITIAL_PRODUCTS = \[[\s\S]*?\];(?=\r?\n\r?\nconst INITIAL_ORDERS)/, `const INITIAL_PRODUCTS = ${prodsJson};`);

  // 2. Replace INITIAL_CATEGORIES
  const catsJson = JSON.stringify(cleanCats);
  content = content.replace(/const INITIAL_CATEGORIES = \[[\s\S]*?\];/, `const INITIAL_CATEGORIES = ${catsJson};`);

  // 3. Ensure global static mappings are defined
  const staticMapsDecl = `
const STATIC_PRODUCT_IMAGES = ${JSON.stringify(productMap, null, 2)};
const STATIC_PRODUCT_NAME_IMAGES = ${JSON.stringify(nameMap, null, 2)};
const STATIC_CATEGORY_IMAGES = ${JSON.stringify(catMap, null, 2)};

if (typeof window !== 'undefined') {
  window.INITIAL_PRODUCTS = INITIAL_PRODUCTS;
  window.INITIAL_CATEGORIES = INITIAL_CATEGORIES;
  window.INITIAL_SUBCATEGORIES = INITIAL_SUBCATEGORIES;
  window.STATIC_PRODUCT_IMAGES = STATIC_PRODUCT_IMAGES;
  window.STATIC_PRODUCT_NAME_IMAGES = STATIC_PRODUCT_NAME_IMAGES;
  window.STATIC_CATEGORY_IMAGES = STATIC_CATEGORY_IMAGES;
}
`;

  if (!content.includes('STATIC_PRODUCT_IMAGES =')) {
    content = content.replace(/if \(typeof window !== 'undefined'\) \{[\s\S]*?window\.INITIAL_SUBCATEGORIES = INITIAL_SUBCATEGORIES;\s*\}/, staticMapsDecl.trim());
  } else {
    content = content.replace(/const STATIC_PRODUCT_IMAGES = [\s\S]*?window\.STATIC_CATEGORY_IMAGES = STATIC_CATEGORY_IMAGES;\s*\}/, staticMapsDecl.trim());
  }

  // 4. Update migrateProductIds so it heals old local storage records that had placeholder-spice.svg or categories wiped
  const oldMigratePattern = /\(function migrateProductIds\(\) \{[\s\S]*?\}\)\(\);/;
  const newMigrate = `(function migrateProductIds() {
  try {
    const products = JSON.parse(localStorage.getItem('ik_products') || '[]');
    let changed = false;
    products.forEach((p, i) => {
      if (!p.id || p.id === 'undefined') {
        p.id = 'prod-' + (i + 1);
        changed = true;
      }
      // Upgrade placeholder or base64 to fast static image
      const staticMatch = (p.id && STATIC_PRODUCT_IMAGES && STATIC_PRODUCT_IMAGES[p.id]) ||
                          (p.name && STATIC_PRODUCT_NAME_IMAGES && STATIC_PRODUCT_NAME_IMAGES[p.name.trim().toLowerCase()]);
      if (staticMatch) {
        if (!p.image || p.image.includes('placeholder-spice.svg') || p.image.startsWith('data:image/')) {
          p.image = staticMatch;
          p.imageUrl = staticMatch;
          changed = true;
        }
      }
    });
    if (changed) localStorage.setItem('ik_products', JSON.stringify(products));

    // Also heal categories
    const categories = JSON.parse(localStorage.getItem('ik_categories') || '[]');
    let catChanged = false;
    categories.forEach(cat => {
      const catKey = (cat.slug || cat.id || '').toLowerCase();
      const match = STATIC_CATEGORY_IMAGES[catKey] || STATIC_CATEGORY_IMAGES[cat.id];
      if (match && (!cat.image || cat.image.includes('placeholder-spice.svg') || cat.image.startsWith('data:image/'))) {
        cat.image = match;
        cat.imageUrl = match;
        catChanged = true;
      }
    });
    if (catChanged) localStorage.setItem('ik_categories', JSON.stringify(categories));
  } catch (e) { }
})();`;

  content = content.replace(oldMigratePattern, newMigrate);

  // 5. Update _sanitizeImage method
  const oldSanitizePattern = /_sanitizeImage\(imgUrl, nameOrCat = ''\) \{[\s\S]*?return imgUrl;\s*\}/;
  const newSanitize = `_sanitizeImage(imgUrl, nameOrCat = '') {
    const key = (nameOrCat || '').trim().toLowerCase();
    const staticMatch = (typeof window !== 'undefined' && window.STATIC_PRODUCT_NAME_IMAGES && window.STATIC_PRODUCT_NAME_IMAGES[key]) ||
                        (typeof STATIC_PRODUCT_NAME_IMAGES !== 'undefined' && STATIC_PRODUCT_NAME_IMAGES[key]) ||
                        (typeof window !== 'undefined' && window.STATIC_CATEGORY_IMAGES && window.STATIC_CATEGORY_IMAGES[key]) ||
                        (typeof STATIC_CATEGORY_IMAGES !== 'undefined' && STATIC_CATEGORY_IMAGES[key]);

    if (staticMatch) {
      if (!imgUrl || typeof imgUrl !== 'string' || imgUrl.includes('placeholder-spice.svg') || imgUrl.startsWith('data:image/')) {
        return staticMatch;
      }
    }

    if (!imgUrl || typeof imgUrl !== 'string') {
      return this._getDefaultCategoryOrProductImage(nameOrCat);
    }

    return imgUrl;
  }`;

  content = content.replace(oldSanitizePattern, newSanitize);

  fs.writeFileSync(filePath, content, 'utf8');
  console.log(`Updated ${filePath} successfully!`);
}

processApiFile(path.resolve(__dirname, '..', 'js', 'api.js'));
processApiFile(path.resolve(__dirname, '..', 'frontend', 'js', 'api.js'));
console.log('All api.js files updated!');
