// ============================================================
// main.js — boot, loader, orchestration, render loop
// ============================================================
import gsap from 'gsap';
import { createScene } from './scene.js';
import { createArmorCore } from './armor-core.js';
import { createParticles } from './particles.js';
import { initScroll } from './scroll.js';
import { initUI, heroIntro } from './ui.js';
import { webglAvailable, prefersReducedMotion, applyNoWebGLFallback } from './fallback.js';

// Animations follow wall-clock time even when frames drop
// (no slow-motion on weak GPUs — dropped frames just skip).
gsap.ticker.lagSmoothing(0);

// Detect software rasterizers (SwiftShader / llvmpipe) — they need
// the lightest tier regardless of core count.
function isSoftwareGL() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl') || c.getContext('experimental-webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const r = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '';
    return /swiftshader|llvmpipe|software|basic render/i.test(String(r));
  } catch (e) {
    return false;
  }
}

// ---------------- Loader ----------------
const loaderEl = document.getElementById('loader');
const loaderBar = document.getElementById('loader-bar');
const loaderPct = document.getElementById('loader-pct');
const loader = {
  progress: { v: 0 },
  set(p) {
    loaderBar.style.width = `${p}%`;
    loaderPct.textContent = String(Math.round(p)).padStart(2, '0');
  },
  dismiss(fadeDelay = 0) {
    setTimeout(() => loaderEl.classList.add('is-done'), fadeDelay * 1000);
    document.body.style.overflow = '';
  },
};
document.body.style.overflow = 'hidden';

// ---------------- No-WebGL fallback ----------------
// (?nowebgl forces the fallback path — used for testing/degraded contexts)
const forceNoWebGL = new URLSearchParams(location.search).has('nowebgl');
if (forceNoWebGL || !webglAvailable()) {
  loader.set(100);
  applyNoWebGLFallback(loader);
} else {
  boot();
}

