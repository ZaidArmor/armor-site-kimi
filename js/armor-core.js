// ============================================================
// armor-core.js — procedural Armor Core
// Concentric noise-displaced shells, fresnel rim, emissive core,
// orbital rings. Scroll scrubs shell separation, noise amplitude,
// fresnel intensity and emissive color shift.
// ============================================================
import * as THREE from 'three';

const SIMPLEX = /* glsl */`
vec3 mod289(vec3 x){return x - floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x - floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0);
  const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy));
  vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);
  vec3 l=1.0-g;
  vec3 i1=min(g.xyz,l.zxy);
  vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;
  vec3 x2=x0-i2+C.yyy;
  vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857;
  vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);
  vec4 x_=floor(j*ns.z);
  vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy;
  vec4 y=y_*ns.x+ns.yyyy;
  vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);
  vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0;
  vec4 s1=floor(b1)*2.0+1.0;
  vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;
  vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);
  vec3 p1=vec3(a0.zw,h.y);
  vec3 p2=vec3(a1.xy,h.z);
  vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);
  m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
`;

function shellMaterial({ accentMix, baseAlpha, fresnelPow }) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime:      { value: 0 },
      uNoiseAmp:  { value: 0.18 },
      uNoiseFreq: { value: 1.6 },
      uExplode:   { value: 0 },
      uFresnel:   { value: 1.0 },
      uCoreShift: { value: 0 },
      uOpacity:   { value: 1 },
    },
    vertexShader: /* glsl */`
      ${SIMPLEX}
      uniform float uTime;
      uniform float uNoiseAmp;
      uniform float uNoiseFreq;
      uniform float uExplode;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying float vNoise;
      void main() {
        vec3 pos = position;
        float n = snoise(normalize(position) * uNoiseFreq + vec3(0.0, uTime * 0.12, uTime * 0.07));
        float n2 = snoise(normalize(position) * uNoiseFreq * 3.1 - vec3(uTime * 0.05));
        float disp = n * uNoiseAmp + n2 * uNoiseAmp * 0.35;
        pos += normal * disp;
        // Shell separation: push outward along normal as the core opens
        pos += normal * uExplode * 0.9;
        vNoise = n;
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uFresnel;
      uniform float uCoreShift;
      uniform float uOpacity;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying float vNoise;
      void main() {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(vViewDir);
        float fres = pow(1.0 - abs(dot(N, V)), ${fresnelPow.toFixed(2)});
        vec3 silver = vec3(0.784, 0.804, 0.824);
        vec3 accent = vec3(0.498, 0.706, 0.788);
        vec3 col = mix(silver, accent, clamp(${accentMix.toFixed(2)} + uCoreShift * 0.7 + vNoise * 0.22, 0.0, 1.0));
        float alpha = (fres * uFresnel * 0.42 + ${baseAlpha.toFixed(3)}) * uOpacity;
        // Energy scanning wave
        col += accent * smoothstep(0.78, 1.0, fres) * 0.7;
        gl_FragColor = vec4(col * alpha, alpha);
      }
    `,
  });
}

function latticeMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    wireframe: true,
    uniforms: {
      uTime:      { value: 0 },
      uNoiseAmp:  { value: 0.12 },
      uExplode:   { value: 0 },
      uReveal:    { value: 0 },   // revealed during architecture section
    },
    vertexShader: /* glsl */`
      ${SIMPLEX}
      uniform float uTime;
      uniform float uNoiseAmp;
      uniform float uExplode;
      void main() {
        vec3 pos = position;
        float n = snoise(normalize(position) * 2.2 + vec3(uTime * 0.1));
        pos += normal * (n * uNoiseAmp + uExplode * 0.55);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uReveal;
      void main() {
        vec3 accent = vec3(0.498, 0.706, 0.788);
        float a = 0.05 + uReveal * 0.5;
        gl_FragColor = vec4(accent * a, a);
      }
    `,
  });
}

function coreMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime:      { value: 0 },
      uCoreShift: { value: 0 },
      uPulse:     { value: 0 },
    },
    vertexShader: /* glsl */`
      ${SIMPLEX}
      uniform float uTime;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vPos;
      void main() {
        vec3 pos = position + normal * snoise(position * 2.5 + uTime * 0.3) * 0.03;
        vPos = position;
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime;
      uniform float uCoreShift;
      uniform float uPulse;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vPos;
      void main() {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(vViewDir);
        float fres = pow(1.0 - abs(dot(N, V)), 1.6);
        float pulse = 0.85 + 0.15 * sin(uTime * 1.4) + uPulse * 0.6;
        vec3 white = vec3(0.957, 0.961, 0.965);
        vec3 accent = vec3(0.498, 0.706, 0.788);
        vec3 col = mix(white, accent, clamp(0.35 + uCoreShift, 0.0, 1.0));
        float core = (1.0 - fres * 0.75) * pulse;
        col = col * core * 0.55 + accent * fres * pulse * 1.1;
        gl_FragColor = vec4(col, core * 0.75);
      }
    `,
  });
}

