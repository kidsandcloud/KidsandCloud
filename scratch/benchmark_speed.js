async function benchmarkLiveSpeed() {
  const BASE = 'https://ilampiraikitchens.shop';
  console.log('=== BENCHMARKING ILAMPIRAI KITCHENS LIVE PERFORMANCE ===\n');

  const tests = [
    { name: 'HTML - index.html', url: `${BASE}/index.html` },
    { name: 'HTML - catalog.html', url: `${BASE}/catalog.html` },
    { name: 'API - /api/products', url: `${BASE}/api/products` },
    { name: 'API - /api/categories', url: `${BASE}/api/categories` },
    { name: 'API - /api/subcategories', url: `${BASE}/api/subcategories` },
    { name: 'API - /api/shipping-zones', url: `${BASE}/api/shipping-zones` }
  ];

  for (const t of tests) {
    const times = [];
    let size = 0;
    let enc = '';
    for (let i = 0; i < 3; i++) {
      const t0 = performance.now();
      const res = await fetch(t.url, {
        headers: { 'Accept-Encoding': 'gzip, deflate, br' }
      });
      const t1 = performance.now();
      const buf = await res.arrayBuffer();
      const t2 = performance.now();
      times.push(t2 - t0);
      size = buf.byteLength;
      enc = res.headers.get('content-encoding') || 'none';
    }
    const avg = Math.round(times.reduce((a, b) => a + b, 0) / times.length);
    console.log(`${t.name}:`);
    console.log(`  Size: ${size} bytes | Encoding: ${enc} | Avg Latency: ${avg}ms (runs: ${times.map(x => Math.round(x)).join(', ')}ms)`);
  }
}

benchmarkLiveSpeed().catch(console.error);
