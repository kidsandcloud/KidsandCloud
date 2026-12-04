const fs = require('fs');
const path = require('path');

const dirs = [
  path.resolve(__dirname, '..'),
  path.resolve(__dirname, '../frontend')
];

const metaTags = `  <meta http-equiv="Cache-Control" content="no-cache, no-store, must-revalidate">\n  <meta http-equiv="Pragma" content="no-cache">\n  <meta http-equiv="Expires" content="0">\n`;

dirs.forEach(dir => {
  fs.readdirSync(dir).filter(f => f.endsWith('.html')).forEach(file => {
    const filePath = path.join(dir, file);
    let html = fs.readFileSync(filePath, 'utf8');

    // 1. Add cache control meta tags if not present
    if (!html.includes('http-equiv="Cache-Control"')) {
      html = html.replace(/<head>/i, `<head>\n${metaTags}`);
    }

    // 2. Bump version parameters on scripts and styles
    html = html.replace(/(src|href)=["']([^"']*\.(?:js|css))(?:\?v=[^"']*)?["']/gi, (match, attr, url) => {
      // Don't touch external URLs (Google fonts, Facebook pixel, etc.)
      if (url.startsWith('http') && !url.includes('ilampiraikitchens.shop')) return match;
      return `${attr}="${url}?v=1105"`;
    });

    // 3. Ensure navCartBtn onclick has fallback to /cart.html
    html = html.replace(/(id=["']navCartBtn["'][^>]*onclick=["'])[^"']*["']/gi, `$1if(window.openCartDrawer){window.openCartDrawer(event);return false;}else{window.location.href='/cart.html';return false;}"`);

    // 4. Ensure mobile nav cart has fallback to /cart.html
    html = html.replace(/(class=["'][^"']*mobile-nav-item[^"']*["'][^>]*href=["'](?:\/)?cart\.html["'][^>]*onclick=["'])[^"']*["']/gi, `$1if(window.openCartDrawer){window.openCartDrawer(event);return false;}else{window.location.href='/cart.html';return false;}"`);
    html = html.replace(/(href=["'](?:\/)?cart\.html["'][^>]*class=["'][^"']*mobile-nav-item[^"']*["'][^>]*onclick=["'])[^"']*["']/gi, `$1if(window.openCartDrawer){window.openCartDrawer(event);return false;}else{window.location.href='/cart.html';return false;}"`);

    fs.writeFileSync(filePath, html, 'utf8');
    console.log('Processed:', file, 'in', path.basename(dir));
  });
});