function ringMaterial(phase) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime:    { value: 0 },
      uPhase:   { value: phase },
      uGlow:    { value: 0.55 },
      uExplode: { value: 0 },
    },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime;
      uniform float uPhase;
      uniform float uGlow;
      varying vec2 vUv;
      void main() {
        // Travelling energy pulse around the ring
        float travel = pow(0.5 + 0.5 * sin(vUv.x * 6.28318 * 2.0 - uTime * 0.9 + uPhase), 6.0);
        vec3 silver = vec3(0.784, 0.804, 0.824);
        vec3 accent = vec3(0.498, 0.706, 0.788);
        vec3 col = mix(silver * 0.5, accent, travel);
        float a = (0.12 + travel * 0.85) * uGlow;
        gl_FragColor = vec4(col * a, a);
      }
    `,
  });
}

export function createArmorCore(state) {
  const group = new THREE.Group();

  const detail = state.isMobile ? 4 : 5;

  // --- Outer shell: perimeter sensing ---
  const outerGeo = new THREE.IcosahedronGeometry(1.85, detail);
  const outerMat = shellMaterial({ accentMix: 0.22, baseAlpha: 0.015, fresnelPow: 2.6 });
  const outer = new THREE.Mesh(outerGeo, outerMat);
  group.add(outer);

  // --- Mid shell: metallic shield ---
  const midGeo = new THREE.IcosahedronGeometry(1.3, detail - 1);
  const midMat = shellMaterial({ accentMix: 0.4, baseAlpha: 0.02, fresnelPow: 2.0 });
  const mid = new THREE.Mesh(midGeo, midMat);
  group.add(mid);

  // --- Lattice: behavioral analysis layer (revealed when core opens) ---
  const latticeGeo = new THREE.IcosahedronGeometry(1.05, state.isMobile ? 2 : 3);
  const latticeMat = latticeMaterial();
  const lattice = new THREE.Mesh(latticeGeo, latticeMat);
  group.add(lattice);

  // --- Inner emissive core ---
  const coreGeo = new THREE.IcosahedronGeometry(0.52, state.isMobile ? 3 : 4);
  const coreMat = coreMaterial();
  const core = new THREE.Mesh(coreGeo, coreMat);
  group.add(core);

  // --- Orbital rings ---
  const rings = [];
  const ringDefs = [
    { radius: 2.6, tube: 0.006, tilt: [1.15, 0.3, 0], phase: 0.0 },
    { radius: 3.0, tube: 0.004, tilt: [1.95, -0.4, 0.5], phase: 2.1 },
    { radius: 3.45, tube: 0.003, tilt: [1.45, 0.8, -0.35], phase: 4.2 },
  ];
  for (const def of ringDefs) {
    const geo = new THREE.TorusGeometry(def.radius, def.tube, 8, 220);
    const mat = ringMaterial(def.phase);
    const ring = new THREE.Mesh(geo, mat);
    ring.rotation.set(...def.tilt);
    ring.userData.baseRadius = def.radius;
    ring.userData.baseTilt = [...def.tilt];
    rings.push(ring);
    group.add(ring);
  }

  const allMats = [outerMat, midMat, latticeMat, coreMat, ...rings.map(r => r.material)];

  // Slow base rotation + scroll-driven spin
  let spinY = 0;
  let spinX = 0;

  function update(time, dt) {
    const u = state.uniforms;
    const explode = u.explode.value;
    const noiseAmp = u.noiseAmp.value + (u.hoverBoost ? u.hoverBoost.value : 0);
    const fresnel = u.fresnel.value;
    const coreShift = u.coreShift.value;

    for (const m of allMats) m.uniforms.uTime.value = time;

    outerMat.uniforms.uNoiseAmp.value = noiseAmp;
    outerMat.uniforms.uExplode.value = explode * 0.55;
    outerMat.uniforms.uFresnel.value = fresnel;
    outerMat.uniforms.uCoreShift.value = coreShift;
    outerMat.uniforms.uOpacity.value = 1.0 - explode * 0.35;

    midMat.uniforms.uNoiseAmp.value = noiseAmp * 0.7;
    midMat.uniforms.uExplode.value = explode * 0.35;
    midMat.uniforms.uFresnel.value = fresnel * 1.1;
    midMat.uniforms.uCoreShift.value = coreShift;

    latticeMat.uniforms.uNoiseAmp.value = noiseAmp * 0.5;
    latticeMat.uniforms.uExplode.value = explode * 0.2;
    latticeMat.uniforms.uReveal.value = explode;

    coreMat.uniforms.uCoreShift.value = coreShift;
    coreMat.uniforms.uPulse.value = Math.min(Math.abs(state.velocity) * 0.0008, 0.8);

    rings.forEach((ring, i) => {
      ring.material.uniforms.uGlow.value = 0.4 + u.ringGlow.value * 0.8;
      const s = 1 + explode * (0.22 + i * 0.1);
      ring.scale.setScalar(s);
      ring.rotation.x = ring.userData.baseTilt[0] + time * 0.05 * (i % 2 ? -1 : 1);
      ring.rotation.z = ring.userData.baseTilt[2] + time * 0.03 * (i % 2 ? 1 : -1);
    });

    // Rotation: slow constant + scroll-driven + cursor tilt
    if (!state.reducedMotion) {
      spinY += dt * 0.08;
      spinX += dt * 0.02;
    }
    group.rotation.y = spinY + u.spin.value + state.mouseSmooth.x * 0.18;
    group.rotation.x = spinX + u.spin.value * 0.25 + state.mouseSmooth.y * -0.12;
    group.rotation.z = u.spin.value * 0.08;

    // Scroll-driven dolly scale pulse (subtle breathing)
    const breathe = 1 + Math.sin(time * 0.5) * 0.012;
    group.scale.setScalar(u.coreScale.value * breathe);
    group.position.set(u.coreX.value, u.coreY.value, u.coreZ.value);
  }

  return { group, update };
}
