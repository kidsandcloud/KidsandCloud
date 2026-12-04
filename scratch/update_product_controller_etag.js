const fs = require('fs');
const path = require('path');

const controllerPath = path.resolve(__dirname, '../backend/src/main/java/com/ilampiraikitchens/ecommerce/controller/ProductController.java');
let content = fs.readFileSync(controllerPath, 'utf8');

// Update line 40
content = content.replace(
  'return getAllProducts(category, false, null);',
  'return getAllProducts(category, false, null, null);'
);

// Update @GetMapping method signature and body
const oldMethod = `    @GetMapping
    public List<Product> getAllProducts(@RequestParam(required = false) String category,
                                        @RequestParam(required = false, defaultValue = "false") boolean includeInactive,
                                        jakarta.servlet.http.HttpServletResponse response) {
        if (response != null) {
            response.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
            response.setHeader("Pragma", "no-cache");
            response.setHeader("Expires", "0");
        }
        boolean isFilter = (category != null && !category.equalsIgnoreCase("all") && !category.trim().isEmpty());`;

const newMethod = `    @GetMapping
    public List<Product> getAllProducts(@RequestParam(required = false) String category,
                                        @RequestParam(required = false, defaultValue = "false") boolean includeInactive,
                                        jakarta.servlet.http.HttpServletRequest request,
                                        jakarta.servlet.http.HttpServletResponse response) {
        boolean isFilter = (category != null && !category.equalsIgnoreCase("all") && !category.trim().isEmpty());

        long cacheTime = lastProductCacheTime;
        String etag = "\\"" + cacheTime + (includeInactive ? "-all" : "-act") + (isFilter ? "-" + category.hashCode() : "") + "\\"";

        if (response != null) {
            response.setHeader("ETag", etag);
            response.setHeader("Cache-Control", "no-cache, must-revalidate");
        }

        if (request != null && etag.equals(request.getHeader("If-None-Match")) && cachedAllProducts != null) {
            if (response != null) {
                response.setStatus(jakarta.servlet.http.HttpServletResponse.SC_NOT_MODIFIED);
            }
            return null;
        }`;

content = content.replace(oldMethod.replace(/\r\n/g, '\n'), newMethod.replace(/\r\n/g, '\n'));
// If file had CRLF
if (content.includes('\r\n')) {
  content = content.replace(/\n/g, '\r\n').replace(/\r\r\n/g, '\r\n');
}

fs.writeFileSync(controllerPath, content, 'utf8');
console.log('ProductController.java updated successfully with ETag & 304 Not Modified support');
