const fs = require('fs');
const path = require('path');

const rootFiles = ['index.html', 'catalog.html', 'cart.html', 'checkout.html', 'product.html'];
rootFiles.forEach(f => {
  const rootContent = fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  const fePath = path.join(__dirname, '../frontend', f);
  const feContent = fs.existsSync(fePath) ? fs.readFileSync(fePath, 'utf8') : null;
  const match = rootContent === feContent;
  console.log(`${f}: root length=${rootContent.length}, fe length=${feContent ? feContent.length : 'missing'}, identical=${match}`);
});

const jsFiles = ['api.js', 'main.js', 'catalog.js', 'cart.js', 'checkout.js', 'product.js', 'cart-drawer.js'];
jsFiles.forEach(f => {
  const rootContent = fs.readFileSync(path.join(__dirname, '../js', f), 'utf8');
  const fePath = path.join(__dirname, '../frontend/js', f);
  const feContent = fs.existsSync(fePath) ? fs.readFileSync(fePath, 'utf8') : null;
  const match = rootContent === feContent;
  console.log(`js/${f}: root length=${rootContent.length}, fe length=${feContent ? feContent.length : 'missing'}, identical=${match}`);
});
