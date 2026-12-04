const fs = require('fs');
const path = require('path');

function updateMain(relPath) {
  const filePath = path.resolve(__dirname, relPath);
  if (!fs.existsSync(filePath)) {
    console.error('File not found:', filePath);
    return;
  }
  let code = fs.readFileSync(filePath, 'utf8');

  // 1. Warm start with getCachedProducts & Promise.allSettled
  const oldWarmStart = `  let cachedProds = JSON.parse(localStorage.getItem('ik_products') || '[]');
  let cachedCats = JSON.parse(localStorage.getItem('ik_categories') || '[]');
  let cachedSubs = JSON.parse(localStorage.getItem('ik_subcategories') || '[]');

  if (!cachedProds.length && typeof INITIAL_PRODUCTS !== 'undefined' && INITIAL_PRODUCTS.length) {
    cachedProds = INITIAL_PRODUCTS;
  }
  if (!cachedCats.length && typeof INITIAL_CATEGORIES !== 'undefined' && INITIAL_CATEGORIES.length) {
    cachedCats = INITIAL_CATEGORIES;
  }
  if (!cachedSubs.length && typeof INITIAL_SUBCATEGORIES !== 'undefined' && INITIAL_SUBCATEGORIES.length) {
    cachedSubs = INITIAL_SUBCATEGORIES;
  }

  if (cachedProds && cachedProds.length) {
    MainState.products = cachedProds;
    MainState.categories = cachedCats;
    MainState.subcategories = cachedSubs;
    renderHeaderNavCategories();
    renderHomeCategoryCards();
    renderFeaturedCombos();
    initializeRandomHeroProduct();
  }

  // 2. Parallel network revalidation (No waterfall!)
  const [prods, cats, subs] = await Promise.all([
    Api.getProducts(),
    Api.getCategories(),
    Api.getSubcategories()
  ]);

  MainState.products = prods;
  MainState.categories = cats;
  MainState.subcategories = subs;

  renderHeaderNavCategories();
  renderHomeCategoryCards();
  renderFeaturedCombos();
  initializeRandomHeroProduct();`;

  const newWarmStart = `  let cachedProds = [];
  if (typeof Api !== 'undefined' && typeof Api.getCachedProducts === 'function') {
    try {
      cachedProds = await Api.getCachedProducts();
    } catch (e) {}
  }
  if (!cachedProds || !cachedProds.length) {
    cachedProds = JSON.parse(localStorage.getItem('ik_products') || '[]');
  }
  let cachedCats = JSON.parse(localStorage.getItem('ik_categories') || '[]');
  let cachedSubs = JSON.parse(localStorage.getItem('ik_subcategories') || '[]');

  if (!cachedProds.length && typeof INITIAL_PRODUCTS !== 'undefined' && INITIAL_PRODUCTS.length) {
    cachedProds = INITIAL_PRODUCTS;
  }
  if (!cachedCats.length && typeof INITIAL_CATEGORIES !== 'undefined' && INITIAL_CATEGORIES.length) {
    cachedCats = INITIAL_CATEGORIES;
  }
  if (!cachedSubs.length && typeof INITIAL_SUBCATEGORIES !== 'undefined' && INITIAL_SUBCATEGORIES.length) {
    cachedSubs = INITIAL_SUBCATEGORIES;
  }

  if (cachedProds && cachedProds.length) {
    MainState.products = cachedProds;
    MainState.categories = cachedCats;
    MainState.subcategories = cachedSubs;
    renderHeaderNavCategories();
    renderHomeCategoryCards();
    renderFeaturedCombos();
    initializeRandomHeroProduct();
  }

  // 2. Parallel network revalidation (No waterfall!)
  const [prodsRes, catsRes, subsRes] = await Promise.allSettled([
    Api.getProducts(),
    Api.getCategories(),
    Api.getSubcategories()
  ]);

  const prods = prodsRes.status === 'fulfilled' ? prodsRes.value : [];
  const cats = catsRes.status === 'fulfilled' ? catsRes.value : [];
  const subs = subsRes.status === 'fulfilled' ? subsRes.value : [];

  if (prods && prods.length) MainState.products = prods;
  if (cats && cats.length) MainState.categories = cats;
  if (subs && subs.length) MainState.subcategories = subs;

  renderHeaderNavCategories();
  renderHomeCategoryCards();
  renderFeaturedCombos();
  initializeRandomHeroProduct();`;

  if (code.includes(oldWarmStart)) {
    code = code.replace(oldWarmStart, newWarmStart);
  }

  // 2. Hero product rotation gallery 404 fix
  const oldHeroGallery = `      let prodImg = randomProd.image || randomProd.imageUrl;
      if (!prodImg) {
        const n = (randomProd.name || '').toLowerCase();
        const c = (randomProd.category || randomProd.categoryName || '').toLowerCase();
        if (n.includes('chettinad') || n.includes('chicken') || n.includes('mutton')) prodImg = 'assets/images/gallery/chettinad_pepper_chicken.jpg';
        else if (n.includes('rasam')) prodImg = 'assets/images/gallery/authentic_rasam_pot.jpg';
        else if (n.includes('idli') || n.includes('gunpowder')) prodImg = 'assets/images/gallery/idli_milagai_podi.jpg';
        else if (n.includes('paruppu') || c.includes('podi')) prodImg = 'assets/images/gallery/paruppu_podi_ghee_rice.jpg';
        else prodImg = 'assets/images/placeholder-spice.svg';
      }`;

  const newHeroGallery = `      let prodImg = randomProd.image || randomProd.imageUrl;
      if (!prodImg) {
        prodImg = 'assets/images/placeholder-spice.svg';
      }`;

  if (code.includes(oldHeroGallery)) {
    code = code.replace(oldHeroGallery, newHeroGallery);
  }

  // 3. createProductCardHTML with lazy observer
  const oldCreateCard = `function createProductCardHTML(prod) {
  const variants = prod.sizes || prod.weights || [];
  const defaultVariant = variants[0] || {};
  const isWishlisted = MainState.wishlist.includes(prod.id);
  const prodImg = prod.image || prod.imageUrl;
  const mediaHtml = prodImg
    ? \`<img src="\${prodImg}" alt="\${prod.name}" class="product-card-img" loading="lazy" decoding="async" onerror="this.onerror=null; this.src='assets/images/placeholder-spice.svg';">\`
    : \`<div class="product-emoji-icon">\${prod.emoji || '🥘'}</div>\`;`;

  const newCreateCard = `function createProductCardHTML(prod, index = 0) {
  const variants = prod.sizes || prod.weights || [];
  const defaultVariant = variants[0] || {};
  const isWishlisted = MainState.wishlist.includes(prod.id);
  const prodImg = prod.image || prod.imageUrl;
  const isAboveFold = (typeof index === 'number' && index < 4);
  const skeletonSvg = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 300'%3E%3Crect width='100%25' height='100%25' fill='%23f8fafc'/%3E%3C/svg%3E";

  const mediaHtml = prodImg
    ? (isAboveFold
        ? \`<img src="\${prodImg}" alt="\${prod.name}" class="product-card-img" decoding="async" fetchpriority="high" onerror="this.onerror=null; this.src='assets/images/placeholder-spice.svg';">\`
        : \`<img src="\${skeletonSvg}" data-src="\${prodImg}" alt="\${prod.name}" class="product-card-img ik-lazy-img" decoding="async" loading="lazy" onerror="this.onerror=null; this.src='assets/images/placeholder-spice.svg';">\`)
    : \`<div class="product-emoji-icon">\${prod.emoji || '🥘'}</div>\`;`;

  if (code.includes(oldCreateCard)) {
    code = code.replace(oldCreateCard, newCreateCard);
  }

  // 4. renderFeaturedCombos
  const oldCombosRender = `  if (displayProducts.length > 0) {
    container.innerHTML = displayProducts.map(prod => createProductCardHTML(prod)).join('');
  }`;

  const newCombosRender = `  if (displayProducts.length > 0) {
    container.innerHTML = displayProducts.map((prod, idx) => createProductCardHTML(prod, idx)).join('');
    setupLazyImageObserver(container);
  }`;

  if (code.includes(oldCombosRender)) {
    code = code.replace(oldCombosRender, newCombosRender);
  }

  // 5. Add setupLazyImageObserver
  const lazyObserverCode = `
// High-Speed Progressive Image Loader using IntersectionObserver
function setupLazyImageObserver(container) {
  if (!container) return;
  const lazyImgs = container.querySelectorAll('img.ik-lazy-img');
  if (!lazyImgs.length) return;

  if (typeof IntersectionObserver !== 'undefined') {
    const observer = new IntersectionObserver((entries, obs) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const img = entry.target;
          if (img.dataset.src) {
            img.src = img.dataset.src;
            img.onload = () => img.classList.add('ik-lazy-loaded');
            delete img.dataset.src;
          }
          obs.unobserve(img);
        }
      });
    }, { rootMargin: '350px 0px 350px 0px' });

    lazyImgs.forEach(img => observer.observe(img));
  } else {
    lazyImgs.forEach(img => {
      if (img.dataset.src) {
        img.src = img.dataset.src;
        delete img.dataset.src;
      }
    });
  }
}
`;

  if (!code.includes('function setupLazyImageObserver')) {
    code += lazyObserverCode;
  }

  fs.writeFileSync(filePath, code, 'utf8');
  console.log('Successfully updated main:', relPath);
}

updateMain('../js/main.js');
updateMain('../frontend/js/main.js');
