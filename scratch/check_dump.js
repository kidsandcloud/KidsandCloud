const fs = require('fs');
try {
  const content = fs.readFileSync('../scratch/live_products_dump.json', 'utf8');
  console.log('File size on disk:', content.length, 'bytes');
  const data = JSON.parse(content);
  console.log('Total products:', data.length);
  for (const p of data) {
    const s = JSON.stringify(p).length;
    const img = p.image || p.imageUrl || '';
    if (s > 2000 || img.startsWith('data:')) {
      console.log(`Large: ${p.name} (${p.id}) -> ${Math.round(s/1024)} KB, img: ${img.substring(0, 30)} (len: ${img.length})`);
    }
  }
} catch (e) {
  console.log('Error:', e.message);
}