function boot() {
  const reducedMotion = prefersReducedMotion();
  const isMobile =
    matchMedia('(max-width: 860px)').matches ||
    matchMedia('(pointer: coarse)').matches;
  const cores = navigator.hardwareConcurrency || 8;

  if (reducedMotion) document.body.classList.add('reduced-motion');

  // Initial quality tier
  const softGL = isSoftwareGL();
  const initialTier = reducedMotion ? (softGL ? 'low' : 'high')
    : softGL ? 'low'
    : isMobile ? (cores <= 4 ? 'low' : 'medium')
    : (cores <= 4 ? 'medium' : 'high');

  // ---------------- Shared state ----------------
  const state = {
    isMobile,
    reducedMotion,
    progress: 0,
    velocity: 0,
    mouse: { x: 0, y: 0 },
    mouseSmooth: { x: 0, y: 0 },
    camera: { x: 0, y: 0, z: 9.5, lookX: 0, lookY: 0, lookZ: 0 },
    uniforms: {
      explode:         { value: 0 },
      noiseAmp:        { value: 0.16 },
      fresnel:         { value: 1.0 },
      coreShift:       { value: 0 },
      coreScale:       { value: 1 },
      coreX:           { value: isMobile ? 0 : 1.4 },
      coreY:           { value: 0 },
      coreZ:           { value: 0 },
      spin:            { value: 0 },
      ringGlow:        { value: 0.45 },
      particleDensity: { value: 0.4 },
      particleSpread:  { value: 1 },
      lightKey:        { value: 0.3 },
      lightRim:        { value: 0.4 },
      hoverBoost:      { value: 0 },
    },
    quality: { tier: initialTier, dpr: 1, particleFactor: initialTier === 'low' ? (softGL ? 0.12 : 0.28) : initialTier === 'medium' ? 0.55 : 1 },
  };
  state.quality.dpr = initialTier === 'low' ? 1.0 : Math.min(devicePixelRatio || 1, initialTier === 'medium' ? 1.25 : 1.5);

  // ---------------- Scene ----------------
  const canvas = document.getElementById('webgl');
  const scene3d = createScene(canvas, state);
  const armorCore = createArmorCore(state);
  const particles = createParticles(state);

  scene3d.scene.add(armorCore.group);
  scene3d.scene.add(particles.points);
  scene3d.applyQuality(initialTier);
  particles.setPixelRatio(scene3d.quality.dpr);

  // Hero: core offset to the side so type breathes (desktop)
  state.camera.x = 0;

  // ---------------- UI + scroll ----------------
  initUI(state);
  const scroll = initScroll(state);

  // ---------------- Loader sequence ----------------
  let fontsReady = false;
  let firstFrame = false;
  let dismissed = false;
  document.fonts.ready.then(() => { fontsReady = true; });

  const minTime = reducedMotion ? 400 : 1500;
  const start = performance.now();
  // Ramp to 88% over minTime
  gsap.to(loader.progress, {
    v: 88, duration: minTime / 1000, ease: 'power2.inOut',
    onUpdate: () => loader.set(loader.progress.v),
  });

  // Hard cap: never hold the loader longer than 6s
  const capTimer = setTimeout(() => finishLoader(true), 6000);

  function tryFinish() {
    if (dismissed) return;
    const elapsed = performance.now() - start;
    if (fontsReady && firstFrame && elapsed >= minTime) {
      finishLoader(false);
    } else {
      setTimeout(tryFinish, 120);
    }
  }

  function finishLoader(forced) {
    if (dismissed) return;
    dismissed = true;
    clearTimeout(capTimer);
    gsap.killTweensOf(loader.progress);
    gsap.to(loader.progress, {
      v: 100, duration: 0.35, ease: 'power1.out',
      onUpdate: () => loader.set(loader.progress.v),
      onComplete: () => {
        // Cross-dissolve: loader fades while hero intro begins
        loader.dismiss(0);
        heroIntro(state);
        scroll.ScrollTrigger.refresh();
      },
    });
    if (forced) loaderEl.classList.add('is-done');
  }

  tryFinish();

  // ---------------- Render loop ----------------
  const clock = { last: performance.now(), time: 0 };
  let running = true;
  let rafId = 0;

  // FPS monitor — downgrade quality if the first seconds struggle
  let fpsFrames = 0;
  let fpsStart = 0;
  let downgraded = 0;

  const scanlines = document.querySelector('.scanlines');

  function frame(now) {
    rafId = requestAnimationFrame(frame);
    const dt = Math.min((now - clock.last) / 1000, 0.05);
    clock.last = now;
    if (!reducedMotion) clock.time += dt;
    const t = clock.time;

    // Decay scroll velocity smoothly (ScrollTrigger only updates while scrolling)
    state.velocity *= Math.pow(0.02, dt);

    // Scanlines during fast transitions
    const scan = Math.min(Math.abs(state.velocity) * 0.0009, 0.6);
    scanlines.style.setProperty('--scan-opacity', scan.toFixed(3));

    armorCore.update(t, dt);
    if (!reducedMotion) particles.update(t, dt);
    scene3d.render(t, dt);

    if (!firstFrame) {
      firstFrame = true;
      fpsStart = now;
    }

    // FPS sampling after loader, first ~4s
    if (dismissed && !reducedMotion && downgraded < 2) {
      fpsFrames++;
      const span = now - fpsStart;
      if (span > 2000) {
        const fps = (fpsFrames / span) * 1000;
        fpsFrames = 0;
        fpsStart = now;
        if (fps < 34) {
          downgraded++;
          const next = downgraded === 1
            ? (scene3d.quality.tier === 'high' ? 'medium' : 'low')
            : 'low';
          if (next !== scene3d.quality.tier) {
            scene3d.applyQuality(next);
            particles.setPixelRatio(scene3d.quality.dpr);
          }
        } else if (fps > 50) {
          downgraded = 2; // healthy — stop sampling
        }
      }
    }

    // Reduced motion: render one static composition, then stop the loop
    if (reducedMotion && firstFrame) {
      cancelAnimationFrame(rafId);
      running = false;
    }
  }
  rafId = requestAnimationFrame(frame);

  // Reduced motion: re-render static frame on resize
  if (reducedMotion) {
    window.addEventListener('resize', () => {
      scene3d.resize();
      armorCore.update(0, 0);
      scene3d.render(0, 0);
    });
  }

  // ---------------- Pause when tab hidden ----------------
  document.addEventListener('visibilitychange', () => {
    if (reducedMotion) return;
    if (document.hidden) {
      if (running) { cancelAnimationFrame(rafId); running = false; }
    } else if (!running) {
      running = true;
      clock.last = performance.now();
      rafId = requestAnimationFrame(frame);
    }
  });

  // ---------------- Resize ----------------
  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    if (reducedMotion) return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      scene3d.resize();
      scroll.ScrollTrigger.refresh();
    }, 120);
  });
}
