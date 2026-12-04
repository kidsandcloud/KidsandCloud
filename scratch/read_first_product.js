const fs = require('fs');
const content = fs.readFileSync('../scratch/live_products_dump.json', 'utf8');
console.log(content.substring(0, 1000));
