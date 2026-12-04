$root = "c:\Users\lavan\Downloads\ilampirai-kitchens-20261123T163223Z-1-001\ilampirai-kitchens"
$frontend = "$root\frontend"
$targets = @($root, $frontend)

$marqueeStyle = @'
  <!-- ===================== VALUE PROPOSITIONS & TRUST BAR (CONTINUOUS INFINITE MARQUEE) ===================== -->
  <style>
    .home-usp-strip {
      background: #ffffff !important;
      border-top: 1px solid #e2e8f0 !important;
      border-bottom: 1px solid #e2e8f0 !important;
      padding: 14px 0 !important;
      width: 100%;
      overflow: hidden !important;
      position: relative !important;
      z-index: 5;
    }

    .home-usp-marquee-wrapper {
      display: flex !important;
      flex-direction: row !important;
      flex-wrap: nowrap !important;
      width: 100% !important;
      overflow: hidden !important;
      user-select: none;
      -webkit-mask-image: linear-gradient(to right, transparent, black 30px, black calc(100% - 30px), transparent);
      mask-image: linear-gradient(to right, transparent, black 30px, black calc(100% - 30px), transparent);
    }

    .home-usp-track {
      display: flex !important;
      flex-direction: row !important;
      flex-shrink: 0 !important;
      flex-wrap: nowrap !important;
      align-items: center !important;
      gap: 44px !important;
      padding-right: 44px !important;
      animation: uspMarqueeScrollAll 24s linear infinite !important;
      will-change: transform;
    }

    .home-usp-strip:hover .home-usp-track {
      animation-play-state: paused !important;
    }

    @keyframes uspMarqueeScrollAll {
      0% {
        transform: translate3d(0, 0, 0);
      }
      100% {
        transform: translate3d(-100%, 0, 0);
      }
    }

    .home-usp-item {
      display: inline-flex !important;
      flex-direction: row !important;
      align-items: center !important;
      gap: 12px !important;
      flex: 0 0 auto !important;
      white-space: nowrap !important;
      transition: transform 0.2s ease;
    }

    .home-usp-item:hover {
      transform: translateY(-2px);
    }

    .home-usp-icon {
      width: 42px;
      height: 42px;
      min-width: 42px;
      border-radius: 50%;
      background: #f8fafc;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 2px 6px rgba(0, 0, 0, 0.04);
      border: 1px solid #e2e8f0;
      flex-shrink: 0;
    }

    .home-usp-text {
      display: flex;
      flex-direction: column;
    }

    .home-usp-title {
      font-size: 14px;
      font-weight: 700;
      color: #0f172a;
      line-height: 1.25;
      margin: 0;
      white-space: nowrap;
      font-family: var(--font-main, 'Outfit', sans-serif);
    }

    .home-usp-desc {
      font-size: 12px;
      color: #64748b;
      line-height: 1.25;
      margin: 2px 0 0;
      font-weight: 400;
      white-space: nowrap;
    }
  </style>
  <section class="home-usp-strip" aria-label="Customer Commitments and Guarantees">
'@

foreach ($dir in $targets) {
    $idxFile = "$dir\index.html"
    if (Test-Path $idxFile) {
        $c = [System.IO.File]::ReadAllText($idxFile, [System.Text.Encoding]::UTF8)
        $targetStr = '<!-- ===================== VALUE PROPOSITIONS & TRUST BAR (CONTINUOUS INFINITE MARQUEE) ===================== -->`r`n  <section class="home-usp-strip" aria-label="Customer Commitments and Guarantees">'
        $targetStrUnix = "<!-- ===================== VALUE PROPOSITIONS & TRUST BAR (CONTINUOUS INFINITE MARQUEE) ===================== -->`n  <section class=\"home-usp-strip\" aria-label=\"Customer Commitments and Guarantees\">"
        
        if ($c.Contains("<!-- ===================== VALUE PROPOSITIONS & TRUST BAR (CONTINUOUS INFINITE MARQUEE) ===================== -->")) {
            $regex = '(?s)<!-- ===================== VALUE PROPOSITIONS & TRUST BAR \(CONTINUOUS INFINITE MARQUEE\) ===================== -->\s*<section class="home-usp-strip" aria-label="Customer Commitments and Guarantees">'
            $c = [System.Text.RegularExpressions.Regex]::Replace($c, $regex, $marqueeStyle.Trim())
            [System.IO.File]::WriteAllText($idxFile, $c, [System.Text.Encoding]::UTF8)
            Write-Host "Injected marquee CSS into: $idxFile"
        }
    }
}

# Also update css/style.css to guarantee smooth horizontal layout
$cssMarquee = @'

/* Continuous Infinite Marquee Trust Strip */
.home-usp-strip {
  background: #ffffff !important;
  border-top: 1px solid #e2e8f0 !important;
  border-bottom: 1px solid #e2e8f0 !important;
  padding: 14px 0 !important;
  width: 100%;
  overflow: hidden !important;
  position: relative !important;
  z-index: 5;
}

.home-usp-marquee-wrapper {
  display: flex !important;
  flex-direction: row !important;
  flex-wrap: nowrap !important;
  width: 100% !important;
  overflow: hidden !important;
  user-select: none;
  -webkit-mask-image: linear-gradient(to right, transparent, black 30px, black calc(100% - 30px), transparent);
  mask-image: linear-gradient(to right, transparent, black 30px, black calc(100% - 30px), transparent);
}

.home-usp-track {
  display: flex !important;
  flex-direction: row !important;
  flex-shrink: 0 !important;
  flex-wrap: nowrap !important;
  align-items: center !important;
  gap: 44px !important;
  padding-right: 44px !important;
  animation: uspMarqueeScrollAll 24s linear infinite !important;
  will-change: transform;
}

.home-usp-strip:hover .home-usp-track {
  animation-play-state: paused !important;
}

@keyframes uspMarqueeScrollAll {
  0% {
    transform: translate3d(0, 0, 0);
  }
  100% {
    transform: translate3d(-100%, 0, 0);
  }
}

.home-usp-item {
  display: inline-flex !important;
  flex-direction: row !important;
  align-items: center !important;
  gap: 12px !important;
  flex: 0 0 auto !important;
  white-space: nowrap !important;
}
'@

foreach ($dir in $targets) {
    $cssFile = "$dir\css\style.css"
    if (Test-Path $cssFile) {
        Add-Content -Path $cssFile -Value $cssMarquee -Encoding UTF8
        Write-Host "Appended marquee styles to: $cssFile"
    }
}
