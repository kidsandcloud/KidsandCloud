const fs = require('fs');
const path = require('path');

async function extract() {
  const res = await fetch('https://ilampiraikitchens.shop/api/products?includeInactive=true');
  const prods = await res.json();
  console.log(`Fetched ${prods.length} products`);

  const imgSummary = [];
  const outDir = path.resolve(__dirname, '../assets/images/products');
  const frontendOutDir = path.resolve(__dirname, '../frontend/assets/images/products');
  fs.mkdirSync(outDir, { recursive: true });
  fs.mkdirSync(frontendOutDir, { recursive: true });

  for (const p of prods) {
    const img = p.image || p.imageUrl;
    let type = 'none';
    let filename = null;
    if (img && img.startsWith('data:image/')) {
      const match = img.match(/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/);
      if (match) {
        let ext = match[1] === 'jpeg' ? 'jpg' : match[1];
        if (ext === 'svg+xml') ext = 'svg';
        // Clean slug
        const slug = (p.name || p.id).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
        filename = `${slug}.${ext}`;
        const buf = Buffer.from(match[2], 'base64');
        fs.writeFileSync(path.join(outDir, filename), buf);
        fs.writeFileSync(path.join(frontendOutDir, filename), buf);
        type = `base64 (${buf.length} bytes -> ${filename})`;
      }
    } else if (img) {
      type = `url: ${img}`;
    }
    imgSummary.push({
      id: p.id,
      name: p.name,
      type,
      filename
    });
  }

  console.log(JSON.stringify(imgSummary, null, 2));
}

extract().catch(console.error);
