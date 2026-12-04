const fs = require('fs');
const path = require('path');

const rootDir = 'c:\\Users\\jawak\\.gemini\\antigravity-ide\\scratch\\ilampirai-kitchens';
fs.readdirSync(rootDir).forEach(file => {
  if (file.endsWith('.html')) {
    const content = fs.readFileSync(path.join(rootDir, file), 'utf8');
    const regex = /<[^>]+(catalog|catlog)[^>]*>([^<]*)/gi;
    let match;
    while ((match = regex.exec(content)) !== null) {
      if (!match[0].includes('meta') && !match[0].includes('script') && !match[0].includes('link rel')) {
        console.log(`${file}: Tag: ${match[0].slice(0, 100)} | Text: ${match[2]}`);
      }
    }
  }
});
