async function fullWebsiteAudit() {
  const BASE = 'https://ilampiraikitchens.shop';
  const token = 'QURNSU5fYWRtaW46MTc5NDk5MzUxMjA1MDo0OEszMVl3YlhyMzA2VkR5Vmo2NmRUZ092NmI2UmxuWFRKeEVmNFEwZHRR';
  console.log('=== STARTING FULL WEBSITE & ADMIN AUDIT ===\n');

  const pages = [
    '/',
    '/index.html',
    '/catalog.html',
    '/product.html?id=prod-1793424483708',
    '/cart.html',
    '/checkout.html',
    '/admin.html',
    '/returnpolicy.html',
    '/shippingpolicy.html',
    '/track-order.html'
  ];

  console.log('--- 1. Testing Page HTML Availability ---');
  for (const page of pages) {
    try {
      const res = await fetch(`${BASE}${page}`, { method: 'HEAD' });
      console.log(`[${res.status}] ${page}`);
    } catch (e) {
      console.log(`[FAIL] ${page}: ${e.message}`);
    }
  }

  console.log('\n--- 2. Testing Core Public APIs ---');
  const apiEndpoints = [
    { url: '/api/products', name: 'Products (Active)' },
    { url: '/api/categories', name: 'Categories' },
    { url: '/api/subcategories', name: 'Subcategories' },
    { url: '/api/shipping-zones', name: 'Shipping Zones' },
    { url: '/api/banner', name: 'Banners' },
    { url: '/api/announcement', name: 'Announcements' },
    { url: '/api/reviews', name: 'Reviews' },
    { url: '/api/combos', name: 'Combo Configs' }
  ];

  for (const ep of apiEndpoints) {
    try {
      const t0 = Date.now();
      const res = await fetch(`${BASE}${ep.url}`);
      const t1 = Date.now();
      const text = await res.text();
      let count = 0;
      try {
        const json = JSON.parse(text);
        count = Array.isArray(json) ? json.length : (json ? 1 : 0);
      } catch (err) {}
      console.log(`[HTTP ${res.status}] ${ep.name} (${t1 - t0}ms, ${text.length} bytes, items: ${count})`);
    } catch (e) {
      console.log(`[FAIL] ${ep.name}: ${e.message}`);
    }
  }

  console.log('\n--- 3. Testing Admin Protected APIs ---');
  const adminEndpoints = [
    { url: '/api/orders', name: 'Admin Orders' },
    { url: '/api/abandoned-checkouts', name: 'Abandoned Checkouts' },
    { url: '/api/products?includeInactive=true', name: 'All Products (Admin)' }
  ];

  for (const ep of adminEndpoints) {
    try {
      const res = await fetch(`${BASE}${ep.url}`, {
        headers: { 'X-Admin-Token': token }
      });
      const text = await res.text();
      let count = 0;
      try {
        const json = JSON.parse(text);
        count = Array.isArray(json) ? json.length : (json ? 1 : 0);
      } catch (err) {}
      console.log(`[HTTP ${res.status}] ${ep.name} (items: ${count})`);
    } catch (e) {
      console.log(`[FAIL] ${ep.name}: ${e.message}`);
    }
  }

  console.log('\n--- 4. Checking Image URL Accessibility on Server ---');
  const prodsRes = await fetch(`${BASE}/api/products`);
  const prods = await prodsRes.json();
  let brokenImages = 0;
  let okImages = 0;
  for (const p of prods) {
    const img = p.image || p.imageUrl;
    if (img && !img.startsWith('data:')) {
      const imgUrl = img.startsWith('http') ? img : `${BASE}/${img}`;
      try {
        const iRes = await fetch(imgUrl, { method: 'HEAD' });
        if (iRes.ok) {
          okImages++;
        } else {
          brokenImages++;
          console.log(`  [BROKEN IMAGE ${iRes.status}] ${p.name} (${p.id}) -> ${img}`);
        }
      } catch (e) {
        brokenImages++;
        console.log(`  [FAILED IMAGE] ${p.name} (${p.id}) -> ${img}: ${e.message}`);
      }
    }
  }
  console.log(`Image Check Complete: ${okImages} OK, ${brokenImages} Broken out of ${prods.length} products.`);

  console.log('\n=== AUDIT COMPLETE ===');
}

fullWebsiteAudit().catch(console.error);
