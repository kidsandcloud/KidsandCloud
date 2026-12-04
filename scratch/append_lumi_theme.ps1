$root = "c:\Users\lavan\Downloads\ilampirai-kitchens-20261123T163223Z-1-001\ilampirai-kitchens"
$frontend = "$root\frontend"
$targets = @($root, $frontend)

$lumiCss = @'

/* ==========================================================================
   LUMIBABY / PETALS ORGANIC SAGE & CREAM THEME EXTENSIONS
   ========================================================================== */
:root {
  --primary: #586c53;
  --primary-hover: #485b44;
  --primary-light: #eef3ec;
  --primary-glow: rgba(88, 108, 83, 0.2);

  --heading-color: #2d2019;
  --accent-peach: #fae9de;
  --accent-peach-border: #f2d4c2;
  --accent-peach-text: #8e472a;
  --accent-cream: #f8f5ee;

  --bg-page: #ffffff;
  --bg-surface: #ffffff;
  --bg-subtle: #fbf9f5;
  --text-main: #2d2019;
  --text-muted: #6b635b;
  --text-light: #9c948b;
  --border-light: #ece6de;
  --border-focus: #586c53;
}

body {
  background-color: var(--bg-page);
  color: var(--text-main);
  font-family: 'Plus Jakarta Sans', var(--font-main), sans-serif;
}

h1, h2, h3, .serif-heading {
  font-family: 'Cormorant Garamond', Georgia, serif;
  color: var(--heading-color);
  letter-spacing: -0.01em;
}

/* TOP ANNOUNCEMENT BAR */
.top-announcement {
  background: #586c53 !important;
  color: #ffffff !important;
  font-size: 12.5px;
  font-weight: 500;
  padding: 8px 24px;
}
.top-announcement-inner {
  display: flex;
  justify-content: space-between;
  align-items: center;
  max-width: 1280px;
  margin: 0 auto;
  width: 100%;
}
@media (max-width: 768px) {
  .top-announcement-inner {
    flex-direction: column;
    gap: 4px;
    text-align: center;
  }
}

/* NAVBAR PILL SEARCH */
.navbar-pill-search {
  display: flex;
  align-items: center;
  background: #f7f4ee;
  border: 1px solid #e7dfd3;
  border-radius: 20px;
  padding: 6px 14px;
  width: 260px;
  transition: all 0.2s ease;
}
.navbar-pill-search:focus-within {
  background: #ffffff;
  border-color: #586c53;
  box-shadow: 0 0 0 3px rgba(88, 108, 83, 0.12);
}
.navbar-pill-search input {
  border: none;
  background: transparent;
  outline: none;
  font-size: 13px;
  width: 100%;
  color: #2d2019;
  padding-left: 8px;
}

/* SHOP BY CATEGORY CIRCULAR AVATARS */
.lumi-category-strip {
  padding: 38px 0 28px;
  background: #ffffff;
}
.lumi-cat-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 22px;
}
.lumi-cat-header h2 {
  font-size: 26px;
  font-weight: 700;
  margin: 0;
  display: flex;
  align-items: center;
  gap: 8px;
}
.lumi-cat-header a.view-all {
  font-size: 13.5px;
  font-weight: 600;
  color: #586c53;
  text-decoration: none;
}
.lumi-cat-header a.view-all:hover {
  text-decoration: underline;
}
.lumi-cat-row {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  overflow-x: auto;
  padding-bottom: 8px;
  scrollbar-width: none;
}
.lumi-cat-row::-webkit-scrollbar {
  display: none;
}
.lumi-cat-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  text-decoration: none;
  flex: 0 0 auto;
  width: 110px;
  transition: transform 0.2s ease;
}
.lumi-cat-item:hover {
  transform: translateY(-4px);
}
.lumi-cat-bubble {
  width: 90px;
  height: 90px;
  border-radius: 50%;
  background: #f5f0ea;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 10px;
  overflow: hidden;
  box-shadow: 0 4px 12px rgba(45, 32, 25, 0.04);
  border: 1px solid #ede5da;
}
.lumi-cat-bubble img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.lumi-cat-name {
  font-size: 13px;
  font-weight: 600;
  color: #2d2019;
  line-height: 1.3;
}

