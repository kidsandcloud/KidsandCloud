const fs = require('fs');
const path = require('path');
const rootDir = path.resolve(__dirname, '..');
const frontendDir = path.resolve(__dirname, '..', 'frontend');
const files = [
  'css/style.css',
  'css/admin.css',
  'js/catalog.js',
  'js/main.js',
  'js/cart-drawer.js',
  'js/cart.js',
  'index.html',
  'catalog.html',
  'product.html',
  'cart.html',
  'checkout.html',
  'admin.html',
  'dashboard.html',
  'login.html',
  'track-order.html',
  'returnpolicy.html',
  'retrunpolicy.html',
  'shippingpolicy.html'
];

let allMatch = true;
files.forEach(f => {
  const p1 = path.join(rootDir, f);
  const p2 = path.join(frontendDir, f);
  if (!fs.existsSync(p1) || !fs.existsSync(p2)) {
    console.error('FILE MISSING:', f);
    allMatch = false;
    return;
  }
  const c1 = fs.readFileSync(p1, 'utf8');
  const c2 = fs.readFileSync(p2, 'utf8');
  if (c1 !== c2) {
    console.error('MISMATCH:', f);
    allMatch = false;
  } else {
    console.log('MATCH:', f);
  }
});

if (allMatch) {
  console.log('ALL FILES HAVE 100% PERFECT PARITY!');
} else {
  process.exit(1);
}
