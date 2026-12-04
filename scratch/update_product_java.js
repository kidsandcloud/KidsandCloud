const fs = require('fs');
const path = require('path');

// 1. Update Product.java
const productJavaPath = path.resolve(__dirname, '../backend/src/main/java/com/ilampiraikitchens/ecommerce/model/Product.java');
let productJava = fs.readFileSync(productJavaPath, 'utf8');

// Add import
if (!productJava.includes('com.fasterxml.jackson.annotation.JsonIgnore')) {
  productJava = productJava.replace(
    'import java.util.List;',
    'import com.fasterxml.jackson.annotation.JsonIgnore;\r\nimport java.util.List;'
  );
}

// Add @JsonIgnore to getImageUrl()
if (!productJava.includes('@JsonIgnore\r\n    public String getImageUrl()')) {
  productJava = productJava.replace(
    'public String getImageUrl() { return image; }',
    '@JsonIgnore\r\n    public String getImageUrl() { return image; }'
  );
}

fs.writeFileSync(productJavaPath, productJava, 'utf8');
console.log('Product.java updated successfully with @JsonIgnore on getImageUrl');
