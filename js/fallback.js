// ============================================================
// fallback.js — graceful degradation
// - WebGL unavailable → static CSS/SVG composition, all content
//   readable, loader dismissed instantly.
// - prefers-reduced-motion → static elegant 3D composition,
//   no smooth scroll / scrub / particle motion (handled by the
//   main loop rendering a single frame).
// ============================================================

export function webglAvailable() {
  try {
    const canvas = document.createElement('canvas');
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext('webgl2') || canvas.getContext('webgl') ||
       canvas.getContext('experimental-webgl'))
    );
  } catch (e) {
    return false;
  }
}

export function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Full no-WebGL fallback: static SVG composition + readable content.
export function applyNoWebGLFallback(loader) {
  document.body.classList.add('no-webgl');
  if (loader) loader.dismiss(0);

  // Make every masked line visible without animation
  document.querySelectorAll('.line-inner').forEach((el) => {
    el.style.transform = 'none';
    el.style.opacity = '1';
    el.style.filter = 'none';
  });
  document.querySelectorAll('.hero-actions .btn, .scroll-hint').forEach((el) => {
    el.style.opacity = '1';
  });
  document.querySelectorAll('.count').forEach((el) => {
    const target = parseFloat(el.dataset.count);
    const decimals = parseInt(el.dataset.decimals || '0', 10);
    el.textContent = target.toFixed(decimals);
  });
  document.querySelectorAll('.capability, .showcase-item, .metric, .annotation').forEach((el) => {
    el.style.opacity = '1';
  });

  // Native smooth anchor scrolling still works
  document.querySelectorAll('[data-scroll-to]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      const target = document.querySelector(el.getAttribute('data-scroll-to'));
      if (target) target.scrollIntoView({ behavior: 'smooth' });
    });
  });

  const nav = document.getElementById('nav');
  const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 80);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}
