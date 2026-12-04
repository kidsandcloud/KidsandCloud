const fs = require('fs');

const htmlFiles = [
  '../index.html', '../catalog.html', '../product.html', '../cart.html', '../checkout.html',
  '../frontend/index.html', '../frontend/catalog.html', '../frontend/product.html', '../frontend/cart.html', '../frontend/checkout.html'
];

htmlFiles.forEach(f => {
  if (fs.existsSync(f)) {
    let content = fs.readFileSync(f, 'utf8');
    content = content.replace(/\?v=1105/g, '?v=1106');
    fs.writeFileSync(f, content, 'utf8');
    console.log('Bumped cache version to v=1106 in', f);
  }
});
