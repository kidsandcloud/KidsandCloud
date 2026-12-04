async function main() {
  const res = await fetch('https://ilampiraikitchens.shop/catalog.html');
  console.log('Status:', res.status);
  const html = await res.text();
  console.log('HTML length:', html.length);
  
  // Check script tags
  const scripts = html.match(/<script[^>]*src=["']([^"']+)["'][^>]*>/gi);
  console.log('Scripts:', scripts);
}
main().catch(console.error);
