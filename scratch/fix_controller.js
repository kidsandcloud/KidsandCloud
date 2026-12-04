const fs = require('fs');
const path = require('path');

const controllerPath = path.resolve(__dirname, '../backend/src/main/java/com/ilampiraikitchens/ecommerce/controller/ProductController.java');
let content = fs.readFileSync(controllerPath, 'utf8');

const target = `    public List<Product> getAllProducts(String category) {
        return getAllProducts(category, false, null, null);
    }

    @GetMapping
    public List<Product> getAllProducts(@RequestParam(required = false) String category,
                                        @RequestParam(required = false, defaultValue = "false") boolean includeInactive,
                                        jakarta.servlet.http.HttpServletResponse response) {
        if (response != null) {
            response.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
            response.setHeader("Pragma", "no-cache");
            response.setHeader("Expires", "0");
        }
        boolean isFilter = (category != null && !category.equalsIgnoreCase("all") && !category.trim().isEmpty());`;

const replacement = `    public List<Product> getAllProducts(String category) {
        return getAllProducts(category, false, null, null);
    }

    @GetMapping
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

content = content.replace(/\r\n/g, '\n').replace(target.replace(/\r\n/g, '\n'), replacement.replace(/\r\n/g, '\n')).replace(/\n/g, '\r\n');
fs.writeFileSync(controllerPath, content, 'utf8');
console.log('ProductController.java successfully updated!');
