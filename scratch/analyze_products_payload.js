async function dumpProducts() {
  const res = await fetch('https://ilampiraikitchens.shop/api/products');
  const prods = await res.json();
  
  const resCats = await fetch('https://ilampiraikitchens.shop/api/categories');
  const cats = await resCats.json();

  const resSubs = await fetch('https://ilampiraikitchens.shop/api/subcategories');
  const subs = await resSubs.json();

  console.log('Total products:', prods.length);
  console.log('Total categories:', cats.length);
  console.log('Total subcategories:', subs.length);

  // Clean products for baseline: if image is > 1000 chars, keep it if possible or see how big
  let totalImgSize = 0;
  prods.forEach(p => {
    if (p.image) totalImgSize += p.image.length;
  });
  console.log(`Total image size in products: ${(totalImgSize / 1024 / 1024).toFixed(2)} MB`);
}

dumpProducts().catch(console.error);
