async function testBackendSpeed() {
  const t0 = Date.now();
  const res = await fetch('https://ilampiraikitchens.shop/api/products');
  const t1 = Date.now();
  console.log(`HTTP ${res.status} in ${t1 - t0}ms`);
  const text = await res.text();
  const t2 = Date.now();
  console.log(`Downloaded ${text.length} bytes in ${t2 - t1}ms`);
  console.log(`Total time: ${t2 - t0}ms`);
}

testBackendSpeed().catch(console.error);
