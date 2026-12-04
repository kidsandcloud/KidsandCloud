async function checkSizes() {
  const r = await fetch('https://ilampiraikitchens.shop/api/products');
  const prods = await r.json();
  console.log('Total products:', prods.length);
  const sizes = prods.map(p => {
    const s = JSON.stringify(p).length;
    const imgLen = (p.image || p.imageUrl || '').length;
    return { id: p.id, name: p.name, totalBytes: s, imgBytes: imgLen };
  });
  sizes.sort((a, b) => b.totalBytes - a.totalBytes);
  console.log('Top 10 largest products:');
  for (let i = 0; i < Math.min(10, sizes.length); i++) {
    console.log(`- ${sizes[i].name} (${sizes[i].id}): ${Math.round(sizes[i].totalBytes / 1024)} KB (image: ${Math.round(sizes[i].imgBytes / 1024)} KB)`);
  }
}
checkSizes().catch(console.error);
