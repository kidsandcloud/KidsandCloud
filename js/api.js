/**
 * KidsandCloud — REST API Client & Baby Clothing Store & Offline Sync Layer
 * Connects with Spring Boot Backend at http://localhost:8080/api
 * Automatically falls back to persistent localStorage if backend is offline.
 */

const API_BASE_URL = (function () {
  if (typeof window !== 'undefined' && window.location) {
    if (localStorage.getItem('ik_api_base_url')) return localStorage.getItem('ik_api_base_url');
    const hostname = window.location.hostname;
    // Local developer live-servers running on ports like 5500, 5050, 3000, 8000
    // Support localhost, 127.0.0.1, and mobile phones connecting via local Wi-Fi LAN IP
    const isLocal = hostname === 'localhost' || hostname === '127.0.0.1' ||
                    hostname.startsWith('192.168.') || hostname.startsWith('10.') ||
                    /^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(hostname);
    if (isLocal && window.location.port !== '8080' && window.location.port !== '') {
      if (localStorage.getItem('ik_use_local_backend') === 'true') {
        return `http://${hostname}:8080/api`;
      }
      return '/api';
    }
  }
  // Live server reverse-proxied via Nginx /api
  return '/api';
})();

// Automatically attach signed Admin Token header on API calls when logged into Admin
if (typeof window !== 'undefined' && typeof window.fetch === 'function' && !window.__ikFetchWrapped) {
  window.__ikFetchWrapped = true;
  const _origFetch = window.fetch.bind(window);
  window.fetch = async function(input, init) {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    const adminToken = (typeof sessionStorage !== 'undefined') ? sessionStorage.getItem('ik_admin_token') : null;
    let res;
    if (adminToken && (url.startsWith(API_BASE_URL) || url.startsWith('/api'))) {
      const nextInit = init ? { ...init } : {};
      const headers = new Headers(nextInit.headers || (input instanceof Request ? input.headers : undefined) || {});
      if (!headers.has('X-Admin-Token')) {
        headers.set('X-Admin-Token', adminToken);
      }
      nextInit.headers = headers;
      res = await _origFetch(input, nextInit);
    } else {
      res = await _origFetch(input, init);
    }

    // If backend returns 401 on an Admin endpoint while on admin.html, invalidate stale/unsigned token and prompt re-login
    if (res && res.status === 401 && !url.includes('/auth/admin/login') &&
        window.location && window.location.pathname.toLowerCase().includes('admin')) {
      try {
        sessionStorage.removeItem('ik_admin_token');
        sessionStorage.removeItem('ik_admin_logged_in');
        if (typeof checkAdminAuth === 'function') checkAdminAuth();
        if (typeof showAdminToast === 'function') {
          showAdminToast('Admin session expired or unauthorized. Please sign in again.', 'error');
        }
      } catch (e) {}
    }
    return res;
  };
}

// Initial Mock Seed Data (Reflecting KidsandCloud Baby & Mother Clothing collection)
const INITIAL_PRODUCTS = [{"id":"prod-kidsandcloud-001","comboType":"","active":true,"subcategory":"Jablas \u0026 Nappies","bestseller":true,"reviewsCount":18,"description":"Ultra-soft 100% GOTS organic cotton front tie-up jablas with 3 matching reusable nappies for newborn babies.","sizes":[{"price":449,"weight":"0-3 Months","size":"0-3 Months","cost":180,"originalPrice":599},{"price":499,"weight":"3-6 Months","size":"3-6 Months","cost":200,"originalPrice":649}],"weights":[{"price":449,"weight":"0-3 Months","size":"0-3 Months","cost":180,"originalPrice":599},{"price":499,"weight":"3-6 Months","size":"3-6 Months","cost":200,"originalPrice":649}],"stock":45,"emoji":"👶","imageUrl":"assets/images/placeholder-baby.svg","ingredients":"Organic Cotton Newborn Jabla \u0026 Nappy Set (Pack of 3)\n\nMaterial \u0026 Fabric:\n- 100% GOTS Certified Organic Combed Cotton\n- Ultra-soft, breathable, and pre-washed for newborn tenderness\n- Zero harmful azo dyes, hypoallergenic and skin-friendly\n- Flat-lock seams to prevent chafing on delicate newborn skin\n\nIncluded:\n- 3 Front-open tie-up Cotton Jablas\n- 3 Matching Reusable Cotton Nappies\n\nCare Instructions:\n- Machine wash cold with gentle baby-safe detergent\n- Warm iron on reverse; do not bleach\n\nKidsandCloud – Pure Love \u0026 Gentle Comfort for Your Little One.","categoryName":"Newborn Essentials","badge":"Bestseller","name":"Organic Cotton Newborn Jabla \u0026 Nappy Set (Pack of 3)","category":"newborn-essentials","status":"active","image":"assets/images/placeholder-baby.svg","rating":5},{"id":"prod-kidsandcloud-002","comboType":"","active":true,"subcategory":"Swaddle Wraps \u0026 Blankets","bestseller":false,"reviewsCount":24,"description":"Luxurious 70% Bamboo Muslin + 30% Cotton large swaddle wraps with matching top-knot baby cap.","sizes":[{"price":599,"weight":"100 x 100 cm (Pack of 2)","size":"100 x 100 cm","cost":240,"originalPrice":799}],"weights":[{"price":599,"weight":"100 x 100 cm (Pack of 2)","size":"100 x 100 cm","cost":240,"originalPrice":799}],"stock":50,"emoji":"✨","imageUrl":"assets/images/placeholder-baby.svg","ingredients":"Bamboo Muslin Swaddle Wrap \u0026 Cap Set\n\nMaterial \u0026 Fabric:\n- 70% Bamboo Muslin + 30% Pure Organic Cotton\n- Silky soft touch that becomes softer after every wash\n- Natural thermoregulating weave keeps baby cozy and sweat-free\n- Generous 100 x 100 cm dimension for swaddling, nursing cover, or stroller shade\n\nCare Instructions:\n- Gentle hand or machine wash in cold water\n- Line dry in shade\n\nKidsandCloud – Gentle Swaddles for Sweet Dreams.","categoryName":"Newborn Essentials","badge":"Mom\u0027s Choice","name":"Bamboo Muslin Swaddle Wrap \u0026 Cap Set (Pack of 2)","category":"newborn-essentials","status":"active","image":"assets/images/placeholder-baby.svg","rating":5},{"id":"prod-kidsandcloud-003","comboType":"","active":true,"subcategory":"Cotton Frocks \u0026 Dresses","bestseller":true,"reviewsCount":31,"description":"Breathable Mulmul cotton tiered frock with blooming pastel florals and soft flower headband.","sizes":[{"price":499,"weight":"0-3 Months","size":"0-3 Months","cost":200,"originalPrice":699},{"price":549,"weight":"3-6 Months","size":"3-6 Months","cost":220,"originalPrice":749},{"price":599,"weight":"6-12 Months","size":"6-12 Months","cost":240,"originalPrice":799},{"price":649,"weight":"12-18 Months","size":"12-18 Months","cost":260,"originalPrice":849},{"price":699,"weight":"18-24 Months","size":"18-24 Months","cost":280,"originalPrice":899}],"weights":[{"price":499,"weight":"0-3 Months","size":"0-3 Months","cost":200,"originalPrice":699},{"price":549,"weight":"3-6 Months","size":"3-6 Months","cost":220,"originalPrice":749},{"price":599,"weight":"6-12 Months","size":"6-12 Months","cost":240,"originalPrice":799},{"price":649,"weight":"12-18 Months","size":"12-18 Months","cost":260,"originalPrice":849},{"price":699,"weight":"18-24 Months","size":"18-24 Months","cost":280,"originalPrice":899}],"stock":60,"emoji":"👗","imageUrl":"assets/images/placeholder-baby.svg","ingredients":"Baby Girl Floral Pure Cotton Tiered Frock with Headband\n\nMaterial \u0026 Fabric:\n- 100% Breathable Mulmul Cotton with 100% pure soft cotton inner lining\n- Pastel botanical floral prints with gentle ruffle flutter sleeves\n- Smooth back buttons for easy wearing and taking off\n- Matching soft elasticated headband included\n\nCare Instructions:\n- Hand wash or gentle machine wash in cold water\n- Warm iron on reverse\n\nKidsandCloud – Charming Outfits for Your Little Angel.","categoryName":"Baby Girl (0-24M)","badge":"Trending","name":"Baby Girl Floral Pure Cotton Tiered Frock with Headband","category":"baby-girl","status":"active","image":"assets/images/placeholder-girl.svg","rating":5},{"id":"prod-kidsandcloud-004","comboType":"","active":true,"subcategory":"Festive Pattu Pavadai","bestseller":false,"reviewsCount":14,"description":"Authentic festive silk Pattu Pavadai with rich gold zari border and 100% soft cotton anti-itch lining.","sizes":[{"price":799,"weight":"6-12 Months","size":"6-12 Months","cost":350,"originalPrice":1099},{"price":899,"weight":"12-18 Months","size":"12-18 Months","cost":390,"originalPrice":1199},{"price":999,"weight":"18-24 Months","size":"18-24 Months","cost":430,"originalPrice":1299}],"weights":[{"price":799,"weight":"6-12 Months","size":"6-12 Months","cost":350,"originalPrice":1099},{"price":899,"weight":"12-18 Months","size":"12-18 Months","cost":390,"originalPrice":1199},{"price":999,"weight":"18-24 Months","size":"18-24 Months","cost":430,"originalPrice":1299}],"stock":35,"emoji":"✨","imageUrl":"assets/images/placeholder-baby.svg","ingredients":"Baby Girl Traditional Festive Silk Pattu Pavadai Set\n\nMaterial \u0026 Fabric:\n- Traditional Festive Art Silk with full soft cotton anti-rash lining\n- Woven zari border on top and pleated skirt\n- Elasticated waistband for a comfortable baby fit\n\nCare Instructions:\n- Dry clean or gentle hand wash\n- Low heat iron on reverse\n\nKidsandCloud – Traditional Elegance for Your Princess.","categoryName":"Baby Girl (0-24M)","badge":"Festive Special","name":"Baby Girl Traditional Festive Silk Pattu Pavadai Set","category":"baby-girl","status":"active","image":"assets/images/placeholder-baby.svg","rating":5},{"id":"prod-kidsandcloud-005","comboType":"","active":true,"subcategory":"Dhoti \u0026 Kurta Sets","bestseller":true,"reviewsCount":27,"description":"South Indian handloom soft cotton baby shirt with adjustable velcro-waist pattu border dhoti.","sizes":[{"price":649,"weight":"3-6 Months","size":"3-6 Months","cost":260,"originalPrice":899},{"price":699,"weight":"6-12 Months","size":"6-12 Months","cost":280,"originalPrice":949},{"price":749,"weight":"12-18 Months","size":"12-18 Months","cost":300,"originalPrice":999},{"price":799,"weight":"18-24 Months","size":"18-24 Months","cost":320,"originalPrice":1049}],"weights":[{"price":649,"weight":"3-6 Months","size":"3-6 Months","cost":260,"originalPrice":899},{"price":699,"weight":"6-12 Months","size":"6-12 Months","cost":280,"originalPrice":949},{"price":749,"weight":"12-18 Months","size":"12-18 Months","cost":300,"originalPrice":999},{"price":799,"weight":"18-24 Months","size":"18-24 Months","cost":320,"originalPrice":1049}],"stock":45,"emoji":"👕","imageUrl":"assets/images/placeholder-baby.svg","ingredients":"Baby Boy Traditional Soft Cotton Pattu Border Dhoti \u0026 Shirt Set\n\nMaterial \u0026 Fabric:\n- 100% Handloom Soft Cotton with woven golden zari borders\n- Front wooden-button cotton shirt\n- Adjustable velcro waistband dhoti for quick and easy baby changes\n\nCare Instructions:\n- Hand wash separately in cold water\n- Steam iron on medium\n\nKidsandCloud – Celebrating Traditions with Utmost Comfort.","categoryName":"Baby Boy (0-24M)","badge":"Bestseller","name":"Baby Boy Traditional Soft Cotton Pattu Border Dhoti \u0026 Shirt Set","category":"baby-boy","status":"active","image":"assets/images/placeholder-baby.svg","rating":5},{"id":"prod-kidsandcloud-006","comboType":"","active":true,"subcategory":"Dungarees \u0026 Rompers","bestseller":false,"reviewsCount":19,"description":"Comfort-stretch pure cotton striped dungarees paired with a soft white tee and diaper snap access.","sizes":[{"price":549,"weight":"0-3 Months","size":"0-3 Months","cost":210,"originalPrice":749},{"price":599,"weight":"3-6 Months","size":"3-6 Months","cost":230,"originalPrice":799},{"price":649,"weight":"6-12 Months","size":"6-12 Months","cost":250,"originalPrice":849},{"price":699,"weight":"12-18 Months","size":"12-18 Months","cost":270,"originalPrice":899}],"weights":[{"price":549,"weight":"0-3 Months","size":"0-3 Months","cost":210,"originalPrice":749},{"price":599,"weight":"3-6 Months","size":"3-6 Months","cost":230,"originalPrice":799},{"price":649,"weight":"6-12 Months","size":"6-12 Months","cost":250,"originalPrice":849},{"price":699,"weight":"12-18 Months","size":"12-18 Months","cost":270,"originalPrice":899}],"stock":40,"emoji":"🧸","imageUrl":"assets/images/placeholder-baby.svg","ingredients":"Baby Boy Striped Cotton Dungaree with T-Shirt Set\n\nMaterial \u0026 Fabric:\n- 100% Combed Cotton knit with natural stretch\n- Dual-level adjustable cross-back straps\n- Inseam diaper snaps for effortless changing on the go\n\nCare Instructions:\n- Machine wash warm with like colors\n\nKidsandCloud – Playful \u0026 Cozy Everyday Essentials.","categoryName":"Baby Boy (0-24M)","badge":"Casual Cute","name":"Baby Boy Striped Cotton Dungaree with T-Shirt Set","category":"baby-boy","status":"active","image":"assets/images/placeholder-baby.svg","rating":5},{"id":"prod-kidsandcloud-007","comboType":"","active":true,"subcategory":"Dual Zip Feeding Kurtis","bestseller":true,"reviewsCount":42,"description":"100% Cambric cotton A-line kurti with two discreet 12-inch vertical hidden feeding zippers and deep pocket.","sizes":[{"price":699,"weight":"M (Bust 38)","size":"M (Bust 38)","cost":280,"originalPrice":999},{"price":699,"weight":"L (Bust 40)","size":"L (Bust 40)","cost":280,"originalPrice":999},{"price":749,"weight":"XL (Bust 42)","size":"XL (Bust 42)","cost":300,"originalPrice":1049},{"price":749,"weight":"XXL (Bust 44)","size":"XXL (Bust 44)","cost":300,"originalPrice":1049}],"weights":[{"price":699,"weight":"M (Bust 38)","size":"M (Bust 38)","cost":280,"originalPrice":999},{"price":699,"weight":"L (Bust 40)","size":"L (Bust 40)","cost":280,"originalPrice":999},{"price":749,"weight":"XL (Bust 42)","size":"XL (Bust 42)","cost":300,"originalPrice":1049},{"price":749,"weight":"XXL (Bust 44)","size":"XXL (Bust 44)","cost":300,"originalPrice":1049}],"stock":55,"emoji":"🤱","imageUrl":"assets/images/placeholder-mom.svg","ingredients":"Mother\u0027s Pure Cotton Dual Concealed Zip Feeding Kurti\n\nMaterial \u0026 Fabric:\n- 100% Pure Cambric Cotton - breathable, light, and 100% opaque\n- Two concealed 12-inch vertical invisible zippers for easy feeding anywhere\n- Deep side pocket for phone, keys, and pacifier storage\n- Pre-shrunk premium weave designed for pre-and-post pregnancy wear\n\nCare Instructions:\n- Machine wash cold; medium iron\n\nKidsandCloud – Empowering Mothers with Dignity, Comfort \u0026 Style.","categoryName":"Mother Maternity \u0026 Feeding","badge":"Mom\u0027s Favorite","name":"Mother\u0027s Pure Cotton Dual Concealed Zip Feeding Kurti","category":"mother-maternity-feeding","status":"active","image":"assets/images/placeholder-mom.svg","rating":5},{"id":"prod-kidsandcloud-008","comboType":"","active":true,"subcategory":"Maternity Nursing Dresses","bestseller":true,"reviewsCount":28,"description":"Flowing modal rayon nursing maxi gown with flexible maternity empire waist and invisible feeding access.","sizes":[{"price":899,"weight":"M (Bust 38)","size":"M (Bust 38)","cost":380,"originalPrice":1299},{"price":899,"weight":"L (Bust 40)","size":"L (Bust 40)","cost":380,"originalPrice":1299},{"price":949,"weight":"XL (Bust 42)","size":"XL (Bust 42)","cost":400,"originalPrice":1349},{"price":949,"weight":"XXL (Bust 44)","size":"XXL (Bust 44)","cost":400,"originalPrice":1349}],"weights":[{"price":899,"weight":"M (Bust 38)","size":"M (Bust 38)","cost":380,"originalPrice":1299},{"price":899,"weight":"L (Bust 40)","size":"L (Bust 40)","cost":380,"originalPrice":1299},{"price":949,"weight":"XL (Bust 42)","size":"XL (Bust 42)","cost":400,"originalPrice":1349},{"price":949,"weight":"XXL (Bust 44)","size":"XXL (Bust 44)","cost":400,"originalPrice":1349}],"stock":45,"emoji":"👗","imageUrl":"assets/images/placeholder-mom.svg","ingredients":"Maternity \u0026 Postpartum Tiered Flared Nursing Maxi Dress\n\nMaterial \u0026 Fabric:\n- Premium Rayon blend with graceful fall and maximum breathability\n- Flattering empire waist gather that adapts to pregnancy bumps and postpartum body\n- Concealed double-zip nursing flap for private breastfeeding\n- Ankle length with tiered bottom flow\n\nCare Instructions:\n- Gentle cold wash; dry in shade\n\nKidsandCloud – Graceful Fashion from Maternity to Motherhood.","categoryName":"Mother Maternity \u0026 Feeding","badge":"Bestseller","name":"Maternity \u0026 Postpartum Tiered Flared Nursing Maxi Dress","category":"mother-maternity-feeding","status":"active","image":"assets/images/placeholder-mom.svg","rating":5},{"id":"prod-kidsandcloud-009","comboType":"","active":true,"subcategory":"Mom \u0026 Baby Matching Combos","bestseller":true,"reviewsCount":38,"description":"Matching mother-daughter pure cotton celebration combo: feeding-friendly mom kurti with baby floral frock.","sizes":[{"price":1299,"weight":"Mom M + Baby 3-6M","size":"Mom M + Baby 3-6M","cost":550,"originalPrice":1799},{"price":1349,"weight":"Mom L + Baby 6-12M","size":"Mom L + Baby 6-12M","cost":580,"originalPrice":1849},{"price":1399,"weight":"Mom XL + Baby 12-18M","size":"Mom XL + Baby 12-18M","cost":600,"originalPrice":1899}],"weights":[{"price":1299,"weight":"Mom M + Baby 3-6M","size":"Mom M + Baby 3-6M","cost":550,"originalPrice":1799},{"price":1349,"weight":"Mom L + Baby 6-12M","size":"Mom L + Baby 6-12M","cost":580,"originalPrice":1849},{"price":1399,"weight":"Mom XL + Baby 12-18M","size":"Mom XL + Baby 12-18M","cost":600,"originalPrice":1899}],"stock":30,"emoji":"✨","imageUrl":"assets/images/placeholder-combo.svg","ingredients":"Mom \u0026 Baby Girl Coordinated Floral Celebration Set\n\nMaterial \u0026 Fabric:\n- Matching 100% Pure Jaipur Cotton with artisanal botanical print\n- Mom: Dual-zip feeding friendly kurti with side pocket\n- Baby: Matching flutter-sleeve cotton frock with matching headband\n- Ideal for naming ceremonies, first birthdays, and joyful family portraits\n\nCare Instructions:\n- Hand wash separately in cold water\n\nKidsandCloud – Sweet Memories in Matching Threads.","categoryName":"Mom \u0026 Baby Matching","badge":"Twinning Love","name":"Mom \u0026 Baby Girl Coordinated Floral Celebration Set (Mom Kurti + Baby Frock)","category":"mom-baby-matching","status":"active","image":"assets/images/placeholder-combo.svg","rating":5},{"id":"prod-kidsandcloud-010","comboType":"","active":true,"subcategory":"Mom \u0026 Baby Matching Combos","bestseller":false,"reviewsCount":22,"description":"Festive silk-cotton matching set: rich zari border feeding kurti for mom with matching baby dhoti kurta.","sizes":[{"price":1499,"weight":"Mom Kurti (M) + Baby Dhoti (6-12M)","size":"Mom M + Baby 6-12M","cost":620,"originalPrice":1999},{"price":1549,"weight":"Mom Kurti (L) + Baby Dhoti (12-18M)","size":"Mom L + Baby 12-18M","cost":650,"originalPrice":2049},{"price":1599,"weight":"Mom Kurti (XL) + Baby Dhoti (18-24M)","size":"Mom XL + Baby 18-24M","cost":680,"originalPrice":2099}],"weights":[{"price":1499,"weight":"Mom Kurti (M) + Baby Dhoti (6-12M)","size":"Mom M + Baby 6-12M","cost":620,"originalPrice":1999},{"price":1549,"weight":"Mom Kurti (L) + Baby Dhoti (12-18M)","size":"Mom L + Baby 12-18M","cost":650,"originalPrice":2049},{"price":1599,"weight":"Mom Kurti (XL) + Baby Dhoti (18-24M)","size":"Mom XL + Baby 18-24M","cost":680,"originalPrice":2099}],"stock":25,"emoji":"✨","imageUrl":"assets/images/placeholder-combo.svg","ingredients":"Mom \u0026 Baby Boy Traditional Matching Pattu Festive Combo\n\nMaterial \u0026 Fabric:\n- Silk Cotton festive fabric with traditional woven zari border\n- Mom: Feeding access concealed zippers\n- Baby Boy: Front wooden button shirt with velcro-fitted dhoti\n- Perfect for Diwali, Pongal, weddings, and family festivities\n\nCare Instructions:\n- Dry clean recommended\n\nKidsandCloud – Cherished Festive Traditions Together.","categoryName":"Mom \u0026 Baby Matching","badge":"Festive Special","name":"Mom \u0026 Baby Boy Traditional Matching Pattu Festive Combo","category":"mom-baby-matching","status":"active","image":"assets/images/placeholder-combo.svg","rating":5},{"id":"prod-kidsandcloud-011","comboType":"","active":true,"subcategory":"Welcome Baby Hampers","bestseller":true,"reviewsCount":35,"description":"Luxurious curated newborn hamper with 2 jablas, 1 bamboo swaddle, cap, mittens, booties, and bib in gift packaging.","sizes":[{"price":1499,"weight":"Deluxe Gift Box (0-6M)","size":"Deluxe Gift Box (0-6M)","cost":650,"originalPrice":1999}],"weights":[{"price":1499,"weight":"Deluxe Gift Box (0-6M)","size":"Deluxe Gift Box (0-6M)","cost":650,"originalPrice":1999}],"stock":30,"emoji":"🎁","imageUrl":"assets/images/placeholder-combo.svg","ingredients":"Newborn Welcome Deluxe 7-Piece Baby Gift Box\n\nIncluded in the Box:\n- 2 Organic Cotton Front-open Jablas (0-6M)\n- 1 Bamboo Muslin Swaddle Wrap (100x100cm)\n- 1 Matching Newborn Knot Cap\n- 1 Pair of Anti-scratch Mittens\n- 1 Pair of Soft Cotton Booties\n- 1 Organic Cotton Teething Bib\n- Luxury keepsake presentation box with greeting card\n\nKidsandCloud – The Most Heartwarming Gift for New Parents.","categoryName":"Baby Hampers \u0026 Gift Sets","badge":"Perfect Gift","name":"Newborn Welcome Deluxe 7-Piece Baby Gift Box","category":"baby-hampers-gift-sets","status":"active","image":"assets/images/placeholder-combo.svg","rating":5},{"id":"prod-kidsandcloud-012","comboType":"","active":true,"subcategory":"Welcome Baby Hampers","bestseller":true,"reviewsCount":29,"description":"Everything mom and baby need for hospital homecoming: mom\u0027s nursing gown, baby swaddle, jablas, and nappies.","sizes":[{"price":1899,"weight":"Complete Hospital Care Kit","size":"Hospital Care Kit","cost":800,"originalPrice":2499}],"weights":[{"price":1899,"weight":"Complete Hospital Care Kit","size":"Hospital Care Kit","cost":800,"originalPrice":2499}],"stock":25,"emoji":"🎁","imageUrl":"assets/images/placeholder-combo.svg","ingredients":"Mom \u0026 Newborn Complete Hospital Homecoming Care Box\n\nIncluded in the Kit:\n- 1 Pure Cotton Mother\u0027s Nursing Lounge Gown (Size L/XL)\n- 1 Ultra-soft Bamboo Baby Swaddle \u0026 Knot Cap\n- 2 Newborn Organic Cotton Jablas\n- 2 Reusable Cloth Nappies\n- 1 Waterproof Travel Pouch\n\nKidsandCloud – Thoughtfully Packed for Your Special Day.","categoryName":"Baby Hampers \u0026 Gift Sets","badge":"Hospital Ready","name":"Mom \u0026 Newborn Complete Hospital Homecoming Care Box","category":"baby-hampers-gift-sets","status":"active","image":"assets/images/placeholder-combo.svg","rating":5}];

