// 光影後處理（floor-041 coastLight 移植版，經 upgraded HTML 對照整合）：
// eye/slope 法線重建＋14 點黃金角接觸 AO＋四分之一解析 bloom＋白牆防過曝曲線＋暗角。
// 場景先繪進帶 DepthTexture 的 RT（WebGL2 MSAA，UnsignedByte，同 main），再以全螢幕 grade shader 輸出。
// 降級鏈：coast 管線 → 共用 aincrad-lighting → 直繪；eco 直接直繪。badge 明示狀態，不黑畫面。
export function createFloorLighting(renderer, scene, camera, badgeEl, perfTier = null) {
  const ecoParam = new URLSearchParams(location.search).get('eco');
  const lowEnd = Math.min(innerWidth, innerHeight) < 480 && (navigator.hardwareConcurrency || 8) <= 4;
  const touchNarrow = Math.min(innerWidth, innerHeight) < 640 && matchMedia('(pointer: coarse)').matches; // provisional，待實機 p95 驗
  // perfTier 由 index 的 detectPerfTier 統一判定（eco／mobile／desktop）；
  // 未傳入時沿用舊判定，行為不變。
  const eco = perfTier ? perfTier.eco : (ecoParam === '1' || (ecoParam !== '0' && lowEnd));
  const mobileTier = Boolean(perfTier?.mobile);
  let postDisabled = false; // FPS 降檔 L1：後處理全關直繪，只降不升
  let coast = null;      // { render(), resize(), setNight() }
  let pipeline = null;   // aincrad 降級管線
  let night = false;
  // 線性光管線（041 coastLight 規格）：coast 合成 shader 自帶 gamma＋白牆曲線，
  // 主場景必須以 NoToneMapping 純線性繪入 RT，否則 ACES 先壓一次、合成再壓一次會色偏。
  // 降級直繪／aincrad 時切回 ACES。切換須標記材質重編譯，否則舊 program 沿用舊 tone mapping。
  const savedToneMapping = renderer.toneMapping;
  const applyToneMapping = (value) => {
    if (renderer.toneMapping === value) return;
    renderer.toneMapping = value;
    scene.traverse((o) => {
      if (!o.material) return;
      (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { m.needsUpdate = true; });
    });
  };
  const setBadge = (text, state) => {
    if (badgeEl) badgeEl.textContent = text;
    if (typeof window !== 'undefined') window.__F007_LIGHTING__ = state;
  };

  async function initCoast() {
    const THREE = await import('three');
    if (!renderer.capabilities.isWebGL2) throw new Error('coast pipeline requires WebGL2');
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    // HalfFloat 撤回：aincrad-lighting 檔頭明示避開 HalfFloat 白屏陷阱；本管線未實機前維持 main 的 UnsignedByte。
    const rtType = THREE.UnsignedByteType;
    const surface = new THREE.WebGLRenderTarget(size.x, size.y, {
      // mobile tier 不開 MSAA（provisional）；desktop 沿用既有窄觸控 2、其餘 4。
      samples: Math.min(renderer.capabilities.maxSamples || 0, mobileTier ? perfTier.coastSamples : (touchNarrow ? 2 : 4)), type: rtType
    });
    surface.depthTexture = new THREE.DepthTexture(size.x, size.y, THREE.UnsignedIntType);
    const lightRT = new THREE.WebGLRenderTarget(Math.ceil(size.x / 4), Math.ceil(size.y / 4), { depthBuffer: false, type: rtType });
    const texel = { value: new THREE.Vector2(1 / size.x, 1 / size.y) };
    const stretch = { value: new THREE.Vector2(2 / camera.projectionMatrix.elements[0], 2 / camera.projectionMatrix.elements[5]) };
    const frustum = { value: new THREE.Vector2(camera.near, camera.far) };
    const dusk = { value: night ? 1 : 0 };
    const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quadGeo = new THREE.PlaneGeometry(2, 2);
    const vs = 'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}';
    const makePass = (fs, uniforms) => {
      const s = new THREE.Scene();
      const m = new THREE.Mesh(quadGeo, new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false }));
      m.frustumCulled = false; s.add(m); return s;
    };
    const bloomPass = makePass(`
      varying vec2 coord; uniform sampler2D picture; uniform vec2 texel;
      void main(){
        vec3 l=vec3(0.);
        for(int i=0;i<4;i++){
          vec2 p=vec2(float(i-(i/2)*2),float(i/2))*2.-1.;
          vec3 c=texture2D(picture,coord+texel*p).rgb;
          l+=c*smoothstep(.53,.91,dot(c,vec3(.32,.52,.16)));
        }
        gl_FragColor=vec4(l*.25,1.);
      }`, { picture: { value: surface.texture }, texel });
    const aoTaps = mobileTier ? perfTier.aoTaps : (touchNarrow ? 8 : 14); // mobile 8 點（provisional），desktop 沿用既有
    const compPass = makePass(`
      varying vec2 coord;
      uniform sampler2D picture, depth, light;
      uniform vec2 texel, stretch, frustum;
      uniform float dusk;
      float zAt(vec2 uv){
        float d=texture2D(depth,uv).r;
        return frustum.x*frustum.y/(frustum.y+d*(frustum.x-frustum.y));
      }
      vec3 eye(vec2 uv){ return vec3((uv-.5)*stretch,-1.)*zAt(uv); }
      vec3 slope(vec3 p, vec2 delta){
        vec3 a=eye(coord+delta)-p, b=p-eye(coord-delta);
        return abs(a.z)<abs(b.z)?a:b;
      }
      float contact(){
        vec3 p=eye(coord);
        if(-p.z>95.) return 1.;
        vec3 n=normalize(cross(slope(p,vec2(texel.x,0.)),slope(p,vec2(0.,texel.y))));
        float r=clamp(-p.z*.079,.21,1.96), occ=0.;
        float init=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.0671,.00583))))*3.;
        vec2 dir=vec2(cos(init),sin(init));
        for(int i=0;i<${aoTaps};i++){
          float s=(float(i)+1.)/${aoTaps}.;
          vec2 xy=coord+dir*(.057+s*s*.943)*r/(-p.z*stretch);
          vec3 d=eye(xy)-p;
          float dist=max(.00001,length(d));
          occ+=max(0.,dot(n,d)/dist-.106)*(1.-smoothstep(0.,r,dist));
          dir=mat2(-.73739,.67549,-.67549,-.73739)*dir;
        }
        return 1.-min(.62,occ*.15)*(1.-smoothstep(45.,95.,-p.z));
      }
      void main(){
        vec3 c=texture2D(picture,coord).rgb;
        vec3 glow=texture2D(light,coord).rgb*2.;
        for(int j=0;j<10;j++){
          float a=float(j)*2.39996;
          glow+=texture2D(light,coord+vec2(cos(a),sin(a))*texel*(4.+float(j)*1.53)).rgb;
        }
        glow/=12.;
        float ao=contact();
        c*=mix(vec3(.94,.96,1.),vec3(1.),ao)*ao;
        c+=glow*(.145+.24*dusk)*(1.-c*.81);
        c=pow(max(vec3(0.),c),vec3(.45455));
        c=mix(c,c*c*(3.-2.*c),.23);
        c+=vec3(.021,.025,.06)*(1.-c)*(1.-.56*dusk);
        c*=vec3(.996,1.,1.01); // grade 往海濱冷白靠，不再加暖
        vec2 rv=coord-.5; c*=1.033-.362*dot(rv,rv);
        gl_FragColor=vec4(c,1.);
      }`, {
        picture: { value: surface.texture }, depth: { value: surface.depthTexture },
        light: { value: lightRT.texture }, frustum, dusk, texel, stretch
      });
    const curSize = new THREE.Vector2();
    let nightMix = night ? 1 : 0;
    const syncSize = () => {
      renderer.getDrawingBufferSize(curSize);
      if (surface.width !== curSize.x || surface.height !== curSize.y) {
        surface.setSize(curSize.x, curSize.y);
        lightRT.setSize(Math.ceil(curSize.x / 4), Math.ceil(curSize.y / 4));
        texel.value.set(1 / curSize.x, 1 / curSize.y);
      }
      stretch.value.set(2 / camera.projectionMatrix.elements[0], 2 / camera.projectionMatrix.elements[5]);
      frustum.value.set(camera.near, camera.far);
    };
    return {
      render() {
        syncSize();
        nightMix += ((night ? 1 : 0) - nightMix) * 0.06;
        dusk.value = nightMix;
        renderer.setRenderTarget(surface);
        renderer.render(scene, camera);
        renderer.setRenderTarget(lightRT);
        renderer.render(bloomPass, quadCam);
        renderer.setRenderTarget(null);
        renderer.render(compPass, quadCam);
      },
      resize: syncSize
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
      .then((c) => {
        if (postDisabled) return; // 降檔已先發生：不把後處理接回來
        coast = c; applyToneMapping(0); setBadge(mobileTier ? '光影 coast ON（mobile）' : '光影 coast ON', 'coast');
      }) // 0 = THREE.NoToneMapping（線性光）
      .catch((err) => {
        if (postDisabled) return;
        console.warn('[floor-007] coast 光影接入失敗，降級 aincrad 管線', err);
        return initAincrad().then((p) => { if (!postDisabled) { pipeline = p; setBadge('光影 ON', 'on'); } });
      })
      .catch((err) => {
        console.warn('[floor-007] aincrad-lighting 接入失敗，降級直繪', err);
        coast = null; pipeline = null;
        applyToneMapping(savedToneMapping);
        setBadge('光影 fallback', 'fallback');
      });
  }
  return {
    get active() { return Boolean(coast || pipeline); },
    // FPS 降檔 L1：關後處理改直繪（ACES 切回），只降不升；載入中的管線也不再接回。
    downgradePost() {
      if (postDisabled) return;
      postDisabled = true;
      coast = null;
      pipeline = null;
      applyToneMapping(savedToneMapping);
      renderer.setRenderTarget(null);
      setBadge('光影降檔直繪（效能）', 'downgraded');
    },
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
          applyToneMapping(savedToneMapping);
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
