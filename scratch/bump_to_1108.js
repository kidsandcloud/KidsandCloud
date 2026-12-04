const fs = require('fs');
const path = require('path');

const dirs = [
  path.resolve(__dirname, '..'),
  path.resolve(__dirname, '../frontend')
];

for (const dir of dirs) {
  if (!fs.existsSync(dir)) continue;
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.html'));
  for (const f of files) {
    const filePath = path.join(dir, f);
    let content = fs.readFileSync(filePath, 'utf8');
    const updated = content.replace(/\?v=110[567]/g, '?v=1108');
    if (updated !== content) {
      fs.writeFileSync(filePath, updated, 'utf8');
      console.log(`Bumped version in ${filePath}`);
    }
  }
}
console.log('Finished bumping version to v=1108');
