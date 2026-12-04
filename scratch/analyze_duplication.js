const fs = require('fs');
const content = fs.readFileSync('../scratch/live_products_dump.json', 'utf8');
const prods = JSON.parse(content);
console.log('Total products:', prods.length);
let totalImgBytes = 0;
let totalImgUrlBytes = 0;
let totalOtherBytes = 0;

for (const p of prods) {
  const imgLen = (p.image || '').length;
  const imgUrlLen = (p.imageUrl || '').length;
  totalImgBytes += imgLen;
  totalImgUrlBytes += imgUrlLen;
  const copy = { ...p };
  delete copy.image;
  delete copy.imageUrl;
  totalOtherBytes += JSON.stringify(copy).length;
}

console.log('Total JSON size:', content.length, 'bytes (~' + Math.round(content.length / 1024 / 1024 * 10) / 10 + ' MB)');
console.log('image field total:', totalImgBytes, 'bytes (~' + Math.round(totalImgBytes / 1024 / 1024 * 10) / 10 + ' MB)');
console.log('imageUrl field total:', totalImgUrlBytes, 'bytes (~' + Math.round(totalImgUrlBytes / 1024 / 1024 * 10) / 10 + ' MB)');
console.log('All product data without images:', totalOtherBytes, 'bytes (~' + Math.round(totalOtherBytes / 1024) + ' KB)');