/* FEATURED FAVORITES CARDS */
.lumi-featured-section {
  padding: 40px 0 50px;
  background: #ffffff;
}
.lumi-section-intro {
  margin-bottom: 24px;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
}
.lumi-section-intro h2 {
  font-size: 28px;
  font-weight: 700;
  margin: 0 0 4px;
}
.lumi-section-intro p {
  color: #6b635b;
  font-size: 14px;
  margin: 0;
}
.lumi-products-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 18px;
}
@media (max-width: 1024px) {
  .lumi-products-grid {
    grid-template-columns: repeat(3, 1fr);
  }
}
@media (max-width: 640px) {
  .lumi-products-grid {
    grid-template-columns: repeat(2, 1fr);
    gap: 12px;
  }
}
.lumi-card {
  background: #ffffff;
  border-radius: 14px;
  border: 1px solid #f0e9df;
  overflow: hidden;
  transition: all 0.25s ease;
  position: relative;
  display: flex;
  flex-direction: column;
}
.lumi-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 10px 24px rgba(45, 32, 25, 0.08);
  border-color: #dfd4c5;
}
.lumi-card-img-wrap {
  width: 100%;
  aspect-ratio: 1;
  background: #faf7f2;
  position: relative;
  overflow: hidden;
}
.lumi-card-img-wrap img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  transition: transform 0.3s ease;
}
.lumi-card:hover .lumi-card-img-wrap img {
  transform: scale(1.04);
}
.lumi-wishlist-btn {
  position: absolute;
  top: 10px;
  right: 10px;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: #ffffff;
  border: 1px solid #ede5da;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  color: #6b635b;
  font-size: 16px;
  transition: all 0.2s ease;
  box-shadow: 0 2px 6px rgba(0,0,0,0.05);
}
.lumi-wishlist-btn:hover {
  color: #e11d48;
  transform: scale(1.1);
}
.lumi-card-body {
  padding: 14px 12px;
  flex: 1;
  display: flex;
  flex-direction: column;
}
.lumi-card-title {
  font-size: 14px;
  font-weight: 700;
  color: #2d2019;
  margin: 0 0 4px;
  line-height: 1.3;
}
.lumi-card-price {
  font-size: 15px;
  font-weight: 700;
  color: #586c53;
  margin-bottom: 6px;
}
.lumi-card-rating {
  font-size: 12px;
  color: #f59e0b;
  display: flex;
  align-items: center;
  gap: 4px;
}
.lumi-card-rating span {
  color: #8c8278;
  font-size: 11px;
}

/* SPLIT PROMO BANNERS */
.lumi-promo-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 24px;
  margin: 40px 0;
}
@media (max-width: 768px) {
  .lumi-promo-row {
    grid-template-columns: 1fr;
    gap: 16px;
  }
}
.lumi-promo-card {
  border-radius: 18px;
  overflow: hidden;
  box-shadow: 0 4px 16px rgba(45, 32, 25, 0.04);
}
.lumi-promo-card img {
  width: 100%;
  height: auto;
  display: block;
}

/* VALUE PROPOSITION STRIP */
.lumi-trust-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 20px;
  padding: 36px 0;
  border-top: 1px solid #f0e9df;
  border-bottom: 1px solid #f0e9df;
  margin: 30px 0 50px;
}
@media (max-width: 768px) {
  .lumi-trust-grid {
    grid-template-columns: repeat(2, 1fr);
    gap: 20px;
  }
}
.lumi-trust-item {
  display: flex;
  align-items: center;
  gap: 14px;
}
.lumi-trust-circle {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: #f7f4ee;
  border: 1px solid #ede5da;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  flex-shrink: 0;
}
.lumi-trust-text h4 {
  font-size: 14px;
  font-weight: 700;
  color: #2d2019;
  margin: 0 0 2px;
}
.lumi-trust-text p {
  font-size: 12px;
  color: #6b635b;
  margin: 0;
}

