async function checkAll() {
  const r = await fetch('https://ilampiraikitchens.shop/api/products?includeInactive=true');
  const prods = await r.json();
  console.log('Total live products:', prods.length);
  for (const p of prods) {
    const img = p.image || p.imageUrl || '';
    const imgPreview = img.startsWith('data:') ? `[base64 data URI]` : img;
    console.log(`${p.id} | ${p.name} | ${p.subcategory || 'no-sub'} | img: ${imgPreview} (len: ${img.length})`);
  }
}
checkAll().catch(console.error);