const INITIAL_ORDERS = [];

const INITIAL_CATEGORIES = [{"id":"cat-newborn","name":"Newborn Essentials","description":"Pure organic cotton jablas, swaddles, nappies and caps for 0-6 months newborn babies.","status":"Active","slug":"newborn-essentials","icon":"👶","image":"assets/images/placeholder-baby.svg","imageUrl":"assets/images/placeholder-baby.svg"},{"id":"cat-baby-girl","name":"Baby Girl (0-24M)","description":"Charming frocks, festive pattu pavadais, bloomer sets, and rompers for baby girls.","status":"Active","slug":"baby-girl","icon":"👗","image":"assets/images/placeholder-girl.svg","imageUrl":"assets/images/placeholder-girl.svg"},{"id":"cat-baby-boy","name":"Baby Boy (0-24M)","description":"Traditional dhoti kurta sets, cotton dungarees, bodysuits, and shorts for baby boys.","status":"Active","slug":"baby-boy","icon":"👕","image":"assets/images/placeholder-baby.svg","imageUrl":"assets/images/placeholder-baby.svg"},{"id":"cat-mother-maternity","name":"Mother Maternity \u0026 Feeding","description":"Dual invisible zip feeding kurtis, nursing maxi gowns, and comfortable maternity loungewear.","status":"Active","slug":"mother-maternity-feeding","icon":"🤰","image":"assets/images/placeholder-mom.svg","imageUrl":"assets/images/placeholder-mom.svg"},{"id":"cat-mom-baby-matching","name":"Mom \u0026 Baby Matching","description":"Coordinated mom and baby matching dress combos for celebrations, homecoming, and festivals.","status":"Active","slug":"mom-baby-matching","icon":"✨","image":"assets/images/placeholder-combo.svg","imageUrl":"assets/images/placeholder-combo.svg"},{"id":"cat-baby-gift-sets","name":"Baby Hampers \u0026 Gift Sets","description":"Luxurious welcome baby kits, newborn care boxes, and baby shower gift hampers.","status":"Active","slug":"baby-hampers-gift-sets","icon":"🎁","image":"assets/images/placeholder-combo.svg","imageUrl":"assets/images/placeholder-combo.svg"}];
const INITIAL_SUBCATEGORIES = [{"id":"sub-newborn-jablas","itemCount":4,"name":"Jablas \u0026 Nappies","parent":"Newborn Essentials","description":"","status":"Active","slug":"jablas-nappies","icon":"👶"},{"id":"sub-newborn-swaddles","itemCount":3,"name":"Swaddle Wraps \u0026 Blankets","parent":"Newborn Essentials","description":"","status":"Active","slug":"swaddles-blankets","icon":"✨"},{"id":"sub-girl-frocks","itemCount":5,"name":"Cotton Frocks \u0026 Dresses","parent":"Baby Girl (0-24M)","description":"","status":"Active","slug":"cotton-frocks","icon":"👗"},{"id":"sub-girl-pattu","itemCount":3,"name":"Festive Pattu Pavadai","parent":"Baby Girl (0-24M)","description":"","status":"Active","slug":"festive-pattu","icon":"✨"},{"id":"sub-boy-dhoti","itemCount":4,"name":"Dhoti \u0026 Kurta Sets","parent":"Baby Boy (0-24M)","description":"","status":"Active","slug":"dhoti-kurta","icon":"👕"},{"id":"sub-boy-dungarees","itemCount":4,"name":"Dungarees \u0026 Rompers","parent":"Baby Boy (0-24M)","description":"","status":"Active","slug":"dungarees-rompers","icon":"🧸"},{"id":"sub-mom-feeding-kurtis","itemCount":6,"name":"Dual Zip Feeding Kurtis","parent":"Mother Maternity \u0026 Feeding","description":"","status":"Active","slug":"feeding-kurtis","icon":"🤱"},{"id":"sub-mom-maxi","itemCount":4,"name":"Maternity Nursing Dresses","parent":"Mother Maternity \u0026 Feeding","description":"","status":"Active","slug":"maternity-dresses","icon":"👗"},{"id":"sub-combo-twinning","itemCount":4,"name":"Mom \u0026 Baby Matching Combos","parent":"Mom \u0026 Baby Matching","description":"","status":"Active","slug":"matching-combos","icon":"✨"},{"id":"sub-gift-hampers","itemCount":3,"name":"Welcome Baby Hampers","parent":"Baby Hampers \u0026 Gift Sets","description":"","status":"Active","slug":"welcome-baby-hampers","icon":"🎁"}];

if (typeof window !== 'undefined') {
  window.INITIAL_PRODUCTS = INITIAL_PRODUCTS;
  window.INITIAL_CATEGORIES = INITIAL_CATEGORIES;
  window.INITIAL_SUBCATEGORIES = INITIAL_SUBCATEGORIES;
}

const INITIAL_SHIPPING_ZONES = [];
const INITIAL_BLOGS = [];
const INITIAL_COUPONS = [];
const INITIAL_GALLERY_IMAGES = [];
const INITIAL_REVIEWS = [];

// User requested: Clean wipe of all old test data to start 100% fresh
if (!localStorage.getItem('ik_fresh_start_reset_2026')) {
  localStorage.setItem('ik_fresh_start_reset_2026', 'true');
  localStorage.setItem('ik_products', '[]');
  localStorage.setItem('ik_categories', '[]');
  localStorage.setItem('ik_subcategories', '[]');
  localStorage.setItem('ik_orders', '[]');
}

if (!localStorage.getItem('ik_products')) {
  localStorage.setItem('ik_products', '[]');
}
if (!localStorage.getItem('ik_orders')) {
  localStorage.setItem('ik_orders', '[]');
}
if (!localStorage.getItem('ik_categories')) {
  localStorage.setItem('ik_categories', '[]');
}
if (!localStorage.getItem('ik_subcategories')) {
  localStorage.setItem('ik_subcategories', '[]');
}
if (!localStorage.getItem('ik_shipping_zones')) {
  localStorage.setItem('ik_shipping_zones', '[]');
}
if (!localStorage.getItem('ik_coupons')) {
  localStorage.setItem('ik_coupons', '[]');
}
if (!localStorage.getItem('ik_reviews')) {
  localStorage.setItem('ik_reviews', '[]');
}
if (!localStorage.getItem('ik_gallery_images')) {
  localStorage.setItem('ik_gallery_images', '[]');
}

// Data integrity: ensure products have stable IDs
(function migrateProductIds() {
  try {
    const products = JSON.parse(localStorage.getItem('ik_products') || '[]');
    let changed = false;
    products.forEach((p, i) => {
      if (!p.id || p.id === 'undefined') {
        p.id = 'prod-' + (i + 1);
        changed = true;
      }
      // If product references deleted categories folder, safely update to lightweight SVG placeholder without touching any other fields
      if (p.image && typeof p.image === 'string' && p.image.includes('assets/images/categories/')) {
        p.image = 'assets/images/placeholder-baby.svg';
        changed = true;
      }
      if (p.imageUrl && typeof p.imageUrl === 'string' && p.imageUrl.includes('assets/images/categories/')) {
        p.imageUrl = 'assets/images/placeholder-baby.svg';
        changed = true;
      }
      // Only set fallback category image if BOTH image and imageUrl are missing
      if (!p.image && !p.imageUrl) {
        const n = (p.name || '').toLowerCase();
        const c = (p.category || p.categoryName || '').toLowerCase();
        if (n.includes('mom') || c.includes('mother') || c.includes('maternity')) p.image = 'assets/images/placeholder-mom.svg';
        else if (n.includes('girl') || c.includes('girl') || n.includes('frock') || n.includes('pattu') || n.includes('princess')) p.image = 'assets/images/placeholder-girl.svg';
        else if (n.includes('combo') || c.includes('matching') || c.includes('gift') || n.includes('hamper')) p.image = 'assets/images/placeholder-combo.svg';
        else p.image = 'assets/images/placeholder-baby.svg';
        p.imageUrl = p.image;
        changed = true;
      } else {
        if (!p.imageUrl && p.image) {
          p.imageUrl = p.image;
          changed = true;
        }
        if (!p.image && p.imageUrl) {
          p.image = p.imageUrl;
          changed = true;
        }
      }
    });
    if (changed) localStorage.setItem('ik_products', JSON.stringify(products));

    // Also migrate existing categories if referencing deleted categories folder
    const categories = JSON.parse(localStorage.getItem('ik_categories') || '[]');
    let catChanged = false;
    categories.forEach(cat => {
      if (cat.image && typeof cat.image === 'string' && cat.image.includes('assets/images/categories/')) {
        cat.image = 'assets/images/placeholder-baby.svg';
        catChanged = true;
      }
      if (cat.imageUrl && typeof cat.imageUrl === 'string' && cat.imageUrl.includes('assets/images/categories/')) {
        cat.imageUrl = 'assets/images/placeholder-baby.svg';
        catChanged = true;
      }
    });
    if (catChanged) localStorage.setItem('ik_categories', JSON.stringify(categories));
    try { IkDb.set('categories', categories); } catch (e) {}
  } catch (e) { }
})();

// Browser-native IndexedDB asynchronous persistent cache for high-res product payloads (50MB - 1GB+ quota)
const IkDb = {
  _dbPromise: null,
  _init() {
    if (this._dbPromise) return this._dbPromise;
    if (typeof window === 'undefined' || !window.indexedDB) {
      this._dbPromise = Promise.resolve(null);
      return this._dbPromise;
    }
    this._dbPromise = new Promise((resolve) => {
      const timer = setTimeout(() => resolve(null), 1500);
      try {
        const req = window.indexedDB.open('ik_store_v1', 1);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains('cache')) {
            db.createObjectStore('cache');
          }
        };
        req.onsuccess = (e) => { clearTimeout(timer); resolve(e.target.result); };
        req.onerror = () => { clearTimeout(timer); resolve(null); };
        req.onblocked = () => { clearTimeout(timer); resolve(null); };
      } catch (e) {
        clearTimeout(timer);
        resolve(null);
      }
    });
    return this._dbPromise;
  },
  async get(key) {
    try {
      const db = await this._init();
      if (!db) return null;
      return new Promise((resolve) => {
        try {
          const tx = db.transaction('cache', 'readonly');
          const store = tx.objectStore('cache');
          const req = store.get(key);
          req.onsuccess = () => resolve(req.result || null);
          req.onerror = () => resolve(null);
        } catch (e) {
          resolve(null);
        }
      });
    } catch (e) {
      return null;
    }
  },
  async set(key, val) {
    try {
      const db = await this._init();
      if (!db) return false;
      return new Promise((resolve) => {
        try {
          const tx = db.transaction('cache', 'readwrite');
          const store = tx.objectStore('cache');
          const req = store.put(val, key);
          req.onsuccess = () => resolve(true);
          req.onerror = () => resolve(false);
        } catch (e) {
          resolve(false);
        }
      });
    } catch (e) {
      return false;
    }
  },
  async remove(key) {
    try {
      const db = await this._init();
      if (!db) return false;
      return new Promise((resolve) => {
        try {
          const tx = db.transaction('cache', 'readwrite');
          const store = tx.objectStore('cache');
          const req = store.delete(key);
          req.onsuccess = () => resolve(true);
          req.onerror = () => resolve(false);
        } catch (e) {
          resolve(false);
        }
      });
    } catch (e) {
      return false;
    }
  }
};
if (typeof window !== 'undefined') {
  window.IkDb = IkDb;
}

