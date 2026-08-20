// ============================================================
// scroll.js — scroll state machine
// Global progress + per-section scrub via GSAP ScrollTrigger.
// Maps scroll to camera rig keyframes and shader uniforms.
// ============================================================
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export function initScroll(state) {
  // ---------- Global progress + velocity ----------
  ScrollTrigger.create({
    trigger: document.body,
    start: 'top top',
    end: 'bottom bottom',
    onUpdate(self) {
      state.progress = self.progress;
      state.velocity = self.getVelocity();
    },
  });

  if (state.reducedMotion) {
    applyStaticComposition(state);
    return { ScrollTrigger };
  }

  // ---------- Master camera / shader timeline ----------
  // Keyframed 0→1 across the whole page; scrub adds inertial weight.
  const cam = state.camera;
  const u = state.uniforms;

  const tl = gsap.timeline({
    defaults: { ease: 'power1.inOut' },
    scrollTrigger: {
      trigger: '#content',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 1.2,
    },
  });

  const SEG = { why: 1.0, cap: 1.2, tech: 1.2, show: 1.2, metrics: 1.0, cta: 1.0, footer: 0.6 };
  let t = 0;

  // --- HERO (t=0 baseline is set in main.js state init) ---

  // --- WHY ARMOR: camera pushes toward / through the Core ---
  t += SEG.why;
  tl.to(cam, { x: 0, y: 0.2, z: 4.4, lookX: 0.3, lookY: 0, lookZ: 0, duration: SEG.why }, 0);
  tl.to(u.coreX, { value: state.isMobile ? 0 : 0.9, duration: SEG.why }, 0);
  tl.to(u.noiseAmp, { value: 0.3, duration: SEG.why }, 0);
  tl.to(u.fresnel, { value: 1.25, duration: SEG.why }, 0);
  tl.to(u.particleDensity, { value: 0.5, duration: SEG.why }, 0);
  tl.to(u.spin, { value: 0.9, duration: SEG.why }, 0);
  tl.to(u.lightKey, { value: 0.55, duration: SEG.why }, 0);

  // --- CAPABILITIES: camera orbits, particles intensify ---
  const tCap = t; t += SEG.cap;
  tl.to(cam, { x: 3.4, y: 0.6, z: 7.6, lookX: 0, lookY: 0, lookZ: 0, duration: SEG.cap }, tCap);
  tl.to(u.coreX, { value: state.isMobile ? 0 : -0.6, duration: SEG.cap }, tCap);
  tl.to(u.coreY, { value: 0.3, duration: SEG.cap }, tCap);
  tl.to(u.particleDensity, { value: 0.85, duration: SEG.cap }, tCap);
  tl.to(u.particleSpread, { value: 1.25, duration: SEG.cap }, tCap);
  tl.to(u.ringGlow, { value: 0.85, duration: SEG.cap }, tCap);
  tl.to(u.spin, { value: 2.4, duration: SEG.cap }, tCap);
  tl.to(u.noiseAmp, { value: 0.24, duration: SEG.cap }, tCap);
  tl.to(u.lightRim, { value: 0.8, duration: SEG.cap }, tCap);

  // --- TECHNOLOGY: the Core opens — shells separate, lattice revealed ---
  const tTech = t; t += SEG.tech;
  tl.to(cam, { x: 0, y: 0.3, z: 6.6, lookX: 0, lookY: 0, lookZ: 0, duration: SEG.tech }, tTech);
  tl.to(u.coreX, { value: state.isMobile ? 0 : -1.2, duration: SEG.tech }, tTech);
  tl.to(u.coreY, { value: 0, duration: SEG.tech }, tTech);
  tl.to(u.explode, { value: 1.0, duration: SEG.tech }, tTech);
  tl.to(u.fresnel, { value: 1.7, duration: SEG.tech }, tTech);
  tl.to(u.coreShift, { value: 0.55, duration: SEG.tech }, tTech);
  tl.to(u.coreScale, { value: 1.12, duration: SEG.tech }, tTech);
  tl.to(u.particleDensity, { value: 0.6, duration: SEG.tech }, tTech);
  tl.to(u.spin, { value: 3.6, duration: SEG.tech }, tTech);
  tl.to(u.lightKey, { value: 0.9, duration: SEG.tech }, tTech);

  // --- SHOWCASE: distortion field, side drift ---
  const tShow = t; t += SEG.show;
  tl.to(cam, { x: -2.6, y: -0.2, z: 8.2, duration: SEG.show }, tShow);
  tl.to(u.coreX, { value: state.isMobile ? 0 : 1.0, duration: SEG.show }, tShow);
  tl.to(u.explode, { value: 0.35, duration: SEG.show }, tShow);
  tl.to(u.noiseAmp, { value: 0.5, duration: SEG.show }, tShow);
  tl.to(u.coreShift, { value: 0.3, duration: SEG.show }, tShow);
  tl.to(u.particleDensity, { value: 0.65, duration: SEG.show }, tShow);
  tl.to(u.spin, { value: 5.0, duration: SEG.show }, tShow);

  // --- METRICS: calm, resolved ---
  const tMet = t; t += SEG.metrics;
  tl.to(cam, { x: 0, y: 0, z: 9.0, duration: SEG.metrics }, tMet);
  tl.to(u.coreX, { value: 0, duration: SEG.metrics }, tMet);
  tl.to(u.coreY, { value: 0.9, duration: SEG.metrics }, tMet);
  tl.to(u.noiseAmp, { value: 0.12, duration: SEG.metrics }, tMet);
  tl.to(u.explode, { value: 0.12, duration: SEG.metrics }, tMet);
  tl.to(u.fresnel, { value: 1.0, duration: SEG.metrics }, tMet);
  tl.to(u.particleDensity, { value: 0.45, duration: SEG.metrics }, tMet);
  tl.to(u.particleSpread, { value: 1.0, duration: SEG.metrics }, tMet);
  tl.to(u.spin, { value: 5.9, duration: SEG.metrics }, tMet);
  tl.to(u.lightRim, { value: 0.4, duration: SEG.metrics }, tMet);

  // --- FINAL CTA: re-composed, iconic ---
  const tCta = t; t += SEG.cta;
  tl.to(cam, { x: 0, y: 0, z: 10.0, lookX: 0, lookY: 0, lookZ: 0, duration: SEG.cta }, tCta);
  tl.to(u.coreX, { value: 0, duration: SEG.cta }, tCta);
  tl.to(u.coreY, { value: 0, duration: SEG.cta }, tCta);
  tl.to(u.coreScale, { value: 1.18, duration: SEG.cta }, tCta);
  tl.to(u.explode, { value: 0, duration: SEG.cta }, tCta);
  tl.to(u.noiseAmp, { value: 0.1, duration: SEG.cta }, tCta);
  tl.to(u.coreShift, { value: 0.15, duration: SEG.cta }, tCta);
  tl.to(u.particleDensity, { value: 0.32, duration: SEG.cta }, tCta);
  tl.to(u.ringGlow, { value: 1.0, duration: SEG.cta }, tCta);
  tl.to(u.spin, { value: 6.8, duration: SEG.cta }, tCta);
  tl.to(u.lightKey, { value: 0.5, duration: SEG.cta }, tCta);

  // --- FOOTER: gentle pull-back ---
  const tFoot = t; t += SEG.footer;
  tl.to(cam, { z: 11.5, y: -0.4, duration: SEG.footer }, tFoot);
  tl.to(u.coreY, { value: -0.6, duration: SEG.footer }, tFoot);
  tl.to(u.particleDensity, { value: 0.25, duration: SEG.footer }, tFoot);

  // ---------- Per-section scroll hints ----------
  // Velocity-reactive scanline overlay handled in main loop.

  return { ScrollTrigger, timeline: tl };
}

// Static composition for prefers-reduced-motion
function applyStaticComposition(state) {
  const cam = state.camera;
  const u = state.uniforms;
  cam.x = 0; cam.y = 0; cam.z = 9.5;
  cam.lookX = 0; cam.lookY = 0; cam.lookZ = 0;
  u.coreX.value = state.isMobile ? 0 : 1.2;
  u.coreY.value = 0;
  u.coreZ.value = 0;
  u.coreScale.value = 1.05;
  u.explode.value = 0.15;
  u.noiseAmp.value = 0; // frozen surface
  u.fresnel.value = 1.1;
  u.coreShift.value = 0.2;
  u.particleDensity.value = 0.4;
  u.particleSpread.value = 1;
  u.ringGlow.value = 0.6;
  u.spin.value = 0;
  u.lightKey.value = 0.4;
  u.lightRim.value = 0.5;
}
