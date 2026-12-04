const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const files = ["index.html", "catalog.html", "product.html", "cart.html", "checkout.html", "track-order.html"];

files.forEach(f => {
  const fp = path.join(root, f);
  if (!fs.existsSync(fp)) return;
  const content = fs.readFileSync(fp, "utf8");
  const regex = /<[^>]+(catalog|catlog|All Products|View All)[^>]*>([^<]*<\/[^>]+>)?/gi;
  let m;
  console.log("=== " + f + " ===");
  while ((m = regex.exec(content)) !== null) {
    console.log(m[0].slice(0, 150));
  }
});
