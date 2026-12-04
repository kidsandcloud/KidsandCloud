const fs = require('fs');
const path = require('path');

function updateCss(relPath) {
  const filePath = path.resolve(__dirname, relPath);
  if (!fs.existsSync(filePath)) {
    console.error('File not found:', filePath);
    return;
  }
  let css = fs.readFileSync(filePath, 'utf8');

  const cssToAdd = `
.product-card-img.ik-lazy-img {
  opacity: 0.88;
  transition: opacity 0.25s ease-in, transform 0.35s ease;
}
.product-card-img.ik-lazy-loaded {
  opacity: 1;
}
`;

  if (!css.includes('.product-card-img.ik-lazy-img')) {
    css += cssToAdd;
    fs.writeFileSync(filePath, css, 'utf8');
    console.log('Successfully updated CSS:', relPath);
  } else {
    console.log('CSS already contains rule:', relPath);
  }
}

updateCss('../css/style.css');
updateCss('../frontend/css/style.css');
