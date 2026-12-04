const fs = require('fs');
const path = require('path');

const files = [
  '../css/admin.css',
  '../frontend/css/admin.css',
  '../css/auth.css',
  '../frontend/css/auth.css',
  '../css/style.css',
  '../frontend/css/style.css'
];

files.forEach(rel => {
  const p = path.resolve(__dirname, rel);
  if (fs.existsSync(p)) {
    let content = fs.readFileSync(p, 'utf8');
    if (content.includes('PETALS COUTURES') || content.includes('Petals Couture')) {
      content = content.replace(/PETALS COUTURES/g, 'ILAMPIRAI KITCHENS');
      content = content.replace(/Petals Couture/g, 'Ilampirai Kitchens');
      fs.writeFileSync(p, content, 'utf8');
      console.log('Updated branding in:', rel);
    }
  }
});
