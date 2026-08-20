# SPEC — ARMOR Cinematic WebGL Landing Page (www.armor.sa)

Single-source-of-truth for the build. Implement faithfully.

## Stack (fixed)
- Native HTML + CSS + JavaScript ES modules. No framework, no bundler.
- Three.js (r160+) and GSAP (+ScrollTrigger) via CDN `importmap` in index.html.
  Use: `https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js`,
  `three/addons/` → `https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/`,
  GSAP: `https://cdn.jsdelivr.net/npm/gsap@3.12.5/+esm` and ScrollTrigger `https://cdn.jsdelivr.net/npm/gsap@3.12.5/ScrollTrigger/+esm`.
- Custom GLSL shaders for the Armor Core, particles, post-processing.
- Must work when served by any static file server (and ideally file:// where CORS allows).

## File layout
```
armor-site/
├── index.html
├── css/main.css
├── js/main.js        # boot, loader, orchestration
├── js/scene.js       # renderer, camera, post pipeline (bloom, vignette, grain)
├── js/armor-core.js  # procedural Armor Core object + shaders
├── js/particles.js   # atmospheric particle field + scroll-responsive density
├── js/scroll.js      # smooth inertial scroll + scroll state machine (GSAP ScrollTrigger)
├── js/ui.js          # nav, magnetic buttons, text reveals, cursor parallax
└── js/fallback.js    # reduced-motion / no-WebGL graceful fallback
```

## Brand & design tokens
- Palette: deep black `#050607`, charcoal `#0c0e10`, metallic silver `#c8ccd2`, soft white `#f4f5f6`, restrained accent: cold steel-blue `#7fb4c9` used sparingly for glow/energy. No neon, no purple/blue gradients, no saturated backgrounds.
- Typography: oversized editorial. Display: "Space Grotesk" (Google Fonts) for headlines; "Inter" for body/mono details; optional "JetBrains Mono" for system-style micro-labels. Massive headline sizes (clamp up to ~12vw), tight tracking, intentional line breaks.
- Texture: film grain overlay, vignette, subtle scanlines only during transitions.

## Structure & content
Fixed WebGL `<canvas>` fills viewport behind everything; HTML sections scroll above with
transparent/partial backgrounds so the 3D scene is the connective tissue.

Nav (fixed, floating, minimal): ARMOR wordmark logo (left) — links: Product, Technology, About, Contact — primary CTA "Request Access" (right). Almost invisible at top; gains a hairline border + backdrop blur after ~80px scroll. Magnetic hover on CTA.

Sections (each min-height ≥100vh, scroll-driven):
1. **Hero** — Armor Core floating in darkness. Kicker micro-label "ARMOR / ADAPTIVE PROTECTION SYSTEM", giant staggered headline "SECURITY / BEYOND / THE PERIMETER" (mask reveals, blur-to-sharp), restrained subline, CTA "Request Access" + secondary "Explore the system". Scroll hint indicator.
2. **Why Armor** — manifesto-style large typographic statements, appearing line-by-line with depth; camera pushes toward/through the Core.
3. **Core capabilities** — 3-4 capability statements spatially arranged (Adaptive Threat Detection, Autonomous Response, Zero-Trust Fabric, Continuous Intelligence); camera orbits; particles intensify.
4. **Technology / system architecture** — holographic schematic feel; Core opens into layered shells revealing internal structure; annotated micro-labels.
5. **Interactive showcase** — feature highlights with hover-reactive 3D distortion; scroll velocity briefly adds chromatic separation.
6. **Metrics / proof** — large numerals count up on entry (e.g., "99.99% threat interception", "<50ms autonomous response", "24/7 continuous vigilance", "0 trust assumed").
7. **Final CTA** — scene re-composes to clean iconic Armor Core; headline "ARMOR / Nothing gets through." + single CTA "Request Access".
8. **Footer** — minimal: logo, www.armor.sa, small links, © 2026 Armor.

## WebGL scene (one continuous environment, scroll transforms it)
- **Armor Core**: procedurally built in Three.js — concentric layered shells (icosahedron/sphere geometry with custom vertex displacement via simplex noise), fresnel rim shader, inner emissive core, 2-3 orbital rings (thin torus geometry with glow shader), slow rotation. Scroll scrubs: shell separation/explosion factor, noise amplitude, fresnel intensity, emissive color shift, camera dolly through the object.
- **Particles**: GPU points (BufferGeometry + shader material), 15-30k desktop / 5-8k mobile, drifting via curl-ish noise in vertex shader, depth-faded, density/size modulated by scroll progress & velocity.
- **Post**: EffectComposer — UnrealBloomPass (subtle), custom final pass: vignette + film grain + subtle chromatic aberration scaled by scroll velocity.
- **Camera**: soft-eased mouse parallax (lerped), scroll-driven dolly/orbit path (keyframed by scroll progress 0→1 across the whole page, via a timeline).
- **Lighting**: dynamic key light + rim light intensities animated by scroll section.

## Motion systems
- Loader: black screen, ARMOR wordmark + minimal progress line/percentage, then seamless cross-dissolve into hero intro (no hard cut); hero text stagger after Core fades in.
- Smooth inertial scrolling: lerp-based virtual scroll or GSAP-normalized scroll; keep native a11y.
- Scroll state machine: map global progress + per-section progress to shader uniforms and camera rig via GSAP timelines scrubbed by ScrollTrigger.
- Typography: masked line reveals (overflow hidden + y translate), blur→sharp, stagger ~60-90ms.
- Magnetic buttons (radius-based easing), underline tracking on nav links, cursor parallax layers.
- Chromatic separation only at high scroll velocity; no bouncy/elastic easing anywhere (use power3/expo/custom cubic).

## Performance & fallbacks (required)
- Adaptive DPR: clamp to 1.5 desktop / 2.0 max, drop to 1.0 on low tier.
- Quality tiers: detect mobile / `navigator.hardwareConcurrency` / first-seconds FPS; mobile tier reduces particle count, bloom resolution, disables refraction.
- `prefers-reduced-motion`: disable smooth scroll, scrub animation, particles motion; show static elegant composition.
- WebGL unavailable: fallback.js renders a static CSS/SVG composition + all content readable.
- Pause rendering when tab hidden (visibilitychange); IntersectionObserver not required for full-page canvas but throttle offscreen heavy passes.
- Responsive: resize handler updates camera/renderer/composer; mobile keeps identity with simplified effects.

## Acceptance criteria
- No console errors; all CDN imports resolve.
- Loader → hero transition seamless; all 8 sections present and reachable; nav anchors work.
- WebGL scene visibly reacts to cursor and scroll (verified via screenshots at 0%, ~40%, ~80%, 100%).
- Content readable with WebGL disabled (fallback path).
