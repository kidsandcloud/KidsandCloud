const fs = require('fs');
const content = fs.readFileSync('../scratch/live_products_dump.json', 'utf8');
const regex = /"id":"([^"]+)","name":"([^"]+)"/g;
let match;
while ((match = regex.exec(content)) !== null) {
  console.log(`Found product: ${match[2]} (${match[1]}) at pos ${match.index}`);
}
