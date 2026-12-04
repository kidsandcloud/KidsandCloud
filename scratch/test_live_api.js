async function main() {
  const res = await fetch('https://ilampiraikitchens.shop/api/categories');
  const cats = await res.json();
  console.log('Categories from live server:', cats);
  
  const res2 = await fetch('https://ilampiraikitchens.shop/api/products');
  const prods = await res2.json();
  console.log('Total products count:', prods.length);
}
main().catch(console.error);
