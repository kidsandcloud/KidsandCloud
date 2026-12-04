$root = "c:\Users\lavan\Downloads\ilampirai-kitchens-20261123T163223Z-1-001\ilampirai-kitchens"
$frontend = "$root\frontend"
$targets = @($root, $frontend)

$middleSections = @'
  <!-- ===================== 1. SHOP BY CATEGORY (CIRCULAR AVATARS) ===================== -->
  <section class="lumi-category-strip">
    <div class="container">
      <div class="lumi-cat-header">
        <h2>Shop by Category <span style="font-size: 20px;">✨</span></h2>
        <a href="/catalog.html" class="view-all">View All &rarr;</a>
      </div>
      
      <div class="lumi-cat-row">
        <!-- 1. Onesies & Bodysuits -->
        <a href="/catalog.html?cat=newborn-essentials" class="lumi-cat-item">
          <div class="lumi-cat-bubble">
            <img src="/assets/images/cats/cat-onesies.svg" alt="Onesies &amp; Bodysuits">
          </div>
          <span class="lumi-cat-name">Onesies<br>&amp; Bodysuits</span>
        </a>

        <!-- 2. Dresses & Sets -->
        <a href="/catalog.html?cat=baby-girl" class="lumi-cat-item">
          <div class="lumi-cat-bubble">
            <img src="/assets/images/cats/cat-dresses.svg" alt="Dresses &amp; Sets">
          </div>
          <span class="lumi-cat-name">Dresses<br>&amp; Sets</span>
        </a>

        <!-- 3. Tops & Bottoms -->
        <a href="/catalog.html?cat=baby-boy" class="lumi-cat-item">
          <div class="lumi-cat-bubble">
            <img src="/assets/images/cats/cat-tops.svg" alt="Tops &amp; Bottoms">
          </div>
          <span class="lumi-cat-name">Tops &amp;<br>Bottoms</span>
        </a>

        <!-- 4. Outerwear -->
        <a href="/catalog.html?cat=outerwear" class="lumi-cat-item">
          <div class="lumi-cat-bubble">
            <img src="/assets/images/cats/cat-outerwear.svg" alt="Outerwear">
          </div>
          <span class="lumi-cat-name">Outerwear<br>&amp; Knits</span>
        </a>

        <!-- 5. Accessories -->
        <a href="/catalog.html?cat=accessories" class="lumi-cat-item">
          <div class="lumi-cat-bubble">
            <img src="/assets/images/cats/cat-accessories.svg" alt="Accessories">
          </div>
          <span class="lumi-cat-name">Accessories<br>&amp; Caps</span>
        </a>

        <!-- 6. Footwear -->
        <a href="/catalog.html?cat=footwear" class="lumi-cat-item">
          <div class="lumi-cat-bubble">
            <img src="/assets/images/cats/cat-footwear.svg" alt="Footwear">
          </div>
          <span class="lumi-cat-name">Footwear<br>&amp; Booties</span>
        </a>

        <!-- 7. Toys & Essentials / Maternity -->
        <a href="/catalog.html?cat=mother-maternity-feeding" class="lumi-cat-item">
          <div class="lumi-cat-bubble">
            <img src="/assets/images/cats/cat-essentials.svg" alt="Maternity &amp; Essentials">
          </div>
          <span class="lumi-cat-name">Maternity &amp;<br>Essentials</span>
        </a>
      </div>
    </div>
  </section>

  <!-- ===================== 2. FEATURED FAVORITES (MATCHING REFERENCE CARDS) ===================== -->
  <section class="lumi-featured-section">
    <div class="container">
      <div class="lumi-section-intro">
        <div>
          <h2>Featured Favorites <span style="font-size: 20px;">🤍</span></h2>
          <p>Loved by parents. Made for little moments.</p>
        </div>
        <a href="/catalog.html" class="view-all" style="font-size: 13.5px; font-weight: 600; color: #586c53; text-decoration: none;">View All &rarr;</a>
      </div>

      <div class="lumi-products-grid">
        <!-- 1. Cozy Bear Romper -->
        <div class="lumi-card">
          <div class="lumi-card-img-wrap">
            <a href="/product.html?id=prod-petals-001">
              <img src="/assets/images/prod-bear-romper.svg" alt="Cozy Bear Romper" loading="lazy">
            </a>
            <button class="lumi-wishlist-btn" title="Add to Wishlist" onclick="toggleWishlist('prod-petals-001', this)">♡</button>
          </div>
          <div class="lumi-card-body">
            <h3 class="lumi-card-title"><a href="/product.html?id=prod-petals-001" style="color: inherit; text-decoration: none;">Cozy Bear Romper</a></h3>
            <div class="lumi-card-price">₹899 <span style="font-size: 12px; color: #8c8278; font-weight: 400;">($28.00)</span></div>
            <div class="lumi-card-rating">★★★★★ <span>(124)</span></div>
          </div>
        </div>

        <!-- 2. Blossom Dress -->
        <div class="lumi-card">
          <div class="lumi-card-img-wrap">
            <a href="/product.html?id=prod-petals-003">
              <img src="/assets/images/prod-blossom-dress.svg" alt="Blossom Dress" loading="lazy">
            </a>
            <button class="lumi-wishlist-btn" title="Add to Wishlist" onclick="toggleWishlist('prod-petals-003', this)">♡</button>
          </div>
          <div class="lumi-card-body">
            <h3 class="lumi-card-title"><a href="/product.html?id=prod-petals-003" style="color: inherit; text-decoration: none;">Blossom Dress</a></h3>
            <div class="lumi-card-price">₹999 <span style="font-size: 12px; color: #8c8278; font-weight: 400;">($32.00)</span></div>
            <div class="lumi-card-rating">★★★★★ <span>(98)</span></div>
          </div>
        </div>

        <!-- 3. Little Explorer Set -->
        <div class="lumi-card">
          <div class="lumi-card-img-wrap">
            <a href="/product.html?id=prod-petals-005">
              <img src="/assets/images/prod-explorer-set.svg" alt="Little Explorer Set" loading="lazy">
            </a>
            <button class="lumi-wishlist-btn" title="Add to Wishlist" onclick="toggleWishlist('prod-petals-005', this)">♡</button>
          </div>
          <div class="lumi-card-body">
            <h3 class="lumi-card-title"><a href="/product.html?id=prod-petals-005" style="color: inherit; text-decoration: none;">Little Explorer Set</a></h3>
            <div class="lumi-card-price">₹849 <span style="font-size: 12px; color: #8c8278; font-weight: 400;">($34.00)</span></div>
            <div class="lumi-card-rating">★★★★★ <span>(156)</span></div>
          </div>
        </div>

        <!-- 4. Cloud Knit Cardigan -->
        <div class="lumi-card">
          <div class="lumi-card-img-wrap">
            <a href="/product.html?id=prod-petals-002">
              <img src="/assets/images/prod-cloud-cardigan.svg" alt="Cloud Knit Cardigan" loading="lazy">
            </a>
            <button class="lumi-wishlist-btn" title="Add to Wishlist" onclick="toggleWishlist('prod-petals-002', this)">♡</button>
          </div>
          <div class="lumi-card-body">
            <h3 class="lumi-card-title"><a href="/product.html?id=prod-petals-002" style="color: inherit; text-decoration: none;">Cloud Knit Cardigan</a></h3>
            <div class="lumi-card-price">₹1,099 <span style="font-size: 12px; color: #8c8278; font-weight: 400;">($30.00)</span></div>
            <div class="lumi-card-rating">★★★★★ <span>(87)</span></div>
          </div>
        </div>

        <!-- 5. Everyday Overalls -->
        <div class="lumi-card">
          <div class="lumi-card-img-wrap">
            <a href="/product.html?id=prod-petals-006">
              <img src="/assets/images/prod-everyday-overalls.svg" alt="Everyday Overalls" loading="lazy">
            </a>
            <button class="lumi-wishlist-btn" title="Add to Wishlist" onclick="toggleWishlist('prod-petals-006', this)">♡</button>
          </div>
          <div class="lumi-card-body">
            <h3 class="lumi-card-title"><a href="/product.html?id=prod-petals-006" style="color: inherit; text-decoration: none;">Everyday Overalls</a></h3>
            <div class="lumi-card-price">₹949 <span style="font-size: 12px; color: #8c8278; font-weight: 400;">($29.00)</span></div>
            <div class="lumi-card-rating">★★★★★ <span>(102)</span></div>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- ===================== 3. SPLIT PROMOTIONAL BANNERS ===================== -->
  <section class="container">
    <div class="lumi-promo-row">
      <!-- Left: New Arrivals -->
      <a href="/catalog.html?filter=new" class="lumi-promo-card">
        <img src="/assets/images/promo-new-arrivals.svg" alt="New Arrivals - Fresh styles for brighter days">
      </a>
      <!-- Right: Seasonal Offer 30% OFF -->
      <a href="/catalog.html?filter=sale" class="lumi-promo-card">
        <img src="/assets/images/promo-seasonal-offer.svg" alt="Seasonal Offer Up to 30% OFF">
      </a>
    </div>
  </section>

  <!-- ===================== 4. VALUE PROPOSITION / TRUST BAR ===================== -->
  <section class="container">
    <div class="lumi-trust-grid">
      <div class="lumi-trust-item">
        <div class="lumi-trust-circle">🍃</div>
        <div class="lumi-trust-text">
          <h4>Premium Quality</h4>
          <p>Soft, safe &amp; skin-friendly fabrics</p>
        </div>
      </div>

      <div class="lumi-trust-item">
        <div class="lumi-trust-circle">🚚</div>
        <div class="lumi-trust-text">
          <h4>Free Shipping</h4>
          <p>On orders over ₹799</p>
        </div>
      </div>

      <div class="lumi-trust-item">
        <div class="lumi-trust-circle">🛡️</div>
        <div class="lumi-trust-text">
          <h4>Easy Returns</h4>
          <p>7-Day hassle-free size exchange</p>
        </div>
      </div>

      <div class="lumi-trust-item">
        <div class="lumi-trust-circle">🤍</div>
        <div class="lumi-trust-text">
          <h4>A Kinder Tomorrow</h4>
          <p>Sustainable choices for baby &amp; mother</p>
        </div>
      </div>
    </div>
  </section>

  <!-- ===================== 5. HAPPY PARENTS, HAPPIER BABIES ===================== -->
  <section class="lumi-testimonials-section">
    <div class="container">
      <div class="lumi-section-intro">
        <div>
          <h2>Happy Parents, Happier Babies <span style="font-size: 20px;">🤍</span></h2>
          <p>Real stories from our amazing community.</p>
        </div>
      </div>

      <div class="lumi-reviews-grid">
        <!-- Review 1 -->
        <div class="lumi-review-card">
          <div class="lumi-review-stars">★★★★★</div>
          <p class="lumi-review-quote">"The quality is amazing and the clothes are even cuter in person! The organic cotton is so gentle on my baby's skin."</p>
          <div class="lumi-reviewer-wrap">
            <div class="lumi-reviewer-avatar">👩</div>
            <div class="lumi-reviewer-name">— Ayesha K.</div>
          </div>
        </div>

        <!-- Review 2 -->
        <div class="lumi-review-card">
          <div class="lumi-review-stars">★★★★★</div>
          <p class="lumi-review-quote">"Soft, comfortable and perfect for everyday wear. The concealed nursing zips are invisible yet super convenient. Highly recommend!"</p>
          <div class="lumi-reviewer-wrap">
            <div class="lumi-reviewer-avatar">👨</div>
            <div class="lumi-reviewer-name">— Hamza R.</div>
          </div>
        </div>

        <!-- Review 3 -->
        <div class="lumi-review-card">
          <div class="lumi-review-stars">★★★★★</div>
          <p class="lumi-review-quote">"Beautiful designs and such fast delivery. The knit cardigan and romper set made the best gift for my niece. We love Petals!"</p>
          <div class="lumi-reviewer-wrap">
            <div class="lumi-reviewer-avatar">👩‍🦰</div>
            <div class="lumi-reviewer-name">— Sara M.</div>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- ===================== 6. SAGE GREEN NEWSLETTER BAR ===================== -->
  <section class="container">
    <div class="lumi-newsletter-bar">
      <div class="lumi-news-left">
        <span class="icon">✈️</span>
        <div>
          <h3>Join Our Little Circle</h3>
          <p>Get exclusive offers, new arrivals and parenting tips straight to your inbox.</p>
        </div>
      </div>
      <form class="lumi-news-form" onsubmit="event.preventDefault(); alert('Thank you for joining our Little Circle! Use code PETALS10 for 10% off.');">
        <input type="email" placeholder="Your email address" required>
        <button type="submit">Subscribe</button>
      </form>
    </div>
  </section>

  <!-- ===================== 7. MINIMALIST FOOTER ===================== -->
  <footer class="lumi-footer">
    <div class="container">
      <div class="lumi-footer-grid">
        <!-- Col 1: Brand & Socials -->
        <div>
          <img src="/assets/images/petals-logo.svg" alt="Petals" style="height: 48px; width: auto; margin-bottom: 14px;">
          <p style="font-size: 13.5px; color: #6b635b; line-height: 1.5; margin-bottom: 16px;">
            Thoughtfully crafted organic baby clothes and nursing-friendly mother apparel designed for happier little days.
          </p>
          <div style="display: flex; gap: 12px; font-size: 18px;">
            <a href="https://instagram.com" target="_blank" style="color: #586c53; text-decoration: none;">📷</a>
            <a href="https://facebook.com/petalsclothing" target="_blank" style="color: #586c53; text-decoration: none;">📘</a>
            <a href="https://pinterest.com" target="_blank" style="color: #586c53; text-decoration: none;">📌</a>
            <a href="https://youtube.com" target="_blank" style="color: #586c53; text-decoration: none;">▶️</a>
          </div>
        </div>

        <!-- Col 2: Shop -->
        <div class="lumi-footer-col">
          <h5>Shop</h5>
          <ul>
            <li><a href="/catalog.html">All Products</a></li>
            <li><a href="/catalog.html?filter=new">New Arrivals</a></li>
            <li><a href="/catalog.html?filter=bestsellers">Best Sellers</a></li>
            <li><a href="/catalog.html?filter=sale">Sale</a></li>
          </ul>
        </div>

        <!-- Col 3: About -->
        <div class="lumi-footer-col">
          <h5>About</h5>
          <ul>
            <li><a href="/shippingpolicy.html">Our Story</a></li>
            <li><a href="/shippingpolicy.html">Sustainability</a></li>
            <li><a href="/catalog.html">Size Guide</a></li>
            <li><a href="/shippingpolicy.html">Blog</a></li>
          </ul>
        </div>

        <!-- Col 4: Help -->
        <div class="lumi-footer-col">
          <h5>Help</h5>
          <ul>
            <li><a href="/shippingpolicy.html">Shipping</a></li>
            <li><a href="/returnpolicy.html">Returns &amp; Exchanges</a></li>
            <li><a href="/track-order.html">FAQs</a></li>
            <li><a href="/shippingpolicy.html">Contact Us</a></li>
          </ul>
        </div>

        <!-- Col 5: Botanical Inscription -->
        <div class="lumi-quote-col">
          <div class="cursive">Little People,<br>Brighter Tomorrows 🤍 🌿</div>
        </div>
      </div>

      <div class="lumi-footer-bottom">
        <div>&copy; 2026 Petals. All rights reserved.</div>
        <div>Designed for today. A brighter tomorrow. 🤍</div>
      </div>
    </div>
  </footer>
'@

foreach ($dir in $targets) {
    $idxFile = "$dir\index.html"
    if (Test-Path $idxFile) {
        $c = [System.IO.File]::ReadAllText($idxFile, [System.Text.Encoding]::UTF8)
        
        # We replace from the end of hero section through the old footer
        $regexBody = '(?s)</section>\s*<!-- ===================== VALUE PROPOSITIONS & TRUST BAR.*?<footer class="site-footer">.*?</footer>'
        $newContent = "</section>`r`n`r`n" + $middleSections
        $c = [System.Text.RegularExpressions.Regex]::Replace($c, $regexBody, $newContent)

        [System.IO.File]::WriteAllText($idxFile, $c, [System.Text.Encoding]::UTF8)
        Write-Host "Updated Full Middle & Footer Sections in: $idxFile"
    }
}
