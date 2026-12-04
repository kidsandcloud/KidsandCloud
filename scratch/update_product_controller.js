const fs = require('fs');
const path = require('path');

const targetFile = path.resolve(__dirname, '../backend/src/main/java/com/ilampiraikitchens/ecommerce/controller/ProductController.java');
let content = fs.readFileSync(targetFile, 'utf8');
const isCrlf = content.includes('\r\n');
content = content.replace(/\r\n/g, '\n');

const helperCode = `    private String convertBase64ToStaticFile(String productId, String productName, String imageStr) {
        if (imageStr == null || !imageStr.startsWith("data:image/")) {
            return imageStr;
        }
        try {
            int commaIdx = imageStr.indexOf(",");
            if (commaIdx == -1) return imageStr;
            String meta = imageStr.substring(0, commaIdx);
            String base64Data = imageStr.substring(commaIdx + 1);

            String ext = ".jpg";
            if (meta.contains("png")) ext = ".png";
            else if (meta.contains("webp")) ext = ".webp";
            else if (meta.contains("svg")) ext = ".svg";

            String slug = (productName != null && !productName.trim().isEmpty())
                    ? productName.trim().toLowerCase().replaceAll("[^a-z0-9]+", "-").replaceAll("^-|-$", "")
                    : productId;
            String filename = slug + ext;

            byte[] decoded = java.util.Base64.getDecoder().decode(base64Data);

            String userDir = System.getProperty("user.dir");
            java.nio.file.Path[] targetDirs = new java.nio.file.Path[] {
                java.nio.file.Paths.get(userDir, "..", "assets", "images", "products"),
                java.nio.file.Paths.get(userDir, "..", "frontend", "assets", "images", "products"),
                java.nio.file.Paths.get(userDir, "assets", "images", "products"),
                java.nio.file.Paths.get("/var/www/ilampirai-kitchens/assets/images/products"),
                java.nio.file.Paths.get("/var/www/ilampirai-kitchens/frontend/assets/images/products")
            };

            for (java.nio.file.Path dir : targetDirs) {
                try {
                    if (java.nio.file.Files.exists(dir.getParent())) {
                        if (!java.nio.file.Files.exists(dir)) {
                            java.nio.file.Files.createDirectories(dir);
                        }
                        java.nio.file.Files.write(dir.resolve(filename), decoded);
                    }
                } catch (Exception ignored) {}
            }

            return "assets/images/products/" + filename;
        } catch (Exception e) {
            log.warn("[ProductController] Error converting base64 to static file: {}", e.getMessage());
            return imageStr;
        }
    }

    private void optimizeProductImage(Product p) {
        if (p == null) return;
        String img = p.getImage();
        if (img != null && img.startsWith("data:image/")) {
            String optimizedPath = convertBase64ToStaticFile(p.getId(), p.getName(), img);
            if (optimizedPath != null && !optimizedPath.startsWith("data:image/")) {
                p.setImage(optimizedPath);
                p.setImageUrl(optimizedPath);
                try {
                    productRepository.save(p);
                } catch (Exception e) {
                    log.debug("[ProductController] Could not persist optimized image for {}: {}", p.getId(), e.getMessage());
                }
            }
        }
    }

    public ProductController(ProductRepository productRepository) {`;

content = content.replace('    public ProductController(ProductRepository productRepository) {', helperCode);

// Add optimizeProductImage call to background refresh and initial load
content = content.replace('for (Product p : list) {\n                                fallbackProducts.put(p.getId(), p);\n                            }',
  'for (Product p : list) {\n                                optimizeProductImage(p);\n                                fallbackProducts.put(p.getId(), p);\n                            }');

content = content.replace('for (Product p : list) {\n                        fallbackProducts.put(p.getId(), p);\n                    }',
  'for (Product p : list) {\n                        optimizeProductImage(p);\n                        fallbackProducts.put(p.getId(), p);\n                    }');

// Add optimizeProductImage call to createOrUpdateProduct
content = content.replace('public Product createOrUpdateProduct(@RequestBody Product product) {\n        if (product.getId() == null',
  'public Product createOrUpdateProduct(@RequestBody Product product) {\n        optimizeProductImage(product);\n        if (product.getId() == null');

const finalContent = isCrlf ? content.replace(/\n/g, '\r\n') : content;
fs.writeFileSync(targetFile, finalContent, 'utf8');
console.log('Successfully updated ProductController.java');
