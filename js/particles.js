// ============================================================
// particles.js — atmospheric GPU particle field
// BufferGeometry + shader material; curl-ish drift in vertex
// shader; depth fade; density/size modulated by scroll & velocity.
// ============================================================
import * as THREE from 'three';

export function createParticles(state) {
  const isMobile = state.isMobile;
  const baseCount = isMobile ? 6000 : 24000;
  const count = Math.floor(baseCount * (state.quality?.particleFactor ?? 1));

  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 4); // rand x, rand y, rand z, densityRank

  const R = 16; // field radius
  for (let i = 0; i < count; i++) {
    // Distribute in a flattened spherical volume around the core
    const r = Math.pow(Math.random(), 0.6) * R + 1.2;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    positions[i * 3 + 0] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.cos(phi) * 0.7;
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    seeds[i * 4 + 0] = Math.random();
    seeds[i * 4 + 1] = Math.random();
    seeds[i * 4 + 2] = Math.random();
    seeds[i * 4 + 3] = Math.random(); // density rank
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime:     { value: 0 },
      uSize:     { value: isMobile ? 34 : 26 },
      uDensity:  { value: 0.45 },  // 0..1 fraction of visible particles
      uBoost:    { value: 0 },     // scroll-velocity size/brightness boost
      uPixelRatio: { value: state.quality?.dpr ?? 1 },
      uSpread:   { value: 1 },     // expand field with scroll
    },
    vertexShader: /* glsl */`
      attribute vec4 aSeed;
      uniform float uTime;
      uniform float uSize;
      uniform float uDensity;
      uniform float uBoost;
      uniform float uPixelRatio;
      uniform float uSpread;
      varying float vAlpha;
      varying float vAccent;

      void main() {
        vec3 pos = position * uSpread;

        // Curl-ish drift: layered sinusoidal flow field
        float t = uTime * 0.08;
        float a = aSeed.x * 6.28318;
        pos.x += sin(pos.y * 0.35 + t + a) * 0.9;
        pos.y += cos(pos.z * 0.3 + t * 1.2 + aSeed.y * 6.28318) * 0.7;
        pos.z += sin(pos.x * 0.28 + t * 0.8 + aSeed.z * 6.28318) * 0.9;

        // Slow global swirl
        float ang = uTime * 0.015 * (aSeed.y - 0.5);
        float c = cos(ang), s = sin(ang);
        pos.xz = mat2(c, -s, s, c) * pos.xz;

        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        float dist = -mv.z;

        // Depth fade
        float depthFade = smoothstep(28.0, 6.0, dist);

        // Density gate: each particle appears when density passes its rank
        float visible = step(aSeed.w, uDensity);

        float twinkle = 0.65 + 0.35 * sin(uTime * (0.6 + aSeed.z) + aSeed.x * 40.0);
        vAlpha = depthFade * visible * twinkle * (0.35 + uBoost * 0.65);
        vAccent = step(0.82, aSeed.z); // a minority of particles take the accent tone

        gl_PointSize = uSize * (0.4 + aSeed.x * 0.9) * uPixelRatio * (1.0 + uBoost * 0.5) / max(dist, 0.001);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */`
      varying float vAlpha;
      varying float vAccent;
      void main() {
        vec2 d = gl_PointCoord - 0.5;
        float falloff = smoothstep(0.5, 0.05, length(d));
        if (falloff * vAlpha < 0.004) discard;
        vec3 silver = vec3(0.784, 0.804, 0.824);
        vec3 accent = vec3(0.498, 0.706, 0.788);
        vec3 col = mix(silver, accent, vAccent);
        gl_FragColor = vec4(col, falloff * vAlpha * 0.55);
      }
    `,
  });

  const points = new THREE.Points(geo, material);
  points.frustumCulled = false;

  function update(time, dt) {
    const u = state.uniforms;
    material.uniforms.uTime.value = time;
    material.uniforms.uDensity.value = u.particleDensity.value;
    material.uniforms.uSpread.value = u.particleSpread.value;
    const boost = Math.min(Math.abs(state.velocity) * 0.0012, 1);
    material.uniforms.uBoost.value += (boost - material.uniforms.uBoost.value) * Math.min(1, dt * 4);
  }

  function setPixelRatio(dpr) {
    material.uniforms.uPixelRatio.value = dpr;
  }

  return { points, update, setPixelRatio };
}
