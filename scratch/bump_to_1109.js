const fs = require('fs');
const path = require('path');

function bumpVersions(dir) {
  const fullDir = path.resolve(__dirname, dir);
  if (!fs.existsSync(fullDir)) return;
  const files = fs.readdirSync(fullDir);
  for (const file of files) {
    if (file.endsWith('.html')) {
      const p = path.join(fullDir, file);
      let content = fs.readFileSync(p, 'utf8');
      if (content.includes('?v=1108')) {
        content = content.replace(/\?v=1108/g, '?v=1109');
        fs.writeFileSync(p, content, 'utf8');
        console.log('Bumped ?v=1108 to ?v=1109 in:', file);
      }
    }
  }
}

bumpVersions('..');
bumpVersions('../frontend');
