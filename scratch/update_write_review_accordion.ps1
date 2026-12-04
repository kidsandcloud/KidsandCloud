# 1. Update style.css files
$cssFiles = @(
    "ilampirai-kitchens/frontend/css/style.css",
    "ilampirai-kitchens/css/style.css"
)

$accordionStyles = @'

/* Write Review Accordion Toggle */
.write-review-toggle-bar {
  background: #ffffff;
  border: 1px solid var(--border-light, #e2e8f0);
  border-radius: var(--radius-md, 12px);
  padding: 16px 22px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
  margin-bottom: 16px;
  flex-wrap: wrap;
}

.write-review-toggle-btn {
  background: #fff1f2 !important;
  color: #e11d48 !important;
  border: 1.5px solid #f43f5e !important;
  border-radius: 10px !important;
  padding: 9px 20px !important;
  font-weight: 700 !important;
  font-size: 14.5px !important;
  cursor: pointer !important;
  display: inline-flex !important;
  align-items: center !important;
  gap: 8px !important;
  transition: all 0.25s ease !important;
}

.write-review-toggle-btn:hover {
  background: #f43f5e !important;
  color: #ffffff !important;
  transform: translateY(-2px) !important;
  box-shadow: 0 6px 18px rgba(244, 63, 94, 0.28) !important;
}

.write-review-toggle-btn.active {
  background: #f1f5f9 !important;
  color: #475569 !important;
  border-color: #cbd5e1 !important;
  box-shadow: none !important;
  transform: none !important;
}

@keyframes fadeInReview {
  from {
    opacity: 0;
    transform: translateY(-8px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
'@

foreach ($file in $cssFiles) {
    if (Test-Path $file) {
        $content = [System.IO.File]::ReadAllText((Resolve-Path $file).Path, [System.Text.Encoding]::UTF8)
        if (-not $content.Contains("write-review-toggle-bar")) {
            $content += $accordionStyles
            [System.IO.File]::WriteAllText((Resolve-Path $file).Path, $content, [System.Text.Encoding]::UTF8)
            Write-Host "Appended write review accordion styles to $file"
        }
    }
}

# 2. Update product.js files
$productJsFiles = @(
    "ilampirai-kitchens/frontend/js/product.js",
    "ilampirai-kitchens/js/product.js"
)

$targetRenderWriteReview = @'
function renderWriteReviewContainer(prod) {
  const container = document.getElementById('writeReviewContainer');
  if (!container || !prod) return;

  const currentUser = Api.getCurrentUser();
  const defaultName = currentUser ? (currentUser.name || (currentUser.email ? currentUser.email.split('@')[0] : '')) : '';

  ProductState.selectedReviewRating = 5;

  container.innerHTML = `
    <div class="review-form-card" id="reviewFormCard">
      <div class="review-form-header">
        <div class="header-left">
          <div class="review-public-badge">
            <span class="pill-icon">✍️</span>
            <span>Write a Review</span>
          </div>
          <h3>Share Your Cooking Experience</h3>
          <p>Tell other food lovers how the aroma and taste turned out. No account or login required!</p>
        </div>
      </div>

      <form id="productReviewForm" onsubmit="handleProductReviewSubmit(event)" novalidate>
        <!-- Anti-spam Honeypot Field (hidden for bots) -->
        <input type="text" id="reviewHpTrap" name="website_petals_hp" style="display:none !important; position:absolute; left:-9999px;" tabindex="-1" autocomplete="off" />

        <div class="form-row review-form-top-row">
          <!-- Customer Name -->
          <div class="form-group review-name-group">
            <label class="form-label" for="reviewUserName">Your Name <span class="required">*</span></label>
            <input type="text" id="reviewUserName" class="form-control" 
              placeholder="e.g., Anitha Ramesh" 
              value="${escapeHtml(defaultName)}" 
              maxlength="50" required autocomplete="name" />
            <small class="form-hint">Displayed with your review</small>
          </div>

          <!-- Star Rating Picker -->
          <div class="form-group review-rating-group">
            <label class="form-label">Your Rating <span class="required">*</span></label>
            <input type="hidden" id="reviewRatingInput" value="5" />
            <div class="star-rating-picker" id="starRatingPicker">
              ${[1, 2, 3, 4, 5].map(star => `
                <button type="button" class="star-picker-btn active" 
                  data-star="${star}" 
                  onclick="selectStarRating(${star})" 
                  title="${star} Star${star > 1 ? 's' : ''}">★</button>
              `).join('')}
              <span class="star-picker-label" id="starPickerLabel">5.0 — Excellent!</span>
            </div>
          </div>
        </div>

        <!-- Review Text -->
        <div class="form-group">
          <label class="form-label" for="reviewComment">Review Text &amp; Cooking Notes <span class="required">*</span></label>
          <textarea id="reviewComment" class="form-control" rows="3" 
            placeholder="Share what dishes you cooked, the aroma when roasted, flavor notes, or cooking tips..." 
            required minlength="5" maxlength="1000"></textarea>
          <div class="form-textarea-footer">
            <small class="form-hint">Minimum 5 characters. Keep it clean and authentic.</small>
            <small class="char-counter" id="reviewCharCounter">0 / 1000</small>
          </div>
        </div>

        <div class="review-form-actions">
          <button type="submit" class="btn btn-primary btn-md" id="submitReviewBtn">
            <span>✨</span> Submit Review
          </button>
        </div>
      </form>
    </div>
  `;

  // Live character counter
  const commentArea = document.getElementById('reviewComment');
  const counter = document.getElementById('reviewCharCounter');
  if (commentArea && counter) {
    commentArea.addEventListener('input', () => {
      const len = commentArea.value.length;
      counter.textContent = `${len} / 1000`;
      counter.style.color = len > 950 ? '#e74c3c' : 'var(--text-light)';
    });
  }
}
'@ -replace "\r\n", "`n"

$replacementRenderWriteReview = @'
function renderWriteReviewContainer(prod) {
  const container = document.getElementById('writeReviewContainer');
  if (!container || !prod) return;

  const currentUser = Api.getCurrentUser();
  const defaultName = currentUser ? (currentUser.name || (currentUser.email ? currentUser.email.split('@')[0] : '')) : '';

  ProductState.selectedReviewRating = 5;

  container.innerHTML = `
    <!-- Top Action Banner to Expand / Deexpand Review Form -->
    <div class="write-review-toggle-bar">
      <div>
        <h3 style="font-size: 16.5px; font-weight: 700; color: #0f172a; margin: 0; display: flex; align-items: center; gap: 8px;">
          <span>✍️</span> Have you purchased this item?
        </h3>
        <p style="font-size: 13px; color: #64748b; margin: 4px 0 0;">Share fabric, softness &amp; sizing feedback to help other parents</p>
      </div>
      <button type="button" class="write-review-toggle-btn" id="btnToggleWriteReview" onclick="toggleWriteReviewForm()" aria-expanded="false">
        <span id="writeReviewToggleIcon" style="font-size: 18px; font-weight: 800; line-height: 1;">+</span>
        <span id="writeReviewToggleText">Write a Review</span>
      </button>
    </div>

    <!-- Collapsible Review Form Card (Hidden by default) -->
    <div class="review-form-card" id="reviewFormCard" style="display: none; animation: fadeInReview 0.3s ease-out;">
      <div class="review-form-header" style="display: flex; justify-content: space-between; align-items: flex-start;">
        <div class="header-left">
          <div class="review-public-badge" style="background: #fff1f2; color: #e11d48; border: 1px solid #fecdd3; border-radius: 20px; padding: 4px 12px; font-size: 12px; font-weight: 700; display: inline-flex; align-items: center; gap: 6px;">
            <span>✍️</span>
            <span>Write a Review</span>
          </div>
          <h3 style="margin-top: 8px; font-size: 20px; color: #0f172a;">Share Your Experience with Petals</h3>
          <p style="color: #64748b; font-size: 13.5px; margin-top: 4px;">Tell other parents how the fabric softness, sizing, and comfort turned out. No account or login required!</p>
        </div>
        <button type="button" class="btn-close-review-form" onclick="toggleWriteReviewForm(false)" title="Close review form" style="background: #f1f5f9; border: 1px solid #e2e8f0; width: 34px; height: 34px; border-radius: 50%; font-size: 16px; color: #475569; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: all 0.2s ease;">✕</button>
      </div>

      <form id="productReviewForm" onsubmit="handleProductReviewSubmit(event)" novalidate>
        <!-- Anti-spam Honeypot Field (hidden for bots) -->
        <input type="text" id="reviewHpTrap" name="website_petals_hp" style="display:none !important; position:absolute; left:-9999px;" tabindex="-1" autocomplete="off" />

        <div class="form-row review-form-top-row">
          <!-- Customer Name -->
          <div class="form-group review-name-group">
            <label class="form-label" for="reviewUserName">Your Name <span class="required">*</span></label>
            <input type="text" id="reviewUserName" class="form-control" 
              placeholder="e.g., Anitha Ramesh" 
              value="${escapeHtml(defaultName)}" 
              maxlength="50" required autocomplete="name" />
            <small class="form-hint">Displayed with your review</small>
          </div>

          <!-- Star Rating Picker -->
          <div class="form-group review-rating-group">
            <label class="form-label">Your Rating <span class="required">*</span></label>
            <input type="hidden" id="reviewRatingInput" value="5" />
            <div class="star-rating-picker" id="starRatingPicker">
              ${[1, 2, 3, 4, 5].map(star => `
                <button type="button" class="star-picker-btn active" 
                  data-star="${star}" 
                  onclick="selectStarRating(${star})" 
                  title="${star} Star${star > 1 ? 's' : ''}">★</button>
              `).join('')}
              <span class="star-picker-label" id="starPickerLabel">5.0 — Excellent!</span>
            </div>
          </div>
        </div>

        <!-- Review Text -->
        <div class="form-group">
          <label class="form-label" for="reviewComment">Review Text &amp; Fabric Notes <span class="required">*</span></label>
          <textarea id="reviewComment" class="form-control" rows="3" 
            placeholder="Share details about the fabric softness, sizing fit, baby comfort, wash care notes..." 
            required minlength="5" maxlength="1000"></textarea>
          <div class="form-textarea-footer">
            <small class="form-hint">Minimum 5 characters. Keep it clean and authentic.</small>
            <small class="char-counter" id="reviewCharCounter">0 / 1000</small>
          </div>
        </div>

        <div class="review-form-actions" style="display: flex; gap: 12px; align-items: center; margin-top: 14px;">
          <button type="submit" class="btn btn-primary btn-md" id="submitReviewBtn" style="background: linear-gradient(135deg, #fb7185 0%, #e11d48 100%); color: #fff; border: none; font-weight: 700; border-radius: 10px; padding: 10px 24px; box-shadow: 0 4px 14px rgba(244, 63, 94, 0.28);">
            <span>✨</span> Submit Review
          </button>
          <button type="button" class="btn btn-secondary btn-md" onclick="toggleWriteReviewForm(false)" style="border-radius: 10px; padding: 10px 20px;">
            Cancel
          </button>
        </div>
      </form>
    </div>
  `;

  // Live character counter
  const commentArea = document.getElementById('reviewComment');
  const counter = document.getElementById('reviewCharCounter');
  if (commentArea && counter) {
    commentArea.addEventListener('input', () => {
      const len = commentArea.value.length;
      counter.textContent = `${len} / 1000`;
      counter.style.color = len > 950 ? '#e74c3c' : 'var(--text-light)';
    });
  }
}

// Toggle Review Form Expand / De-expand
function toggleWriteReviewForm(forceOpen) {
  const formCard = document.getElementById('reviewFormCard');
  const toggleBtn = document.getElementById('btnToggleWriteReview');
  const toggleIcon = document.getElementById('writeReviewToggleIcon');
  const toggleText = document.getElementById('writeReviewToggleText');
  if (!formCard) return;

  const isCurrentlyOpen = formCard.style.display !== 'none';
  const shouldOpen = forceOpen !== undefined ? forceOpen : !isCurrentlyOpen;

  if (shouldOpen) {
    formCard.style.display = 'block';
    if (toggleIcon) toggleIcon.textContent = '−';
    if (toggleText) toggleText.textContent = 'Close Review';
    if (toggleBtn) {
      toggleBtn.classList.add('active');
      toggleBtn.setAttribute('aria-expanded', 'true');
    }
    const nameInput = document.getElementById('reviewUserName');
    if (nameInput) setTimeout(() => nameInput.focus(), 120);
  } else {
    formCard.style.display = 'none';
    if (toggleIcon) toggleIcon.textContent = '+';
    if (toggleText) toggleText.textContent = 'Write a Review';
    if (toggleBtn) {
      toggleBtn.classList.remove('active');
      toggleBtn.setAttribute('aria-expanded', 'false');
    }
  }
}
'@ -replace "\r\n", "`n"

foreach ($file in $productJsFiles) {
    if (Test-Path $file) {
        $content = [System.IO.File]::ReadAllText((Resolve-Path $file).Path, [System.Text.Encoding]::UTF8)
        $norm = $content -replace "\r\n", "`n"
        
        if ($norm.Contains($targetRenderWriteReview)) {
            $norm = $norm.Replace($targetRenderWriteReview, $replacementRenderWriteReview)
            Write-Host "Updated renderWriteReviewContainer & added toggleWriteReviewForm in $file"
        } else {
            Write-Host "WARNING: targetRenderWriteReview not found in $file"
        }

        # Update empty summary card text from cooking to clothing
        $norm = $norm.Replace(
            "There are no customer ratings or reviews for this spice blend yet. Be the first home cook to share your authentic cooking experience!",
            "There are no customer ratings or reviews for this clothing item yet. Be the first parent to share your fabric &amp; sizing experience!"
        )
        $norm = $norm.Replace(
            "Slow roasted on iron kadai for heirloom South Indian taste.",
            "Crafted with 100% pure organic cotton for ultra-gentle baby skin comfort."
        )
        $norm = $norm.Replace("Community Verified Taste", "Parent-Verified Comfort")
        $norm = $norm.Replace("Real feedback from everyday home cooks.", "Real feedback from loving parents &amp; mothers.")
        $norm = $norm.Replace("Authentic cooking feedback", "Authentic parent feedback")
        $norm = $norm.Replace("of home cooks recommend this spice", "of parents recommend this clothing")
        $norm = $norm.Replace("No artificial colors, MSG, or fillers", "Chemical-free, baby-safe and hypoallergenic")

        $crlf = $norm -replace "`n", "`r`n"
        [System.IO.File]::WriteAllText((Resolve-Path $file).Path, $crlf, [System.Text.Encoding]::UTF8)
    }
}

Write-Host "WRITE REVIEW ACCORDION COMPLETE"
