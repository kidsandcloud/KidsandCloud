const https = require('https');

https.get('https://ilampiraikitchens.shop/api/products', {
  headers: { 'Accept-Encoding': 'gzip, deflate, br' }
}, (res) => {
  const zlib = require('zlib');
  let stream = res;
  if (res.headers['content-encoding'] === 'gzip') stream = res.pipe(zlib.createGunzip());
  else if (res.headers['content-encoding'] === 'br') stream = res.pipe(zlib.createBrotliDecompress());
  
  let raw = '';
  stream.on('data', chunk => raw += chunk);
  stream.on('end', () => {
    try {
      const data = JSON.parse(raw);
      console.log('Total products on live server:', data.length);
      const summary = data.map((p, i) => ({
        index: i,
        id: p.id,
        name: p.name,
        category: p.category,
        size: (p.sizes || p.weights || [])[0]?.size || (p.sizes || p.weights || [])[0]?.weight,
        imgStart: p.image?.substring(0, 50),
        imgLen: p.image?.length
      }));
      console.log(JSON.stringify(summary, null, 2));
    } catch (e) {
      console.error('JSON parse error:', e.message);
    }
  });
}).on('error', console.error);
