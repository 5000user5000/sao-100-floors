// Floor 069 · MIT · AI-assisted · @luckystar7810
// 小鎮的動態效果：轉移門的紋章、光柱、光點，煙囪的煙，火塘的火，飄雪。
// 轉移門的三樣照第 1 層（docs/demos/floor-001/town-world.js 的 makeTeleportSealTexture、_buildTeleportBeam），只改了尺寸和高度。
import * as THREE from 'three';
const quad = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';

function sealTexture() { const s = 1024, c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d'); g.scale(2, 2); g.translate(256, 256); g.strokeStyle = 'rgba(130,238,255,.94)';
  [234, 218, 170, 158, 100].forEach((r, i) => { g.lineWidth = i % 2 ? 1.5 : 3.5; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); });
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; g.lineWidth = i % 2 ? 1.1 : 2.2; g.beginPath(); g.moveTo(Math.cos(a) * 170, Math.sin(a) * 170); g.lineTo(Math.cos(a) * 218, Math.sin(a) * 218); g.stroke(); }
  g.lineWidth = 2.4; for (let k = 0; k < 2; k++) { g.strokeRect(-116, -116, 232, 232); g.rotate(Math.PI / 4); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

export function addSeal() {
  const group = new THREE.Group(), time = { value: 0 }, alpha = { value: 0 }, dim = { value: .15 }, glow = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
  const seal = new THREE.Mesh(new THREE.PlaneGeometry(10, 10).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ ...glow, map: sealTexture(), opacity: .88, toneMapped: false })); seal.position.y = .30;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.2, 34, 32, 1, true), new THREE.ShaderMaterial({ ...glow, side: THREE.DoubleSide, uniforms: { uTime: time, uAlpha: alpha }, vertexShader: quad,
    fragmentShader: `uniform float uTime, uAlpha; varying vec2 vUv; void main(){ float a = sin(vUv.x*18.849 + vUv.y*16. - uTime*5.2), b = cos(vUv.x*12.566 - vUv.y*12. - uTime*3.8), r = smoothstep(.35, .96, a*.6 + b*.4), f = smoothstep(0., .14, vUv.y)*smoothstep(1., .12, vUv.y);
      gl_FragColor = vec4(mix(vec3(.28,.82,1.), vec3(.92,.99,1.), r)*1.3, (.14 + r*.58)*f*uAlpha); }` })); beam.position.y = 17.2;
  const N = 140, seed = new Float32Array(N * 3); for (let i = 0; i < N; i++) seed.set([Math.random() * Math.PI * 2, 1.6 + Math.random() * 4, Math.random()], i * 3);
  const motes = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(seed, 3)), new THREE.ShaderMaterial({ ...glow, uniforms: { uTime: time, uDim: dim },
    vertexShader: 'uniform float uTime; varying float vA; void main(){ float l = fract(uTime*.28 + position.z), a = position.x + l*1.4, r = position.y*(1. - l*.18); vA = sin(l*3.14159)*.85; vec4 v = modelViewMatrix*vec4(cos(a)*r, .3 + l*9.5, sin(a)*r, 1.); gl_PointSize = clamp(60./max(-v.z, 1.), 2., 9.); gl_Position = projectionMatrix*v; }',
    fragmentShader: 'uniform float uDim; varying float vA; void main(){ vec2 c = abs(gl_PointCoord - .5); gl_FragColor = vec4(.58, .94, 1., smoothstep(.48, .22, c.x + c.y)*vA*uDim); }' })); motes.frustumCulled = false;
  seal.renderOrder = 90; beam.renderOrder = motes.renderOrder = 101; group.add(seal, beam, motes);
  return { group, flash() { alpha.value = 1.1; }, update(t, dt) { time.value = t; alpha.value += -alpha.value * Math.min(1, dt * 1.15); beam.visible = alpha.value > .015; const k = Math.min(1, alpha.value); dim.value = .15 + .85 * k; seal.material.opacity = .17 + .03 * Math.sin(t * 1.1) + .7 * k; } };  // 平常只剩淡淡一圈，有人抵達才亮
}

