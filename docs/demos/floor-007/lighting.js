// 光影後處理 A 包（借 floor-041 coastLight 思路，自研等效實作）：
// 深度接觸陰影（Contact AO）＋白牆防過曝調色曲線＋暖高光／冷暗部分離色調＋鄰域泛光。
// 場景先繪進帶 DepthTexture 的 HalfFloat RT（WebGL2 MSAA），再以全螢幕 grade shader 輸出。
// 降級鏈：coast 管線 → 共用 aincrad-lighting → 直繪；eco 直接直繪。badge 明示狀態，不黑畫面。
export function createFloorLighting(renderer, scene, camera, badgeEl) {
  const ecoParam = new URLSearchParams(location.search).get('eco');
  const lowEnd = Math.min(innerWidth, innerHeight) < 480 && (navigator.hardwareConcurrency || 8) <= 4;
  const eco = ecoParam === '1' || (ecoParam !== '0' && lowEnd);
  let coast = null;      // { render(), resize(), setNight() }
  let pipeline = null;   // aincrad 降級管線
  let night = false;
  const setBadge = (text, state) => {
    if (badgeEl) badgeEl.textContent = text;
    if (typeof window !== 'undefined') window.__F007_LIGHTING__ = state;
  };

  async function initCoast() {
    const THREE = await import('three');
    if (!renderer.capabilities.isWebGL2) throw new Error('coast pipeline requires WebGL2');
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    const depthTexture = new THREE.DepthTexture(size.x, size.y);
    const target = new THREE.WebGLRenderTarget(size.x, size.y, {
      type: THREE.HalfFloatType,
      samples: 4, // MSAA：RT 內抗鋸齒，對齊 041 的 MSAA 思維
      depthTexture,
      depthBuffer: true
    });
    const uniforms = {
      tDiffuse: { value: target.texture },
      tDepth: { value: depthTexture },
      uTexel: { value: new THREE.Vector2(1 / size.x, 1 / size.y) },
      uNear: { value: camera.near },
      uFar: { value: camera.far },
      uNight: { value: night ? 1 : 0 }
    };
    const gradeMat = new THREE.ShaderMaterial({
      uniforms,
      depthTest: false, depthWrite: false,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: `
        varying vec2 vUv;
        uniform sampler2D tDiffuse; uniform sampler2D tDepth;
        uniform vec2 uTexel; uniform float uNear; uniform float uFar; uniform float uNight;
        float viewZ(vec2 uv){
          float d = texture2D(tDepth, uv).x;
          return (uNear * uFar) / ((uFar - uNear) * d - uFar); // 負值，越近越接近 0
        }
        void main(){
          vec3 col = texture2D(tDiffuse, vUv).rgb;
          float centerZ = viewZ(vUv);
          // 接觸陰影：鄰域有更靠近鏡頭的表面（牆腳／階梯縫／拱門內側）時壓暗交界。
          float occ = 0.0;
          vec2 offs[8];
          offs[0]=vec2( 3.0, 0.0); offs[1]=vec2(-3.0, 0.0); offs[2]=vec2(0.0, 3.0); offs[3]=vec2(0.0,-3.0);
          offs[4]=vec2( 2.2, 2.2); offs[5]=vec2(-2.2, 2.2); offs[6]=vec2(2.2,-2.2); offs[7]=vec2(-2.2,-2.2);
          for (int i = 0; i < 8; i++) {
            float nz = viewZ(vUv + offs[i] * uTexel);
            occ += clamp((nz - centerZ - 0.12) / 1.6, 0.0, 1.0);
          }
          occ /= 8.0;
          float aoStrength = mix(0.42, 0.26, uNight);
          col *= 1.0 - occ * aoStrength;
          // 鄰域泛光：只取高亮鄰居（水晶燈／彩窗／染色桶），低成本近似 quarter-res bloom。
          vec3 glow = vec3(0.0);
          for (int i = 0; i < 8; i++) {
            vec3 s = texture2D(tDiffuse, vUv + offs[i] * uTexel * 2.4).rgb;
            glow += max(s - vec3(0.72), vec3(0.0));
          }
          col += glow / 8.0 * mix(0.35, 0.85, uNight);
          // 白牆防過曝：克制對比曲線壓住高光，白屋烈日下保留階梯與拱門層次。
          vec3 curved = col * col * (3.0 - 2.0 * clamp(col, 0.0, 1.0));
          col = mix(col, curved, 0.23);
          // 分離色調：微暖高光＋微冷暗部，地中海日光感；夜賽整體偏冷。
          float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
          col += vec3(0.030, 0.014, -0.020) * smoothstep(0.55, 1.0, lum) * (1.0 - uNight * 0.6);
          col += vec3(-0.012, 0.004, 0.026) * (1.0 - smoothstep(0.0, 0.45, lum));
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }`
    });
    const quadScene = new THREE.Scene();
    quadScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), gradeMat));
    const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    let nightMix = night ? 1 : 0;
    return {
      render() {
        nightMix += ((night ? 1 : 0) - nightMix) * 0.06;
        uniforms.uNight.value = nightMix;
        uniforms.uNear.value = camera.near;
        uniforms.uFar.value = camera.far;
        renderer.setRenderTarget(target);
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        renderer.render(quadScene, quadCam);
      },
      resize() {
        const s = renderer.getDrawingBufferSize(new THREE.Vector2());
        target.setSize(s.x, s.y);
        uniforms.uTexel.value.set(1 / s.x, 1 / s.y);
      }
    };
  }

  async function initAincrad() {
    const { createAincradCinemaPipeline } = await import('../floor-001/aincrad-lighting.js');
    const p = createAincradCinemaPipeline(renderer, camera);
    if (!p) throw new Error('pipeline unavailable (WebGL2 required)');
    p.setMood(night ? 'dusk' : 'afternoon');
    return p;
  }

  if (eco) {
    setBadge('光影 eco（效能模式）', 'eco');
  } else {
    setBadge('光影載入中…', 'loading');
    initCoast()
      .then((c) => { coast = c; setBadge('光影 coast ON', 'coast'); })
      .catch((err) => {
        console.warn('[floor-007] coast 光影接入失敗，降級 aincrad 管線', err);
        return initAincrad().then((p) => { pipeline = p; setBadge('光影 ON', 'on'); });
      })
      .catch((err) => {
        console.warn('[floor-007] aincrad-lighting 接入失敗，降級直繪', err);
        coast = null; pipeline = null;
        setBadge('光影 fallback', 'fallback');
      });
  }
  return {
    get active() { return Boolean(coast || pipeline); },
    setNight(next) {
      night = next;
      try { pipeline?.setMood(night ? 'dusk' : 'afternoon'); } catch { /* mood 為增強層 */ }
    },
    resize(w, h) {
      try { coast?.resize(w, h); } catch { /* coast resize 為增強層 */ }
      try { pipeline?.resize?.(w, h); } catch { /* pipeline resize 為增強層 */ }
    },
    render() {
      if (coast) {
        try { coast.render(); return; }
        catch (err) {
          console.warn('[floor-007] coast render 失敗，降級直繪', err);
          coast = null;
          renderer.setRenderTarget(null);
          setBadge('光影 fallback', 'fallback');
        }
      }
      if (pipeline) {
        try { pipeline.render(scene); return; }
        catch (err) {
          console.warn('[floor-007] pipeline.render 失敗，降級直繪', err);
          pipeline = null;
          setBadge('光影 fallback', 'fallback');
        }
      }
      renderer.render(scene, camera);
    }
  };
}
