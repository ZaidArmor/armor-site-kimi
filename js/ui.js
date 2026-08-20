// ============================================================
// ui.js — nav, magnetic buttons, masked text reveals, counters,
// cursor parallax, showcase hover distortion
// ============================================================
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export function initUI(state) {
  const reduced = state.reducedMotion;

  // ---------- Cursor tracking ----------
  if (!reduced && matchMedia('(pointer: fine)').matches) {
    window.addEventListener('pointermove', (e) => {
      state.mouse.x = (e.clientX / innerWidth) * 2 - 1;
      state.mouse.y = (e.clientY / innerHeight) * 2 - 1;
    }, { passive: true });
  }

  // ---------- Nav: gains structure after ~80px ----------
  const nav = document.getElementById('nav');
  const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 80);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // ---------- Anchor navigation ----------
  document.querySelectorAll('[data-scroll-to]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      const target = document.querySelector(el.getAttribute('data-scroll-to'));
      if (!target) return;
      target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    });
  });

  // ---------- Magnetic buttons ----------
  if (!reduced && matchMedia('(pointer: fine)').matches) {
    const RADIUS = 110;
    document.querySelectorAll('.btn-magnetic').forEach((btn) => {
      const xTo = gsap.quickTo(btn, 'x', { duration: 0.7, ease: 'power3.out' });
      const yTo = gsap.quickTo(btn, 'y', { duration: 0.7, ease: 'power3.out' });
      window.addEventListener('pointermove', (e) => {
        const r = btn.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const dx = e.clientX - cx;
        const dy = e.clientY - cy;
        const dist = Math.hypot(dx, dy);
        if (dist < RADIUS) {
          const pull = 1 - dist / RADIUS;
          xTo(dx * 0.32 * pull);
          yTo(dy * 0.32 * pull);
        } else {
          xTo(0); yTo(0);
        }
      }, { passive: true });
    });
  }

  // ---------- Masked text reveals (all sections except hero) ----------
  if (!reduced) {
    const groups = document.querySelectorAll(
      '.section:not(.section-hero):not(.section-cta) .line-mask, .section-cta .line-mask'
    );
    groups.forEach((mask) => {
      const inner = mask.querySelector('.line-inner');
      gsap.fromTo(inner,
        { yPercent: 115, filter: 'blur(10px)', opacity: 0.4 },
        {
          yPercent: 0, filter: 'blur(0px)', opacity: 1,
          duration: 1.4, ease: 'expo.out',
          scrollTrigger: { trigger: mask, start: 'top 88%', once: true },
        });
    });

    // Capability / showcase / metric blocks rise with depth
    document.querySelectorAll('.capability, .showcase-item, .metric').forEach((el, i) => {
      gsap.fromTo(el,
        { y: 60, opacity: 0, filter: 'blur(6px)' },
        {
          y: 0, opacity: 1, filter: 'blur(0px)',
          duration: 1.3, ease: 'power3.out', delay: (i % 4) * 0.06,
          scrollTrigger: { trigger: el, start: 'top 90%', once: true },
        });
    });

    // Technology annotations draw in staggered
    gsap.fromTo('.annotation',
      { opacity: 0, x: 24 },
      {
        opacity: 1, x: 0, duration: 1.1, ease: 'power3.out', stagger: 0.14,
        scrollTrigger: { trigger: '.tech-annotations', start: 'top 70%', once: true },
      });
  }

  // ---------- Metrics counters ----------
  document.querySelectorAll('.count').forEach((el) => {
    const target = parseFloat(el.dataset.count);
    const decimals = parseInt(el.dataset.decimals || '0', 10);
    if (reduced) { el.textContent = target.toFixed(decimals); return; }
    const obj = { v: 0 };
    gsap.to(obj, {
      v: target,
      duration: 2.2,
      ease: 'power3.out',
      onUpdate: () => { el.textContent = obj.v.toFixed(decimals); },
      scrollTrigger: { trigger: el, start: 'top 85%', once: true },
    });
  });

  // ---------- Showcase hover → 3D distortion field ----------
  if (!reduced) {
    document.querySelectorAll('.showcase-item').forEach((item) => {
      item.addEventListener('mouseenter', () => {
        gsap.to(state.uniforms.hoverBoost, { value: 0.45, duration: 0.7, ease: 'power2.out' });
        gsap.to(state.uniforms.fresnel, { value: '+=0.3', duration: 0.7, ease: 'power2.out' });
      });
      item.addEventListener('mouseleave', () => {
        gsap.to(state.uniforms.hoverBoost, { value: 0, duration: 0.9, ease: 'power2.out' });
        gsap.to(state.uniforms.fresnel, { value: '-=0.3', duration: 0.9, ease: 'power2.out' });
      });
    });
  }
}

// ---------- Hero intro (called after loader dissolve) ----------
export function heroIntro(state) {
  const hero = document.querySelector('.section-hero');
  const q = gsap.utils.selector(hero);

  if (state.reducedMotion) {
    gsap.set(q('.line-inner'), { yPercent: 0, opacity: 1, filter: 'blur(0px)' });
    gsap.set(q('.hero-actions .btn'), { opacity: 1, y: 0 });
    gsap.set('.scroll-hint', { opacity: 1 });
    return null;
  }

  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });

  gsap.set(q('.hero-actions .btn'), { opacity: 0, y: 26 });
  gsap.set('.scroll-hint', { opacity: 0 });

  tl.fromTo(q('.kicker .line-inner'),
      { yPercent: 115, opacity: 0 },
      { yPercent: 0, opacity: 1, duration: 1.0 }, 0.15)
    .fromTo(q('.hero-title .line-inner'),
      { yPercent: 118, filter: 'blur(14px)', opacity: 0.3 },
      { yPercent: 0, filter: 'blur(0px)', opacity: 1, duration: 1.5, stagger: 0.085 }, 0.3)
    .fromTo(q('.hero-sub .line-inner'),
      { yPercent: 115, filter: 'blur(8px)', opacity: 0 },
      { yPercent: 0, filter: 'blur(0px)', opacity: 1, duration: 1.2 }, 0.85)
    .to(q('.hero-actions .btn'),
      { opacity: 1, y: 0, duration: 1.0, stagger: 0.09, ease: 'power3.out' }, 1.05)
    .to('.scroll-hint', { opacity: 1, duration: 1.2, ease: 'power2.out' }, 1.5);

  return tl;
}
