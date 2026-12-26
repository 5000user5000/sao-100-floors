// Dual planar reflection (mirrorRT / wetRT) + multi-layer feathered GLSL drifting advection mist + sunken hall steps
export function createMirrorLake(T, scene, renderer, cam, noiseField) {
  const mirrorRT = new T.WebGLRenderTarget(512, 512, { depthBuffer: true });
  const wetRT = new T.WebGLRenderTarget(512, 512, { depthBuffer: true });
  const reflectCam = cam.clone();

  const waterUniforms = {
    uMirrorMap: { value: mirrorRT.texture },
    uWetMap: { value: wetRT.texture },
    uNoise: { value: noiseField },
    uTime: { value: 0 },
    uTideLevel: { value: 0.2 },
    uMistHeight: { value: 2.0 },
    uDusk: { value: 0.0 },
  };

  const waterMat = new T.ShaderMaterial({
    uniforms: waterUniforms,
    transparent: true,
    vertexShader: `
      varying vec4 vProj;
      varying vec3 vWorld;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vProj = projectionMatrix * viewMatrix * wp;
        gl_Position = vProj;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMirrorMap, uWetMap, uNoise;
      uniform float uTime, uTideLevel, uMistHeight, uDusk;
      varying vec4 vProj;
      varying vec3 vWorld;
      void main() {
        vec2 uv = (vProj.xy / vProj.w) * 0.5 + 0.5;
        uv.y = 1.0 - uv.y;
        float floodMix = smoothstep(0.5, 1.6, uTideLevel);
        float amp = mix(0.008, 0.018, floodMix);
        vec2 r1 = texture2D(uNoise, vWorld.xz * 0.042 + vec2(uTime * 0.016, -uTime * 0.012)).rg - 0.5;
        vec2 r2 = texture2D(uNoise, vWorld.xz * 0.095 + vec2(-uTime * 0.022, uTime * 0.015)).rg - 0.5;
        vec2 ripple = (r1 * 0.65 + r2 * 0.35);
        vec2 ruv = clamp(uv + ripple * amp, 0.002, 0.998);

        vec3 refl = mix(texture2D(uMirrorMap, ruv).rgb, texture2D(uWetMap, ruv).rgb, floodMix);
        vec3 clearBase = mix(vec3(0.09, 0.25, 0.42), vec3(0.06, 0.10, 0.18), uDusk);
        vec3 floodBase = mix(vec3(0.18, 0.28, 0.36), vec3(0.10, 0.14, 0.22), uDusk);
        vec3 baseCol = mix(clearBase, floodBase, floodMix);
        float fresnel = 0.54 + 0.36 * smoothstep(8.0, 85.0, length(vWorld.xz));
        vec3 col = mix(baseCol, refl, fresnel * mix(0.84, 0.66, floodMix));

        // White sea-salt foam rim around highland, auction hall & west outpost
        float northDist = max(abs(vWorld.x) - 17.5, abs(vWorld.z + 22.0) - 15.5);
        float eastDist = max(abs(vWorld.x - 32.0) - 12.2, abs(vWorld.z - 2.0) - 12.2);
        float westDist = max(abs(vWorld.x + 30.0) - 10.2, abs(vWorld.z) - 10.2);
        float shore = min(min(abs(northDist), abs(eastDist)), abs(westDist));
        float foamWidth = mix(1.4, 2.5, floodMix);
        float foam = (1.0 - smoothstep(0.0, foamWidth, shore)) * (0.55 + 0.45 * sin(uTime * 2.4 + vWorld.x * 0.45 + r1.x * 6.0));
        col = mix(col, vec3(0.90, 0.93, 0.96), clamp(foam, 0.0, 0.72));

        gl_FragColor = vec4(col, mix(0.86, 0.92, floodMix));
      }
    `,
  });

  const lakeMesh = new T.Mesh(new T.PlaneGeometry(580, 580), waterMat);
  lakeMesh.rotation.x = -Math.PI / 2;
  lakeMesh.position.y = -0.35;
  scene.add(lakeMesh);

  // Submerged Sunken Mirror Hall (48m x 22m boss hall entrance) steps at South (Z: 20 -> 38)
  const subMat = new T.MeshStandardMaterial({ color: 0x8d99a4, roughness: 0.76 });
  const subGroup = new T.Group();
  for (let i = 0; i < 8; i++) {
    const step = new T.Mesh(new T.BoxGeometry(10.0, 0.34, 2.2), subMat);
    step.position.set(0, -0.06 - i * 0.24, 21.0 + i * 2.0);
    step.receiveShadow = true;
    subGroup.add(step);
  }
  const bossDoor = new T.Mesh(
    new T.BoxGeometry(8.2, 6.0, 0.8),
    new T.MeshStandardMaterial({ color: 0x3b4d5e, metalness: 0.55, roughness: 0.35 })
  );
  bossDoor.position.set(0, 1.0, 38.0);
  subGroup.add(bossDoor);
  scene.add(subGroup);

  // --- Feathered Multi-Layer GLSL Drifting Advection Mist (no hard plane edges, never kills sky color!) ---
  const mistUniforms = {
    uNoise: { value: noiseField },
    uTime: { value: 0 },
    uOpacity: { value: 0.12 },
    uColor: { value: new T.Color(0xdbe8f5) },
  };
  function makeMistLayer(size, layerOffset) {
    const u = {
      uNoise: mistUniforms.uNoise,
      uTime: mistUniforms.uTime,
      uOpacity: mistUniforms.uOpacity,
      uColor: mistUniforms.uColor,
      uLayer: { value: layerOffset },
    };
    const mat = new T.ShaderMaterial({
      uniforms: u,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vWorld;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform sampler2D uNoise;
        uniform float uTime, uOpacity, uLayer;
        uniform vec3 uColor;
        varying vec2 vUv;
        varying vec3 vWorld;
        void main() {
          // Radial soft feathering eliminates hard edge seams completely
          float edge = 1.0 - smoothstep(0.28, 0.50, length(vUv - 0.5));
          vec2 drift1 = vWorld.xz * 0.011 + vec2(uTime * (0.012 + uLayer * 0.004), uTime * 0.008);
          vec2 drift2 = vWorld.xz * 0.024 + vec2(-uTime * 0.009, uTime * (0.011 + uLayer * 0.003));
          float n1 = texture2D(uNoise, drift1).r;
          float n2 = texture2D(uNoise, drift2).g;
          float wisp = smoothstep(0.32, 0.80, n1 * 0.62 + n2 * 0.38);
          float alpha = edge * wisp * uOpacity * (1.0 - uLayer * 0.16);
          if (alpha < 0.005) discard;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
    });
    const m = new T.Mesh(new T.PlaneGeometry(size, size), mat);
    m.rotation.x = -Math.PI / 2;
    scene.add(m);
    return m;
  }
  const mistLayers = [
    makeMistLayer(320, 0.0),
    makeMistLayer(300, 0.55),
    makeMistLayer(280, 1.1),
    makeMistLayer(260, 1.65),
  ];

  // Drifting luminous salt-mist particles (SE wind)
  const pCount = 340;
  const pGeo = new T.BufferGeometry();
  const pPos = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * 140;
    pPos[i * 3 + 1] = 0.25 + Math.random() * 10;
    pPos[i * 3 + 2] = (Math.random() - 0.5) * 140;
  }
  pGeo.setAttribute('position', new T.BufferAttribute(pPos, 3));
  const pMat = new T.PointsMaterial({ color: 0xf2f6fb, size: 0.17, transparent: true, opacity: 0.38, depthWrite: false });
  const particles = new T.Points(pGeo, pMat);
  scene.add(particles);

  let smoothTide = 0.2;
  let smoothMist = 2.0;

  return {
    getWaterY() {
      return lakeMesh.position.y;
    },
    getTideLevel() {
      return smoothTide;
    },
    update(dt, targetTideLevel, targetMistHeight, dusk) {
      const k = Math.min(1, dt * 2.2);
      smoothTide += (targetTideLevel - smoothTide) * k;
      smoothMist += (targetMistHeight - smoothMist) * k;

      waterUniforms.uTime.value += dt;
      waterUniforms.uTideLevel.value = smoothTide;
      waterUniforms.uMistHeight.value = smoothMist;
      waterUniforms.uDusk.value = dusk;
      mistUniforms.uTime.value += dt;

      const targetY = smoothTide < 0 ? -0.35 + smoothTide * 1.0 : -0.45 + smoothTide * 0.305;
      lakeMesh.position.y = targetY;

      const floodFactor = Math.max(0, Math.min(1, (smoothTide - 0.35) / 1.45));
      const mistRatio = smoothMist > 1.5 ? 1.0 : 0.45;
      // Ebb tide keeps a light poetic mist hug right above the water; flood lifts multi-layered wisps up to 2.0m (or 1.1m calibrated)
      mistUniforms.uOpacity.value = 0.11 + floodFactor * 0.44 * mistRatio;
      mistUniforms.uColor.value.setRGB(
        0.84 - dusk * 0.28,
        0.89 - dusk * 0.34,
        0.95 - dusk * 0.34
      );
      mistLayers[0].position.y = targetY + 0.18;
      mistLayers[1].position.y = targetY + 0.35 + smoothMist * 0.22 * floodFactor;
      mistLayers[2].position.y = targetY + 0.55 + smoothMist * 0.50 * floodFactor;
      mistLayers[3].position.y = targetY + 0.72 + smoothMist * 0.80 * floodFactor;

      mistLayers[2].visible = floodFactor > 0.08;
      mistLayers[3].visible = floodFactor > 0.18 && smoothMist > 1.3;
      // Only show salt-mist particles during flood mist so clear noon sky has ZERO stray white dots!
      pMat.opacity = floodFactor * 0.26 * mistRatio;
      particles.visible = pMat.opacity > 0.01;

      const posAttr = pGeo.attributes.position;
      const windSpeed = 1.4 + floodFactor * 1.9;
      for (let i = 0; i < pCount; i++) {
        let x = posAttr.getX(i) - dt * windSpeed;
        let z = posAttr.getZ(i) - dt * (windSpeed * 0.78);
        if (x < -70) x = 70;
        if (z < -70) z = 70;
        posAttr.setX(i, x);
        posAttr.setZ(i, z);
      }
      posAttr.needsUpdate = true;
    },
    renderReflections(activeScene, activeCam) {
      lakeMesh.visible = false;
      mistLayers.forEach((m) => (m.visible = false));

      reflectCam.position.copy(activeCam.position);
      reflectCam.position.y = -activeCam.position.y + lakeMesh.position.y * 2;
      reflectCam.rotation.copy(activeCam.rotation);
      reflectCam.rotation.x = -activeCam.rotation.x;
      reflectCam.rotation.z = -activeCam.rotation.z;
      reflectCam.updateMatrixWorld();

      const target = waterUniforms.uTideLevel.value > 1.15 ? wetRT : mirrorRT;
      renderer.setRenderTarget(target);
      renderer.render(activeScene, reflectCam);
      renderer.setRenderTarget(null);

      lakeMesh.visible = true;
      mistLayers[0].visible = true;
      mistLayers[1].visible = true;
    },
  };
}
