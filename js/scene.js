// ============================================================
// scene.js — renderer, camera rig, post pipeline
// EffectComposer: render → bloom → final (vignette + grain + CA)
// ============================================================
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const FinalShader = {
  uniforms: {
    tDiffuse:  { value: null },
    uTime:     { value: 0 },
    uCA:       { value: 0 },      // chromatic aberration strength (scroll velocity)
    uGrain:    { value: 0.032 },
    uVignette: { value: 1.15 },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uCA;
    uniform float uGrain;
    uniform float uVignette;
    varying vec2 vUv;

    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    void main() {
      vec2 uv = vUv;
      vec2 centered = uv - 0.5;
      float dist = length(centered);

      // Chromatic aberration — radial, scaled by scroll velocity
      vec2 caOff = centered * uCA * (0.4 + dist * 1.6);
      float r = texture2D(tDiffuse, uv + caOff).r;
      float g = texture2D(tDiffuse, uv).g;
      float b = texture2D(tDiffuse, uv - caOff).b;
      vec3 col = vec3(r, g, b);

      // Film grain
      float grain = hash(uv * vec2(1920.0, 1080.0) + fract(uTime) * 917.0) - 0.5;
      col += grain * uGrain;

      // Vignette
      float vig = smoothstep(0.92, 0.32, dist * uVignette);
      col *= mix(0.55, 1.0, vig);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export function createScene(canvas, state) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setClearColor(0x050607, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x050607, 0.028);

  const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 120);
  camera.position.set(0, 0, 9.5);

  // ---- Lighting ----
  const keyLight = new THREE.PointLight(0xc8ccd2, 18, 60, 1.8);
  keyLight.position.set(5, 4, 6);
  scene.add(keyLight);

  const rimLight = new THREE.PointLight(0x7fb4c9, 10, 60, 1.8);
  rimLight.position.set(-6, -2, -5);
  scene.add(rimLight);

  const ambient = new THREE.AmbientLight(0x0c0e10, 2.2);
  scene.add(ambient);

  // ---- Post pipeline ----
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(innerWidth, innerHeight), 0.45, 0.7, 0.85
  );
  composer.addPass(bloomPass);

  const finalPass = new ShaderPass(FinalShader);
  composer.addPass(finalPass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  // ---- Quality tiers ----
  const quality = {
    tier: 'high',
    dpr: Math.min(window.devicePixelRatio || 1, 1.5),
    bloomScale: 1,
    particleFactor: 1,
  };

  function applyQuality(tier) {
    quality.tier = tier;
    if (tier === 'low') {
      quality.dpr = 1.0;
      quality.particleFactor = Math.min(quality.particleFactor, 0.28);
      bloomPass.strength = 0.32;
      bloomPass.radius = 0.5;
    } else if (tier === 'medium') {
      quality.dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      quality.particleFactor = 0.55;
      bloomPass.strength = 0.4;
    } else {
      quality.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      quality.particleFactor = 1;
      bloomPass.strength = 0.45;
    }
    resize();
    state.quality = quality;
  }

  // ---- Smoothed pointer parallax ----
  const smoothMouse = { x: 0, y: 0 };

  function resize() {
    const w = innerWidth;
    const h = innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(quality.dpr);
    renderer.setSize(w, h);
    composer.setPixelRatio(quality.dpr);
    composer.setSize(w, h);
    // Low tier: half-resolution bloom targets
    if (quality.tier === 'low') {
      bloomPass.setSize(Math.floor(w / 2), Math.floor(h / 2));
    }
  }
  resize();

  const camTarget = new THREE.Vector3();
  const lookTarget = new THREE.Vector3();

  function render(time, dt) {
    // Mouse parallax — soft lerp with weight
    const ease = 1 - Math.pow(0.0015, dt); // framerate-independent lerp
    smoothMouse.x += (state.mouse.x - smoothMouse.x) * ease;
    smoothMouse.y += (state.mouse.y - smoothMouse.y) * ease;
    state.mouseSmooth.x = smoothMouse.x;
    state.mouseSmooth.y = smoothMouse.y;

    // Camera: base path from scroll state + parallax offset
    const cp = state.camera;
    camTarget.set(
      cp.x + smoothMouse.x * 0.55,
      cp.y + smoothMouse.y * -0.4,
      cp.z
    );
    camera.position.lerp(camTarget, ease);

    lookTarget.set(
      cp.lookX + smoothMouse.x * 0.3,
      cp.lookY + smoothMouse.y * -0.25,
      cp.lookZ
    );
    camera.lookAt(lookTarget);

    // Light animation from scroll state
    keyLight.intensity = 14 + state.uniforms.lightKey.value * 14;
    rimLight.intensity = 8 + state.uniforms.lightRim.value * 16;

    // Post uniforms
    finalPass.uniforms.uTime.value = time;
    const ca = Math.min(Math.abs(state.velocity) * 0.0012, 0.0075);
    finalPass.uniforms.uCA.value += (ca - finalPass.uniforms.uCA.value) * Math.min(1, dt * 6);

    composer.render();
  }

  return {
    renderer, scene, camera, composer,
    bloomPass, finalPass, quality, applyQuality,
    render, resize,
    keyLight, rimLight,
  };
}
