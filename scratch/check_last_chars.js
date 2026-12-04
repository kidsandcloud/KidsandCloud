const fs = require('fs');
const content = fs.readFileSync('../scratch/live_products_dump.json', 'utf8');
console.log('Length so far:', content.length);
console.log('Last 500 chars:');
console.log(content.substring(content.length - 500));
