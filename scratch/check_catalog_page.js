async function checkCatalog() {
  const catHtml = await (await fetch('https://ilampiraikitchens.shop/catalog.html')).text();
  const scripts = catHtml.match(/<script[^>]+src=["'][^"']+["']/g);
  console.log('Scripts in catalog.html:');
  console.log(scripts);

  // Check if there are buttons or links for "Catalog" on the home page:
  const indexHtml = await (await fetch('https://ilampiraikitchens.shop/')).text();
  const catLinks = indexHtml.match(/<[^>]+(catalog|All Products|Browse)[^>]*>/gi);
  console.log('\nCatalog / All Products buttons in index.html:');
  console.log(catLinks);
}

checkCatalog().catch(console.error);