/* TESTIMONIALS SECTION */
.lumi-testimonials-section {
  padding: 20px 0 50px;
}
.lumi-reviews-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 20px;
}
@media (max-width: 768px) {
  .lumi-reviews-grid {
    grid-template-columns: 1fr;
  }
}
.lumi-review-card {
  background: #ffffff;
  border: 1px solid #ede5da;
  border-radius: 14px;
  padding: 22px;
  box-shadow: 0 2px 8px rgba(45, 32, 25, 0.03);
}
.lumi-review-stars {
  color: #f59e0b;
  font-size: 14px;
  margin-bottom: 10px;
}
.lumi-review-quote {
  font-size: 13.5px;
  color: #4a3e35;
  line-height: 1.5;
  margin-bottom: 16px;
  font-style: italic;
}
.lumi-reviewer-wrap {
  display: flex;
  align-items: center;
  gap: 12px;
}
.lumi-reviewer-avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: #f4eee7;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  border: 1px solid #e5dbcf;
}
.lumi-reviewer-name {
  font-size: 13px;
  font-weight: 700;
  color: #2d2019;
}

/* SAGE GREEN NEWSLETTER BAR */
.lumi-newsletter-bar {
  background: #586c53;
  color: #ffffff;
  border-radius: 16px;
  padding: 32px 40px;
  margin: 20px 0 60px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 24px;
}
@media (max-width: 860px) {
  .lumi-newsletter-bar {
    flex-direction: column;
    text-align: center;
    padding: 28px 20px;
  }
}
.lumi-news-left {
  display: flex;
  align-items: center;
  gap: 18px;
}
.lumi-news-left .icon {
  font-size: 32px;
}
.lumi-news-left h3 {
  font-size: 22px;
  font-weight: 700;
  color: #ffffff;
  margin: 0 0 4px;
}
.lumi-news-left p {
  color: #e5ece3;
  font-size: 13.5px;
  margin: 0;
}
.lumi-news-form {
  display: flex;
  background: #ffffff;
  border-radius: 28px;
  padding: 4px;
  width: 380px;
  max-width: 100%;
}
.lumi-news-form input {
  flex: 1;
  border: none;
  background: transparent;
  padding: 10px 18px;
  font-size: 13.5px;
  outline: none;
  color: #2d2019;
}
.lumi-news-form button {
  background: #586c53;
  color: #ffffff;
  border: none;
  border-radius: 24px;
  padding: 10px 22px;
  font-weight: 600;
  font-size: 13px;
  cursor: pointer;
  transition: background 0.2s ease;
}
.lumi-news-form button:hover {
  background: #465742;
}

/* MINIMALIST FOOTER */
.lumi-footer {
  background: #ffffff;
  border-top: 1px solid #ede5da;
  padding: 50px 0 24px;
}
.lumi-footer-grid {
  display: grid;
  grid-template-columns: 2fr 1fr 1fr 1fr 2fr;
  gap: 36px;
  margin-bottom: 40px;
}
@media (max-width: 900px) {
  .lumi-footer-grid {
    grid-template-columns: 1fr 1fr;
    gap: 28px;
  }
}
.lumi-footer-col h5 {
  font-size: 14px;
  font-weight: 700;
  color: #2d2019;
  margin: 0 0 16px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}
.lumi-footer-col ul {
  list-style: none;
  padding: 0;
  margin: 0;
}
.lumi-footer-col ul li {
  margin-bottom: 10px;
}
.lumi-footer-col ul li a {
  color: #6b635b;
  text-decoration: none;
  font-size: 13.5px;
  transition: color 0.2s ease;
}
.lumi-footer-col ul li a:hover {
  color: #586c53;
}
.lumi-quote-col {
  text-align: right;
}
@media (max-width: 900px) {
  .lumi-quote-col {
    text-align: left;
    grid-column: 1 / -1;
  }
}
.lumi-quote-col .cursive {
  font-family: 'Cormorant Garamond', Georgia, serif;
  font-style: italic;
  font-size: 24px;
  color: #586c53;
  margin-bottom: 6px;
  line-height: 1.2;
}
.lumi-footer-bottom {
  border-top: 1px solid #f2ede6;
  padding-top: 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12.5px;
  color: #8c8278;
}
@media (max-width: 600px) {
  .lumi-footer-bottom {
    flex-direction: column;
    gap: 8px;
    text-align: center;
  }
}
'@

foreach ($dir in $targets) {
    $cssPath = "$dir\css\style.css"
    if (Test-Path $cssPath) {
        Add-Content -Path $cssPath -Value $lumiCss -Encoding UTF8
        Write-Host "Appended LumiBaby / Petals theme extensions to: $cssPath"
    }
}
