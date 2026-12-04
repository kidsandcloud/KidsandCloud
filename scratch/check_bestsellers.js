async function main() {
  const res = await fetch('https://ilampiraikitchens.shop/api/products');
  const prods = await res.json();
  console.log('Total products:', prods.length);
  const bestsellers = prods.filter(p => {
    const badgeStr = (p.badge || '').trim().toLowerCase();
    return badgeStr.includes('bestseller') || !!p.isBestseller;
  });
  console.log('Bestseller count:', bestsellers.length);
  console.log('Bestsellers:', bestsellers.map(p => ({ id: p.id, name: p.name, badge: p.badge, category: p.category })));
}
main().catch(console.error);
