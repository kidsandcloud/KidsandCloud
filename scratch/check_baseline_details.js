const fs = require('fs');
const path = require('path');
const data = JSON.parse(fs.readFileSync(path.join(__dirname, 'clean_baseline_data.json'), 'utf8'));
console.log('Products:', data.products.length);
console.log('Sample product:', Object.keys(data.products[0]));
let imgLengths = data.products.map(p => (p.image || '').length);
console.log('Top 5 image lengths:', imgLengths.sort((a,b) => b-a).slice(0, 5));
