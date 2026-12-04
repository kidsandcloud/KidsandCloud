const fs = require('fs');
const path = require('path');

async function exportBaseline() {
  console.log('Fetching live data from https://ilampiraikitchens.shop ...');
  const [prodsRes, catsRes, subsRes] = await Promise.all([
    fetch('https://ilampiraikitchens.shop/api/products'),
    fetch('https://ilampiraikitchens.shop/api/categories'),
    fetch('https://ilampiraikitchens.shop/api/subcategories')
  ]);

  const prods = await prodsRes.json();
  const cats = await catsRes.json();
  const subs = await subsRes.json();

  console.log(`Fetched ${prods.length} products, ${cats.length} categories, ${subs.length} subcategories`);

  // Strip massive base64 from baseline to keep api.js file size reasonable (<100KB), but keep URLs
  const cleanProds = prods.map(p => {
    const copy = { ...p };
    // If image is huge data URI (> 500 chars), use asset placeholder or keep short identifier
    // Note: Live server will revalidate and load full images in background anyway!
    if (copy.image && copy.image.startsWith('data:') && copy.image.length > 500) {
      copy.image = 'assets/images/placeholder-spice.svg';
      copy.imageUrl = 'assets/images/placeholder-spice.svg';
    }
    return copy;
  });

  const cleanCats = cats.map(c => {
    const copy = { ...c };
    if (copy.image && copy.image.startsWith('data:') && copy.image.length > 500) {
      copy.image = 'assets/images/placeholder-spice.svg';
    }
    return copy;
  });

  fs.writeFileSync(
    path.join(__dirname, 'clean_baseline_data.json'),
    JSON.stringify({ products: cleanProds, categories: cleanCats, subcategories: subs }, null, 2),
    'utf8'
  );

  console.log('Saved clean_baseline_data.json successfully!');
}

exportBaseline().catch(console.error);