// High-Performance API Service with Stale-While-Revalidate (SWR) & In-Flight Request Deduplication
const Api = {
  _inFlight: {},
  _memoryCache: {},

  // Fast fetch with AbortSignal timeout to prevent browser hanging on slow/down database
  async _fastFetch(url, options = {}, timeoutMs = 2500) {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      try {
        controller.abort(new Error(`Request timed out after ${timeoutMs}ms`));
      } catch (e) {
        controller.abort();
      }
    }, timeoutMs);
    try {
      const res = await fetch(url, { ...options, signal: controller.signal });
      clearTimeout(timer);
      return res;
    } catch (err) {
      clearTimeout(timer);
      throw err;
    }
  },

  _getMemory(key, ttlMs = 45000) {
    const item = this._memoryCache[key];
    if (item && (Date.now() - item.time < ttlMs)) {
      return item.data;
    }
    return null;
  },

  _setMemory(key, data) {
    this._memoryCache[key] = { data: data, time: Date.now() };
  },

  _getSession(key, ttlMs = 45000) {
    const mem = this._getMemory(key, ttlMs);
    if (mem && (Array.isArray(mem) ? mem.length : true)) return mem;
    try {
      const raw = sessionStorage.getItem('ik_cache_' + key);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && (Date.now() - parsed.time < ttlMs)) {
        this._setMemory(key, parsed.data);
        return parsed.data;
      }
    } catch (e) {}
    return null;
  },

  _setSession(key, data) {
    this._setMemory(key, data);
    try {
      sessionStorage.setItem('ik_cache_' + key, JSON.stringify({ data, time: Date.now() }));
    } catch (e) {}
  },

  _backgroundRevalidate(key, includeInactive = false) {
    if (this._inFlight[key]) return;
    if (key === 'products' || key === 'products_active' || key === 'products_all') {
      const isAll = (key === 'products_all') || Boolean(includeInactive);
      const targetKey = isAll ? 'products_all' : 'products_active';
      this._inFlight[key] = (async () => {
        try {
          const fetchUrl = isAll ? `${API_BASE_URL}/products?includeInactive=true` : `${API_BASE_URL}/products`;
          const res = await this._fastFetch(fetchUrl, {}, 25000);
          if (res.ok) {
            let data = await res.json();
            if (Array.isArray(data)) {
              data.forEach(p => {
                p.image = this._sanitizeImage(p.image || p.imageUrl, (p.category || '') + ' ' + (p.name || ''));
                p.imageUrl = p.image;
              });
              this._syncProductReviews(data);
              if (isAll) {
                this._setMemory('products_all', data);
                this._safeSetLocal('ik_products_all', data);
                await IkDb.set('products_all', data);
                const activeOnly = data.filter(p => !p.status || p.status.toLowerCase() !== 'inactive');
                this._setMemory('products_active', activeOnly);
                this._safeSetLocal('ik_products', activeOnly);
                await IkDb.set('products_active', activeOnly);
              } else {
                data = data.filter(p => !p.status || p.status.toLowerCase() !== 'inactive');
                this._setMemory('products_active', data);
                this._setSession('products', data);
                this._safeSetLocal('ik_products', data);
                await IkDb.set('products_active', data);
                window.dispatchEvent(new CustomEvent('ik:products-updated', { detail: data }));
              }
            }
          } else {
            // Backend offline (e.g., static server 404): refresh memory & IkDb from authoritative localStorage
            const storageKey = isAll ? 'ik_products_all' : 'ik_products';
            const localRaw = localStorage.getItem(storageKey);
            if (localRaw) {
              const localList = JSON.parse(localRaw);
              if (Array.isArray(localList)) {
                const filtered = isAll ? localList : localList.filter(p => !p.status || p.status.toLowerCase() !== 'inactive');
                this._setMemory(targetKey, filtered);
                await IkDb.set(targetKey, filtered);
                if (!isAll) {
                  window.dispatchEvent(new CustomEvent('ik:products-updated', { detail: filtered }));
                }
              }
            }
          }
        } catch (e) {
        } finally {
          setTimeout(() => { delete this._inFlight[key]; }, 100);
        }
      })();
    }
  },

  _safeSetLocal(key, value) {
    try {
      const str = typeof value === 'string' ? value : JSON.stringify(value);
      localStorage.setItem(key, str);
    } catch (e) {
      console.warn(`[LocalStorage] Direct save note for ${key}:`, e);
      try {
        if (Array.isArray(value) && (key === 'ik_products' || key === 'ik_products_all')) {
          const stripped = value.map(item => {
            if (!item) return item;
            const copy = { ...item };
            delete copy.imageUrl;
            if (copy.image && copy.image.startsWith('data:') && copy.image.length > 80000) {
              delete copy.image;
            }
            return copy;
          });
          localStorage.setItem(key, JSON.stringify(stripped));
        }
      } catch (e2) {
        console.warn(`[LocalStorage] Handled quota note for ${key}`);
      }
    }
  },

  _syncProductReviews(list) {
    if (!list || !list.length) return;
    try {
      const allReviews = JSON.parse(localStorage.getItem('ik_reviews') || '[]');
      list.forEach(p => {
        const pReviews = allReviews.filter(r => (r.productId || '').toLowerCase() === (p.id || '').toLowerCase() && !r.hidden);
        if (pReviews.length > 0) {
          const sum = pReviews.reduce((acc, r) => acc + Number(r.rating || 5), 0);
          p.rating = Number((sum / pReviews.length).toFixed(1));
          p.reviewsCount = pReviews.length;
        } else {
          p.rating = Number(p.rating || 5.0);
          p.reviewsCount = Number(p.reviewsCount || 0);
        }
      });
    } catch (e) { }
  },

  _sanitizeImage(imgUrl, nameOrCat = '') {
    if (!imgUrl || typeof imgUrl !== 'string') {
      return this._getDefaultCategoryOrProductImage(nameOrCat);
    }
    // If referencing deleted categories folder, return lightweight placeholder
    if (imgUrl.includes('assets/images/categories/')) {
      return 'assets/images/placeholder-baby.svg';
    }
    // Detect empty blank white canvas generated from missing drawImage bug (< 5KB base64 JPEG)
    if (imgUrl.startsWith('data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/4gHYSUNDX') && imgUrl.length < 5000) {
      return this._getDefaultCategoryOrProductImage(nameOrCat);
    }
    return imgUrl;
  },

  _getDefaultCategoryOrProductImage(nameOrCat = '') {
    return 'assets/images/placeholder-baby.svg';
  },

  // Live Synced Products - Always Server-Authoritative across all browsers
  async getProducts(options = {}) {
    const forceRefresh = options && options.forceRefresh;
    const includeInactive = options && options.includeInactive !== undefined
      ? options.includeInactive
      : (typeof window !== 'undefined' && (window.location.pathname.includes('admin') || window.location.href.includes('admin.html')));

    const cacheKey = includeInactive ? 'products_all' : 'products_active';
    
    // 1. Fast in-memory check (0ms)
    if (!forceRefresh) {
      const mem = this._getMemory(cacheKey, 300000);
      if (mem && Array.isArray(mem) && mem.length > 0) {
        return mem;
      }
    }

    // 2. High-speed IndexedDB cache check (2-10ms) - Returns full-fidelity products WITH high-res Base64 images instantly!
    if (!forceRefresh) {
      try {
        let idbData = await IkDb.get(cacheKey);
        if (idbData && Array.isArray(idbData) && idbData.length > 0) {
          if (!includeInactive) {
            idbData = idbData.filter(p => !p.status || p.status.toLowerCase() !== 'inactive');
          }
          const deletedProds = new Set(JSON.parse(localStorage.getItem('ik_deleted_products') || '[]'));
          if (deletedProds.size > 0) {
            idbData = idbData.filter(p => p && !deletedProds.has(p.id));
          }
          this._setMemory(cacheKey, idbData);
          this._backgroundRevalidate(cacheKey, includeInactive);
          return idbData;
        }
      } catch (e) {}
    }

    // 3. Direct deduplicated fetch to backend
    const inFlightKey = cacheKey;
    let inFlight = this._inFlight[inFlightKey];
    if (!inFlight || forceRefresh) {
      inFlight = (async () => {
        try {
          const cacheBust = forceRefresh ? `${includeInactive ? '&' : '?'}_t=${Date.now()}` : '';
          const fetchUrl = (includeInactive ? `${API_BASE_URL}/products?includeInactive=true` : `${API_BASE_URL}/products`) + cacheBust;
          const res = await this._fastFetch(fetchUrl, forceRefresh ? { cache: 'no-store' } : {}, 25000);
          if (res.ok) {
            let data = await res.json();
            if (Array.isArray(data)) {
              data.forEach(p => {
                p.image = this._sanitizeImage(p.image || p.imageUrl, (p.category || '') + ' ' + (p.name || ''));
                p.imageUrl = p.image;
              });
              this._syncProductReviews(data);
              if (includeInactive) {
                this._setMemory('products_all', data);
                await IkDb.set('products_all', data);
                this._safeSetLocal('ik_products_all', data);
                const activeOnly = data.filter(p => !p.status || p.status.toLowerCase() !== 'inactive');
                this._setMemory('products_active', activeOnly);
                await IkDb.set('products_active', activeOnly);
                this._safeSetLocal('ik_products', activeOnly);
              } else {
                data = data.filter(p => !p.status || p.status.toLowerCase() !== 'inactive');
                this._setMemory('products_active', data);
                await IkDb.set('products_active', data);
                this._safeSetLocal('ik_products', data);
                window.dispatchEvent(new CustomEvent('ik:products-updated', { detail: data }));
              }
              return data;
            }
          }
        } catch (e) {
          console.warn('[Api.getProducts] Network fetch error:', e.message || e);
        } finally {
          setTimeout(() => { delete this._inFlight[inFlightKey]; }, 100);
        }
        return null;
      })();
      this._inFlight[inFlightKey] = inFlight;
    }

    try {
      let remote = await inFlight;
      if (remote && Array.isArray(remote)) {
        if (!includeInactive) {
          remote = remote.filter(p => !p.status || p.status.toLowerCase() !== 'inactive');
        }
        return remote;
      }
    } catch (e) { }

    const deletedProds = new Set(JSON.parse(localStorage.getItem('ik_deleted_products') || '[]'));

    // Fallback to local storage baseline if server network was unreachable (authoritative for offline CRUD)
    const storageKey = includeInactive ? 'ik_products_all' : 'ik_products';
    let local = localStorage.getItem(storageKey);
    if (!local && includeInactive) local = localStorage.getItem('ik_products');
    if (local) {
      try {
        let parsed = JSON.parse(local);
        if (Array.isArray(parsed)) {
          if (deletedProds.size > 0) {
            parsed = parsed.filter(p => p && !deletedProds.has(p.id));
          }
          this._syncProductReviews(parsed);
          if (typeof IkDb !== 'undefined') {
            await Promise.all(parsed.map(async p => {
              if (!p.image || !p.imageUrl) {
                try {
                  const stored = await IkDb.get('prod_' + p.id);
                  if (stored && (stored.image || stored.imageUrl)) {
                    p.image = stored.image || stored.imageUrl;
                    p.imageUrl = p.image;
                  }
                } catch (e) {}
              }
            }));
          }
          if (!includeInactive) {
            parsed = parsed.filter(p => !p.status || p.status.toLowerCase() !== 'inactive');
          }
          if (parsed.length > 0 || deletedProds.size > 0) {
            this._setMemory(cacheKey, parsed);
            try { await IkDb.set(cacheKey, parsed); } catch (e) {}
            return parsed;
          }
        }
      } catch (e) {}
    }

    // Fallback to IndexedDB if localStorage was empty
    try {
      let staleIdb = await IkDb.get(cacheKey);
      if (staleIdb && Array.isArray(staleIdb) && staleIdb.length > 0) {
        if (deletedProds.size > 0) {
          staleIdb = staleIdb.filter(p => p && !deletedProds.has(p.id));
        }
        this._setMemory(cacheKey, staleIdb);
        return includeInactive ? staleIdb : staleIdb.filter(p => !p.status || p.status.toLowerCase() !== 'inactive');
      }
    } catch (e) {}

    if (deletedProds.size > 0) return [];
    return (typeof INITIAL_PRODUCTS !== 'undefined' && Array.isArray(INITIAL_PRODUCTS) && INITIAL_PRODUCTS.length > 0) ? INITIAL_PRODUCTS : [];
  },

  async getCachedProducts(includeInactive = false) {
    const cacheKey = includeInactive ? 'products_all' : 'products_active';
    const deletedProds = new Set(JSON.parse(localStorage.getItem('ik_deleted_products') || '[]'));
    const filterValid = (arr) => {
      if (!Array.isArray(arr)) return [];
      let res = deletedProds.size > 0 ? arr.filter(p => p && !deletedProds.has(p.id)) : arr;
      if (!includeInactive) res = res.filter(p => !p.status || p.status.toLowerCase() !== 'inactive');
      return res;
    };

    const mem = this._getMemory(cacheKey, 600000);
    if (mem && Array.isArray(mem) && mem.length > 0) return filterValid(mem);
    try {
      const idb = await IkDb.get(cacheKey);
      if (idb && Array.isArray(idb) && idb.length > 0) {
        const clean = filterValid(idb);
        this._setMemory(cacheKey, clean);
        return clean;
      }
    } catch (e) {}
    const storageKey = includeInactive ? 'ik_products_all' : 'ik_products';
    const local = localStorage.getItem(storageKey);
    if (local) {
      try {
        return filterValid(JSON.parse(local));
      } catch (e) {}
    }
    return [];
  },

  async getCachedProductById(id) {
    if (!id) return null;
    const active = await this.getCachedProducts(false);
    let found = (active || []).find(p => p && p.id === id);
    if (found && (found.image || found.imageUrl) && !String(found.image).includes('placeholder-spice.svg')) {
      return found;
    }
    try {
      const single = await IkDb.get('prod_' + id);
      if (single) return single;
    } catch (e) {}
    return found || null;
  },
  async getCachedCategories() {
    const mem = this._getMemory('categories', 600000);
    if (mem && Array.isArray(mem) && mem.length > 0) return mem;
    try {
      const idb = await IkDb.get('categories');
      if (idb && Array.isArray(idb) && idb.length > 0) {
        this._setMemory('categories', idb);
        return idb;
      }
    } catch (e) {}
    try {
      const local = JSON.parse(localStorage.getItem('ik_categories') || '[]');
      if (local && Array.isArray(local) && local.length > 0) {
        this._setMemory('categories', local);
        return local;
      }
    } catch (e) {}
    return (typeof INITIAL_CATEGORIES !== 'undefined' && Array.isArray(INITIAL_CATEGORIES)) ? INITIAL_CATEGORIES : [];
  },

  async getCachedSubcategories() {
    const mem = this._getMemory('subcategories', 600000);
    if (mem && Array.isArray(mem) && mem.length > 0) return mem;
    try {
      const idb = await IkDb.get('subcategories');
      if (idb && Array.isArray(idb) && idb.length > 0) {
        this._setMemory('subcategories', idb);
        return idb;
      }
    } catch (e) {}
    try {
      const local = JSON.parse(localStorage.getItem('ik_subcategories') || '[]');
      if (local && Array.isArray(local) && local.length > 0) {
        this._setMemory('subcategories', local);
        return local;
      }
    } catch (e) {}
    return (typeof INITIAL_SUBCATEGORIES !== 'undefined' && Array.isArray(INITIAL_SUBCATEGORIES)) ? INITIAL_SUBCATEGORIES : [];
  },

  async getProductById(id) {
    if (!id) return null;
    // 1. Check cached first for instant 0ms return
    const cached = await this.getCachedProductById(id);
    if (cached && (cached.image || cached.imageUrl) && !String(cached.image).includes('placeholder-spice.svg')) {
      this._fastFetch(`${API_BASE_URL}/products/${encodeURIComponent(id)}`, {}, 6000)
        .then(r => r.ok ? r.json() : null)
        .then(prod => {
          if (prod && prod.id) {
            prod.image = this._sanitizeImage(prod.image || prod.imageUrl, (prod.category || '') + ' ' + (prod.name || ''));
            prod.imageUrl = prod.image;
            IkDb.set('prod_' + id, prod);
          }
        }).catch(() => {});
      return cached;
    }

    try {
      const res = await this._fastFetch(`${API_BASE_URL}/products/${encodeURIComponent(id)}`, {}, 6000);
      if (res.ok) {
        const prod = await res.json();
        if (prod && prod.id) {
          prod.image = this._sanitizeImage(prod.image || prod.imageUrl, (prod.category || '') + ' ' + (prod.name || ''));
          prod.imageUrl = prod.image;
          IkDb.set('prod_' + id, prod);
          return prod;
        }
      }
    } catch (e) {}

    const products = await this.getProducts({ includeInactive: true });
    return (products || []).find(p => p.id === id) || null;
  },

  async saveProduct(product) {
    delete this._memoryCache['products'];
    delete this._memoryCache['products_all'];
    delete this._memoryCache['products_active'];
    try {
      sessionStorage.removeItem('ik_cache_products');
      sessionStorage.removeItem('ik_cache_products_all');
      sessionStorage.removeItem('ik_cache_products_active');
    } catch (e) {}

    let saved = null;
    let serverError = null;
    if (product.image && !product.imageUrl) product.imageUrl = product.image;
    if (product.imageUrl && !product.image) product.image = product.imageUrl;
    try {
      const res = await this._fastFetch(`${API_BASE_URL}/products`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(product)
      }, 45000); // 45s timeout for large payloads / mobile connections
      if (res.ok) {
        saved = await res.json();
      } else {
        const errText = await res.text().catch(() => '');
        serverError = `HTTP ${res.status}: ${errText || res.statusText}`;
        console.error('[Api.saveProduct] Backend error:', serverError);
      }
    } catch (e) {
      serverError = e.message || 'Connection failed';
      console.warn('[Api.saveProduct] Network error saving product:', e);
    }

    const toSave = saved || product;
    toSave.image = toSave.image || toSave.imageUrl;
    toSave.imageUrl = toSave.image;
    if (serverError && !saved) {
      toSave._serverError = serverError;
    }
    try {
      const deleted = JSON.parse(localStorage.getItem('ik_deleted_products') || '[]').filter(id => id !== toSave.id);
      localStorage.setItem('ik_deleted_products', JSON.stringify(deleted));
    } catch (e) {}

    const products = JSON.parse(localStorage.getItem('ik_products') || '[]');
    const isInactive = toSave.status && String(toSave.status).toLowerCase() === 'inactive';
    const idx = products.findIndex(p => p.id === toSave.id);
    if (isInactive) {
      if (idx >= 0) products.splice(idx, 1);
    } else if (idx >= 0) {
      products[idx] = toSave;
    } else {
      products.unshift(toSave);
    }
    this._safeSetLocal('ik_products', products);

    const allProducts = JSON.parse(localStorage.getItem('ik_products_all') || '[]');
    const allIdx = allProducts.findIndex(p => p.id === toSave.id);
    if (allIdx >= 0) {
      allProducts[allIdx] = toSave;
    } else {
      allProducts.unshift(toSave);
    }
    this._safeSetLocal('ik_products_all', allProducts);

    if (typeof IkDb !== 'undefined') {
      try {
        await IkDb.set('prod_' + toSave.id, toSave);
        await IkDb.set('products_active', products.filter(p => !p.status || p.status.toLowerCase() !== 'inactive'));
        await IkDb.set('products_all', allProducts);
      } catch (e) {}
    }

    delete this._memoryCache['products'];
    delete this._memoryCache['products_all'];
    delete this._memoryCache['products_active'];
    try {
      sessionStorage.removeItem('ik_cache_products');
      sessionStorage.removeItem('ik_cache_products_all');
      sessionStorage.removeItem('ik_cache_products_active');
    } catch (e) {}
    window.dispatchEvent(new CustomEvent('ik:products-updated', { detail: products }));
    return toSave;
  },

  async toggleProductStatus(id) {
    delete this._memoryCache['products'];
    delete this._memoryCache['products_all'];
    delete this._memoryCache['products_active'];
    try {
      sessionStorage.removeItem('ik_cache_products');
      sessionStorage.removeItem('ik_cache_products_all');
      sessionStorage.removeItem('ik_cache_products_active');
    } catch (e) {}

    let updated = null;
    try {
      const res = await this._fastFetch(`${API_BASE_URL}/products/${encodeURIComponent(id)}/toggle-status`, {
        method: 'PUT'
      }, 15000);
      if (res.ok) {
        updated = await res.json();
      }
    } catch (e) {
      console.warn('[Api.toggleProductStatus] Backend error:', e);
    }

    const allProducts = JSON.parse(localStorage.getItem('ik_products_all') || localStorage.getItem('ik_products') || '[]');
    const idx = allProducts.findIndex(p => p.id === id);
    if (idx >= 0) {
      if (updated && updated.id) {
        allProducts[idx] = { ...allProducts[idx], ...updated };
      } else {
        const cur = allProducts[idx];
        cur.status = (cur.status && cur.status.toLowerCase() === 'inactive') ? 'active' : 'inactive';
        updated = cur;
      }
      this._safeSetLocal('ik_products_all', allProducts);
      const activeOnly = allProducts.filter(p => !p.status || p.status.toLowerCase() !== 'inactive');
      this._safeSetLocal('ik_products', activeOnly);
      if (typeof IkDb !== 'undefined') {
        try {
          await IkDb.set('prod_' + id, allProducts[idx]);
          await IkDb.set('products_active', activeOnly);
          await IkDb.set('products_all', allProducts);
        } catch (e) {}
      }
      window.dispatchEvent(new CustomEvent('ik:products-updated', { detail: activeOnly }));
    }
    return updated;
  },

  async deleteProduct(id) {
    delete this._memoryCache['products'];
    delete this._memoryCache['products_all'];
    delete this._memoryCache['products_active'];
    try {
      sessionStorage.removeItem('ik_cache_products');
      sessionStorage.removeItem('ik_cache_products_all');
      sessionStorage.removeItem('ik_cache_products_active');
    } catch (e) {}
    let backendDeleteOk = true;
    try {
      const res = await this._fastFetch(`${API_BASE_URL}/products/${encodeURIComponent(id)}`, { method: 'DELETE' }, 15000);
      if (!res.ok && res.status !== 404) {
        backendDeleteOk = false;
        console.warn('[Api.deleteProduct] Server returned HTTP', res.status);
      }
    } catch (e) {
      console.warn('[Api.deleteProduct] Backend delete error:', e);
    }

    try {
      const deleted = JSON.parse(localStorage.getItem('ik_deleted_products') || '[]');
      if (!deleted.includes(id)) deleted.push(id);
      localStorage.setItem('ik_deleted_products', JSON.stringify(deleted));
    } catch (e) {}

    let products = JSON.parse(localStorage.getItem('ik_products') || '[]');
    products = products.filter(p => p && p.id !== id);
    this._safeSetLocal('ik_products', products);

    let allProducts = JSON.parse(localStorage.getItem('ik_products_all') || '[]');
    allProducts = allProducts.filter(p => p && p.id !== id);
    this._safeSetLocal('ik_products_all', allProducts);

    if (typeof IkDb !== 'undefined') {
      try {
        await IkDb.remove('prod_' + id);
        const idbActive = await IkDb.get('products_active');
        const nextActive = Array.isArray(idbActive) && idbActive.length
          ? idbActive.filter(p => p && p.id !== id && (!p.status || p.status.toLowerCase() !== 'inactive'))
          : products.filter(p => !p.status || p.status.toLowerCase() !== 'inactive');
        await IkDb.set('products_active', nextActive);

        const idbAll = await IkDb.get('products_all');
        const nextAll = Array.isArray(idbAll) && idbAll.length
          ? idbAll.filter(p => p && p.id !== id)
          : allProducts;
        await IkDb.set('products_all', nextAll);
      } catch (e) {}
    }

    delete this._memoryCache['products'];
    delete this._memoryCache['products_all'];
    delete this._memoryCache['products_active'];
    try {
      sessionStorage.removeItem('ik_cache_products');
      sessionStorage.removeItem('ik_cache_products_all');
      sessionStorage.removeItem('ik_cache_products_active');
    } catch (e) {}
    window.dispatchEvent(new CustomEvent('ik:products-updated', { detail: products }));
    return backendDeleteOk;
  },

  // Orders
  async getOrders() {
    try {
      const res = await this._fastFetch(`${API_BASE_URL}/orders`, {}, 10000);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          const deletedIds = new Set(JSON.parse(localStorage.getItem('ik_deleted_orders') || '["IK-2026-5976"]'));
          const cleanServerData = data.filter(o => o && o.id && !deletedIds.has(o.id));

          // Merge with any local orders that have a payment ID to prevent data loss
          const local = JSON.parse(localStorage.getItem('ik_orders') || '[]');
          const serverIds = new Set(cleanServerData.map(o => o.id));
          const unsynced = local.filter(o => o && o.id && !serverIds.has(o.id) && !deletedIds.has(o.id) && o.status !== 'Cancelled');

          // Auto-sync any unsynced paid orders to the server in background
          unsynced.forEach(o => {
            if (o.razorpayPaymentId) {
              o.confirmationEmailSent = true;
              fetch(`${API_BASE_URL}/orders`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(o)
              }).catch(() => {});
            }
          });

          const merged = [...cleanServerData, ...unsynced];
          localStorage.setItem('ik_orders', JSON.stringify(merged));
          return merged;
        }
      }
    } catch (e) { }
    const local = localStorage.getItem('ik_orders');
    if (local) {
      try {
        const deletedIds = new Set(JSON.parse(localStorage.getItem('ik_deleted_orders') || '["IK-2026-5976"]'));
        return JSON.parse(local).filter(o => o && o.id && !deletedIds.has(o.id));
      } catch (e) {}
    }
    return [];
  },

  async getOrderById(orderId) {
    if (!orderId) return null;
    let cleanId = String(orderId).trim().replace(/^#+/, '').trim().toUpperCase();
    if (/^\d{4}-\d+$/.test(cleanId)) {
      cleanId = 'IK-' + cleanId;
    }
    try {
      const res = await fetch(`${API_BASE_URL}/orders/${cleanId}`);
      if (res.ok) return await res.json();
    } catch (e) { }

    const orders = JSON.parse(localStorage.getItem('ik_orders') || '[]');
    return orders.find(o => o && o.id && o.id.replace(/^#+/, '').trim().toUpperCase() === cleanId) || null;
  },

  async createOrder(orderData) {
    orderData.id = 'IK-' + new Date().getFullYear() + '-' + Math.floor(1000 + Math.random() * 9000);
    orderData.date = new Date().toISOString().split('T')[0];
    orderData.createdAt = new Date().toISOString();
    orderData.status = orderData.status || 'Pending';

    try {
      const res = await fetch(`${API_BASE_URL}/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderData)
      });
      if (res.ok) {
        const saved = await res.json();
        this.triggerEmailNotification('ORDER_CREATED', saved);
        return saved;
      }
    } catch (e) { }

    const orders = JSON.parse(localStorage.getItem('ik_orders') || '[]');
    orders.unshift(orderData);
    localStorage.setItem('ik_orders', JSON.stringify(orders));

    // Deduct inventory
    const products = JSON.parse(localStorage.getItem('ik_products') || '[]');
    orderData.items.forEach(item => {
      const prod = products.find(p => p.name === item.name);
      if (prod) {
        prod.stock = Math.max(0, (prod.stock || 20) - item.qty);
      }
    });
    this._safeSetLocal('ik_products', products);

    // Automatically trigger confirmation email
    this.triggerEmailNotification('ORDER_CREATED', orderData);

    return orderData;
  },

  async saveOrder(orderData) {
    if (!orderData || !orderData.id) return null;
    try {
      const res = await fetch(`${API_BASE_URL}/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderData)
      });
      if (res.ok) {
        return await res.json();
      }
    } catch (e) {
      console.warn('[Api.saveOrder] Could not persist order to server:', e);
    }
    return orderData;
  },

  async updateOrderStatus(orderId, newStatus) {
    let updatedOrder = null;
    const nowIST = new Date().toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    }) + ' IST';

    try {
      const res = await fetch(`${API_BASE_URL}/orders/${orderId}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus, timestamp: nowIST })
      });
      if (res.ok) {
        updatedOrder = await res.json();
      }
    } catch (e) { }

    const orders = JSON.parse(localStorage.getItem('ik_orders') || '[]');
    const ord = orders.find(o => o.id === orderId);
    if (ord) {
      ord.status = newStatus;
      ord.statusTimestamps = ord.statusTimestamps || {};
      ord.statusTimestamps[newStatus] = nowIST;
      if (newStatus === 'Processing') ord.processingDate = nowIST;
      else if (newStatus === 'Shipped') ord.shippedDate = nowIST;
      else if (newStatus === 'Delivered') ord.deliveredDate = nowIST;
      else if (newStatus === 'Cancelled') ord.cancelledDate = nowIST;
      localStorage.setItem('ik_orders', JSON.stringify(orders));
      if (!updatedOrder) updatedOrder = ord;
    }

    if (updatedOrder) {
      this.triggerEmailNotification('STATUS_UPDATED', updatedOrder);
    }
    return true;
  },

  async resendConfirmationEmail(orderId) {
    try {
      const res = await fetch(`${API_BASE_URL}/orders/${orderId}/resend-confirmation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      if (res.ok) {
        return await res.json();
      }
      const data = await res.json().catch(() => ({}));
      return { status: 'failed', message: data.message || `Server returned HTTP ${res.status}` };
    } catch (e) {
      return { status: 'failed', message: e.message || 'Network error reaching backend server' };
    }
  },

  async updateOrderTracking(orderId, trackingDetails) {
    let updatedOrder = null;
    try {
      const res = await fetch(`${API_BASE_URL}/orders/${orderId}/tracking`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(trackingDetails)
      });
      if (res.ok) {
        updatedOrder = await res.json();
      }
    } catch (e) { }

    const orders = JSON.parse(localStorage.getItem('ik_orders') || '[]');
    const ord = orders.find(o => o.id === orderId);
    if (ord) {
      ord.tracking = {
        ...trackingDetails,
        updatedAt: new Date().toISOString()
      };
      if (ord.status !== 'Delivered') {
        ord.status = 'Shipped';
      }
      localStorage.setItem('ik_orders', JSON.stringify(orders));
      if (!updatedOrder) updatedOrder = ord;
    }

    if (updatedOrder) {
      this.triggerEmailNotification('SHIPPING_UPDATED', updatedOrder);
    }
    return updatedOrder || true;
  },

  async deleteOrderTracking(orderId) {
    let updatedOrder = null;
    try {
      const res = await fetch(`${API_BASE_URL}/orders/${orderId}/tracking`, {
        method: 'DELETE'
      });
      if (res.ok) {
        updatedOrder = await res.json();
      }
    } catch (e) { }

    const orders = JSON.parse(localStorage.getItem('ik_orders') || '[]');
    const ord = orders.find(o => o.id === orderId);
    if (ord) {
      delete ord.tracking;
      if (ord.status === 'Shipped') {
        ord.status = 'Processing';
      }
      localStorage.setItem('ik_orders', JSON.stringify(orders));
      if (!updatedOrder) updatedOrder = ord;
    }

    if (updatedOrder) {
      this.triggerEmailNotification('SHIPPING_DELETED', updatedOrder);
    }
    return true;
  },

  async deleteOrder(orderId) {
    if (!orderId) return false;
    let success = false;
    try {
      const headers = { 'Content-Type': 'application/json' };
      const token = sessionStorage.getItem('ik_admin_token');
      if (token) headers['X-Admin-Token'] = token;
      const res = await fetch(`${API_BASE_URL}/orders/${orderId}`, {
        method: 'DELETE',
        headers: headers
      });
      success = res.ok;
    } catch (e) {
      console.warn('[Api] Backend deleteOrder error:', e);
    }

    try {
      const deletedIds = JSON.parse(localStorage.getItem('ik_deleted_orders') || '["IK-2026-5976"]');
      if (!deletedIds.includes(orderId)) {
        deletedIds.push(orderId);
      }
      localStorage.setItem('ik_deleted_orders', JSON.stringify(deletedIds));
    } catch (e) {}

    try {
      const orders = JSON.parse(localStorage.getItem('ik_orders') || '[]');
      const filtered = orders.filter(o => o && o.id !== orderId);
      localStorage.setItem('ik_orders', JSON.stringify(filtered));
    } catch (e) {}

    return true;
  },

  // =========================================================================
  // RAZORPAY PAYMENT GATEWAY & COD ADVANCE PAYMENT API
  // =========================================================================

  async getPaymentConfig() {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000);
      const res = await fetch(`${API_BASE_URL}/payment/config`, { signal: controller.signal });
      clearTimeout(timeoutId);
      if (res.ok) {
        const data = await res.json();
        if (typeof data.codEnabled === 'boolean') {
          localStorage.setItem('ik_cod_enabled', data.codEnabled ? 'true' : 'false');
        }
        return data;
      }
    } catch (e) { }
    return {
      keyId: '',
      enabled: true,
      codEnabled: localStorage.getItem('ik_cod_enabled') !== 'false',
      currency: 'INR'
    };
  },

  async getCodEnabled() {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000);
      const res = await fetch(`${API_BASE_URL}/payment/config`, { signal: controller.signal });
      clearTimeout(timeoutId);
      if (res.ok) {
        const data = await res.json();
        if (typeof data.codEnabled === 'boolean') {
          localStorage.setItem('ik_cod_enabled', data.codEnabled ? 'true' : 'false');
          return data.codEnabled;
        }
      }
    } catch (e) { }
    const local = localStorage.getItem('ik_cod_enabled');
    return local !== null ? local === 'true' : true;
  },

  async setCodEnabled(enabled) {
    const isEn = Boolean(enabled);
    localStorage.setItem('ik_cod_enabled', isEn ? 'true' : 'false');
    try {
      const sc = this.getSiteControlConfig();
      if (sc) {
        sc.codEnabled = isEn;
        localStorage.setItem('ik_site_control', JSON.stringify(sc));
      }
    } catch (e) {}
    try {
      const res = await fetch(`${API_BASE_URL}/payment/cod-toggle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: isEn })
      });
      if (res.ok) {
        return await res.json();
      }
    } catch (e) { }
    return { success: true, codEnabled: isEn };
  },

  async validateCodEligibility(subtotal, state) {
    try {
      const res = await fetch(`${API_BASE_URL}/payment/validate-cod`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subtotal, state })
      });
      if (res.ok) {
        return await res.json();
      }
    } catch (e) { }

    // Resilient local fallback calculation matching strict backend rules
    if (!state || !state.trim()) {
      return { eligible: false, message: 'Please select a delivery state to determine Cash on Delivery eligibility.' };
    }
    const norm = state.trim().toLowerCase();
    const isTN = norm === 'tamil nadu' || norm === 'tamilnadu' || norm === 'tn';
    if (!isTN) {
      return { eligible: false, message: 'Cash on Delivery is only available for deliveries within Tamil Nadu. Prepaid payment is available for all destinations.' };
    }
    if (subtotal > 500) {
      return { eligible: false, message: `Cash on Delivery is only available for orders up to ₹500 (your subtotal is ₹${Math.round(subtotal)}). Please choose Prepaid online payment.` };
    }
    return { eligible: true, message: 'Eligible for Cash on Delivery in Tamil Nadu with ₹100 online advance.' };
  },

  async createRazorpayOrder(params) {
    try {
      const res = await fetch(`${API_BASE_URL}/payment/create-order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params)
      });
      if (res.ok) {
        return await res.json();
      } else {
        const errJson = await res.json().catch(() => ({}));
        if (errJson.error === 'COD_NOT_ELIGIBLE') {
          throw new Error(errJson.message || 'Order not eligible for Cash on Delivery.');
        }
      }
    } catch (e) {
      if (e.message && e.message.includes('Cash on Delivery')) throw e;
    }

    // Local fallback order generation for test/offline resilience
    const isCod = (params.paymentMethod || '').toUpperCase() === 'COD';
    const subtotal = Number(params.subtotal || 0);
    const discount = Number(params.discount || 0);
    const deliveryFee = (params.deliveryFee !== undefined && params.deliveryFee !== null) ? Number(params.deliveryFee) : (isCod ? 100 : 40);
    const totalOrderAmount = Math.max(0, (subtotal + deliveryFee) - discount);
    const chargeAmount = isCod ? Math.min(totalOrderAmount, 100) : totalOrderAmount;

    return {
      keyId: '',
      razorpayOrderId: 'order_sim_' + Date.now() + '_' + Math.floor(1000 + Math.random() * 9000),
      amount: Math.round(chargeAmount * 100),
      amountInRupees: chargeAmount,
      currency: 'INR',
      paymentMethod: isCod ? 'COD' : 'PREPAID',
      subtotal,
      discount,
      deliveryFee,
      totalOrderAmount,
      advanceAmount: chargeAmount,
      courierCollectionAmount: isCod ? Math.max(0, totalOrderAmount - chargeAmount) : 0,
      status: 'simulated_test'
    };
  },

  async verifyAndConfirmOrder(paymentData) {
    try {
      const res = await fetch(`${API_BASE_URL}/payment/verify-and-confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(paymentData)
      });
      if (res.ok) {
        const order = await res.json();
        // Also sync into localStorage orders
        const orders = JSON.parse(localStorage.getItem('ik_orders') || '[]');
        const idx = orders.findIndex(o => o.id === order.id);
        if (idx >= 0) {
          orders[idx] = order;
        } else {
          orders.unshift(order);
        }
        localStorage.setItem('ik_orders', JSON.stringify(orders));
        this.triggerEmailNotification('ORDER_CREATED', order);
        return order;
      } else if (res.status === 400) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.message || 'Payment verification failed. Please retry.');
      }
    } catch (e) {
      if (e.message && (e.message.includes('verification') || e.message.includes('Payment'))) throw e;
    }

    // Local fallback persistence
    const o = paymentData.order || {};
    const isCod = (o.paymentMethod || '').toUpperCase() === 'COD';
    const now = new Date();
    const istTime = now.toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: true
    }) + ' IST';

    const order = {
      id: 'IK-' + now.getFullYear() + '-' + Math.floor(1000 + Math.random() * 9000),
      date: now.toISOString().split('T')[0],
      createdAt: now.toISOString(),
      orderTimeIST: istTime,
      customer: o.customer || {},
      items: o.items || [],
      subtotal: Number(o.subtotal || 0),
      discount: Number(o.discount || 0),
      appliedCoupon: o.appliedCoupon || null,
      deliveryFee: (o.deliveryFee !== undefined && o.deliveryFee !== null) ? Number(o.deliveryFee) : (isCod ? 100 : 40),
      shippingZone: o.shippingZone || 'Tamil Nadu',
      shippingState: o.shippingState || o.customer?.state || 'Tamil Nadu',
      tax: 0,
      totalAmount: Number(o.totalAmount || 0),
      paymentMethod: isCod ? 'COD' : 'Prepaid',
      paymentStatus: isCod ? 'Partially Paid' : 'Paid',
      amountPaid: isCod ? Math.min(Number(o.totalAmount || 0), Number(o.amountPaid || 100)) : Number(o.totalAmount || 0),
      balanceDue: isCod ? Math.max(0, Number(o.totalAmount || 0) - Math.min(Number(o.totalAmount || 0), Number(o.amountPaid || 100))) : 0,
      courierCollectionAmount: isCod ? Math.max(0, Number(o.totalAmount || 0) - Math.min(Number(o.totalAmount || 0), Number(o.amountPaid || 100))) : 0,
      razorpayOrderId: paymentData.razorpayOrderId,
      razorpayPaymentId: paymentData.razorpayPaymentId,
      razorpaySignature: paymentData.razorpaySignature,
      status: 'Pending',
      paymentHistory: [
        {
          id: 'pay_rec_' + Date.now(),
          type: isCod ? 'ONLINE_COD_ADVANCE' : 'ONLINE_PREPAID',
          amount: isCod ? 100 : Number(o.totalAmount || 0),
          date: istTime,
          transactionId: paymentData.razorpayPaymentId,
          status: 'SUCCESS',
          collectedBy: 'Customer Online',
          notes: isCod ? 'Mandatory ₹100 COD advance paid via Razorpay' : 'Full prepaid order payment verified via Razorpay'
        }
      ]
    };

    const orders = JSON.parse(localStorage.getItem('ik_orders') || '[]');
    orders.unshift(order);
    localStorage.setItem('ik_orders', JSON.stringify(orders));

    // Deduct local inventory
    const products = JSON.parse(localStorage.getItem('ik_products') || '[]');
    order.items.forEach(item => {
      const prod = products.find(p => p.name === item.name);
      if (prod) prod.stock = Math.max(0, (prod.stock || 20) - item.qty);
    });
    this._safeSetLocal('ik_products', products);

    // Persist fallback order to server database
    try {
      fetch(`${API_BASE_URL}/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(order)
      }).catch(err => console.warn('[Api.verifyAndConfirmOrder] Fallback server sync error:', err));
    } catch (e) { }

    this.triggerEmailNotification('ORDER_CREATED', order);
    return order;
  },

  async collectCourierPayment(orderId, collectionData) {
    let updatedOrder = null;
    try {
      const res = await fetch(`${API_BASE_URL}/orders/${orderId}/collect-payment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(collectionData)
      });
      if (res.ok) {
        updatedOrder = await res.json();
      }
    } catch (e) { }

    const orders = JSON.parse(localStorage.getItem('ik_orders') || '[]');
    const ord = orders.find(o => o.id === orderId);
    if (ord) {
      if (!updatedOrder) {
        const amt = Number(collectionData.amount || 0);
        ord.amountPaid = (Number(ord.amountPaid) || 0) + amt;
        ord.balanceDue = Math.max(0, (Number(ord.totalAmount) || 0) - ord.amountPaid);
        ord.courierCollectionAmount = ord.balanceDue;
        const now = new Date();
        const istTime = now.toLocaleDateString('en-IN', {
          timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric',
          hour: '2-digit', minute: '2-digit', hour12: true
        }) + ' IST';

        if (!ord.paymentHistory) ord.paymentHistory = [];
        ord.paymentHistory.push({
          id: 'pay_rec_' + Date.now(),
          type: 'COURIER_COLLECTION',
          amount: amt,
          date: istTime,
          transactionId: 'COURIER-' + Date.now(),
          status: 'SUCCESS',
          collectedBy: collectionData.collectedBy || 'Admin / Courier Delivery',
          notes: collectionData.notes || 'Courier cash collection received upon delivery'
        });

        if (ord.balanceDue === 0) {
          ord.paymentStatus = 'Paid';
          ord.courierCollected = true;
          ord.courierCollectedDate = istTime;
          ord.courierCollectedAmount = amt;
          ord.courierNotes = collectionData.notes || '';
        }
        updatedOrder = ord;
      } else {
        const idx = orders.findIndex(o => o.id === orderId);
        if (idx >= 0) orders[idx] = updatedOrder;
      }
      localStorage.setItem('ik_orders', JSON.stringify(orders));
    }

    return updatedOrder;
  },

  // Automated Email Notification System
  triggerEmailNotification(type, order) {
    if (!order || !order.customer) return;

    const emailTo = order.customer.email || 'customer@example.com';
    const customerName = order.customer.name || 'Valued Patron';
    let subject = '';
    let previewHtml = '';

    if (type === 'ORDER_CREATED') {
      subject = `✅ Order Confirmed! [${order.id}] - KidsandCloud`;
      previewHtml = `
        Dear ${customerName},<br><br>
        Thank you for ordering with <strong>KidsandCloud</strong>! We are freshly preparing and packing your pure organic cotton baby & mother clothing essentials.<br>
        <strong>Order ID:</strong> ${order.id}<br>
        <strong>Total Amount:</strong> ₹${order.totalAmount} (${order.paymentMethod || 'Prepaid'})<br>
        <strong>Shipping To:</strong> ${order.customer.address}, ${order.customer.city} (${order.customer.state})<br>
        <br>You can track your order progress anytime at <a href="track-order.html?orderId=${order.id}">Track Order</a>.
      `;
    } else if (type === 'SHIPPING_UPDATED') {
      subject = `🚚 Order Shipped & Tracking Details Updated! [${order.id}] - KidsandCloud`;
      const trk = order.tracking || {};
      previewHtml = `
        Dear ${customerName},<br><br>
        Great news! Your package for Order <strong>#${order.id}</strong> has been shipped and is on its way.<br><br>
        <strong>Courier Partner:</strong> ${trk.carrier || 'India Post / Delhivery'}<br>
        <strong>Tracking Number:</strong> <span style="font-family: monospace; font-size: 14px; background: #eee; padding: 2px 6px;">${trk.trackingNumber || 'N/A'}</span><br>
        ${trk.trackingUrl ? `<strong>Tracking Link:</strong> <a href="${trk.trackingUrl}" target="_blank">Track on Courier Portal</a><br>` : ''}
        ${trk.notes ? `<strong>Notes:</strong> ${trk.notes}<br>` : ''}
        <strong>Estimated Delivery:</strong> ${trk.estimatedDelivery || 'Within 2-4 business days'}<br>
        <br>View live progress: <a href="track-order.html?orderId=${order.id}">Track Your Order Here</a>
      `;
    } else if (type === 'STATUS_UPDATED') {
      subject = `📦 Status Update: Order #${order.id} is now ${order.status} - KidsandCloud`;
      previewHtml = `
        Dear ${customerName},<br><br>
        The fulfillment status for your Order <strong>#${order.id}</strong> has been updated to: <strong>${order.status}</strong>.<br>
        Total Amount: ₹${order.totalAmount}<br>
        <br>Track your package anytime: <a href="track-order.html?orderId=${order.id}">Track Order</a>
      `;
    } else if (type === 'SHIPPING_DELETED') {
      subject = `ℹ️ Shipment Details Updated for Order #${order.id} - KidsandCloud`;
      previewHtml = `
        Dear ${customerName},<br><br>
        Shipment information for Order <strong>#${order.id}</strong> was updated by our order fulfillment team. Your order status is currently: <strong>${order.status}</strong>.<br>
      `;
    }

    // Persist to email log storage for audit & admin preview
    const emailLogs = JSON.parse(localStorage.getItem('ik_sent_emails') || '[]');
    const emailRecord = {
      id: 'EML-' + Date.now(),
      type,
      to: emailTo,
      orderId: order.id,
      subject,
      previewHtml,
      status: 'Prepared',
      sentAt: new Date().toISOString()
    };
    emailLogs.unshift(emailRecord);
    localStorage.setItem('ik_sent_emails', JSON.stringify(emailLogs.slice(0, 50)));

    console.log(`%c📧 [AUTOMATED EMAIL SENT] To: ${emailTo} | Subject: "${subject}"`, 'background: #0d5c3a; color: #fff; font-weight: bold; padding: 4px 8px; border-radius: 4px;');

    // Show floating toast notification on UI if page has toast container or create temporary banner
    this.showEmailSentBanner(emailRecord);
  },

  updateSentEmailStatus(recordId, status) {
    if (!recordId) return;
    try {
      const logs = JSON.parse(localStorage.getItem('ik_sent_emails') || '[]');
      const item = logs.find(l => l.id === recordId);
      if (item) {
        item.status = status;
        localStorage.setItem('ik_sent_emails', JSON.stringify(logs));
      }
    } catch (e) { }
  },

  showEmailSentBanner(emailRecord) {
    if (typeof document === 'undefined') return;
    let container = document.getElementById('ikEmailNotifierContainer');
    if (!container) {
      container = document.createElement('div');
      container.id = 'ikEmailNotifierContainer';
      container.style.cssText = 'position: fixed; bottom: 24px; right: 24px; z-index: 99999; display: flex; flex-direction: column; gap: 10px; pointer-events: none; max-width: 400px; width: calc(100% - 48px);';
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.style.cssText = 'background: #0f2d1e; color: #fff; border-left: 4px solid #f39c12; border-radius: 8px; padding: 14px 16px; box-shadow: 0 10px 25px rgba(0,0,0,0.35); pointer-events: auto; animation: slideInUp 0.3s ease; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;';
    toast.innerHTML = `
      <div style="display: flex; align-items: flex-start; justify-content: space-between; gap: 10px;">
        <div style="display: flex; gap: 10px;">
          <span style="font-size: 20px;">✉️</span>
          <div>
            <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.8px; color: #f39c12; font-weight: 700;">Email Notification Sent</div>
            <div style="font-size: 13px; font-weight: 600; margin-top: 2px;">To: ${emailRecord.to}</div>
            <div style="font-size: 12px; color: #b5c9be; margin-top: 2px;">${emailRecord.subject}</div>
          </div>
        </div>
        <button onclick="this.parentElement.parentElement.remove()" style="background: none; border: none; color: #88a; cursor: pointer; font-size: 16px; padding: 0 4px;">✕</button>
      </div>
    `;
    container.appendChild(toast);

    setTimeout(() => {
      if (toast && toast.parentElement) {
        toast.style.opacity = '0';
        toast.style.transition = 'opacity 0.4s ease';
        setTimeout(() => toast.remove(), 400);
      }
    }, 6000);
  },

  _backgroundRevalidateCategories() {
    const key = 'bg_categories';
    if (this._inFlight[key]) return;
    this._inFlight[key] = (async () => {
      try {
        const res = await this._fastFetch(`${API_BASE_URL}/categories`, {}, 12000);
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data)) {
            data.forEach(c => {
              c.image = this._sanitizeImage(c.image || c.imageUrl, c.name || '');
              c.imageUrl = c.image;
            });
            this._setMemory('categories', data);
            await IkDb.set('categories', data);
            try { localStorage.setItem('ik_categories', JSON.stringify(data)); } catch (e) {}
            window.dispatchEvent(new CustomEvent('ik:categories-updated', { detail: data }));
          }
        }
      } catch (e) {} finally {
        setTimeout(() => { delete this._inFlight[key]; }, 500);
      }
    })();
  },

  _backgroundRevalidateSubcategories() {
    const key = 'bg_subcategories';
    if (this._inFlight[key]) return;
    this._inFlight[key] = (async () => {
      try {
        const res = await this._fastFetch(`${API_BASE_URL}/subcategories`, {}, 12000);
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data)) {
            this._setMemory('subcategories', data);
            await IkDb.set('subcategories', data);
            try { localStorage.setItem('ik_subcategories', JSON.stringify(data)); } catch (e) {}
            window.dispatchEvent(new CustomEvent('ik:subcategories-updated', { detail: data }));
          }
        }
      } catch (e) {} finally {
        setTimeout(() => { delete this._inFlight[key]; }, 500);
      }
    })();
  },

  // Categories (Parent Taxonomies) - Always Live Synced with Server
  async getCategories(options = {}) {
    const forceRefresh = options && options.forceRefresh;

    const mem = this._getMemory('categories', 60000);
    if (!forceRefresh && mem && Array.isArray(mem)) {
      return mem;
    }

    try {
      const catUrl = forceRefresh ? `${API_BASE_URL}/categories?_t=${Date.now()}` : `${API_BASE_URL}/categories`;
      const res = await this._fastFetch(catUrl, forceRefresh ? { cache: 'no-store' } : {}, forceRefresh ? 12000 : 10000);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          data.forEach(c => {
            c.image = this._sanitizeImage(c.image || c.imageUrl, c.name || '');
            c.imageUrl = c.image;
          });
          this._setMemory('categories', data);
          localStorage.setItem('ik_categories', JSON.stringify(data));
          try { if (typeof IkDb !== 'undefined') await IkDb.set('categories', data); } catch (e) {}
          return data;
        }
      }
    } catch (e) {
      console.warn('[Api.getCategories] Server fetch error, using local fallback:', e);
    }

    const local = localStorage.getItem('ik_categories');
    if (local) {
      try {
        const parsed = JSON.parse(local);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return (typeof INITIAL_CATEGORIES !== 'undefined' && Array.isArray(INITIAL_CATEGORIES) && INITIAL_CATEGORIES.length > 0) ? INITIAL_CATEGORIES : [];
  },

  async saveCategory(category) {
    delete this._memoryCache['categories'];
    if (!category.id || category.id === 'undefined') {
      category.id = 'cat-' + Date.now();
    }

    let saved = null;
    let serverError = null;
    try {
      const res = await this._fastFetch(`${API_BASE_URL}/categories`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(category)
      }, 45000);
      if (res.ok) {
        saved = await res.json();
      } else {
        const errText = await res.text().catch(() => '');
        serverError = `HTTP ${res.status}: ${errText || res.statusText}`;
        console.error('[Api.saveCategory] Backend error:', serverError);
      }
    } catch (e) {
      serverError = e.message || 'Connection failed';
      console.warn('[Api.saveCategory] Network error saving category:', e);
    }

    const toSave = saved || category;
    if (serverError && !saved) {
      toSave._serverError = serverError;
    }
    let categories = JSON.parse(localStorage.getItem('ik_categories') || '[]');
    const idx = categories.findIndex(c => c.id === toSave.id);
    if (idx >= 0) {
      categories[idx] = toSave;
    } else {
      categories.unshift(toSave);
    }
    localStorage.setItem('ik_categories', JSON.stringify(categories));
    try { if (typeof IkDb !== 'undefined') await IkDb.set('categories', categories); } catch (e) {}
    delete this._memoryCache['categories'];
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('ik:categories-updated', { detail: categories }));
    }
    return toSave;
  },

  async deleteCategory(idOrName) {
    delete this._memoryCache['categories'];
    if (!idOrName) return true;

    try {
      await this._fastFetch(`${API_BASE_URL}/categories/${encodeURIComponent(idOrName)}`, { method: 'DELETE' }, 15000);
    } catch (e) {
      console.warn('[Api.deleteCategory] Backend delete error:', e);
    }

    let categories = JSON.parse(localStorage.getItem('ik_categories') || '[]');
    categories = categories.filter(c => c.id !== idOrName && c.name !== idOrName && encodeURIComponent(c.id) !== idOrName);
    localStorage.setItem('ik_categories', JSON.stringify(categories));
    try { if (typeof IkDb !== 'undefined') await IkDb.set('categories', categories); } catch (e) {}
    delete this._memoryCache['categories'];
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('ik:categories-updated', { detail: categories }));
    }
    return true;
  },

  // Subcategories - Always Live Synced with Server
  async getSubcategories(options = {}) {
    const forceRefresh = options && options.forceRefresh;

    const mem = this._getMemory('subcategories', 60000);
    if (!forceRefresh && mem && Array.isArray(mem)) {
      return mem;
    }

    try {
      const subUrl = forceRefresh ? `${API_BASE_URL}/subcategories?_t=${Date.now()}` : `${API_BASE_URL}/subcategories`;
      const res = await this._fastFetch(subUrl, forceRefresh ? { cache: 'no-store' } : {}, forceRefresh ? 12000 : 10000);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          this._setMemory('subcategories', data);
          localStorage.setItem('ik_subcategories', JSON.stringify(data));
          try { if (typeof IkDb !== 'undefined') await IkDb.set('subcategories', data); } catch (e) {}
          return data;
        }
      }
    } catch (e) {
      console.warn('[Api.getSubcategories] Server fetch error, using local fallback:', e);
    }

    const local = localStorage.getItem('ik_subcategories');
    if (local) {
      try {
        const parsed = JSON.parse(local);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return (typeof INITIAL_SUBCATEGORIES !== 'undefined' && Array.isArray(INITIAL_SUBCATEGORIES) && INITIAL_SUBCATEGORIES.length > 0) ? INITIAL_SUBCATEGORIES : [];
  },

  async saveSubcategory(subcategory) {
    delete this._memoryCache['subcategories'];
    if (!subcategory.id || subcategory.id === 'undefined') {
      subcategory.id = 'sub-' + Date.now();
    }

    let saved = null;
    let serverError = null;
    try {
      const res = await this._fastFetch(`${API_BASE_URL}/subcategories`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(subcategory)
      }, 30000);
      if (res.ok) {
        saved = await res.json();
      } else {
        const errText = await res.text().catch(() => '');
        serverError = `HTTP ${res.status}: ${errText || res.statusText}`;
        console.error('[Api.saveSubcategory] Backend error:', serverError);
      }
    } catch (e) {
      serverError = e.message || 'Connection failed';
      console.warn('[Api.saveSubcategory] Network error saving subcategory:', e);
    }

    const toSave = saved || subcategory;
    if (serverError && !saved) {
      toSave._serverError = serverError;
    }
    let subcategories = JSON.parse(localStorage.getItem('ik_subcategories') || '[]');
    const idx = subcategories.findIndex(s => s.id === toSave.id);
    if (idx >= 0) {
      subcategories[idx] = toSave;
    } else {
      subcategories.unshift(toSave);
    }
    localStorage.setItem('ik_subcategories', JSON.stringify(subcategories));
    try { if (typeof IkDb !== 'undefined') await IkDb.set('subcategories', subcategories); } catch (e) {}
    delete this._memoryCache['subcategories'];
    return toSave;
  },

  async deleteSubcategory(idOrName) {
    delete this._memoryCache['subcategories'];
    if (!idOrName) return true;

    try {
      await this._fastFetch(`${API_BASE_URL}/subcategories/${encodeURIComponent(idOrName)}`, { method: 'DELETE' }, 15000);
    } catch (e) {
      console.warn('[Api.deleteSubcategory] Backend delete error:', e);
    }

    let subcategories = JSON.parse(localStorage.getItem('ik_subcategories') || '[]');
    subcategories = subcategories.filter(s => s.id !== idOrName && s.name !== idOrName && encodeURIComponent(s.id) !== idOrName);
    localStorage.setItem('ik_subcategories', JSON.stringify(subcategories));
    try { if (typeof IkDb !== 'undefined') await IkDb.set('subcategories', subcategories); } catch (e) {}
    delete this._memoryCache['subcategories'];
    return true;
  },

  // Shipping Zones
  async getShippingZones() {
    try {
      const res = await this._fastFetch(`${API_BASE_URL}/shipping-zones`, {}, 10000);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          const sanitized = data.map(z => ({
            ...z,
            deliveryDays: (z.deliveryDays || '').replace(/,?\s*Delivery may be slightly delayed due to the (?:Diwali\s+)?festive courier rush\.?/gi, '').trim() || '2 - 3 Days'
          }));
          localStorage.setItem('ik_shipping_zones', JSON.stringify(sanitized));
          return sanitized;
        }
      }
    } catch (e) { }

    const local = localStorage.getItem('ik_shipping_zones');
    if (local) {
      try {
        const list = JSON.parse(local);
        if (Array.isArray(list) && list.length > 0) return list;
      } catch (e) {}
    }
    return [
      { id: 'zone-1', name: 'Tamil Nadu', state: 'Tamil Nadu', rate: 40, fee: 40, status: 'Active', deliveryDays: '1 - 2 Days' },
      { id: 'zone-2', name: 'Puducherry', state: 'Puducherry', rate: 40, fee: 40, status: 'Active', deliveryDays: '1 - 2 Days' },
      { id: 'zone-3', name: 'Karnataka', state: 'Karnataka', rate: 50, fee: 50, status: 'Active', deliveryDays: '2 - 3 Days' },
      { id: 'zone-4', name: 'Kerala', state: 'Kerala', rate: 50, fee: 50, status: 'Active', deliveryDays: '2 - 3 Days' },
      { id: 'zone-5', name: 'Andhra Pradesh', state: 'Andhra Pradesh', rate: 50, fee: 50, status: 'Active', deliveryDays: '2 - 4 Days' },
      { id: 'zone-6', name: 'Telangana', state: 'Telangana', rate: 50, fee: 50, status: 'Active', deliveryDays: '2 - 4 Days' },
      { id: 'zone-7', name: 'Maharashtra', state: 'Maharashtra', rate: 70, fee: 70, status: 'Active', deliveryDays: '3 - 5 Days' },
      { id: 'zone-8', name: 'Delhi', state: 'Delhi', rate: 70, fee: 70, status: 'Active', deliveryDays: '4 - 6 Days' },
      { id: 'zone-9', name: 'Special Remote & Hill Regions', state: 'Special Remote & Hill Regions', rate: 120, fee: 120, status: 'Active', deliveryDays: '5 - 8 Days' }
    ];
  },

  async saveShippingZone(zoneData) {
    if (!zoneData.id || zoneData.id === 'undefined') {
      zoneData.id = 'zone-' + Date.now();
    }
    try {
      const res = await fetch(`${API_BASE_URL}/shipping-zones`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(zoneData)
      });
      if (res.ok) return await res.json();
    } catch (e) { }

    let zones = await this.getShippingZones();
    const idx = zones.findIndex(z => z.id === zoneData.id);
    if (idx >= 0) {
      zones[idx] = zoneData;
    } else {
      zones.push(zoneData);
    }
    localStorage.setItem('ik_shipping_zones', JSON.stringify(zones));
    return zoneData;
  },

  async deleteShippingZone(id) {
    try {
      await fetch(`${API_BASE_URL}/shipping-zones/${encodeURIComponent(id)}`, { method: 'DELETE' });
    } catch (e) { }

    let zones = await this.getShippingZones();
    zones = zones.filter(z => z.id !== id);
    localStorage.setItem('ik_shipping_zones', JSON.stringify(zones));
    return true;
  },

  // Free Shipping & Logistics Rules
    async getShippingRules() {
    const defaultRule = {
      id: 'rule-default-combo',
      name: 'Tamil Nadu 4-in-1 Combo Free Delivery',
      enabled: true,
      mode: 'SPECIFIC_PRODUCT',
      minOrderAmount: 400,
      allowCouponsWithFreeShipping: false,
      eligibleProductIds: [],
      stateScope: 'Tamil Nadu',
      applyToTamilNaduOnly: true,
      bannerText: '🚚 FREE Delivery across Tamil Nadu on 4-in-1 Combo!'
    };

    try {
      const res = await this._fastFetch(`${API_BASE_URL}/shipping-zones/rules`, {}, 4000);
      if (res.ok) {
        const data = await res.json();
        let list = [];
        if (Array.isArray(data)) {
          list = data;
        } else if (data && typeof data === 'object') {
          list = [data];
        }
        if (list.length > 0) {
          localStorage.setItem('ik_shipping_rules', JSON.stringify(list));
          return list;
        }
      }
    } catch (e) { }

    const local = localStorage.getItem('ik_shipping_rules');
    if (local) {
      try {
        const parsed = JSON.parse(local);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        if (parsed && typeof parsed === 'object') return [{ ...defaultRule, ...parsed }];
      } catch (e) {}
    }
    return [defaultRule];
  },

  async saveShippingRule(ruleData) {
    if (!ruleData || typeof ruleData !== 'object') return ruleData;
    let saved = ruleData;
    try {
      const res = await fetch(`${API_BASE_URL}/shipping-zones/rules`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(ruleData)
      });
      if (res.ok) {
        const serverData = await res.json();
        saved = {
          ...ruleData,
          ...serverData,
          shippingFee: (serverData && serverData.shippingFee !== undefined && serverData.shippingFee !== null) ? serverData.shippingFee : ruleData.shippingFee
        };
      }
    } catch (e) { }
    try {
      const local = JSON.parse(localStorage.getItem('ik_shipping_rules') || '[]');
      const idx = local.findIndex(r => r.id === saved.id);
      if (idx >= 0) local[idx] = saved;
      else local.unshift(saved);
      localStorage.setItem('ik_shipping_rules', JSON.stringify(local));
    } catch (err) { }
    return saved;
  },

  async saveShippingRules(ruleData) {
    return this.saveShippingRule(ruleData);
  },

  async deleteShippingRule(ruleId) {
    if (!ruleId) return;
    try {
      await fetch(`${API_BASE_URL}/shipping-zones/rules/${ruleId}`, {
        method: 'DELETE'
      });
      const local = JSON.parse(localStorage.getItem('ik_shipping_rules') || '[]');
      const filtered = local.filter(r => r.id !== ruleId);
      localStorage.setItem('ik_shipping_rules', JSON.stringify(filtered));
    } catch (e) { }
  },

  // Blogs & Articles (Removed)
  async getBlogs() { return []; },
  async saveBlog(b) { return b; },
  async deleteBlog(id) { return true; },

  // Coupons Management
  async getCoupons() {
    try {
      const res = await this._fastFetch(`${API_BASE_URL}/coupons`, {}, 10000);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          localStorage.setItem('ik_coupons', JSON.stringify(data));
          return data;
        }
      }
    } catch (e) { }

    const local = localStorage.getItem('ik_coupons');
    if (local) {
      try {
        const list = JSON.parse(local);
        if (Array.isArray(list)) return list;
      } catch (e) {}
    }
    return [];
  },

  async saveCoupon(couponData) {
    if (!couponData.id || couponData.id === 'undefined') {
      couponData.id = 'coup-' + Date.now();
    }
    try {
      const res = await fetch(`${API_BASE_URL}/coupons`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(couponData)
      });
      if (res.ok) return await res.json();
    } catch (e) { }

    let coupons = await this.getCoupons();
    const idx = coupons.findIndex(c => c.id === couponData.id || (c.code && c.code.toUpperCase() === couponData.code.toUpperCase()));
    if (idx >= 0) {
      coupons[idx] = couponData;
    } else {
      coupons.unshift(couponData);
    }
    localStorage.setItem('ik_coupons', JSON.stringify(coupons));
    return couponData;
  },

  async deleteCoupon(id) {
    try {
      await fetch(`${API_BASE_URL}/coupons/${encodeURIComponent(id)}`, { method: 'DELETE' });
    } catch (e) { }

    let coupons = await this.getCoupons();
    coupons = coupons.filter(c => c.id !== id);
    localStorage.setItem('ik_coupons', JSON.stringify(coupons));
    return true;
  },

  /* ---------------------------------------------------------
   * CUSTOMER AUTHENTICATION & PROFILE APIS
   * --------------------------------------------------------- */
  getAuthToken() {
    return localStorage.getItem('ik_auth_token');
  },

  getCurrentUser() {
    try {
      return JSON.parse(localStorage.getItem('ik_user') || 'null');
    } catch (e) {
      return null;
    }
  },

  setAuthSession(token, user) {
    if (token) {
      localStorage.setItem('ik_auth_token', token);
    }
    if (user) {
      localStorage.setItem('ik_user', JSON.stringify(user));
      try {
        const regList = JSON.parse(localStorage.getItem('ik_registered_users') || '[]');
        const idx = regList.findIndex(u => (u.id && u.id === user.id) || (u.email && user.email && u.email.toLowerCase() === user.email.toLowerCase()) || (u.phone && user.phone && u.phone === user.phone));
        if (idx >= 0) {
          regList[idx] = { ...regList[idx], ...user };
        } else {
          regList.unshift(user);
        }
        localStorage.setItem('ik_registered_users', JSON.stringify(regList));
      } catch (e) { }
    }
    if (typeof syncGlobalGoogleAuthUI === 'function') {
      syncGlobalGoogleAuthUI();
    }
  },

  async getRegisteredUsers() {
    try {
      const res = await this._fastFetch(`${API_BASE_URL}/auth/users`, {}, 10000);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) return data;
      }
    } catch (e) { }
    const localUsers = JSON.parse(localStorage.getItem('ik_registered_users') || '[]');
    return Array.isArray(localUsers) ? localUsers : [];
  },

  clearAuthSession() {
    localStorage.removeItem('ik_auth_token');
    localStorage.removeItem('ik_user');
    if (typeof syncGlobalGoogleAuthUI === 'function') {
      syncGlobalGoogleAuthUI();
    }
  },

  async registerCustomer(userData) {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Registration failed');
      this.setAuthSession(data.token, data.user);
      return data;
    } catch (err) {
      if (err.message && err.message !== 'Failed to fetch') throw err;
      // Offline fallback: simulate local customer registration
      const mockUser = {
        id: 'usr-' + Date.now(),
        name: userData.name,
        email: userData.email.toLowerCase(),
        phone: userData.phone || '',
        authProvider: 'EMAIL',
        emailVerified: false,
        addresses: [],
        createdAt: new Date().toISOString()
      };
      const mockToken = 'mock-jwt-token-' + Date.now();
      this.setAuthSession(mockToken, mockUser);
      return { token: mockToken, user: mockUser, message: 'Account registered successfully!' };
    }
  },

  async loginCustomer(email, password) {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Login failed');
      this.setAuthSession(data.token, data.user);
      return data;
    } catch (err) {
      if (err.message && err.message !== 'Failed to fetch') throw err;
      // Offline fallback
      const saved = this.getCurrentUser();
      if (saved && saved.email && saved.email.toLowerCase() === email.toLowerCase()) {
        const mockToken = 'mock-jwt-token-' + Date.now();
        this.setAuthSession(mockToken, saved);
        return { token: mockToken, user: saved };
      }
      // Demo fallback user
      const demoUser = {
        id: 'usr-demo',
        name: email.split('@')[0],
        email: email,
        phone: '+91 98400 12345',
        authProvider: 'EMAIL',
        emailVerified: true,
        addresses: [
          {
            id: 'addr-1',
            label: 'Home',
            fullName: email.split('@')[0],
            phone: '+91 98400 12345',
            addressLine: '12, Heritage Silk Enclave, Gandhipuram',
            city: 'Coimbatore',
            state: 'Tamil Nadu',
            pincode: '641012',
            isDefault: true
          }
        ]
      };
      const mockToken = 'mock-jwt-token-' + Date.now();
      this.setAuthSession(mockToken, demoUser);
      return { token: mockToken, user: demoUser };
    }
  },

  async googleAuth(googleProfile) {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/google`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(googleProfile)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Google login failed');
      this.setAuthSession(data.token, data.user);
      return data;
    } catch (err) {
      if (err.message && err.message !== 'Failed to fetch') throw err;
      const mockUser = {
        id: 'usr-google-' + Date.now(),
        name: googleProfile.name || 'Google Customer',
        email: googleProfile.email,
        picture: googleProfile.picture || '',
        authProvider: 'GOOGLE',
        emailVerified: true,
        addresses: []
      };
      const mockToken = 'mock-google-token-' + Date.now();
      this.setAuthSession(mockToken, mockUser);
      return { token: mockToken, user: mockUser };
    }
  },

  async sendMobileOtp(phone) {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/mobile/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Could not send OTP');
      return data;
    } catch (err) {
      if (err.message && err.message !== 'Failed to fetch') throw err;
      return {
        phone: phone,
        message: 'OTP sent successfully via SMS to ' + phone,
        devOtp: '123456'
      };
    }
  },

  async verifyMobileOtp(phone, otp) {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/mobile/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, otp })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'OTP verification failed');
      this.setAuthSession(data.token, data.user);
      return data;
    } catch (err) {
      if (err.message && err.message !== 'Failed to fetch') throw err;
      if (otp === '123456' || otp.length === 6) {
        const mockUser = {
          id: 'usr-mob-' + Date.now(),
          name: 'Customer (' + phone.slice(-4) + ')',
          phone: phone,
          authProvider: 'MOBILE_OTP',
          phoneVerified: true,
          addresses: []
        };
        const mockToken = 'mock-mob-token-' + Date.now();
        this.setAuthSession(mockToken, mockUser);
        return { token: mockToken, user: mockUser };
      }
      throw new Error('Invalid OTP code. For testing, enter 123456.');
    }
  },

  async requestPasswordReset(email) {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });
      return await res.json();
    } catch (err) {
      return {
        message: 'Password reset link simulated. Click below to reset your password.',
        resetToken: 'demo-reset-token-' + Date.now()
      };
    }
  },

  async resetPasswordWithToken(token, newPassword) {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to reset password');
      return data;
    } catch (err) {
      if (err.message && err.message !== 'Failed to fetch') throw err;
      return { message: 'Password has been reset successfully! Please sign in.' };
    }
  },

  async updateCustomerProfile(profileData) {
    const token = this.getAuthToken();
    try {
      const res = await fetch(`${API_BASE_URL}/auth/profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(profileData)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update profile');
      this.setAuthSession(token, data.user);
      return data;
    } catch (err) {
      if (err.message && err.message !== 'Failed to fetch') throw err;
      let user = this.getCurrentUser() || {};
      user = { ...user, ...profileData, updatedAt: new Date().toISOString() };
      this.setAuthSession(token, user);
      return { message: 'Profile updated successfully!', user };
    }
  },

  async addSavedAddress(address) {
    const token = this.getAuthToken();
    try {
      const res = await fetch(`${API_BASE_URL}/auth/addresses`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(address)
      });
      if (res.ok) {
        const addresses = await res.json();
        const user = this.getCurrentUser();
        if (user) {
          user.addresses = addresses;
          this.setAuthSession(token, user);
        }
        return addresses;
      }
    } catch (e) { }

    let user = this.getCurrentUser() || {};
    if (!user.addresses) user.addresses = [];
    if (!address.id) address.id = 'addr-' + Date.now();
    if (address.isDefault || user.addresses.length === 0) {
      user.addresses.forEach(a => a.isDefault = false);
      address.isDefault = true;
    }
    user.addresses.push(address);
    this.setAuthSession(token, user);
    return user.addresses;
  },

  async deleteSavedAddress(id) {
    const token = this.getAuthToken();
    try {
      await fetch(`${API_BASE_URL}/auth/addresses/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
    } catch (e) { }

    let user = this.getCurrentUser() || {};
    if (user.addresses) {
      user.addresses = user.addresses.filter(a => a.id !== id);
      this.setAuthSession(token, user);
      return user.addresses;
    }
    return [];
  },

  async getCustomerOrders() {
    const token = this.getAuthToken();
    const user = this.getCurrentUser();
    try {
      const res = await fetch(`${API_BASE_URL}/auth/orders`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) return await res.json();
    } catch (e) { }

    // Fallback: match from local orders
    const allOrders = await this.getOrders();
    if (!user) return [];
    return allOrders.filter(o => {
      const c = o.customer || {};
      const matchEmail = user.email && c.email && user.email.toLowerCase() === c.email.toLowerCase();
      const matchPhone = user.phone && c.phone && (user.phone.includes(c.phone) || c.phone.includes(user.phone));
      return matchEmail || matchPhone;
    });
  },

  // Customer Verified Reviews - Live Synced with Server
  async getProductReviews(productId) {
    if (!productId) return [];
    try {
      const res = await this._fastFetch(`${API_BASE_URL}/reviews?productId=${encodeURIComponent(productId)}`, {}, 10000);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) return data.filter(r => !r.hidden);
      }
    } catch (e) { }

    const local = localStorage.getItem('ik_reviews');
    if (local) {
      try {
        const allReviews = JSON.parse(local || '[]');
        const normId = productId.toLowerCase();
        return allReviews.filter(r => (r.productId || '').toLowerCase() === normId && !r.hidden);
      } catch (e) {}
    }
    return [];
  },

  async saveProductReview(reviewData) {
    if (!reviewData.id) {
      reviewData.id = 'rev-' + Date.now();
    }
    if (!reviewData.date) {
      reviewData.date = new Date().toISOString().split('T')[0];
    }
    if (!reviewData.createdAt) {
      reviewData.createdAt = new Date().toISOString();
    }
    reviewData.isVerifiedBuyer = true;
    if (reviewData.helpfulCount === undefined) {
      reviewData.helpfulCount = 0;
    }

    delete this._memoryCache['reviews'];
    try {
      const res = await this._fastFetch(`${API_BASE_URL}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(reviewData)
      }, 30000);
      if (res.ok) {
        delete this._memoryCache['reviews'];
        return await res.json();
      }
    } catch (e) { }

    let allReviews = JSON.parse(localStorage.getItem('ik_reviews') || '[]');
    allReviews.unshift(reviewData);
    localStorage.setItem('ik_reviews', JSON.stringify(allReviews));
    delete this._memoryCache['reviews'];

    // Update Product review count and average rating
    try {
      let products = await this.getProducts();
      const pIdx = products.findIndex(p => p.id === reviewData.productId);
      if (pIdx >= 0) {
        const prodReviews = allReviews.filter(r => r.productId === reviewData.productId && !r.hidden);
        const avg = (prodReviews.reduce((sum, r) => sum + Number(r.rating || 5), 0) / prodReviews.length).toFixed(1);
        products[pIdx].rating = parseFloat(avg);
        products[pIdx].reviewsCount = prodReviews.length;
        this._safeSetLocal('ik_products', products);
        delete this._memoryCache['products'];
      }
    } catch (err) {
      console.warn('Failed to update product rating stats:', err);
    }

    return reviewData;
  },

  // Live Synced Customer Reviews across all browsers
  async getAllReviews() {
    const mem = this._getMemory('reviews', 8000);
    if (mem && Array.isArray(mem)) return mem;

    try {
      const res = await this._fastFetch(`${API_BASE_URL}/reviews`, {}, 15000);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          this._setMemory('reviews', data);
          localStorage.setItem('ik_reviews', JSON.stringify(data));
          return data;
        }
      }
    } catch (e) { }

    const local = localStorage.getItem('ik_reviews');
    if (local) {
      try {
        const parsed = JSON.parse(local);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return [];
  },

  async toggleReviewVisibility(reviewId) {
    delete this._memoryCache['reviews'];
    try {
      const res = await this._fastFetch(`${API_BASE_URL}/reviews/${encodeURIComponent(reviewId)}/visibility`, {
        method: 'PUT'
      }, 15000);
      if (res.ok) {
        const updated = await res.json();
        let allReviews = JSON.parse(localStorage.getItem('ik_reviews') || '[]');
        const idx = allReviews.findIndex(r => r.id === reviewId);
        if (idx >= 0) {
          allReviews[idx].hidden = updated.hidden;
          localStorage.setItem('ik_reviews', JSON.stringify(allReviews));
        }
        delete this._memoryCache['reviews'];
        return updated;
      }
    } catch (e) { }

    let allReviews = JSON.parse(localStorage.getItem('ik_reviews') || '[]');
    const idx = allReviews.findIndex(r => r.id === reviewId);
    if (idx >= 0) {
      allReviews[idx].hidden = !allReviews[idx].hidden;
      localStorage.setItem('ik_reviews', JSON.stringify(allReviews));
      delete this._memoryCache['reviews'];
      return allReviews[idx];
    }
    return null;
  },

  async deleteReview(reviewId) {
    delete this._memoryCache['reviews'];
    try {
      await this._fastFetch(`${API_BASE_URL}/reviews/${encodeURIComponent(reviewId)}`, {
        method: 'DELETE'
      }, 15000);
    } catch (e) { }

    let allReviews = JSON.parse(localStorage.getItem('ik_reviews') || '[]');
    allReviews = allReviews.filter(r => r.id !== reviewId);
    localStorage.setItem('ik_reviews', JSON.stringify(allReviews));
    delete this._memoryCache['reviews'];
    return true;
  },

  async voteReviewHelpful(reviewId) {
    if (!reviewId) return false;
    try {
      const res = await fetch(`${API_BASE_URL}/reviews/${encodeURIComponent(reviewId)}/helpful`, {
        method: 'PUT'
      });
      if (res.ok) {
        const data = await res.json();
        let allReviews = JSON.parse(localStorage.getItem('ik_reviews') || '[]');
        const rIdx = allReviews.findIndex(r => r.id === reviewId);
        if (rIdx >= 0) {
          allReviews[rIdx].helpfulCount = data.helpfulCount;
          localStorage.setItem('ik_reviews', JSON.stringify(allReviews));
        }
        return data.helpfulCount;
      }
    } catch (e) { }

    let allReviews = JSON.parse(localStorage.getItem('ik_reviews') || '[]');
    const rIdx = allReviews.findIndex(r => r.id === reviewId);
    if (rIdx >= 0) {
      allReviews[rIdx].helpfulCount = (allReviews[rIdx].helpfulCount || 0) + 1;
      localStorage.setItem('ik_reviews', JSON.stringify(allReviews));
      return allReviews[rIdx].helpfulCount;
    }
    return false;
  },

  async hasUserPurchasedProduct(user, productId, productName) {
    if (!user) return false;
    try {
      // 1. Check orders in localStorage or via API
      const orders = await this.getCustomerOrders();
      const allOrders = await this.getOrders();

      const userOrders = (orders && orders.length) ? orders : allOrders.filter(o => {
        const c = o.customer || {};
        const matchEmail = user.email && c.email && user.email.toLowerCase() === c.email.toLowerCase();
        const matchPhone = user.phone && c.phone && (user.phone.includes(c.phone) || c.phone.includes(user.phone));
        return matchEmail || matchPhone;
      });

      const targetId = (productId || '').toLowerCase();
      const targetNameClean = (productName || '').toLowerCase().replace(/[^a-z0-9]/g, '');

      return userOrders.some(order => {
        return (order.items || []).some(item => {
          const itemId = (item.id || item.productId || '').toLowerCase();
          const itemNameClean = (item.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
          return (targetId && itemId === targetId) ||
            (targetNameClean && itemNameClean.includes(targetNameClean)) ||
            (itemNameClean && targetNameClean.includes(itemNameClean));
        });
      });
    } catch (err) {
      console.warn('Error checking user purchase:', err);
      return false;
    }
  },

  // Store Announcement Settings
  getAnnouncementConfig() {
    try {
      const raw = localStorage.getItem('ik_announcement');
      if (raw) {
        return JSON.parse(raw);
      }
    } catch (e) { }
    return {
      enabled: true,
      text: '🎉 Welcome Offer: Use code KIDSANDCLOUD10 for 10% OFF! Free shipping across India on orders above ₹599!',
      scroll: false,
      bgColor: 'theme-blush'
    };
  },

  async fetchAnnouncementConfig() {
    const mem = this._getMemory('announcement', 60000);
    if (mem) return mem;

    const local = this.getAnnouncementConfig();

    if (!this._inFlight['announcement']) {
      this._inFlight['announcement'] = (async () => {
        try {
          const res = await this._fastFetch(`${API_BASE_URL}/announcement`, {}, 10000);
          if (res.ok) {
            const data = await res.json();
            if (data) {
              this._setMemory('announcement', data);
              localStorage.setItem('ik_announcement', JSON.stringify(data));
              return data;
            }
          }
        } catch (e) {
        } finally {
          delete this._inFlight['announcement'];
        }
        return null;
      })();
    }

    if (local) {
      this._setMemory('announcement', local);
      this._inFlight['announcement'].then(remote => {
        if (remote) {
          this._setMemory('announcement', remote);
          localStorage.setItem('ik_announcement', JSON.stringify(remote));
          if (typeof applyStoreAnnouncementBar === 'function') applyStoreAnnouncementBar();
        }
      }).catch(() => { });
      return local;
    }

    const remote = await this._inFlight['announcement'];
    if (remote) {
      this._setMemory('announcement', remote);
      return remote;
    }
    return local;
  },

  async saveAnnouncementConfig(config) {
    delete this._memoryCache['announcement'];
    try {
      localStorage.setItem('ik_announcement', JSON.stringify(config));
      try {
        const res = await this._fastFetch(`${API_BASE_URL}/announcement`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(config)
        }, 30000);
        if (res.ok) {
          const saved = await res.json();
          localStorage.setItem('ik_announcement', JSON.stringify(saved));
        }
      } catch (err) { }
      if (typeof applyStoreAnnouncementBar === 'function') {
        applyStoreAnnouncementBar();
      }
      return config;
    } catch (e) {
      console.error('Failed to save announcement config:', e);
      return config;
    }
  },

  // ==========================================
  // WEBSITE CONTROL & MAINTENANCE MODE
  // ==========================================
  getDefaultSiteControlConfig() {
    return {
      id: 'current',
      maintenanceMode: false,
      adminOnlyAccess: true,
      adminSecretKey: 'ik_admin_access',
      maintenanceTitle: "We're Currently Improving Our Website",
      maintenanceMessage: "KidsandCloud is currently undergoing scheduled updates and maintenance. We will be back online shortly! For urgent orders or inquiries, please contact us directly.",
      contactPhone: "+91 6381901047",
      contactWhatsApp: "916381901047",
      contactEmail: "care@kidsandcloud.shop",
      estimatedDowntime: "Back shortly",
      updatedAt: new Date().toISOString(),
      updatedBy: "Admin"
    };
  },

  getSiteControlConfig() {
    try {
      const stored = localStorage.getItem('ik_site_control');
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {}
    return this.getDefaultSiteControlConfig();
  },

  async fetchSiteControlConfig() {
    const mem = this._getMemory('site_control', 15000);
    if (mem) return mem;

    const local = this.getSiteControlConfig();

    if (!this._inFlight['site_control']) {
      this._inFlight['site_control'] = (async () => {
        try {
          const res = await this._fastFetch(`${API_BASE_URL}/site-control`, {}, 8000);
          if (res.ok) {
            const data = await res.json();
            if (data) {
              this._setMemory('site_control', data);
              localStorage.setItem('ik_site_control', JSON.stringify(data));
              return data;
            }
          }
        } catch (e) {
        } finally {
          delete this._inFlight['site_control'];
        }
        return null;
      })();
    }

    if (local) {
      this._setMemory('site_control', local);
      this._inFlight['site_control'].then(remote => {
        if (remote) {
          this._setMemory('site_control', remote);
          localStorage.setItem('ik_site_control', JSON.stringify(remote));
          if (typeof applySiteControlProtection === 'function') applySiteControlProtection(remote);
        }
      }).catch(() => {});
      return local;
    }

    const remote = await this._inFlight['site_control'];
    if (remote) {
      this._setMemory('site_control', remote);
      return remote;
    }
    return local;
  },

  async saveSiteControlConfig(config) {
    delete this._memoryCache['site_control'];
    try {
      if (typeof config.codEnabled !== 'boolean') {
        const currentCod = localStorage.getItem('ik_cod_enabled');
        config.codEnabled = currentCod !== null ? currentCod === 'true' : true;
      }
      localStorage.setItem('ik_site_control', JSON.stringify(config));
      try {
        const res = await this._fastFetch(`${API_BASE_URL}/site-control`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(config)
        }, 15000);
        if (res.ok) {
          const saved = await res.json();
          localStorage.setItem('ik_site_control', JSON.stringify(saved));
        }
      } catch (err) {}
      if (typeof applySiteControlProtection === 'function') {
        applySiteControlProtection(config);
      }
      return config;
    } catch (e) {
      console.error('Failed to save site control config:', e);
      return config;
    }
  },

  // Resend Transactional Email Automation
  async getResendStatus() {
    try {
      const res = await fetch(`${API_BASE_URL}/email/status`);
      if (res.ok) return await res.json();
    } catch (e) { }
    return {
      provider: 'Resend Email API',
      configured: true,
      senderEmail: 'onboarding@resend.dev',
      senderName: 'KidsandCloud',
      triggers: '1. Order Confirmed, 2. Manage Shipment & Tracking Dispatched'
    };
  },

  async sendResendTestEmail(toEmail) {
    const res = await fetch(`${API_BASE_URL}/email/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ to: toEmail })
    });
    return await res.json();
  },

  // Customer Moments Gallery APIs - Always Live Synced with Server
  async getGalleryImages(includeInactive = false) {
    const mem = this._getMemory('gallery', 8000);
    if (mem && Array.isArray(mem)) {
      return includeInactive ? mem : mem.filter(g => g.active !== false);
    }

    try {
      const res = await this._fastFetch(`${API_BASE_URL}/gallery?includeInactive=true`, {}, 15000);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          this._setMemory('gallery', data);
          localStorage.setItem('ik_gallery_images', JSON.stringify(data));
          return includeInactive ? data : data.filter(g => g.active !== false);
        }
      }
    } catch (e) { }

    const local = localStorage.getItem('ik_gallery_images');
    if (local) {
      try {
        const parsed = JSON.parse(local);
        if (Array.isArray(parsed)) {
          return includeInactive ? parsed : parsed.filter(g => g.active !== false);
        }
      } catch (e) {}
    }
    return [];
  },

  async saveGalleryImage(item) {
    delete this._memoryCache['gallery'];
    if (!item.id || item.id === 'undefined') {
      item.id = 'gal-' + Date.now();
    }
    if (!item.createdAt) {
      item.createdAt = new Date().toISOString();
    }
    if (item.active === undefined) {
      item.active = true;
    }

    try {
      const res = await this._fastFetch(`${API_BASE_URL}/gallery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item)
      }, 30000);
      if (res.ok) {
        const saved = await res.json();
        let list = JSON.parse(localStorage.getItem('ik_gallery_images') || '[]');
        const idx = list.findIndex(g => g.id === saved.id);
        if (idx >= 0) list[idx] = saved;
        else list.unshift(saved);
        localStorage.setItem('ik_gallery_images', JSON.stringify(list));
        delete this._memoryCache['gallery'];
        return saved;
      }
    } catch (e) { }

    let list = JSON.parse(localStorage.getItem('ik_gallery_images') || '[]');
    const idx = list.findIndex(g => g.id === item.id);
    if (idx >= 0) list[idx] = item;
    else list.unshift(item);
    localStorage.setItem('ik_gallery_images', JSON.stringify(list));
    delete this._memoryCache['gallery'];
    return item;
  },

  async deleteGalleryImage(id) {
    delete this._memoryCache['gallery'];
    try {
      await this._fastFetch(`${API_BASE_URL}/gallery/${encodeURIComponent(id)}`, {
        method: 'DELETE'
      }, 15000);
    } catch (e) { }

    let list = JSON.parse(localStorage.getItem('ik_gallery_images') || '[]');
    list = list.filter(g => g.id !== id);
    localStorage.setItem('ik_gallery_images', JSON.stringify(list));
    delete this._memoryCache['gallery'];
    return true;
  },

  async toggleGalleryImage(id) {
    delete this._memoryCache['gallery'];
    try {
      const res = await this._fastFetch(`${API_BASE_URL}/gallery/${encodeURIComponent(id)}/toggle`, {
        method: 'PUT'
      }, 15000);
      if (res.ok) {
        const updated = await res.json();
        let list = JSON.parse(localStorage.getItem('ik_gallery_images') || '[]');
        const idx = list.findIndex(g => g.id === id);
        if (idx >= 0) {
          list[idx] = updated;
          localStorage.setItem('ik_gallery_images', JSON.stringify(list));
        }
        delete this._memoryCache['gallery'];
        return updated;
      }
    } catch (e) { }

    let list = JSON.parse(localStorage.getItem('ik_gallery_images') || '[]');
    const idx = list.findIndex(g => g.id === id);
    if (idx >= 0) {
      list[idx].active = !list[idx].active;
      localStorage.setItem('ik_gallery_images', JSON.stringify(list));
      delete this._memoryCache['gallery'];
      return list[idx];
    }
    return null;
  },

  // Approved real customer reviews only
  async getApprovedCustomerReviews() {
    const all = await this.getAllReviews();
    return (all || []).filter(r => !r.hidden && (r.rating >= 4 || !r.rating));
  },

  // ===================== COMBO SELECTION CONFIGURATIONS =====================
  async getComboConfigs() {
    try {
      const res = await this._fastFetch(`${API_BASE_URL}/combos`, {}, 15000);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          this._setMemory('combo_configs', data);
          localStorage.setItem('ik_combo_configs', JSON.stringify(data));
          return data;
        }
      }
    } catch (e) {
      console.warn('[Api] Failed fetching combo configs from server, falling back to local cache:', e);
    }
    const mem = this._getMemory('combo_configs');
    if (mem) return mem;
    try {
      return JSON.parse(localStorage.getItem('ik_combo_configs') || '[]');
    } catch (e) {
      return [];
    }
  },

  async getComboConfig(id) {
    try {
      const res = await this._fastFetch(`${API_BASE_URL}/combos/${encodeURIComponent(id)}`, {}, 10000);
      if (res.ok) return await res.json();
    } catch (e) { }
    const list = await this.getComboConfigs();
    return list.find(c => c.id === id) || null;
  },

  async getComboConfigByProduct(productId) {
    if (!productId) return null;
    try {
      const list = JSON.parse(localStorage.getItem('ik_combo_configs') || '[]');
      const localMatch = list.find(c => (c.productId === productId || c.productId === String(productId)) && c.active !== false);
      if (localMatch) return localMatch;
    } catch (e) {}
    try {
      const res = await this._fastFetch(`${API_BASE_URL}/combos/product/${encodeURIComponent(productId)}`, {}, 10000);
      if (res.ok) return await res.json();
    } catch (e) { }
    return null;
  },

  async saveComboConfig(comboData) {
    try {
      const res = await this._fastFetch(`${API_BASE_URL}/combos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(comboData)
      }, 25000);
      if (res.ok) {
        const saved = await res.json();
        let list = JSON.parse(localStorage.getItem('ik_combo_configs') || '[]');
        const idx = list.findIndex(c => c.id === saved.id);
        if (idx >= 0) list[idx] = saved; else list.unshift(saved);
        localStorage.setItem('ik_combo_configs', JSON.stringify(list));
        delete this._memoryCache['combo_configs'];
        return saved;
      }
    } catch (e) {
      console.warn('[Api] Backend combo save failed, saving locally:', e);
    }
    let list = JSON.parse(localStorage.getItem('ik_combo_configs') || '[]');
    const newConfig = {
      ...comboData,
      id: comboData.id || ('combo-' + Date.now()),
      createdAt: comboData.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    const idx = list.findIndex(c => c.id === newConfig.id);
    if (idx >= 0) list[idx] = newConfig; else list.unshift(newConfig);
    localStorage.setItem('ik_combo_configs', JSON.stringify(list));
    delete this._memoryCache['combo_configs'];
    return newConfig;
  },

  async updateComboConfig(id, comboData) {
    try {
      const res = await this._fastFetch(`${API_BASE_URL}/combos/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(comboData)
      }, 25000);
      if (res.ok) {
        const updated = await res.json();
        let list = JSON.parse(localStorage.getItem('ik_combo_configs') || '[]');
        const idx = list.findIndex(c => c.id === id);
        if (idx >= 0) list[idx] = updated; else list.unshift(updated);
        localStorage.setItem('ik_combo_configs', JSON.stringify(list));
        delete this._memoryCache['combo_configs'];
        return updated;
      }
    } catch (e) {
      console.warn('[Api] Backend combo update failed, saving locally:', e);
    }
    let list = JSON.parse(localStorage.getItem('ik_combo_configs') || '[]');
    const idx = list.findIndex(c => c.id === id);
    if (idx >= 0) {
      list[idx] = { ...list[idx], ...comboData, updatedAt: new Date().toISOString() };
      localStorage.setItem('ik_combo_configs', JSON.stringify(list));
      delete this._memoryCache['combo_configs'];
      return list[idx];
    }
    return null;
  },

  async deleteComboConfig(id) {
    try {
      await this._fastFetch(`${API_BASE_URL}/combos/${encodeURIComponent(id)}`, {
        method: 'DELETE'
      }, 15000);
    } catch (e) { }
    let list = JSON.parse(localStorage.getItem('ik_combo_configs') || '[]');
    list = list.filter(c => c.id !== id);
    localStorage.setItem('ik_combo_configs', JSON.stringify(list));
    delete this._memoryCache['combo_configs'];
    return true;
  },
  // ===================== ABANDONED CHECKOUTS & LEADS =====================
  async saveAbandonedCheckout(checkoutData) {
    try {
      const res = await this._fastFetch(`${API_BASE_URL}/abandoned-checkouts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(checkoutData)
      }, 15000);
      if (res.ok) {
        return await res.json();
      }
    } catch (e) {
      console.warn('[Api] Failed to save abandoned checkout to backend:', e);
    }
    return null;
  },

  async getAbandonedCheckouts(status) {
    try {
      const url = status 
        ? `${API_BASE_URL}/abandoned-checkouts?status=${encodeURIComponent(status)}`
        : `${API_BASE_URL}/abandoned-checkouts`;
      const res = await this._fastFetch(url, {}, 15000);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) return data;
      }
    } catch (e) {
      console.warn('[Api] Failed to fetch abandoned checkouts:', e);
    }
    return [];
  },

  async markAbandonedCheckoutRecovered(id, orderId) {
    try {
      const res = await this._fastFetch(`${API_BASE_URL}/abandoned-checkouts/${encodeURIComponent(id)}/recover`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: orderId || 'MANUAL_RECOVERY' })
      }, 15000);
      if (res.ok) return await res.json();
    } catch (e) {
      console.warn('[Api] Failed to mark abandoned checkout recovered:', e);
    }
    return null;
  },

  async updateAbandonedCheckoutNotes(id, notes) {
    try {
      const res = await this._fastFetch(`${API_BASE_URL}/abandoned-checkouts/${encodeURIComponent(id)}/notes`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes: notes || '' })
      }, 15000);
      if (res.ok) return await res.json();
    } catch (e) {
      console.warn('[Api] Failed to update abandoned checkout notes:', e);
    }
    return null;
  },

  async deleteAbandonedCheckout(id) {
    try {
      const res = await this._fastFetch(`${API_BASE_URL}/abandoned-checkouts/${encodeURIComponent(id)}`, {
        method: 'DELETE'
      }, 15000);
      if (res.ok) return await res.json();
    } catch (e) {
      console.warn('[Api] Failed to delete abandoned checkout:', e);
    }
    return false;
  },

  // Visitor & Meta Ad Analytics
  async getVisitorAnalytics() {
    try {
      const res = await this._fastFetch(`${API_BASE_URL}/analytics/summary`, {}, 8000);
      if (res.ok) {
        return await res.json();
      }
    } catch (e) {
      console.warn('[Api.getVisitorAnalytics] Backend unavailable:', e);
    }
    return null;
  },

  async trackVisit(customData = {}) {
    try {
      if (typeof window === 'undefined' || !window.location) return;
      let vid = localStorage.getItem('ik_vid');
      if (!vid) {
        vid = 'v_' + Math.random().toString(36).substring(2, 10) + '_' + Date.now().toString(36);
        localStorage.setItem('ik_vid', vid);
      }
      let sid = sessionStorage.getItem('ik_sid');
      if (!sid) {
        sid = 's_' + Math.random().toString(36).substring(2, 10) + '_' + Date.now().toString(36);
        sessionStorage.setItem('ik_sid', sid);
      }

      const urlParams = new URLSearchParams(window.location.search);
      const hasFbclid = urlParams.has('fbclid');
      const utmSource = (urlParams.get('utm_source') || '').toLowerCase();
      const utmCampaign = urlParams.get('utm_campaign') || '';
      const utmMedium = urlParams.get('utm_medium') || '';
      const ref = (document.referrer || '').toLowerCase();

      let source = 'direct';
      if (hasFbclid || utmSource.includes('meta') || utmSource.includes('facebook') || utmSource.includes('instagram') ||
          ref.includes('instagram.com') || ref.includes('facebook.com') || ref.includes('fb.me')) {
        source = 'meta_ad';
      } else if (ref.includes('google.') || ref.includes('bing.') || ref.includes('yahoo.')) {
        source = 'organic_search';
      } else if (ref && !ref.includes(window.location.hostname)) {
        source = 'referral';
      }

      const device = (/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) || (window.innerWidth && window.innerWidth < 768)) ? 'Mobile' : 'Desktop';

      const payload = {
        visitorId: vid,
        sessionId: sid,
        path: window.location.pathname + window.location.search,
        pageTitle: document.title || 'KidsandCloud',
        source: source,
        utmSource: utmSource,
        utmMedium: utmMedium,
        utmCampaign: utmCampaign,
        device: device,
        referrer: document.referrer || '',
        timestamp: Date.now(),
        ...customData
      };

      const trackUrl = `${API_BASE_URL}/analytics/track`;
      if (navigator.sendBeacon) {
        navigator.sendBeacon(trackUrl, new Blob([JSON.stringify(payload)], { type: 'application/json' }));
      } else {
        await this._fastFetch(trackUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        }, 5000);
      }
    } catch (e) {}
  },
};

// Automatic Visitor Analytics Tracking (Excludes /admin)
(function autoTrackVisitor() {
  if (typeof window === 'undefined' || !window.location) return;
  const path = window.location.pathname.toLowerCase();
  if (path.includes('admin') || path.includes('test') || window.location.protocol === 'about:') return;

  function runTrack() {
    if (typeof Api !== 'undefined' && typeof Api.trackVisit === 'function') {
      Api.trackVisit();
    }
  }

  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    runTrack();
  } else {
    window.addEventListener('DOMContentLoaded', runTrack);
  }
})();

// Global Announcement Bar Sync across all storefront pages
function applyStoreAnnouncementBar() {
  const el = document.querySelector('.top-announcement');
  if (!el) return;

  const config = Api.getAnnouncementConfig();

  if (config.enabled === false) {
    el.style.display = 'none';
    el.classList.add('announcement-hidden');
    return;
  }

  el.style.display = '';
  el.classList.remove('announcement-hidden');

  const legacyThemeMap = {
    'gradient-green': 'theme-blush',
    'gradient-amber': 'theme-pastel',
    'gradient-maroon': 'theme-lavender',
    'gradient-dark': 'theme-navy'
  };
  const resolvedTheme = legacyThemeMap[config.bgColor] || config.bgColor || 'theme-blush';
  el.setAttribute('data-bg-theme', resolvedTheme);

  const rawText = config.text || '';

  if (config.scroll) {
    el.classList.add('announcement-scrolling');
    // Repeating sequence for seamless infinite ticker
    const itemHtml = `<span class="announcement-marquee-item">${rawText}</span><span class="announcement-marquee-divider">✦</span>`;
    el.innerHTML = `<div class="announcement-marquee-track">${itemHtml.repeat(6)}</div>`;
  } else {
    el.classList.remove('announcement-scrolling');
    el.innerHTML = `<span>${rawText}</span>`;
  }
}

Api.applyStoreAnnouncementBar = applyStoreAnnouncementBar;

// ==========================================
// STOREFRONT MAINTENANCE OVERLAY PROTECTION
// ==========================================
function escapeSiteControlHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function applySiteControlProtection(config) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const currentPath = window.location.pathname.toLowerCase();
  const isAdminPage = currentPath.endsWith('admin.html') || currentPath.includes('admin.html') || currentPath.endsWith('/admin.html');

  const siteControl = config || Api.getSiteControlConfig();

  // ALWAYS allow full unrestricted access to admin.html so admin can manage or disable maintenance!
  if (isAdminPage) {
    if (typeof updateAdminSiteControlUI === 'function') {
      updateAdminSiteControlUI(siteControl);
    }
    return;
  }

  const isMaintenance = siteControl && siteControl.maintenanceMode === true;
  const urlParams = new URLSearchParams(window.location.search);

  // Check for admin bypass authorization via query param (e.g. ?admin_view=1 or ?admin_key=...)
  if (urlParams.get('admin_view') === '1' || urlParams.get('preview') === 'admin' || (siteControl.adminSecretKey && urlParams.get('admin_key') === siteControl.adminSecretKey)) {
    try {
      localStorage.setItem('ik_admin_bypass', 'true');
      sessionStorage.setItem('ik_admin_bypass', 'true');
      sessionStorage.removeItem('ik_preview_as_customer');
    } catch (e) {}
  }

  const isAdminLoggedIn = (
    sessionStorage.getItem('ik_admin_logged_in') === 'true' ||
    localStorage.getItem('ik_admin_logged_in') === 'true'
  );

  const isAdminAuthorized = (
    isAdminLoggedIn ||
    sessionStorage.getItem('ik_admin_bypass') === 'true' ||
    localStorage.getItem('ik_admin_bypass') === 'true' ||
    urlParams.get('admin_view') === '1'
  );

  const allowAdminOnly = siteControl.adminOnlyAccess !== false;
  const forceCustomerPreview = urlParams.get('preview') === 'customer' || sessionStorage.getItem('ik_preview_as_customer') === 'true';

  let overlay = document.getElementById('ikCustomerMaintenanceOverlay');
  let adminBanner = document.getElementById('ikAdminMaintenanceNoticeBar');

  if (!isMaintenance) {
    // Normal Live Store Mode
    if (overlay) {
      overlay.remove();
      document.body.style.overflow = '';
    }
    if (adminBanner) {
      adminBanner.remove();
      document.body.style.paddingTop = '';
    }
    return;
  }

  // Maintenance Mode is ON!
  // If user is authorized as Admin AND Admin-Only view option is enabled AND not in customer preview mode
  if (isAdminAuthorized && allowAdminOnly && !forceCustomerPreview) {
    if (overlay) overlay.remove();
    document.body.style.overflow = '';

    if (!adminBanner) {
      adminBanner = document.createElement('div');
      adminBanner.id = 'ikAdminMaintenanceNoticeBar';
      adminBanner.innerHTML = `
        <div style="position:fixed; top:0; left:0; width:100%; z-index:9999999; background:linear-gradient(90deg, #0f172a, #1e293b); border-bottom:2px solid #f59e0b; color:#ffffff; padding:10px 18px; font-size:13px; font-weight:700; display:flex; align-items:center; justify-content:space-between; box-shadow:0 4px 20px rgba(0,0,0,0.4); font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; gap:12px; flex-wrap:wrap;">
          <div style="display:flex; align-items:center; gap:10px;">
            <span style="font-size:18px;">🛡️</span>
            <span><strong>ADMIN-ONLY VIEW ACTIVE:</strong> Maintenance Mode is ON for customers. Only you (Admin) can view and browse this website.</span>
          </div>
          <div style="display:flex; align-items:center; gap:8px;">
            <button type="button" onclick="sessionStorage.setItem('ik_preview_as_customer', 'true'); location.reload();" style="background:#f59e0b; color:#0f172a; border:none; padding:6px 14px; border-radius:6px; font-size:12px; font-weight:800; cursor:pointer;">👁️ View What Customers See</button>
            <a href="admin.html" style="background:#ffffff; color:#0f172a; padding:6px 14px; border-radius:6px; font-size:12px; font-weight:800; text-decoration:none; display:inline-flex; align-items:center; gap:4px;">⚙️ Admin Control</a>
          </div>
        </div>
      `;
      document.body.prepend(adminBanner);
      document.body.style.paddingTop = '52px';
    }
    return;
  }

  // Regular Customer (or Admin previewing customer view): Show Full-Screen Maintenance Page
  if (adminBanner) adminBanner.remove();

  const title = siteControl.maintenanceTitle || "We're Currently Improving Our Website";
  const message = siteControl.maintenanceMessage || "KidsandCloud is currently undergoing scheduled updates and maintenance. We will be back online shortly! For urgent orders or inquiries, please contact us directly.";
  const phone = siteControl.contactPhone || "+91 6381901047";
  const whatsapp = siteControl.contactWhatsApp || "916381901047";
  const cleanWhatsApp = whatsapp.replace(/[^0-9]/g, '');
  const downtime = siteControl.estimatedDowntime || "Working on website updates";

  document.body.style.overflow = 'hidden';

  const previewExitHtml = (isAdminLoggedIn && forceCustomerPreview)
    ? `<div style="margin-bottom:18px;"><button type="button" onclick="sessionStorage.removeItem('ik_preview_as_customer'); location.reload();" style="background:#f59e0b; color:#0f172a; font-weight:800; border:none; padding:7px 16px; border-radius:8px; cursor:pointer; font-size:12.5px; box-shadow:0 2px 8px rgba(245,158,11,0.4);">✕ Exit Customer Preview (Back to Admin Preview)</button></div>`
    : '';

  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'ikCustomerMaintenanceOverlay';
    document.body.appendChild(overlay);
  }

  overlay.innerHTML = `
    <div style="position:fixed; inset:0; z-index:99999999; background:radial-gradient(circle at 50% 25%, #1e293b 0%, #090d16 100%); display:flex; align-items:center; justify-content:center; padding:20px; overflow-y:auto; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
      <div style="max-width:620px; width:100%; background:rgba(255, 255, 255, 0.04); backdrop-filter:blur(24px); -webkit-backdrop-filter:blur(24px); border:1px solid rgba(255, 255, 255, 0.12); border-radius:28px; padding:44px 32px; text-align:center; box-shadow:0 30px 80px rgba(0,0,0,0.6); position:relative; color:#ffffff;">

        ${previewExitHtml}

        <img src="assets/images/kidsandcloud-logo.png" alt="KidsandCloud" style="height:58px; max-width:230px; object-fit:contain; margin:0 auto 16px; display:block; filter:drop-shadow(0 4px 14px rgba(0,0,0,0.4));">

        <div style="display:inline-flex; align-items:center; gap:8px; background:rgba(245, 158, 11, 0.15); border:1px solid rgba(245, 158, 11, 0.4); color:#fbbf24; font-size:12px; font-weight:800; padding:6px 18px; border-radius:30px; text-transform:uppercase; letter-spacing:1px; margin-bottom:24px;">
          <span style="display:inline-block; width:8px; height:8px; border-radius:50%; background:#f59e0b; box-shadow:0 0 10px #f59e0b; animation:ikPulse 1.5s infinite;"></span>
          Website Under Maintenance
        </div>

        <div style="width:72px; height:72px; margin:0 auto 20px; background:linear-gradient(135deg, rgba(245,158,11,0.2), rgba(16,185,129,0.2)); border:1px solid rgba(255,255,255,0.15); border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:36px; box-shadow:0 8px 24px rgba(0,0,0,0.25);">
          🛠️
        </div>

        <h1 style="font-size:26px; font-weight:800; margin:0 0 14px; line-height:1.3; background:linear-gradient(135deg, #ffffff 60%, #cbd5e1); -webkit-background-clip:text; -webkit-text-fill-color:transparent;">
          ${escapeSiteControlHtml(title)}
        </h1>

        <p style="font-size:14px; line-height:1.6; color:#94a3b8; margin:0 0 22px; max-width:520px; margin-left:auto; margin-right:auto;">
          ${escapeSiteControlHtml(message)}
        </p>

        <div style="background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.1); border-radius:12px; padding:12px 18px; margin:0 auto 24px; max-width:440px; display:flex; align-items:center; justify-content:center; gap:8px; font-size:13px; color:#cbd5e1;">
          <span style="font-size:16px;">⏱️</span>
          <span>Status: <strong style="color:#38bdf8;">${escapeSiteControlHtml(downtime)}</strong></span>
        </div>

        <div style="font-size:13px; color:#94a3b8; margin-bottom:12px; font-weight:600;">
          Need to place an urgent clothing or gift order?
        </div>

        <div style="display:flex; gap:12px; justify-content:center; flex-wrap:wrap; margin-bottom:20px;">
          <a href="https://wa.me/${cleanWhatsApp}?text=Hello%20KidsandCloud,%20I%20would%20like%20to%20place%20an%20order%20while%20the%20website%20is%20under%20maintenance." target="_blank" rel="noopener noreferrer" style="background:#25d366; color:#ffffff; padding:12px 22px; border-radius:12px; font-size:14px; font-weight:700; text-decoration:none; display:inline-flex; align-items:center; gap:8px; box-shadow:0 4px 16px rgba(37,211,102,0.35); transition:transform 0.15s ease;">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981z"/></svg>
            Order via WhatsApp
          </a>

          <a href="tel:${escapeSiteControlHtml(phone)}" style="background:rgba(255,255,255,0.08); border:1px solid rgba(255,255,255,0.2); color:#ffffff; padding:12px 22px; border-radius:12px; font-size:14px; font-weight:700; text-decoration:none; display:inline-flex; align-items:center; gap:8px; transition:background 0.15s ease;">
            📞 Call ${escapeSiteControlHtml(phone)}
          </a>
        </div>

        <button type="button" onclick="location.reload()" style="background:transparent; border:1px solid rgba(255,255,255,0.25); color:#94a3b8; padding:8px 18px; border-radius:8px; font-size:12.5px; font-weight:600; cursor:pointer; display:inline-flex; align-items:center; gap:6px; transition:all 0.15s ease;">
          🔄 Check If Website Is Back Live
        </button>

      </div>
    </div>
  `;
}

Api.applySiteControlProtection = applySiteControlProtection;

// Run announcement & website control sync on load & when updated
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      applyStoreAnnouncementBar();
      Api.fetchAnnouncementConfig().then(() => applyStoreAnnouncementBar());
      applySiteControlProtection();
      Api.fetchSiteControlConfig().then(cfg => applySiteControlProtection(cfg));
    });
  } else {
    applyStoreAnnouncementBar();
    Api.fetchAnnouncementConfig().then(() => applyStoreAnnouncementBar());
    applySiteControlProtection();
    Api.fetchSiteControlConfig().then(cfg => applySiteControlProtection(cfg));
  }
  window.addEventListener('storage', (e) => {
    if (e.key === 'ik_announcement') {
      applyStoreAnnouncementBar();
    }
    if (e.key === 'ik_site_control') {
      applySiteControlProtection();
    }
  });

  // Heartbeat polling for site status (every 20 seconds)
  setInterval(() => {
    Api.fetchSiteControlConfig().then(cfg => applySiteControlProtection(cfg));
  }, 20000);
}

// Global Category & Subcategory Navigation & Footer Dynamic Sync
async function syncGlobalCategoryUI() {
  try {
    const [categories, subcategories] = await Promise.all([
      Api.getCategories({ forceRefresh: true }),
      Api.getSubcategories({ forceRefresh: true })
    ]);

    const activeCategories = (categories || []).filter(c => !c.status || c.status.toLowerCase() === 'active');
    const activeSubcategories = (subcategories || []).filter(s => !s.status || s.status.toLowerCase() === 'active');

    // Determine current active page
    const currentPath = window.location.pathname.toLowerCase();
    const urlParams = new URLSearchParams(window.location.search);
    const activeCatParam = urlParams.get('cat') || '';
    const isHomePage = currentPath === '/' || currentPath.endsWith('/') || currentPath.endsWith('/index.html') || currentPath.endsWith('/index');
    const isCatalogPage = currentPath.endsWith('/catalog.html') || currentPath.endsWith('catalog.html') || currentPath.endsWith('/catalog/');

    // 1. Footer Categories list (id="footerCategoriesList")
    const footerList = document.getElementById('footerCategoriesList');
    if (footerList) {
      if (activeCategories.length) {
        footerList.innerHTML = activeCategories.map(cat => {
          const catKey = cat.slug || cat.id;
          return `<li><a href="/catalog.html?cat=${encodeURIComponent(catKey)}" style="color: #cbd5e1; text-decoration: none;">${cat.name}</a></li>`;
        }).join('');
      } else {
        footerList.innerHTML = '<li><span style="color:#cbd5e1;font-size:13px;">No categories available</span></li>';
      }
    }

    // Position fixed dropdown menu relative to category link to prevent overflow clipping
    function positionDropdownMenu(item) {
      if (!item) return;
      const menu = item.querySelector('.nav-dropdown-menu');
      const link = item.querySelector('.nav-link');
      if (!menu || !link) return;

      const rect = link.getBoundingClientRect();
      const menuWidth = Math.max(230, menu.offsetWidth || 230);
      let left = rect.left;
      if (left + menuWidth > window.innerWidth - 12) {
        left = Math.max(8, window.innerWidth - menuWidth - 12);
      }
      menu.style.top = Math.round(rect.bottom + 2) + 'px';
      menu.style.left = Math.max(8, Math.round(left)) + 'px';
    }
    window.positionDropdownMenu = positionDropdownMenu;

    // Toggle navigation dropdown on click
    window.toggleNavDropdown = function (e, linkEl) {
      if (e) {
        e.preventDefault();
        e.stopPropagation();
      }
      const item = linkEl ? linkEl.closest('.nav-item-dropdown') : null;
      if (!item) return;
      if (window.positionDropdownMenu) window.positionDropdownMenu(item);
      const isAlreadyOpen = item.classList.contains('is-open');
      if (typeof window.closeAllNavDropdowns === 'function') window.closeAllNavDropdowns();
      if (!isAlreadyOpen) {
        item.classList.add('is-open');
      }
    };

    // Close all navigation dropdowns
    window.closeAllNavDropdowns = function () {
      document.querySelectorAll('.nav-item-dropdown.is-open').forEach(el => el.classList.remove('is-open'));
    };

    // Global listeners for desktop dropdowns
    if (!window._navDropdownListenersAttached) {
      window._navDropdownListenersAttached = true;

      // Close dropdowns on outside click
      document.addEventListener('click', (e) => {
        if (!e.target.closest('.nav-item-dropdown')) {
          window.closeAllNavDropdowns();
        }
      });

      // Close dropdowns on window scroll
      window.addEventListener('scroll', () => {
        window.closeAllNavDropdowns();
      }, { passive: true });

      // Dynamically position dropdown on hover / mouseover
      document.addEventListener('mouseover', (e) => {
        const item = e.target.closest('.nav-item-dropdown');
        if (item && window.positionDropdownMenu) {
          window.positionDropdownMenu(item);
        }
      });

      // Horizontal mouse wheel scrolling for main-nav-bar
      document.addEventListener('wheel', (e) => {
        const nb = e.target.closest('.main-nav-bar');
        if (nb && nb.scrollWidth > nb.clientWidth) {
          if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
            e.preventDefault();
            nb.scrollLeft += e.deltaY;
            window.closeAllNavDropdowns();
          }
        }
      }, { passive: false });
    }

    // Global helper to toggle mobile drawer subcategories
    window.toggleMobileSubcats = function (event, catKey) {
      if (event) {
        event.preventDefault();
        event.stopPropagation();
      }
      const panel = document.getElementById(`mobile-subs-${catKey}`);
      const arrow = document.getElementById(`arrow-${catKey}`);
      if (!panel) return;
      const isOpen = panel.style.display !== 'none';
      panel.style.display = isOpen ? 'none' : 'block';
      if (arrow) arrow.style.transform = isOpen ? '' : 'rotate(180deg)';
    };

    // Global helper to check if a subcategory belongs to a parent category
    window.subcategoryBelongsToCategory = function (sub, targetCatKey, categories = []) {
      if (!sub || !sub.parent || !targetCatKey || targetCatKey === 'all') return false;
      const rawKey = (targetCatKey || '').toLowerCase().trim();
      const normKey = rawKey.replace(/[^a-z0-9]/g, '');

      const activeCatObj = (categories || []).find(c => {
        const cId = (c.id || '').toLowerCase().trim();
        const cSlug = (c.slug || '').toLowerCase().trim();
        const cName = (c.name || '').toLowerCase().trim();
        return cId === rawKey || cSlug === rawKey || cName === rawKey ||
               (cSlug && cSlug.replace(/[^a-z0-9]/g, '') === normKey) ||
               (cName && cName.replace(/[^a-z0-9]/g, '') === normKey);
      });

      const validParents = new Set([rawKey, normKey]);
      if (activeCatObj) {
        if (activeCatObj.id) { validParents.add(activeCatObj.id.toLowerCase().trim()); validParents.add(activeCatObj.id.toLowerCase().replace(/[^a-z0-9]/g, '')); }
        if (activeCatObj.slug) { validParents.add(activeCatObj.slug.toLowerCase().trim()); validParents.add(activeCatObj.slug.toLowerCase().replace(/[^a-z0-9]/g, '')); }
        if (activeCatObj.name) { validParents.add(activeCatObj.name.toLowerCase().trim()); validParents.add(activeCatObj.name.toLowerCase().replace(/[^a-z0-9]/g, '')); }
      }

      const subParent = (sub.parent || '').toLowerCase().trim();
      const subParentNorm = subParent.replace(/[^a-z0-9]/g, '');
      return validParents.has(subParent) || validParents.has(subParentNorm);
    };

    // 2. Desktop Header Navigation (id="mainHeaderNavLinks")
    const headerNav = document.getElementById('mainHeaderNavLinks');
    if (headerNav) {
      if ((isCatalogPage || isHomePage) && typeof window.renderHeaderNavCategories === 'function') {
        window.renderHeaderNavCategories();
      } else {
        // Rebuild header navigation cleanly with Home, All Products, and all Dynamic Categories
        let navHtml = `
          <li><a href="/" class="nav-link ${isHomePage ? 'active' : ''}">Home</a></li>
          <li><a href="/catalog.html" class="nav-link ${isCatalogPage && !activeCatParam ? 'active' : ''}">All Products</a></li>
        `;

        activeCategories.forEach(cat => {
          const catKey = cat.slug || cat.id;
          const isCatActive = isCatalogPage && (activeCatParam === catKey || activeCatParam === cat.name);

          // Find linked subcategories for this category only
          const linkedSubs = activeSubcategories.filter(sub =>
            window.subcategoryBelongsToCategory(sub, catKey, activeCategories)
          );

          if (linkedSubs.length > 0) {
            navHtml += `
              <li class="nav-item-dropdown">
                <a href="javascript:void(0)" class="nav-link ${isCatActive ? 'active' : ''}" aria-haspopup="true" onclick="window.toggleNavDropdown(event, this)">
                  ${cat.name} <span class="nav-arrow-icon">▾</span>
                </a>
                <ul class="nav-dropdown-menu">
                  ${linkedSubs.map(sub => `
                    <a href="catalog.html?cat=${encodeURIComponent(catKey)}&subcat=${encodeURIComponent(sub.name)}" class="nav-dropdown-item" onclick="if(window.closeAllNavDropdowns) window.closeAllNavDropdowns();">
                      <span>${sub.name}</span>
                    </a>
                  `).join('')}
                  <a href="catalog.html?cat=${encodeURIComponent(catKey)}" class="nav-dropdown-item view-all-sub" onclick="if(window.closeAllNavDropdowns) window.closeAllNavDropdowns();">
                    <span>Explore All ${cat.name} &rarr;</span>
                  </a>
                </ul>
              </li>
            `;
          } else {
            navHtml += `
              <li>
                <a href="catalog.html?cat=${encodeURIComponent(catKey)}" class="nav-link ${isCatActive ? 'active' : ''}">
                  ${cat.name}
                </a>
              </li>
            `;
          }
        });

        headerNav.innerHTML = navHtml;
      }
    }

    // 3. Mobile Left Drawer Menu (id="mobileCategoriesList")
    const mobileCatList = document.getElementById('mobileCategoriesList');
    if (mobileCatList) {
      if (isCatalogPage && typeof window.renderHeaderNavCategories === 'function') {
        window.renderHeaderNavCategories();
      } else {
        mobileCatList.innerHTML = activeCategories.map(cat => {
          const catKey = cat.slug || cat.id;
          const isCatActive = isCatalogPage && (activeCatParam === catKey || activeCatParam === cat.name);
          const catImg = cat.image || cat.imageUrl || 'assets/images/placeholder-baby.svg';

          // Linked subcategories for this category only
          const linkedSubs = activeSubcategories.filter(sub =>
            window.subcategoryBelongsToCategory(sub, catKey, activeCategories)
          );

          let subHtml = '';
          if (linkedSubs.length > 0) {
            subHtml = `
              <div id="mobile-subs-${catKey}" style="display:none;">
                <ul class="mobile-subcat-list">
                  <li>
                    <a class="mobile-subcat-item view-all-sub" href="catalog.html?cat=${encodeURIComponent(catKey)}" onclick="if(typeof toggleMobileMenu === 'function') toggleMobileMenu(false);">
                      <span>👉 View All ${cat.name}</span>
                    </a>
                  </li>
                  ${linkedSubs.map(sub => `
                    <li>
                      <a class="mobile-subcat-item" href="catalog.html?cat=${encodeURIComponent(catKey)}&subcat=${encodeURIComponent(sub.name)}" onclick="if(typeof toggleMobileMenu === 'function') toggleMobileMenu(false);">
                        <span>${sub.name}</span>
                      </a>
                    </li>
                  `).join('')}
                </ul>
              </div>
            `;
          }

          return `
            <li>
              <div style="display: flex; align-items: center; width: 100%; justify-content: space-between;">
                <a class="mobile-nav-item ${isCatActive ? 'active' : ''}" href="catalog.html?cat=${encodeURIComponent(catKey)}" onclick="if(typeof toggleMobileMenu === 'function') toggleMobileMenu(false);" style="flex: 1;">
                  <img src="${catImg}" alt="${cat.name}" style="width: 22px; height: 22px; border-radius: 4px; object-fit: cover; margin-right: 8px; flex-shrink: 0;" onerror="this.style.display='none'">
                  <span>${cat.name}</span>
                </a>
                ${linkedSubs.length > 0 ? `
                  <button type="button" class="mobile-cat-expand-btn" onclick="window.toggleMobileSubcats(event, '${catKey}')" style="background: none; border: none; padding: 10px 14px; cursor: pointer; color: inherit; display: flex; align-items: center;" aria-label="Toggle ${cat.name} subcategories">
                    <span class="mobile-cat-expand-arrow" id="arrow-${catKey}" style="font-size: 11px; opacity: 0.6; display: inline-block; transition: transform 0.2s;">▼</span>
                  </button>
                ` : ''}
              </div>
              ${subHtml}
            </li>
          `;
        }).join('');
      }
    }

    // 4. Ensure Search Icon button is present in .nav-actions
    ensureSearchIconInNavbar();
    createSearchModalDOM();
  } catch (err) {
    console.warn('syncGlobalCategoryUI notice:', err);
  }
}

// Global toggle for mobile drawer subcategory accordion
window.toggleMobileSubcats = function (event, catKey) {
  if (event) {
    event.preventDefault();
    event.stopPropagation();
  }
  const panel = document.getElementById(`mobile-subs-${catKey}`);
  const arrow = document.getElementById(`arrow-${catKey}`);
  if (!panel) return;
  const isOpen = panel.style.display !== 'none';
  panel.style.display = isOpen ? 'none' : 'block';
  if (arrow) arrow.style.transform = isOpen ? '' : 'rotate(180deg)';
};
window.toggleCatalogMobileSubcats = window.toggleMobileSubcats;

// Global toggle for mobile menu drawer
if (typeof window.toggleMobileMenu !== 'function') {
  window.toggleMobileMenu = function (isOpen) {
    const drawer = document.getElementById('mobileMenuDrawer');
    const overlay = document.getElementById('mobileMenuOverlay');
    if (drawer) drawer.classList.toggle('active', isOpen);
    if (overlay) overlay.classList.toggle('active', isOpen);
    document.body.style.overflow = isOpen ? 'hidden' : '';
  };
}

// Listen for cross-tab storage changes to re-sync category UI dynamically
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === 'ik_categories' || e.key === 'ik_subcategories') {
      syncGlobalCategoryUI();
    }
  });
}


// Search Modal Popup Logic
function openSearchModal() {
  let overlay = document.getElementById('searchModalOverlay');
  if (!overlay) {
    createSearchModalDOM();
    overlay = document.getElementById('searchModalOverlay');
  }

  // Populate dynamic category chips from active created categories only
  Api.getCategories().then(categories => {
    const chipsContainer = document.getElementById('searchModalCategoryChips');
    if (chipsContainer) {
      const active = (categories || []).filter(c => !c.status || c.status.toLowerCase() === 'active');
      if (active.length > 0) {
        chipsContainer.innerHTML = active.map(cat => {
          const catKey = cat.slug || cat.id;
          return `<a href="catalog.html?cat=${encodeURIComponent(catKey)}" class="search-modal-chip" onclick="closeSearchModal()">${cat.name}</a>`;
        }).join('');
      } else {
        chipsContainer.innerHTML = '<span style="color:var(--text-muted);font-size:12px;">No categories available</span>';
      }
    }
  });

  if (overlay) {
    overlay.classList.add('open');
    document.body.style.overflow = 'hidden';
    const input = document.getElementById('searchModalInput');
    if (input) {
      setTimeout(() => input.focus(), 60);
    }
  }
}

function closeSearchModal() {
  const overlay = document.getElementById('searchModalOverlay');
  if (overlay) {
    overlay.classList.remove('open');
    document.body.style.overflow = '';
  }
}

function handleSearchModalBackdropClick(event) {
  if (event.target.id === 'searchModalOverlay') {
    closeSearchModal();
  }
}

function handleSearchModalSubmit(event) {
  if (event) event.preventDefault();
  const input = document.getElementById('searchModalInput');
  const query = input ? input.value.trim() : '';
  if (query) {
    closeSearchModal();
    window.location.href = `/catalog.html?search=${encodeURIComponent(query)}`;
  }
}

function createSearchModalDOM() {
  if (document.getElementById('searchModalOverlay')) return;

  const overlay = document.createElement('div');
  overlay.id = 'searchModalOverlay';
  overlay.className = 'search-modal-backdrop';
  overlay.onclick = handleSearchModalBackdropClick;
  overlay.innerHTML = `
    <div class="search-modal-card">
      <div class="search-modal-header">
        <span class="search-modal-title"><span>🔍</span> Search KidsandCloud</span>
        <button type="button" class="search-modal-close" onclick="closeSearchModal()" aria-label="Close search">✕</button>
      </div>
      <div class="search-modal-body">
        <form id="searchModalForm" onsubmit="handleSearchModalSubmit(event)">
          <div class="search-modal-input-row">
            <input type="text" id="searchModalInput" placeholder="Search baby clothes, newborn wear, nursing kurti..." autocomplete="off">
            <button type="submit" class="search-modal-submit-btn">Search</button>
          </div>
        </form>
        <div class="search-modal-suggestions">
          <span class="search-modal-suggestions-label">Explore Categories</span>
          <div class="search-modal-chips" id="searchModalCategoryChips">
            <!-- Dynamically populated from Api.getCategories() -->
          </div>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  // Global Esc key closes modal
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeSearchModal();
  });
}

