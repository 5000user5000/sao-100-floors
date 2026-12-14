/**
 * SAO 100 Floors — Floor 015 Lightweight Selective Bloom & AgX/ACES Post-Processing Pipeline
 * Uses strictly three@0.170.0 WebGLRenderer + three/addons/postprocessing/* via native importmap.
 *
 * Design principles (threejs-postprocessing, threejs-bloom, threejs-exposure-color-grading):
 * - Single tone-mapping owner: OutputPass applies renderer.toneMapping (AgX/ACES) + sRGB ONCE.
 * - Half-resolution bloom composer (1x DPR) with shadows disabled during bloom pass for minimal GPU overhead.
 * - Strict selective ownership via BLOOM_LAYER (lights, safe-zone markers, 68-132Hz pillar resonance, slash VFX)
 *   so sunlit #DDD8CE salt flats, fjord sky, and terrain never wash out or overexpose.
 * - Guaranteed try/finally material & scene state restoration with zero per-frame object allocations.
 */

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export const BLOOM_LAYER = 1;

const SelectiveCompositeShader = {
  uniforms: {
    baseTexture: { value: null },
    bloomTexture: { value: null },
    uBloomGain: { value: 0.78 },
    uVignette: { value: 0.24 },
    uMoodTint: { value: new THREE.Vector3(1.01, 1.0, 0.985) }
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D baseTexture;
    uniform sampler2D bloomTexture;
    uniform float uBloomGain;
    uniform float uVignette;
    uniform vec3 uMoodTint;
    varying vec2 vUv;

    void main() {
      vec4 base = texture2D(baseTexture, vUv);
      vec3 bloom = texture2D(bloomTexture, vUv).rgb;

      // Soft energy-bounded additive veiling glare in linear HDR space (prevents overexposure)
      vec3 hdr = base.rgb + bloom * uBloomGain * (1.0 / (1.0 + base.rgb * 0.35));
      hdr *= uMoodTint;

      // Restrained optical cos^2 lens vignette (applied subtly before OutputPass tone mapping)
      vec2 centered = vUv - 0.5;
      float vig = 1.0 - uVignette * dot(centered, centered);
      hdr *= clamp(vig, 0.72, 1.0);

      gl_FragColor = vec4(max(hdr, vec3(0.0)), base.a);
    }
  `
};

export function createFloor15PostPipeline(renderer, scene, camera, { skyMesh = null } = {}) {
  if (!renderer.capabilities.isWebGL2) return null;

  const bloomMask = new THREE.Layers();
  bloomMask.set(BLOOM_LAYER);

  const darkMaterial = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const savedMeshes = [];
  const savedMats = [];
  const hiddenObjs = [];

  const w = Math.max(2, window.innerWidth);
  const h = Math.max(2, window.innerHeight);
  const bw = Math.max(2, Math.floor(w * 0.5));
  const bh = Math.max(2, Math.floor(h * 0.5));

  // 1. Off-screen Half-Resolution Selective Bloom Composer (1x DPR for low fill-rate cost)
  const bloomTarget = new THREE.WebGLRenderTarget(bw, bh, {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter
  });
  const bloomComposer = new EffectComposer(renderer, bloomTarget);
  bloomComposer.renderToScreen = false;
  bloomComposer.setPixelRatio(1);
  bloomComposer.setSize(bw, bh);

  const bloomRenderPass = new RenderPass(scene, camera);
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(bw, bh), 0.55, 0.42, 0.58);
  bloomComposer.addPass(bloomRenderPass);
  bloomComposer.addPass(bloomPass);

  // 2. Main Linear HDR Composer (2x MSAA HalfFloatType for crisp AA & low fill-rate cost) -> Selective Composite -> OutputPass (AgX)
  const samples = Math.min(renderer.capabilities.maxSamples || 0, 2);
  const mainTarget = new THREE.WebGLRenderTarget(w, h, {
    type: THREE.HalfFloatType,
    samples,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter
  });
  const finalComposer = new EffectComposer(renderer, mainTarget);
  finalComposer.setPixelRatio(renderer.getPixelRatio());
  finalComposer.setSize(w, h);

  const scenePass = new RenderPass(scene, camera);
  const compositePass = new ShaderPass(SelectiveCompositeShader, 'baseTexture');
  compositePass.uniforms.bloomTexture.value = bloomComposer.renderTarget2.texture;
  const outputPass = new OutputPass();

  finalComposer.addPass(scenePass);
  finalComposer.addPass(compositePass);
  finalComposer.addPass(outputPass);

  function darkenNonBloomed(obj) {
    if (!obj.visible) return;
    if (bloomMask.test(obj.layers)) return;
    if (obj.isSprite || obj.isLine || obj.isPoints || obj.userData?.skipBloomOcclusion) {
      hiddenObjs.push(obj);
      obj.visible = false;
    } else if (obj.isMesh) {
      const mat = obj.material;
      if (mat && !Array.isArray(mat) && mat.transparent && mat.depthWrite === false) {
        hiddenObjs.push(obj);
        obj.visible = false;
      } else {
        savedMeshes.push(obj);
        savedMats.push(mat);
        obj.material = darkMaterial;
      }
    }
  }

  function restoreMaterials() {
    for (let i = 0; i < savedMeshes.length; i++) {
      savedMeshes[i].material = savedMats[i];
    }
    for (let i = 0; i < hiddenObjs.length; i++) {
      hiddenObjs[i].visible = true;
    }
    savedMeshes.length = 0;
    savedMats.length = 0;
    hiddenObjs.length = 0;
  }

  return {
    bloomPass,
    compositePass,
    setMood(mood = 'afternoon') {
      if (mood === 'dusk') {
        compositePass.uniforms.uMoodTint.value.set(1.04, 0.985, 0.94);
        compositePass.uniforms.uBloomGain.value = 0.92;
        compositePass.uniforms.uVignette.value = 0.28;
      } else if (mood === 'dawn') {
        compositePass.uniforms.uMoodTint.value.set(1.025, 1.0, 0.985);
        compositePass.uniforms.uBloomGain.value = 0.84;
        compositePass.uniforms.uVignette.value = 0.24;
      } else if (mood === 'warning') {
        compositePass.uniforms.uMoodTint.value.set(1.05, 0.93, 0.92);
        compositePass.uniforms.uBloomGain.value = 0.98;
        compositePass.uniforms.uVignette.value = 0.36;
      } else {
        compositePass.uniforms.uMoodTint.value.set(1.01, 1.0, 0.985);
        compositePass.uniforms.uBloomGain.value = 0.78;
        compositePass.uniforms.uVignette.value = 0.22;
      }
    },
    setSize(width, height, pixelRatio = renderer.getPixelRatio()) {
      const sw = Math.max(2, Math.floor(width));
      const sh = Math.max(2, Math.floor(height));
      const sbw = Math.max(2, Math.floor(sw * 0.5));
      const sbh = Math.max(2, Math.floor(sh * 0.5));
      bloomComposer.setPixelRatio(1);
      bloomComposer.setSize(sbw, sbh);
      finalComposer.setPixelRatio(pixelRatio);
      finalComposer.setSize(sw, sh);
    },
    render() {
      const prevBg = scene.background;
      const prevFog = scene.fog;
      const prevSkyVis = skyMesh ? skyMesh.visible : false;
      const prevShadowAuto = renderer.shadowMap.autoUpdate;

      scene.background = null;
      scene.fog = null;
      if (skyMesh) skyMesh.visible = false;
      renderer.shadowMap.autoUpdate = false;

      scene.traverse(darkenNonBloomed);
      try {
        bloomComposer.render();
      } finally {
        restoreMaterials();
        scene.background = prevBg;
        scene.fog = prevFog;
        if (skyMesh) skyMesh.visible = prevSkyVis;
        renderer.shadowMap.autoUpdate = prevShadowAuto;
      }

      const callsBeforeMain = renderer.info.render.calls;
      finalComposer.render();
      return renderer.info.render.calls - callsBeforeMain;
    },
    dispose() {
      darkMaterial.dispose();
      bloomComposer.dispose();
      finalComposer.dispose();
      bloomTarget.dispose();
      mainTarget.dispose();
    }
  };
}
