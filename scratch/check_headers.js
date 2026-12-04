async function checkHeaders() {
  const res = await fetch('https://ilampiraikitchens.shop/api/products', {
    headers: { 'Accept-Encoding': 'gzip, deflate, br' }
  });
  console.log('Headers:');
  for (const [k, v] of res.headers.entries()) {
    console.log(`  ${k}: ${v}`);
  }
}
checkHeaders().catch(console.error);