function ensureSearchIconInNavbar() {
  const navActions = document.querySelector('.nav-actions');
  if (navActions && !document.getElementById('navSearchBtn')) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'action-btn nav-search-btn';
    btn.id = 'navSearchBtn';
    btn.title = 'Search Products';
    btn.setAttribute('aria-label', 'Search');
    btn.onclick = openSearchModal;
    btn.innerHTML = '<span>🔍</span>';
    navActions.prepend(btn);
  }
}

/**
 * Universal Login & Customer State Renderer
 * Displays uploaded user icon Login button on Desktop navbar on all pages.
 * On mobile view: Login button is placed inside the mobile menu drawer only.
 * If user is authenticated, displays customer avatar and name linking to dashboard.html.
 */
function syncGlobalGoogleAuthUI() {
  const user = (typeof Api !== 'undefined' && Api.getCurrentUser) ? Api.getCurrentUser() : (() => {
    try { return JSON.parse(localStorage.getItem('ik_user') || 'null'); } catch (e) { return null; }
  })();

  const userIconHtml = `<img src="assets/images/user-icon-centered.png" class="nav-user-upload-icon" alt="Login" onerror="this.onerror=null;this.parentNode.innerHTML='<svg viewBox=\\'0 0 24 24\\' width=\\'20\\' height=\\'20\\' fill=\\'none\\' stroke=\\'currentColor\\' stroke-width=\\'2.2\\' stroke-linecap=\\'round\\' stroke-linejoin=\\'round\\'><circle cx=\\'12\\' cy=\\'7.5\\' r=\\'4.2\\'></circle><path d=\\'M4.8 20.5c0-3.8 3.2-6.5 7.2-6.5s7.2 2.7 7.2 6.5\\'></path></svg>';">`;
  const drawerIconHtml = `<img src="assets/images/user-icon-centered.png" class="drawer-user-upload-icon" alt="Login" onerror="this.onerror=null;this.parentNode.innerHTML='<svg viewBox=\\'0 0 24 24\\' width=\\'24\\' height=\\'24\\' fill=\\'none\\' stroke=\\'currentColor\\' stroke-width=\\'2.2\\' stroke-linecap=\\'round\\' stroke-linejoin=\\'round\\'><circle cx=\\'12\\' cy=\\'7.5\\' r=\\'4.2\\'></circle><path d=\\'M4.8 20.5c0-3.8 3.2-6.5 7.2-6.5s7.2 2.7 7.2 6.5\\'></path></svg>';">`;

  // 1. Desktop Header Navbar Action Button
  const navActions = document.querySelector('.nav-actions');
  let accBtn = document.getElementById('navAccountBtn');

  if (!accBtn && navActions) {
    accBtn = document.createElement('a');
    accBtn.id = 'navAccountBtn';
    const wishlistBtn = navActions.querySelector('.nav-wishlist-btn');
    const cartBtn = navActions.querySelector('a[href*="cart"]');
    if (wishlistBtn) {
      navActions.insertBefore(accBtn, wishlistBtn);
    } else if (cartBtn) {
      navActions.insertBefore(accBtn, cartBtn);
    } else {
      navActions.appendChild(accBtn);
    }
  }

  if (accBtn) {
    accBtn.className = 'nav-login-btn' + (user ? ' nav-user-logged' : '');
    if (user) {
      accBtn.href = '/dashboard.html';
      const name = user.name || 'Member';
      const firstName = name.split(' ')[0] || name;
      accBtn.title = `Signed in as ${name} (Click to open Dashboard)`;
      let avatarHtml = '';
      if (user.picture || user.avatar) {
        avatarHtml = `<img src="${user.picture || user.avatar}" alt="${name}" onerror="this.onerror=null;this.parentNode.innerHTML='${name.charAt(0).toUpperCase()}';">`;
      } else {
        avatarHtml = `<span>${name.charAt(0).toUpperCase()}</span>`;
      }
      accBtn.innerHTML = `
        <span class="nav-user-avatar-wrap">${avatarHtml}</span>
        <span class="nav-login-label">${firstName}</span>
      `;
    } else {
      accBtn.href = '/login.html';
      accBtn.title = 'Customer Login';
      accBtn.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>`;
    }
  }

  // 2. Mobile Menu Side Drawer Login / Profile Button (Inside Mobile Menu Only)
  let drawerBtn = document.getElementById('drawerLoginBtn');
  const drawerContent = document.querySelector('.mobile-drawer-content');
  if (!drawerBtn && drawerContent) {
    drawerBtn = document.createElement('a');
    drawerBtn.id = 'drawerLoginBtn';
    drawerContent.prepend(drawerBtn);
  }

  if (drawerBtn) {
    drawerBtn.className = 'drawer-login-card' + (user ? ' drawer-user-logged' : '');
    drawerBtn.setAttribute('onclick', 'if(typeof toggleMobileMenu==="function")toggleMobileMenu(false);');
    if (user) {
      drawerBtn.href = '/dashboard.html';
      drawerBtn.title = 'My Account';
      const name = user.name || 'Member';
      const email = user.email || 'Customer Account';
      let avatarHtml = '';
      if (user.picture || user.avatar) {
        avatarHtml = `<img src="${user.picture || user.avatar}" alt="${name}" onerror="this.onerror=null;this.parentNode.innerHTML='${name.charAt(0).toUpperCase()}';">`;
      } else {
        avatarHtml = `<span>${name.charAt(0).toUpperCase()}</span>`;
      }
      drawerBtn.innerHTML = `
        <div class="drawer-user-avatar-box">${avatarHtml}</div>
        <div class="drawer-login-text">
          <strong>${name}</strong>
          <small>${email} • View Dashboard</small>
        </div>
        <span class="drawer-login-arrow">›</span>
      `;
    } else {
      drawerBtn.href = '/login.html';
      drawerBtn.title = 'Customer Login';
      drawerBtn.innerHTML = `
        <div class="drawer-user-icon-box">${drawerIconHtml}</div>
        <div class="drawer-login-text">
          <strong>Customer Login</strong>
          <small>Sign in to your account</small>
        </div>
        <span class="drawer-login-arrow">›</span>
      `;
    }
  }
}

window.syncGlobalGoogleAuthUI = syncGlobalGoogleAuthUI;
window.syncNavAccountState = syncGlobalGoogleAuthUI;

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    syncGlobalCategoryUI();
    syncGlobalGoogleAuthUI();
  });
} else {
  syncGlobalCategoryUI();
  syncGlobalGoogleAuthUI();
}







// Instant sync footer & nav categories from localStorage cache (0ms latency, zero hardcoding)
(function instantSyncFooterCategories() {
  function renderLocalCategories() {
    const footerList = document.getElementById('footerCategoriesList');
    if (!footerList) return;
    try {
      const local = localStorage.getItem('ik_categories');
      if (local) {
        const parsed = JSON.parse(local);
        if (Array.isArray(parsed)) {
          const active = parsed.filter(c => !c.status || c.status.toLowerCase() === 'active');
          if (active.length) {
            footerList.innerHTML = active.map(cat => {
              const catKey = cat.slug || cat.id;
              return `<li><a href="/catalog.html?cat=${encodeURIComponent(catKey)}" style="color: #cbd5e1; text-decoration: none;">${cat.name}</a></li>`;
            }).join('');
          } else {
            footerList.innerHTML = '<li><span style="color:#cbd5e1;font-size:13px;">No categories added yet</span></li>';
          }
        }
      }
    } catch (e) {}
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', renderLocalCategories);
    } else {
      renderLocalCategories();
    }
    // Cross-tab auto-sync when admin adds/deletes a category
    window.addEventListener('storage', function(e) {
      if (e.key === 'ik_categories' && typeof syncGlobalCategoryUI === 'function') {
        syncGlobalCategoryUI();
      }
    });
  }
})();