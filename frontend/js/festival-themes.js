/**
 * KidsandCloud — 3D Festival & Seasonal Theme Engine (Homepage Only)
 * Supports: none, christmas, newyear, pongal, diwali, holi, onam, ganesh, eid, independence
 */
(function () {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const path = (window.location.pathname || '/').toLowerCase();
  const isHome = path === '/' || path === '/index.html' || path.endsWith('/index.html');
  if (!isHome) return;

  const THEME_STORAGE_KEY = 'kc_festival_theme';
  let activeCleanup = null;

  function injectFestivalStyles() {
    if (document.getElementById('kcFestivalThemeStyles')) return;
    const style = document.createElement('style');
    style.id = 'kcFestivalThemeStyles';
    style.textContent = `
      #kcFestivalOverlay {
        position: fixed;
        inset: 0;
        pointer-events: none;
        z-index: 9990;
        overflow: hidden;
        perspective: 900px;
      }
      #kcFestivalCanvas {
        position: fixed;
        inset: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
        z-index: 9991;
      }
      .kc-festoon-bar {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        height: 44px;
        pointer-events: none;
        z-index: 9992;
        display: flex;
        justify-content: space-around;
        align-items: flex-start;
        transform-style: preserve-3d;
      }
      .kc-bulb {
        width: 12px;
        height: 16px;
        border-radius: 50% 50% 60% 60%;
        margin-top: 4px;
        position: relative;
        animation: kcBulbGlow 1.8s ease-in-out infinite alternate, kcSway3D 3.6s ease-in-out infinite;
        transform-origin: top center;
      }
      .kc-bulb::before {
        content: '';
        position: absolute;
        top: -5px;
        left: 3px;
        width: 6px;
        height: 5px;
        background: #334155;
        border-radius: 2px 2px 0 0;
      }
      .kc-toran-wrap {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        height: 42px;
        pointer-events: none;
        z-index: 9992;
        display: flex;
        justify-content: space-around;
        align-items: flex-start;
        perspective: 600px;
      }
      .kc-toran-item {
        display: flex;
        flex-direction: column;
        align-items: center;
        transform-origin: top center;
        animation: kcSway3D 4s ease-in-out infinite;
        filter: drop-shadow(0 3px 4px rgba(0,0,0,0.18));
      }
      .kc-mango-leaf {
        width: 18px;
        height: 30px;
        background: linear-gradient(135deg, #15803d, #22c55e);
        border-radius: 0 80% 0 80%;
        transform: rotate(45deg);
        margin-top: -4px;
      }
      .kc-marigold {
        width: 18px;
        height: 18px;
        border-radius: 50%;
        background: radial-gradient(circle at 35% 35%, #fde047, #f97316 70%, #c2410c);
        margin-top: -2px;
      }
      @keyframes kcBulbGlow {
        0% { opacity: 0.55; transform: scale(0.92); }
        100% { opacity: 1; transform: scale(1.08); }
      }
      @keyframes kcSway3D {
        0%, 100% { transform: rotateX(4deg) rotateZ(-4deg); }
        50% { transform: rotateX(-6deg) rotateZ(4deg); }
      }
      .kc-santa-lottie {
        position: fixed;
        top: -30px;
        left: -320px;
        width: 300px;
        height: 190px;
        z-index: 9993;
        pointer-events: none;
        animation: kcSantaWalk 16s linear infinite;
      }
        position: fixed;
        top: 6px;
        left: -140px;
        z-index: 9993;
        pointer-events: none;
        display: flex;
        align-items: flex-start;
        gap: 6px;
        animation: kcSantaWalk 18s linear infinite;
        filter: drop-shadow(0 6px 10px rgba(15, 23, 42, 0.22));
      }
      .kc-santa-body-3d {
        animation: kcSantaBob 0.55s ease-in-out infinite alternate;
        transform-origin: bottom center;
      }
      .kc-santa-bubble {
        background: #ffffff;
        color: #0f172a;
        font-family: 'Alkatra', system-ui, sans-serif;
        font-size: 12px;
        font-weight: 700;
        padding: 4px 10px;
        border-radius: 14px 14px 14px 4px;
        border: 1.5px solid #ef4444;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.12);
        white-space: nowrap;
        margin-top: 2px;
        animation: kcBubblePop 3.2s ease-in-out infinite;
      }
      @keyframes kcSantaWalk {
        0% { transform: translateX(0) rotate(14.5deg); }
        100% { transform: translateX(calc(100vw + 420px)) rotate(14.5deg); }
      }
      .kc-santa-gift {
        position: fixed;
        font-size: 20px;
        pointer-events: none;
        z-index: 9992;
        animation: kcGiftDrop 3.4s ease-in forwards;
        filter: drop-shadow(0 4px 6px rgba(0, 0, 0, 0.18));
      }
      @keyframes kcGiftDrop {
        0% { opacity: 1; transform: translateY(0) rotate(0deg) scale(0.8); }
        25% { opacity: 1; transform: translateY(80px) rotate(15deg) scale(1); }
        100% { opacity: 0; transform: translateY(380px) rotate(-20deg) scale(0.9); }
      }
      @keyframes kcSantaBob {
        0% { transform: translateY(0) rotateY(-8deg) rotateZ(-2deg); }
        100% { transform: translateY(-4px) rotateY(8deg) rotateZ(2deg); }
      }
      @keyframes kcBubblePop {
        0%, 100% { transform: scale(1); }
        50% { transform: scale(1.06); }
      }
    `;
    document.head.appendChild(style);
  }

  function clearFestival() {
    if (typeof activeCleanup === 'function') {
      try { activeCleanup(); } catch (e) {}
      activeCleanup = null;
    }
    const ov = document.getElementById('kcFestivalOverlay');
    if (ov) ov.remove();
  }

  function addFestoonBulbs(overlay, colors) {
    const bar = document.createElement('div');
    bar.className = 'kc-festoon-bar';
    const count = Math.min(28, Math.max(12, Math.floor(window.innerWidth / 52)));
    for (let i = 0; i < count; i++) {
      const b = document.createElement('span');
      b.className = 'kc-bulb';
      const c = colors[i % colors.length];
      b.style.background = c;
      b.style.boxShadow = `0 0 10px ${c}, 0 0 18px ${c}`;
      b.style.animationDelay = `${(i % 5) * 0.28}s`;
      bar.appendChild(b);
    }
    overlay.appendChild(bar);
  }

  function addToranGarland(overlay, mode) {
    const wrap = document.createElement('div');
    wrap.className = 'kc-toran-wrap';
    const count = Math.min(26, Math.max(10, Math.floor(window.innerWidth / 56)));
    for (let i = 0; i < count; i++) {
      const item = document.createElement('div');
      item.className = 'kc-toran-item';
      item.style.animationDelay = `${(i % 4) * 0.35}s`;
      const el = document.createElement('div');
      if (mode === 'tricolour') {
        const cols = ['#ff9933', '#ffffff', '#138808'];
        el.className = 'kc-marigold';
        el.style.background = cols[i % 3];
        el.style.border = '1px solid rgba(0,0,0,0.12)';
      } else {
        el.className = (i % 2 === 0) ? 'kc-mango-leaf' : 'kc-marigold';
      }
      item.appendChild(el);
      wrap.appendChild(item);
    }
    overlay.appendChild(wrap);
  }

  function addLottieSanta(overlay) {
    if (typeof window.lottie === 'undefined') return;
    const box = document.createElement('div');
    box.className = 'kc-santa-lottie';
    overlay.appendChild(box);
    window.lottie.loadAnimation({
      container: box,
      renderer: 'svg',
      loop: true,
      autoplay: true,
      path: '/assets/santa-sleigh.json'
    });
    const giftTimer = setInterval(() => {
      if (!document.body.contains(box)) {
        clearInterval(giftTimer);
        return;
      }
      const rect = box.getBoundingClientRect();
      if (rect.left > 20 && rect.left < window.innerWidth - 40) {
        const gift = document.createElement('span');
        gift.className = 'kc-santa-gift';
        gift.textContent = '🎁';
        gift.style.left = Math.round(rect.left + 35) + 'px';
        gift.style.top = Math.round(rect.top + 95) + 'px';
        overlay.appendChild(gift);
        setTimeout(() => { if (gift.parentNode) gift.remove(); }, 3400);
      }
    }, 750);
  }

  function addWalkingSanta(overlay) {
    const walker = document.createElement('div');
    walker.className = 'kc-santa-walker';
    walker.innerHTML = `
      <div class="kc-santa-body-3d">
        <svg width="52" height="58" viewBox="0 0 64 72" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <radialGradient id="kcSantaFace" cx="40%" cy="35%" r="60%">
              <stop offset="0%" stop-color="#ffe0bd"/>
              <stop offset="100%" stop-color="#f1b890"/>
            </radialGradient>
            <linearGradient id="kcSantaSuit" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#ef4444"/>
              <stop offset="100%" stop-color="#991b1b"/>
            </linearGradient>
          </defs>
          <!-- Boots -->
          <rect x="20" y="60" width="9" height="8" rx="3" fill="#1e293b"/>
          <rect x="35" y="60" width="9" height="8" rx="3" fill="#1e293b"/>
          <!-- 3D Coat -->
          <rect x="16" y="34" width="32" height="27" rx="10" fill="url(#kcSantaSuit)"/>
          <rect x="16" y="46" width="32" height="5" fill="#1e293b"/>
          <rect x="28" y="45" width="8" height="7" rx="1.5" fill="#facc15"/>
          <rect x="15" y="56" width="34" height="6" rx="3" fill="#ffffff"/>
          <!-- Waving Arm -->
          <path d="M47 38 C56 32, 58 22, 54 18" stroke="#dc2626" stroke-width="7" stroke-linecap="round"/>
          <circle cx="54" cy="17" r="4.5" fill="#ffffff"/>
          <!-- Left Arm -->
          <path d="M17 38 C11 43, 11 49, 15 51" stroke="#b91c1c" stroke-width="6.5" stroke-linecap="round"/>
          <circle cx="15" cy="51" r="4" fill="#ffffff"/>
          <!-- Head & Beard -->
          <circle cx="32" cy="23" r="11" fill="url(#kcSantaFace)"/>
          <path d="M21 25 C21 38, 43 38, 43 25 C38 29, 26 29, 21 25 Z" fill="#ffffff"/>
          <circle cx="28" cy="21" r="1.5" fill="#0f172a"/>
          <circle cx="36" cy="21" r="1.5" fill="#0f172a"/>
          <circle cx="32" cy="24" r="2" fill="#f87171"/>
          <!-- Hat -->
          <path d="M20 16 C22 5, 40 4, 46 14 L43 17 L20 17 Z" fill="#dc2626"/>
          <rect x="19" y="14" width="26" height="5" rx="2.5" fill="#ffffff"/>
          <circle cx="47" cy="14" r="3.5" fill="#ffffff"/>
        </svg>
      </div>
      <div class="kc-santa-bubble">Hi Everyone! 🎄</div>
    `;
    overlay.appendChild(walker);
  }

  function startCanvasParticles(overlay, cfg) {
    const canvas = document.createElement('canvas');
    canvas.id = 'kcFestivalCanvas';
    overlay.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    let w = (canvas.width = window.innerWidth);
    let h = (canvas.height = window.innerHeight);

    const onResize = () => {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', onResize);

    const count = Math.min(cfg.count || 75, window.innerWidth < 768 ? 45 : 85);
    const particles = Array.from({ length: count }, () => {
      const depth = 0.3 + Math.random() * 0.9; // 3D parallax depth
      return {
        x: Math.random() * w,
        y: Math.random() * h,
        r: (cfg.minR || 2) + depth * (cfg.maxR || 4.5),
        vy: ((cfg.speed || 1.1) * depth) + Math.random() * 0.5,
        vx: (Math.random() - 0.5) * 0.6,
        phase: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.06,
        depth,
        color: cfg.colors[Math.floor(Math.random() * cfg.colors.length)]
      };
    });

    let rafId = null;
    function tick() {
      ctx.clearRect(0, 0, w, h);
      for (const p of particles) {
        p.phase += 0.02;
        p.y += p.vy;
        p.x += p.vx + Math.sin(p.phase) * 0.45 * p.depth;
        p.rot += p.rotSpeed;

        if (p.y > h + 20) {
          p.y = -15;
          p.x = Math.random() * w;
        }
        if (p.x > w + 20) p.x = -15;
        if (p.x < -20) p.x = w + 15;

        ctx.save();
        ctx.globalAlpha = Math.min(0.92, 0.35 + p.depth * 0.55);
        ctx.translate(p.x, p.y);
        if (cfg.shape === 'confetti') {
          ctx.rotate(p.rot);
          ctx.scale(Math.cos(p.phase * 1.5), 1); // 3D tumble
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.r, -p.r * 0.5, p.r * 2, p.r);
        } else {
          ctx.beginPath();
          if (cfg.glow) {
            ctx.shadowColor = p.color;
            ctx.shadowBlur = 8 * p.depth;
          }
          ctx.fillStyle = p.color;
          ctx.arc(0, 0, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      rafId = requestAnimationFrame(tick);
    }
    tick();

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    };
  }

  function applyFestivalTheme(themeName) {
    const theme = (themeName || 'christmas').toLowerCase().trim();
    try { localStorage.setItem(THEME_STORAGE_KEY, theme); } catch (e) {}
    clearFestival();
    if (!theme || theme === 'none' || theme === 'default') return;

    injectFestivalStyles();
    const overlay = document.createElement('div');
    overlay.id = 'kcFestivalOverlay';
    document.body.appendChild(overlay);

    let stopCanvas = null;
    switch (theme) {
      case 'christmas':
        addLottieSanta(overlay);
        stopCanvas = startCanvasParticles(overlay, {
          count: 80, minR: 1.5, maxR: 4.5, speed: 1.25, glow: true,
          colors: ['#ffffff', '#e0f2fe', '#f8fafc']
        });
        break;
      case 'newyear':
        stopCanvas = startCanvasParticles(overlay, {
          count: 70, minR: 2.5, maxR: 5, speed: 1.5, shape: 'confetti',
          colors: ['#facc15', '#e2e8f0', '#f59e0b', '#38bdf8', '#f472b6']
        });
        break;
      case 'pongal':
        addToranGarland(overlay, 'toran');
        stopCanvas = startCanvasParticles(overlay, {
          count: 45, minR: 2, maxR: 4, speed: 0.9, glow: true,
          colors: ['#facc15', '#fb923c', '#fde047']
        });
        break;
      case 'diwali':
        addFestoonBulbs(overlay, ['#facc15', '#f97316', '#fb7185', '#fde047']);
        stopCanvas = startCanvasParticles(overlay, {
          count: 60, minR: 1.5, maxR: 4, speed: 0.85, glow: true,
          colors: ['#fde047', '#fb923c', '#f59e0b']
        });
        break;
      case 'holi':
        stopCanvas = startCanvasParticles(overlay, {
          count: 65, minR: 3, maxR: 7, speed: 1.0, glow: true,
          colors: ['#ec4899', '#8b5cf6', '#06b6d4', '#facc15', '#22c55e', '#f97316']
        });
        break;
      case 'onam':
      case 'ganesh':
        addToranGarland(overlay, 'toran');
        stopCanvas = startCanvasParticles(overlay, {
          count: 45, minR: 2, maxR: 4.5, speed: 0.9, shape: 'confetti',
          colors: ['#f97316', '#facc15', '#22c55e']
        });
        break;
      case 'eid':
        addFestoonBulbs(overlay, ['#facc15', '#fef08a', '#38bdf8']);
        stopCanvas = startCanvasParticles(overlay, {
          count: 50, minR: 1.5, maxR: 3.5, speed: 0.8, glow: true,
          colors: ['#fde047', '#fef9c3', '#ffffff']
        });
        break;
      case 'independence':
        addToranGarland(overlay, 'tricolour');
        stopCanvas = startCanvasParticles(overlay, {
          count: 55, minR: 2, maxR: 4.5, speed: 1.1, shape: 'confetti',
          colors: ['#ff9933', '#ffffff', '#138808']
        });
        break;
      default:
        break;
    }

    activeCleanup = stopCanvas;
  }

  window.applyKcFestivalTheme = applyFestivalTheme;

  async function initFestivalTheme() {
    // 1. Instant cached start
    let cached = 'christmas';
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved) cached = saved;
    } catch (e) {}
    applyFestivalTheme(cached);

    // 2. Sync authoritative theme from /api/site-control
    try {
      const res = await fetch('/api/site-control');
      if (res && res.ok) {
        const data = await res.json();
        if (data && data.festivalTheme) {
          applyFestivalTheme(data.festivalTheme);
        }
      }
    } catch (e) {}
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initFestivalTheme);
  } else {
    initFestivalTheme();
  }
})();
