const https = require('https');

function request(options, postData = null) {
  return new Promise((resolve, reject) => {
    const req = https.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(body) });
        } catch(e) {
          resolve({ status: res.statusCode, data: body });
        }
      });
    });
    req.on('error', reject);
    if (postData) req.write(postData);
    req.end();
  });
}

async function run() {
  console.log('--- Logging in as Admin ---');
  const loginRes = await request({
    hostname: 'ilampiraikitchens.shop',
    port: 443,
    path: '/api/auth/admin/login',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }, JSON.stringify({ username: 'admin', password: 'admin123' }));

  if (loginRes.status !== 200 || !loginRes.data.token) {
    console.error('Admin login failed:', loginRes);
    return;
  }
  const token = loginRes.data.token;
  console.log('Login successful! Admin token acquired.');

  console.log('\n--- Fetching all products ---');
  const prodsRes = await request({
    hostname: 'ilampiraikitchens.shop',
    port: 443,
    path: '/api/products?includeInactive=true',
    method: 'GET'
  });

  const products = Array.isArray(prodsRes.data) ? prodsRes.data : [];
  console.log('Total products:', products.length);

  const inactiveList = products.filter(p => (p.status && p.status.toLowerCase() === 'inactive') || p.active === false);
  console.log(`Found ${inactiveList.length} inactive products to activate:`);
  inactiveList.forEach(p => console.log(` - ${p.id} (${p.name})`));

  for (const p of inactiveList) {
    console.log(`Activating ${p.name} (${p.id})...`);
    const toggleRes = await request({
      hostname: 'ilampiraikitchens.shop',
      port: 443,
      path: `/api/products/${p.id}/toggle-status`,
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Admin-Token': token
      }
    });
    console.log(` -> Result: HTTP ${toggleRes.status}, Status: ${toggleRes.data.status}, Active: ${toggleRes.data.active}`);
  }

  console.log('\n--- Verifying Active Products ---');
  const verifyRes = await request({
    hostname: 'ilampiraikitchens.shop',
    port: 443,
    path: '/api/products',
    method: 'GET'
  });
  const activeProds = Array.isArray(verifyRes.data) ? verifyRes.data : [];
  console.log(`Active products count on store: ${activeProds.length} / ${products.length}`);
  if (activeProds.length === products.length) {
    console.log('SUCCESS: All products are now 100% active and visible on the website!');
  } else {
    console.warn('Some products may still be inactive.');
  }
}

run().catch(console.error);
