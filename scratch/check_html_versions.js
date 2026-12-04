const fs = require('fs');

['index.html', 'catalog.html', 'product.html', 'cart.html', 'checkout.html'].forEach(f => {
  const txt = fs.readFileSync('../' + f, 'utf8');
  const matches = txt.match(/src=["'][^"']*(cart-drawer|cart\.js|checkout\.js|main\.js|catalog\.js|product\.js)[^"']*["']/g);
  console.log(f, matches);
});
