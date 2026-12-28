/**
 * SAO 100 Floors — Canon Theatre-Grade 3D "LINK START!" Full-Dive Sequence
 *
 * Faithful to Sword Art Online Episode 1 & Progressive:
 * 1. Pure Luminous White Optical Void (#F6F9FD) — NOT a dark neon wireframe screensaver!
 * 2. Precision Five-Sense Calibration (TOUCH / SIGHT / HEARING / TASTE / SMELL -> OK)
 *    synced with crystalline NerveGear medical-optical chimes.
 * 3. True 3D Three.js Hyper-Dive through 420 Instanced Translucent Frosted 3D Light Pillars,
 *    Streaking Color Prisms, and Beveled Glass Rings with dynamic FOV Warp (48° -> 112°).
 * 4. Custom GLSL Post-Processing: 8-Tap Radial Motion Blur + Edge RGB Chromatic Aberration
 *    + Pure White Exposure Bloom -> "WELCOME TO SWORD ART ONLINE" -> Eye-Opening Defocus Reveal.
 */

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const OpticalWarpShader = {
  uniforms: {
    tDiffuse: { value: null },
    uBlurStrength: { value: 0.0 },
    uChromatic: { value: 0.0 },
    uWhiteOut: { value: 0.0 }
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uBlurStrength;
    uniform float uChromatic;
    uniform float uWhiteOut;
    varying vec2 vUv;

    void main() {
      vec2 dir = vUv - vec2(0.5);
      float dist = length(dir);
      vec2 radial = dir * uBlurStrength * dist;

      // 8-tap Cinema Radial Motion Blur + Edge RGB Chromatic Aberration
      vec3 acc = vec3(0.0);
      float totalW = 0.0;
      for (int i = 0; i < 8; i++) {
        float t = float(i) / 7.0;
        float w = 1.0 - t * 0.55;
        vec2 uvSample = vUv - radial * t;
        vec2 caOff = dir * uChromatic * (0.5 + dist * 1.4);
        float r = texture2D(tDiffuse, clamp(uvSample + caOff, 0.001, 0.999)).r;
        float g = texture2D(tDiffuse, clamp(uvSample, 0.001, 0.999)).g;
        float b = texture2D(tDiffuse, clamp(uvSample - caOff, 0.001, 0.999)).b;
        acc += vec3(r, g, b) * w;
        totalW += w;
      }
      vec3 col = acc / totalW;

      // Subtle clean bright-void vignette (soft cool-silver rim)
      col = mix(col, vec3(0.99, 0.995, 1.0), clamp(uWhiteOut, 0.0, 1.0));
      gl_FragColor = vec4(col, 1.0);
    }
  `
};

const SENSES = [
  { key: 'TOUCH',   zh: '觸覺神經接駁', color: '#0ea5e9', freq: 1046.50 },
  { key: 'SIGHT',   zh: '視覺光學同步', color: '#10b981', freq: 1174.66 },
  { key: 'HEARING', zh: '聽覺頻段鎖定', color: '#f43f5e', freq: 1318.51 },
  { key: 'TASTE',   zh: '味覺訊號校準', color: '#f59e0b', freq: 1567.98 },
  { key: 'SMELL',   zh: '嗅覺環境載入', color: '#8b5cf6', freq: 1760.00 }
];

function playSenseChime(audioCtx, freq, muted, bus) {
  if (!audioCtx || muted) return;
  const t = audioCtx.currentTime;
  [1, 2].forEach((mult, idx) => {
    const osc = audioCtx.createOscillator();
    osc.type = idx === 0 ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(freq * mult, t);
    const g = audioCtx.createGain();
    g.gain.setValueAtTime(0.0008, t);
    g.gain.linearRampToValueAtTime(idx === 0 ? 0.085 : 0.025, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.42);
    osc.connect(g).connect(bus || audioCtx.destination);
    osc.start(t);
    osc.stop(t + 0.45);
  });
}

function playHyperWhoosh(audioCtx, muted, bus) {
  if (!audioCtx || muted) return;
  const t = audioCtx.currentTime;
  const sr = audioCtx.sampleRate;
  const dur = 1.65;
  const buf = audioCtx.createBuffer(1, Math.floor(sr * dur), sr);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1);

  const src = audioCtx.createBufferSource();
  src.buffer = buf;
  const bp = audioCtx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(280, t);
  bp.frequency.exponentialRampToValueAtTime(3400, t + 1.35);
  bp.Q.value = 2.6;

  const g = audioCtx.createGain();
  g.gain.setValueAtTime(0.001, t);
  g.gain.linearRampToValueAtTime(0.16, t + 1.15);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);

  src.connect(bp).connect(g).connect(bus || audioCtx.destination);
  src.start(t);
}

/**
 * Runs the full 3D Canon "LINK START!" sequence inside the provided overlay DOM container.
 * Resolves and disposes its WebGL context cleanly when handing off to the 3D world.
 */
export function runCanonLinkStart({ overlayEl, canvasEl, audioEngine, onComplete }) {
  overlayEl.classList.add('active');
  const sensesEl = overlayEl.querySelector('#ls-senses');
  const loginEl = overlayEl.querySelector('#ls-login');
  const idValEl = overlayEl.querySelector('#ls-id-val');
  const pwValEl = overlayEl.querySelector('#ls-pw-val');
  const loginStatusEl = overlayEl.querySelector('#ls-login-status');
  const welcomeEl = overlayEl.querySelector('#ls-welcome');
  const linkBannerEl = overlayEl.querySelector('#ls-link-banner');
  const skipBtn = overlayEl.querySelector('#ls-skip');

  // Reset DOM overlay state
  welcomeEl.classList.remove('show');
  linkBannerEl.classList.remove('show');
  if (loginEl) loginEl.classList.remove('show');
  if (idValEl) idValEl.textContent = '';
  if (pwValEl) pwValEl.textContent = '';
  if (loginStatusEl) {
    loginStatusEl.textContent = 'CONNECTING TO AINCRAD-01...';
    loginStatusEl.classList.remove('ok');
  }
  sensesEl.classList.remove('fade-out');
  sensesEl.innerHTML = SENSES.map((s, idx) => `
    <div class="ls-sense-row" id="ls-s-${idx}">
      <span class="ls-dot" style="background:${s.color};box-shadow:0 0 10px ${s.color};"></span>
      <span class="ls-sense-key">${s.key}</span>
      <span class="ls-sense-zh">${s.zh}</span>
      <span class="ls-sense-ok">OK</span>
    </div>
  `).join('');

  // Setup Dedicated Three.js 3D Pure-White Optical Void Scene (with automatic 2D Canvas fallback if GPU refuses a 2nd WebGL context!)
  const w = window.innerWidth;
  const h = window.innerHeight;
  let renderer = null;
  let composer = null;
  let scene = null;
  let camera = null;
  let warpPass = null;
  let barGeo = null, barMat = null, barInst = null;
  let ringGeo = null, ringMat = null, ringInst = null;
  let sensePillars = [];
  let ctx2d = null;

  const BAR_COUNT = 240;
  const RING_COUNT = 96;
  const barData = [];
  const ringData = [];
  const dummy = new THREE.Object3D();

  // Vivid SAO Canon Spectrum Palette (Translucent Frosted Glass & Light Ribbons)
  const paletteHex = ['#0ea5e9', '#10b981', '#f43f5e', '#f59e0b', '#6366f1', '#ec4899', '#38bdf8', '#84cc16'];
  const palette = paletteHex.map(hex => new THREE.Color(hex));

  for (let i = 0; i < BAR_COUNT; i++) {
    const ang = Math.random() * Math.PI * 2;
    const rad = 2.8 + Math.pow(Math.random(), 0.72) * 16.5;
    const z = -Math.random() * 220;
    const lenScale = 0.6 + Math.random() * 2.2;
    const wScale = 0.6 + Math.random() * 1.9;
    barData.push({ ang, rad, z, lenScale, wScale, speedMult: 0.85 + Math.random() * 0.45, hex: paletteHex[i % paletteHex.length] });
  }
  for (let i = 0; i < RING_COUNT; i++) {
    const z = -6 - (i / RING_COUNT) * 215;
    const scale = 0.85 + Math.random() * 2.1;
    const ox = (Math.random() - 0.5) * 4.5;
    const oy = (Math.random() - 0.5) * 3.2;
    const tiltX = (Math.random() - 0.5) * 0.28;
    const tiltY = (Math.random() - 0.5) * 0.28;
    ringData.push({ z, scale, ox, oy, tiltX, tiltY, hex: paletteHex[(i * 3) % paletteHex.length] });
  }

  try {
    renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    renderer.toneMapping = THREE.AgXToneMapping || THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    scene = new THREE.Scene();
    // Iconic SAO Pure Luminous White Optical Void!
    scene.background = new THREE.Color(0xf6f9fd);
    scene.fog = new THREE.FogExp2(0xf6f9fd, 0.0115);

    camera = new THREE.PerspectiveCamera(48, w / h, 0.1, 280);
    camera.position.set(0, 0, 8);

    scene.add(new THREE.HemisphereLight(0xffffff, 0xdbeafe, 1.45));
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.3);
    keyLight.position.set(12, 18, 16);
    scene.add(keyLight);

    try {
      const gl = renderer.getContext();
      const canFloat = renderer.capabilities.isWebGL2 &&
        (gl.getExtension('EXT_color_buffer_half_float') || gl.getExtension('EXT_color_buffer_float'));
      if (canFloat) {
        composer = new EffectComposer(renderer);
        composer.addPass(new RenderPass(scene, camera));
        composer.addPass(new UnrealBloomPass(new THREE.Vector2(w, h), 0.24, 0.55, 0.88));
        warpPass = new ShaderPass(OpticalWarpShader);
        composer.addPass(warpPass);
        composer.addPass(new OutputPass());
      }
    } catch {
      composer = null;
      warpPass = null;
    }

    barGeo = new THREE.BoxGeometry(0.42, 0.16, 12.5);
    barMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.18,
      metalness: 0.08,
      transparent: true,
      opacity: 0.86
    });
    barInst = new THREE.InstancedMesh(barGeo, barMat, BAR_COUNT);
    for (let i = 0; i < BAR_COUNT; i++) barInst.setColorAt(i, palette[i % palette.length]);
    barInst.instanceColor.needsUpdate = true;
    scene.add(barInst);

    ringGeo = new THREE.TorusGeometry(3.6, 0.085, 12, 48);
    ringMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.14,
      metalness: 0.18,
      transparent: true,
      opacity: 0.72
    });
    ringInst = new THREE.InstancedMesh(ringGeo, ringMat, RING_COUNT);
    for (let i = 0; i < RING_COUNT; i++) ringInst.setColorAt(i, palette[(i * 3) % palette.length]);
    ringInst.instanceColor.needsUpdate = true;
    scene.add(ringInst);

    sensePillars = SENSES.map((s, idx) => {
      const mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.18, 18, 16),
        new THREE.MeshPhysicalMaterial({
          color: new THREE.Color(s.color),
          emissive: new THREE.Color(s.color),
          emissiveIntensity: 0.35,
          roughness: 0.15,
          transparent: true,
          opacity: 0.0
        })
      );
      const side = idx % 2 === 0 ? -1 : 1;
      mesh.position.set(side * (3.2 + idx * 0.45), 0, -10 - idx * 8.5);
      scene.add(mesh);
      return mesh;
    });
  } catch {
    // Graceful 2D Canvas Pure-White Optical Warp Fallback (never blocks game entry!)
    renderer = null;
    composer = null;
    canvasEl.width = w;
    canvasEl.height = h;
    ctx2d = canvasEl.getContext('2d');
  }

  // Playback State
  let rafId = null;
  let finished = false;
  let whooshPlayed = false;
  let loginShown = false;
  let authBeeped = false;
  const triggeredSenses = new Set();
  const startTime = performance.now();
  const TOTAL_MS = 4550;

  const cleanupAndFinish = () => {
    if (finished) return;
    finished = true;
    if (rafId) cancelAnimationFrame(rafId);
    if (skipBtn) skipBtn.removeEventListener('click', onSkip);

    overlayEl.classList.remove('active');
    try {
      if (barInst) barInst.dispose();
      if (barGeo) barGeo.dispose();
      if (barMat) barMat.dispose();
      if (ringInst) ringInst.dispose();
      if (ringGeo) ringGeo.dispose();
      if (ringMat) ringMat.dispose();
      sensePillars.forEach(p => { p.geometry.dispose(); p.material.dispose(); });
      if (composer) {
        for (const p of composer.passes) {
          p.materialHighPassFilter?.dispose?.();
          p.dispose?.();
        }
        composer.dispose();
      }
      if (renderer) {
        renderer.dispose();
        renderer.forceContextLoss?.();
      }
    } catch {}
    onComplete();
  };

  const onSkip = () => cleanupAndFinish();
  if (skipBtn) skipBtn.addEventListener('click', onSkip);

  const audioCtx = audioEngine ? audioEngine.ctx : null;
  const isMuted = () => !!(audioEngine && audioEngine.muted);

  function frame(now) {
    if (finished) return;
    try {
      const elapsed = (now - startTime) / 1000;

      // --- ACT 1: FIVE-SENSE CALIBRATION (0.28s -> 1.48s) ---
      SENSES.forEach((s, idx) => {
        const trigT = 0.28 + idx * 0.22;
        if (elapsed >= trigT && !triggeredSenses.has(idx)) {
          triggeredSenses.add(idx);
          const row = overlayEl.querySelector(`#ls-s-${idx}`);
          if (row) row.classList.add('locked');
          playSenseChime(audioCtx, s.freq, isMuted(), audioEngine?.effects);
        }
        if (triggeredSenses.has(idx) && sensePillars[idx]) {
          sensePillars[idx].material.opacity = Math.min(0.75, sensePillars[idx].material.opacity + 0.08);
        }
      });

      // --- ACT 1.5: SAO TRANSLUCENT LOGIN GLASS PANEL (1.38s -> 2.48s) ---
      if (elapsed >= 1.38 && !loginShown) {
        loginShown = true;
        sensesEl.classList.add('fade-out');
        if (loginEl) loginEl.classList.add('show');
      }
      if (loginShown && elapsed < 2.52) {
        const idText = 'KIRITO';
        const pwText = '••••••••';
        const idProg = Math.min(idText.length, Math.floor(Math.max(0, elapsed - 1.44) * 18));
        const pwProg = Math.min(pwText.length, Math.floor(Math.max(0, elapsed - 1.76) * 22));
        if (idValEl) idValEl.textContent = idText.slice(0, idProg);
        if (pwValEl) pwValEl.textContent = pwText.slice(0, pwProg);
        if (elapsed >= 2.15 && !authBeeped) {
          authBeeped = true;
          if (loginStatusEl) {
            loginStatusEl.textContent = 'AUTHENTICATED // FULL-DIVE ENGAGED';
            loginStatusEl.classList.add('ok');
          }
          playSenseChime(audioCtx, 2093.0, isMuted(), audioEngine?.effects);
        }
      }

      // --- ACT 2: LINK START HYPER-DIVE (2.45s -> 3.85s) ---
      if (elapsed >= 2.45 && !whooshPlayed) {
        whooshPlayed = true;
        if (loginEl) loginEl.classList.remove('show');
        linkBannerEl.classList.add('show');
        playHyperWhoosh(audioCtx, isMuted(), audioEngine?.effects);
      }
      if (elapsed >= 3.35) {
        linkBannerEl.classList.remove('show');
      }

      const diveT = THREE.MathUtils.clamp((elapsed - 2.30) / 1.55, 0, 1);
      const accel = Math.pow(diveT, 2.35);
      const speed = 16 + accel * 310;
      const dt = 1 / 60;

      if (renderer && scene && camera) {
        camera.fov = 48 + accel * 66;
        camera.updateProjectionMatrix();
        camera.rotation.z = Math.sin(elapsed * 1.4) * 0.04 + accel * 0.14;
        camera.position.x = (Math.random() - 0.5) * accel * 0.16;
        camera.position.y = (Math.random() - 0.5) * accel * 0.12;

        for (let i = 0; i < BAR_COUNT; i++) {
          const b = barData[i];
          b.z += speed * b.speedMult * dt;
          if (b.z > 14) b.z -= 220;
          dummy.position.set(Math.cos(b.ang) * b.rad, Math.sin(b.ang) * b.rad, b.z);
          dummy.rotation.set(0, 0, b.ang);
          dummy.scale.set(b.wScale, 1.0, b.lenScale * (1.0 + accel * 2.2));
          dummy.updateMatrix();
          barInst.setMatrixAt(i, dummy.matrix);
        }
        barInst.instanceMatrix.needsUpdate = true;

        for (let i = 0; i < RING_COUNT; i++) {
          const r = ringData[i];
          r.z += speed * 0.92 * dt;
          if (r.z > 12) r.z -= 215;
          dummy.position.set(r.ox, r.oy, r.z);
          dummy.rotation.set(r.tiltX, r.tiltY, elapsed * 0.25 + i * 0.1);
          dummy.scale.setScalar(r.scale);
          dummy.updateMatrix();
          ringInst.setMatrixAt(i, dummy.matrix);
        }
        ringInst.instanceMatrix.needsUpdate = true;

        if (diveT > 0.05) {
          sensePillars.forEach(p => { p.position.z += speed * 0.7 * dt; });
        }

        const whitePhase = THREE.MathUtils.clamp((elapsed - 3.45) / 0.42, 0, 1);
        if (warpPass) {
          warpPass.uniforms.uBlurStrength.value = accel * 0.11;
          warpPass.uniforms.uChromatic.value = accel * 0.012;
          warpPass.uniforms.uWhiteOut.value = whitePhase * whitePhase;
        }

        if (composer) {
          try {
            composer.render();
          } catch {
            for (const p of composer.passes) {
              p.materialHighPassFilter?.dispose?.();
              p.dispose?.();
            }
            composer.dispose();
            composer = null;
            renderer.render(scene, camera);
          }
        } else {
          renderer.render(scene, camera);
        }
      } else if (ctx2d) {
        // Ultra-fast 2D Pure-White SAO Prismatic Warp Fallback
        ctx2d.fillStyle = '#f6f9fd';
        ctx2d.fillRect(0, 0, w, h);
        const cx = w / 2, cy = h / 2;
        const fov = 320 + accel * 240;
        for (let i = 0; i < 140; i++) {
          const b = barData[i];
          b.z += speed * b.speedMult * dt;
          if (b.z > 4) b.z -= 210;
          const depth = Math.max(2, -b.z);
          const x1 = cx + (Math.cos(b.ang) * b.rad * fov) / depth;
          const y1 = cy + (Math.sin(b.ang) * b.rad * fov) / depth;
          const depth2 = depth + 16 + accel * 34;
          const x2 = cx + (Math.cos(b.ang) * b.rad * fov) / depth2;
          const y2 = cy + (Math.sin(b.ang) * b.rad * fov) / depth2;
          ctx2d.strokeStyle = b.hex;
          ctx2d.globalAlpha = Math.min(0.85, 22 / depth);
          ctx2d.lineWidth = Math.max(1.5, (28 / depth) * b.wScale);
          ctx2d.beginPath();
          ctx2d.moveTo(x1, y1);
          ctx2d.lineTo(x2, y2);
          ctx2d.stroke();
        }
        ctx2d.globalAlpha = 1;
      }

      if (elapsed >= 3.62) {
        welcomeEl.classList.add('show');
      }

      if (elapsed * 1000 < TOTAL_MS) {
        rafId = requestAnimationFrame(frame);
      } else {
        cleanupAndFinish();
      }
    } catch {
      cleanupAndFinish();
    }
  }

  rafId = requestAnimationFrame(frame);
}
