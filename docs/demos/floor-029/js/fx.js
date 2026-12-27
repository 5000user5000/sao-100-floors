// 粒子、冰塊、刀光、衝擊環、預警圈。全部共用幾個緩衝區，手機也跑得動
import * as THREE from 'three';
import { clamp, lerp, TAU, ADD } from './util.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), C = new THREE.Color();
export class FX {
  constructor(scene, low) {
    this.scene = scene; const N = this.N = low ? 520 : 1000; this.p = Array.from({ length: N }, () => ({ l: 0 })); this.i = 0; this.time = { value: 0 };
    const g = this.pg = new THREE.BufferGeometry(); this.pos = new Float32Array(N * 3); this.colr = new Float32Array(N * 4); this.siz = new Float32Array(N * 2); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('col', new THREE.BufferAttribute(this.colr, 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('sz', new THREE.BufferAttribute(this.siz, 2).setUsage(THREE.DynamicDrawUsage)); this.uH = { value: 700 };
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uH: this.uH }, vertexShader: 'attribute vec4 col; attribute vec2 sz; varying vec4 c; varying float k; uniform float uH; void main(){ c=col; k=sz.y; vec4 v=modelViewMatrix*vec4(position,1.); gl_PointSize=clamp(sz.x*uH/max(-v.z,.2),0.,160.); gl_Position=projectionMatrix*v; }', fragmentShader: 'varying vec4 c; varying float k; void main(){ vec2 p=gl_PointCoord-.5; float d=length(p)*2.; float a; vec3 q=c.rgb; float add=0.; if(k<.5){ a=(1.-smoothstep(.0,1.,d))*c.a*.7; } else if(k<1.5){ a=((1.-smoothstep(.0,1.,d))*.5+(1.-smoothstep(.0,.35,d)))*c.a; add=1.; } else { float s=max(abs(p.x)*1.2+abs(p.y)*.55,abs(p.y)); a=(1.-smoothstep(.30,.36,s+p.x*.35))*c.a; add=.6; } gl_FragColor=vec4(q*a,a*(1.-add)); }' });
    this.pts = new THREE.Points(g, m); this.pts.frustumCulled = false; this.pts.renderOrder = 6; scene.add(this.pts);
    // 冰塊
    const M = this.M = low ? 50 : 110, ig = new THREE.IcosahedronGeometry(.5, 0).scale(1, .42, .68); this.chunks = Array.from({ length: M }, () => ({ l: 0 })); this.ci = 0; this.cm = new THREE.InstancedMesh(ig, new THREE.MeshStandardMaterial({ color: '#cfe6f2', roughness: .18, metalness: 0, envMapIntensity: 1.4, flatShading: true }), M); this.cm.frustumCulled = false; this.cm.castShadow = true; this.o = new THREE.Object3D(); scene.add(this.cm);
    // 衝擊環
    this.rings = Array.from({ length: 8 }, () => { const u = { uT: { value: 1 }, uC: { value: new THREE.Color('#fff') } }; const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, ...ADD, uniforms: u, vertexShader: 'varying vec2 v; void main(){ v=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v; uniform float uT; uniform vec3 uC; void main(){ float d=length(v),r=1.-pow(1.-uT,2.4); float a=smoothstep(r-.28,r,d)*smoothstep(r+.02,r-.01,d)*(1.-uT)*(1.-smoothstep(.96,1.,d)); gl_FragColor=vec4(uC*a*1.3,1.); }' })); q.visible = false; q.renderOrder = 5; scene.add(q); return { m: q, u, t: 1, d: 1 }; }); this.ri = 0;
    // 預警：扇形／圓形／長條
    this.tele = Array.from({ length: 10 }, () => { const u = { uK: { value: 0 }, uA: { value: 1 }, uM: { value: 0 }, uC: { value: new THREE.Color('#ff4a38') } }; const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: u, vertexShader: 'varying vec2 v; void main(){ v=vec2(position.x,position.z); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 v; uniform float uK,uA,uM; uniform vec3 uC; void main(){ float d,e,f; if(uM<-.5){ d=max(abs(v.x),abs(v.y)); e=smoothstep(.90,.97,max(abs(v.x),0.))*step(abs(v.y),1.); f=step(v.y*.5+.5,uK); } else { d=length(v); float a=abs(atan(v.x,v.y)); if(uM>0.&&a>uM) discard; if(d>1.) discard; e=smoothstep(.93,.985,d); if(uM>0.) e=max(e,smoothstep(uM-.03/max(d,.08),uM,a)); f=step(d,uK); }
      float h=.5+.5*sin((v.x+v.y)*46.); float al=(e*.85+f*(.20+.12*h)+.10)*uA; gl_FragColor=vec4(uC,al);
      #include <colorspace_fragment>
      }` })); q.visible = false; q.renderOrder = 4; scene.add(q); return { m: q, u, on: false }; });
    // 命中的一道閃光：細長、斜斜劃過傷口
    this.fl = Array.from({ length: 6 }, () => { const u = { uK: { value: 1 }, uC: { value: new THREE.Color() } }; const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: u, vertexShader: 'varying vec2 v; void main(){ v=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v; uniform float uK; uniform vec3 uC; void main(){ float w=(1.-v.x*v.x)*mix(.16,.02,uK); float s=smoothstep(w,0.,abs(v.y)); float r=(1.-smoothstep(0.,.55,length(v*vec2(1.,1.))))*(1.-uK); float c=smoothstep(w*.4,0.,abs(v.y)); gl_FragColor=vec4((uC*s*2.2+vec3(1.6)*c+uC*r*.5)*(1.-uK*uK),1.); }' })); m.visible = false; m.renderOrder = 7; m.frustumCulled = false; scene.add(m); return { m, u, t: 1, d: .2 }; }); this.fi = 0;
    // 刀光
    this.trails = Array.from({ length: 3 }, () => { const n = 36, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('a', new THREE.BufferAttribute(new Float32Array(n * 4), 2).setUsage(THREE.DynamicDrawUsage)); const ix = []; for (let i = 0; i < n - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix); const u = { uC: { value: new THREE.Color('#bfe4ff') }, uK: { value: 1 } }; const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, ...ADD, uniforms: u, vertexShader: 'attribute vec2 a; varying vec2 v; void main(){ v=a; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v; uniform vec3 uC; uniform float uK; void main(){ float st=.5+.5*sin(v.y*74.+3.*sin(v.y*21.+uC.r*9.)); float t=pow(v.x,2.3)*pow(v.y,2.2)*(.30+.62*st*st); float wd=.03+.10*v.x; float rim=smoothstep(1.-wd,1.-wd*.18,v.y)*(1.-.55*smoothstep(.985,1.,v.y)); float glow=pow(v.y,7.)*v.x*v.x; gl_FragColor=vec4((uC*(t*.62+glow*.34)+vec3(.88,.96,1.)*rim*pow(v.x,1.5))*uK*.76,1.); }' })); m.frustumCulled = false; m.renderOrder = 7; scene.add(m); return {m,u,n,s:[],pool:Array.from({length:n},()=>[V(),V(),0]),next:0,from:V(),to:V(),rot:new THREE.Quaternion(),turn:new THREE.Quaternion()}; });
  }
  add(k, x, y, z, vx, vy, vz, life, size, color, a = 1, grav = 0, drag = 0, grow = 0) { const p = this.p[this.i = (this.i + 1) % this.N]; C.set(color); Object.assign(p, { k, x, y, z, vx, vy, vz, l: life, L: life, s: size, r: C.r, g: C.g, b: C.b, a, grav, drag, grow }); }
  burst(k, p, n, sp, life, size, col, { up = 0, grav = 0, drag = 0, grow = 0, a = 1, dir = null, spread = 1, r = 0 } = {}) { const R = Math.random; for (let i = 0; i < n; i++) { const t = R() * TAU, u = R() * 2 - 1, q = Math.sqrt(1 - u * u), s = sp * (.35 + R() * .8); let x = Math.cos(t) * q * s * spread, y = u * s * spread + up * (.4 + R()), z = Math.sin(t) * q * s * spread; if (dir) { x += dir.x * s; y += dir.y * s; z += dir.z * s; } const rr = r * Math.sqrt(R()); this.add(k, p.x + Math.cos(t) * rr, p.y + (r ? 0 : u * .1), p.z + Math.sin(t) * rr, x, y, z, life * (.6 + R() * .7), size * (.6 + R() * .8), Array.isArray(col) ? col[(R() * col.length) | 0] : col, a, grav, drag, grow); } }
  hit(p, dir, crit) { this.burst(1, p, crit ? 26 : 13, 5, .28, crit ? .16 : .11, ['#ffd9a0', '#ffffff', '#ff9a4a'], { dir, drag: 3, grav: -6 }); this.burst(2, p, crit ? 16 : 7, 3.6, .5, .11, ['#ff5a4a', '#ff8a6a'], { dir, drag: 2, grav: -5, a: .95 }); this.add(1, p.x, p.y, p.z, 0, 0, 0, .13, crit ? 2.0 : 1.15, crit ? '#ffe2b0' : '#cfe8ff', .9); }
  flare(p, cam, col = '#ffd9a0', s = 1.2, ang = Math.random() * 3.1, d = .17) { const q = this.fl[this.fi = (this.fi + 1) % this.fl.length]; q.m.position.set(p.x, p.y, p.z); q.m.quaternion.copy(cam.quaternion); q.m.rotateZ(ang); q.m.scale.set(s, s, 1); q.u.uC.value.set(col); q.t = 0; q.d = d; q.m.visible = true; }
  clang(p) { this.burst(1, p, 30, 7, .34, .10, ['#ffffff', '#ffe0a0', '#9fd8ff'], { drag: 3, grav: -9 }); this.add(1, p.x, p.y, p.z, 0, 0, 0, .16, 2.4, '#ffffff', 1); }
  snow(p, n = 8, sp = 1.6, size = .5, r = .3) { this.burst(0, p, n, sp, .7, size, ['#dfe9f4', '#ffffff', '#c6d6e6'], { up: 1.0, drag: 2.2, grow: 1.4, a: .5, r }); }
  shatter(p, h = 1.4, n = 60) { const R = Math.random; for (let i = 0; i < n; i++) { const a = R() * TAU, d = R() * h * .5; this.add(2, p.x + Math.cos(a) * d, p.y + R() * h, p.z + Math.sin(a) * d, Math.cos(a) * (1 + R() * 2.6), 1.2 + R() * 3.4, Math.sin(a) * (1 + R() * 2.6), .8 + R() * .9, .10 + R() * .20, ['#9fe0ff', '#dff6ff', '#6fb8ff', '#ffffff'][(R() * 4) | 0], .95, 1.2, 1.4); } this.add(1, p.x, p.y + h * .5, p.z, 0, 0, 0, .25, h * 2.4, '#a8dcff', .9); }
  chunk(p, n, sp, size = .35, up = 4) { const R = Math.random; for (let i = 0; i < n; i++) { const c = this.chunks[this.ci = (this.ci + 1) % this.M], a = R() * TAU, s = sp * (.3 + R()); Object.assign(c, { x: p.x + Math.cos(a) * .3, y: (p.y || 0) + .1, z: p.z + Math.sin(a) * .3, vx: Math.cos(a) * s, vy: up * (.4 + R()), vz: Math.sin(a) * s, rx: R() * 6, ry: R() * 6, w: (R() - .5) * 14, l: 1.6 + R() * .9, s: size * (.4 + R() * 1.1), fy: p.fy || 0 }); } }
  ring(p, r, col = '#bfe4ff', d = .5) { const q = this.rings[this.ri = (this.ri + 1) % this.rings.length]; q.m.position.set(p.x, (p.y || 0) + .09, p.z); q.m.scale.setScalar(r); q.u.uC.value.set(col); q.t = 0; q.d = d; q.m.visible = true; }
  telegraph({ x, y = 0, z, a = 0, r = 3, w = 0, ang = 0, d = 1, col = '#ff4a38' }) { const t = this.tele.find(t => !t.on); if (!t) return { end() { } }; t.on = true; t.t = 0; t.d = d; t.fade = 0; t.m.visible = true; t.m.position.set(x, y + .07, z); t.m.rotation.y = a; if (w) { t.m.scale.set(w, 1, r / 2); t.m.position.x += Math.sin(a) * r / 2; t.m.position.z += Math.cos(a) * r / 2; t.u.uM.value = -1; } else { t.m.scale.setScalar(r); t.u.uM.value = ang; } t.u.uC.value.set(col); t.u.uA.value = 1; t.end = () => { t.fade = t.fade || .001; }; return t; }
  // 握把沿位移路徑，劍尖沿旋轉弧補樣。低幀時保留劍長，傳送和斷招不拉出長線。
  trail(i,base,tip,col,k=1){
    const t=this.trails[i], points=t.s;
    t.u.uC.value.set(col);t.u.uK.value=k;
    const last=points[points.length-1];
    if(last && (last[2]>.09 || last[0].distanceToSquared(base)>6.25))points.length=0;
    if(points.length){
      const u=t.from.subVectors(last[1],last[0]), v=t.to.subVectors(tip,base);
      const len=u.length(), end=v.length();
      if(len>1e-5 && end>1e-5){
        t.rot.setFromUnitVectors(u.normalize(),v.normalize());
        const steps=Math.min(7,Math.ceil(last[1].distanceTo(tip)/.14));
        for(let j=1;j<steps;j++){
          const f=j/steps, sample=this.nextTrail(t);
          sample[0].lerpVectors(last[0],base,f);
          t.turn.identity().slerp(t.rot,f);
          sample[1].copy(u).applyQuaternion(t.turn).multiplyScalar(lerp(len,end,f)).add(sample[0]);
          sample[2]=last[2]*(1-f);
        }
      }
    }
    const sample=this.nextTrail(t);
    sample[0].copy(base);sample[1].copy(tip);sample[2]=0;
  }
  nextTrail(t){
    if(t.s.length===t.n)t.s.shift();
    const sample=t.pool[t.next];t.next=(t.next+1)%t.n;
    t.s.push(sample);return sample;
  }
  update(dt) {
    let i = 0; for (const p of this.p) { const o = i * 3; if (p.l > 0) { p.l -= dt; const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy = p.vy * d + p.grav * dt; p.vz *= d; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.s += p.grow * dt; const f = clamp(p.l / p.L), q = i * 4; this.pos[o] = p.x; this.pos[o + 1] = p.y; this.pos[o + 2] = p.z; this.colr[q] = p.r; this.colr[q + 1] = p.g; this.colr[q + 2] = p.b; this.colr[q + 3] = p.a * (p.k === 0 ? f : Math.min(1, f * 1.8)); this.siz[i * 2] = p.s; this.siz[i * 2 + 1] = p.k; } else if (this.siz[i * 2]) { this.siz[i * 2] = 0; this.pos[o + 1] = -999; } i++; } const a = this.pg.attributes; a.position.needsUpdate = a.col.needsUpdate = a.sz.needsUpdate = true;
    i = 0; const O = this.o; for (const c of this.chunks) { if (c.l > 0) { c.l -= dt; c.vy -= 16 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; if (c.y < c.fy + .06) { c.y = c.fy + .06; c.vy *= -.35; c.vx *= .8; c.vz *= .8; c.w *= .7; } c.rx += c.w * dt; c.ry += c.w * .7 * dt; O.position.set(c.x, c.y, c.z); O.rotation.set(c.rx, c.ry, 0); O.scale.setScalar(c.s * .85 * Math.min(1, c.l * 3)); } else { O.position.set(0, -99, 0); O.scale.setScalar(.0001); } O.updateMatrix(); this.cm.setMatrixAt(i++, O.matrix); } this.cm.instanceMatrix.needsUpdate = true;
    for (const q of this.fl) if (q.m.visible) { q.t += dt / q.d; q.u.uK.value = Math.min(1, q.t); if (q.t >= 1) q.m.visible = false; }
    for (const r of this.rings) if (r.m.visible) { r.t += dt / r.d; r.u.uT.value = r.t; if (r.t >= 1) r.m.visible = false; }
    for (const t of this.tele) if (t.on) { t.t += dt; t.u.uK.value = Math.min(1, t.t / t.d); if (t.t > t.d + .08) t.fade = t.fade || .001; if (t.fade) { t.fade += dt; t.u.uA.value = 1 - t.fade / .18; if (t.fade > .18) { t.on = false; t.m.visible = false; } } }
    for(const t of this.trails){
      for(const sample of t.s)sample[2]+=dt;
      while(t.s.length && t.s[0][2]>.17)t.s.shift();
      t.m.visible=t.s.length>=2;
      if(!t.m.visible)continue;
      const g=t.m.geometry, P=g.attributes.position, A=g.attributes.a;
      g.setDrawRange(0,6*(t.s.length-1));
      for(let i=0;i<t.s.length;i++){
        const [a,b,age]=t.s[i],f=clamp(1-age/.17);
        a.toArray(P.array,6*i);b.toArray(P.array,6*i+3);
        A.setXY(2*i,f,0);A.setXY(2*i+1,f,1);
      }
      P.needsUpdate=A.needsUpdate=true;
    }
  }
  clear() { this.fl.forEach(q => q.m.visible = false); this.p.forEach(p => p.l = 0); this.chunks.forEach(c => c.l = 0); this.tele.forEach(t => { t.on = false; t.m.visible = false; }); this.trails.forEach(t => t.s.length = 0); }
}
