const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const files = [
  path.join(rootDir, 'js', 'catalog.js'),
  path.join(rootDir, 'frontend', 'js', 'catalog.js')
];

files.forEach(filePath => {
  let content = fs.readFileSync(filePath, 'utf8');

  if (!content.includes('_catalogRenderSeq')) {
    content = content.replace(
      'function renderProductsGrid(',
      'let _catalogRenderSeq = 0;\nfunction renderProductsGrid('
    );
  }

  const oldTarget = "grid.innerHTML = filtered.map((prod, idx) => createProductCardHTML(prod, idx)).join('');\r\n  setupLazyImageObserver(grid);";
  const oldTargetLF = "grid.innerHTML = filtered.map((prod, idx) => createProductCardHTML(prod, idx)).join('');\n  setupLazyImageObserver(grid);";

  const replacement = `const currentSeq = ++_catalogRenderSeq;
  if (filtered.length <= 8) {
    grid.innerHTML = filtered.map((prod, idx) => createProductCardHTML(prod, idx)).join('');
    setupLazyImageObserver(grid);
  } else {
    const initialBatch = filtered.slice(0, 8);
    const remainingBatch = filtered.slice(8);
    grid.innerHTML = initialBatch.map((prod, idx) => createProductCardHTML(prod, idx)).join('');
    setupLazyImageObserver(grid);

    requestAnimationFrame(() => {
      if (currentSeq !== _catalogRenderSeq) return;
      const remainingHtml = remainingBatch.map((prod, idx) => createProductCardHTML(prod, idx + 8)).join('');
      grid.insertAdjacentHTML('beforeend', remainingHtml);
      setupLazyImageObserver(grid);
    });
  }`;

  if (content.includes(oldTarget)) {
    content = content.replace(oldTarget, replacement);
    fs.writeFileSync(filePath, content, 'utf8');
    console.log('Successfully updated CRLF:', filePath);
  } else if (content.includes(oldTargetLF)) {
    content = content.replace(oldTargetLF, replacement);
    fs.writeFileSync(filePath, content, 'utf8');
    console.log('Successfully updated LF:', filePath);
  } else {
    console.log('Could not find oldTarget in:', filePath);
  }
});