/** 煙囪的煙：往上飄、往南偏（本層吹北風）、越高越淡。 */
export function addSmoke(at) {
  const N = 26, a = new Float32Array(N * 3); for (let i = 0; i < N; i++) a.set([Math.random() - .5, i / N, Math.random() * 6.28], i * 3); const time = { value: 0 };
  const m = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(a, 3)), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: time, h: { value: innerHeight } },
    vertexShader: 'uniform float t, h; varying float vA; void main(){ float l = fract(position.y + t*.045); vec3 p = vec3(position.x*.4 + sin(l*5. + position.z)*l*.9, l*9., 0.); vec4 w = modelMatrix*vec4(p, 1.); w.z += l*l*7.; vA = smoothstep(0., .08, l)*pow(1. - l, 1.6)*.34; vec4 v = viewMatrix*w; gl_PointSize = min((.9 + l*4.2)*h/max(-v.z, 1.), 420.); gl_Position = projectionMatrix*v; }',
    fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord - .5)*2.; gl_FragColor = vec4(.62, .67, .74, vA*pow(max(0., 1. - d), 1.5)); }' })); m.position.copy(at); m.frustumCulled = false; m.renderOrder = 102; m.update = t => { time.value = t; }; return m;
}

/** 火塘的火焰：永遠面向鏡頭的一片。 */
export function addFlame(at) {
  const time = { value: 0 }, m = new THREE.Mesh(new THREE.PlaneGeometry(1.25, .62).translate(0, .31, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: time },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; vec4 c = modelViewMatrix*vec4(0., position.y, 0., 1.); c.x += position.x; gl_Position = projectionMatrix*c; }',
    fragmentShader: `uniform float t; varying vec2 vUv; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h(i), h(i + vec2(1,0)), f.x), mix(h(i + vec2(0,1)), h(i + 1.), f.x), f.y); }
      void main(){ vec2 u = vUv; float w = n(vec2(u.x*5., u.y*2.5 - t*2.6))*.6 + n(vec2(u.x*11., u.y*5. - t*4.4))*.4, side = 1. - pow(abs(u.x*2. - 1.), 2.2), k = smoothstep(.0, .55, side*(w*1.25 + .15) - u.y*1.05); gl_FragColor = vec4(mix(vec3(1., .20, .02), vec3(1., .66, .20), k)*k*.95, k); }` })); m.position.copy(at); m.frustumCulled = false; m.renderOrder = 99; m.update = t => { time.value = t; }; return m;
}

/** 飄雪：一箱雪花跟著鏡頭走，超出邊界就從另一邊補回來。隨北風往南飄。 */
export function addFlakes(scene, half = 20, N = 4200) {
  const a = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) a[i] = Math.random(); const u = { t: { value: 0 }, eye: { value: new THREE.Vector3() }, a: { value: 1 }, h: { value: innerHeight } };
  const m = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(a, 3)), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u,
    vertexShader: `uniform float t, h; uniform vec3 eye; varying float vA; void main(){ float B = ${(half * 2).toFixed(1)}, k = fract(position.x*91.7 + position.y*37.3); vec3 q = position*B + vec3(sin(t*.7 + k*40.)*.5 + t*.25, -t*(.75 + k*.7), t*(1.3 + k*.9)); q = eye + mod(q - eye, B) - B*.5; vec4 v = viewMatrix*vec4(q, 1.);
      float d = -v.z; vA = smoothstep(${half.toFixed(1)}, ${(half * .55).toFixed(1)}, distance(q, eye))*smoothstep(.6, 2.2, d)*(.55 + .4*k); gl_PointSize = clamp((.024 + .026*k)*h/max(d, .1), 1.4, 9.); gl_Position = projectionMatrix*v; }`,
    fragmentShader: 'uniform float a; varying float vA; void main(){ float d = length(gl_PointCoord - .5)*2.; gl_FragColor = vec4(.80, .84, .89, vA*a*smoothstep(1., .25, d)); }' })); m.frustumCulled = false; m.renderOrder = 103; scene.add(m);
  return { update(eye, time, show, dt) { u.eye.value.copy(eye); u.t.value = time; u.a.value += ((show ? 1 : 0) - u.a.value) * Math.min(1, dt * 6); m.visible = u.a.value > .02; } };
}
