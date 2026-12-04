const fs = require('fs');
const path = require('path');

function cleanApiJs(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');

  // Strip any base64 data URIs inside INITIAL_CATEGORIES
  content = content.replace(/"imageUrl":"data:image\/[^"]+"/g, '"imageUrl":"assets/images/placeholder-spice.svg"');
  content = content.replace(/"image":"data:image\/[^"]+"/g, '"image":"assets/images/placeholder-spice.svg"');

  // Expose on window
  const exposeStr = `
if (typeof window !== 'undefined') {
  window.INITIAL_PRODUCTS = INITIAL_PRODUCTS;
  window.INITIAL_CATEGORIES = INITIAL_CATEGORIES;
  window.INITIAL_SUBCATEGORIES = INITIAL_SUBCATEGORIES;
}
`;
  if (!content.includes('window.INITIAL_PRODUCTS = INITIAL_PRODUCTS;')) {
    content = content.replace(/(const INITIAL_SUBCATEGORIES = [^;]+;)/, '$1\n' + exposeStr);
  }

  fs.writeFileSync(filePath, content, 'utf8');
  console.log(`[${filePath}] Cleaned and exposed on window!`);
}

function updateCatalogWarmStart(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');

  const oldWarm = `  // If cached data was empty, populate from Api's embedded baseline immediately
  if (!CatalogState.products || !CatalogState.products.length) {
    if (typeof INITIAL_PRODUCTS !== 'undefined' && INITIAL_PRODUCTS && INITIAL_PRODUCTS.length) {
      CatalogState.products = INITIAL_PRODUCTS.filter(p => !p.status || p.status.toLowerCase() !== 'inactive');
      CatalogState.categories = (typeof INITIAL_CATEGORIES !== 'undefined' && INITIAL_CATEGORIES) ? INITIAL_CATEGORIES : [];
      CatalogState.subcategories = (typeof INITIAL_SUBCATEGORIES !== 'undefined' && INITIAL_SUBCATEGORIES) ? INITIAL_SUBCATEGORIES : [];
      renderHeaderNavCategories();
      renderCatalogCategoryFilters();
      renderCatalogSubcategoryPills();
      renderMobileCategoryChips();
      renderProductsGrid();
    }
  }`;

  const newWarm = `  // If cached data was empty, populate from Api's embedded baseline immediately (0ms instant render)
  if (!CatalogState.products || !CatalogState.products.length) {
    const initProds = (typeof window !== 'undefined' && window.INITIAL_PRODUCTS) || (typeof INITIAL_PRODUCTS !== 'undefined' && INITIAL_PRODUCTS) || [];
    const initCats = (typeof window !== 'undefined' && window.INITIAL_CATEGORIES) || (typeof INITIAL_CATEGORIES !== 'undefined' && INITIAL_CATEGORIES) || [];
    const initSubs = (typeof window !== 'undefined' && window.INITIAL_SUBCATEGORIES) || (typeof INITIAL_SUBCATEGORIES !== 'undefined' && INITIAL_SUBCATEGORIES) || [];
    if (initProds && initProds.length) {
      CatalogState.products = initProds.filter(p => !p.status || p.status.toLowerCase() !== 'inactive');
      CatalogState.categories = initCats;
      CatalogState.subcategories = initSubs;
      renderHeaderNavCategories();
      renderCatalogCategoryFilters();
      renderCatalogSubcategoryPills();
      renderMobileCategoryChips();
      renderProductsGrid();
    }
  }`;

  content = content.replace(oldWarm, newWarm);
  fs.writeFileSync(filePath, content, 'utf8');
  console.log(`[${filePath}] Updated catalog warm-start!`);
}

cleanApiJs(path.join(__dirname, '../js/api.js'));
cleanApiJs(path.join(__dirname, '../frontend/js/api.js'));

updateCatalogWarmStart(path.join(__dirname, '../js/catalog.js'));
updateCatalogWarmStart(path.join(__dirname, '../frontend/js/catalog.js'));

console.log('Update complete!');
