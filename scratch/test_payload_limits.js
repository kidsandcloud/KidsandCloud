async function testPayloadSize() {
  const token = 'QURNSU5fYWRtaW46MTc5NDk5MzUxMjA1MDo0OEszMVl3YlhyMzA2VkR5Vmo2NmRUZ092NmI2UmxuWFRKeEVmNFEwZHRR';
  
  // Test sizes: 100KB, 500KB, 1.5MB, 3MB
  for (const sizeKB of [100, 500, 1200, 2500]) {
    const dummyBase64 = 'data:image/jpeg;base64,' + 'A'.repeat(sizeKB * 1024);
    const body = JSON.stringify({
      id: 'test-size-probe',
      name: 'Size Probe',
      category: 'test',
      image: dummyBase64,
      sizes: [{ size: '100g', price: 10 }]
    });

    console.log(`Testing payload size ~${sizeKB} KB... (body len: ${body.length})`);
    try {
      const res = await fetch('https://ilampiraikitchens.shop/api/products', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Admin-Token': token
        },
        body
      });
      console.log(`Result for ${sizeKB} KB: HTTP ${res.status} ${res.statusText}`);
      if (!res.ok) {
        const txt = await res.text();
        console.log(`Error body: ${txt.substring(0, 200)}`);
        break;
      }
    } catch (e) {
      console.error(`Exception for ${sizeKB} KB:`, e.message);
      break;
    }
  }

  // Cleanup probe
  try {
    await fetch('https://ilampiraikitchens.shop/api/products/test-size-probe', {
      method: 'DELETE',
      headers: { 'X-Admin-Token': token }
    });
    console.log('Cleaned up test probe');
  } catch (e) {}
}

testPayloadSize().catch(console.error);
