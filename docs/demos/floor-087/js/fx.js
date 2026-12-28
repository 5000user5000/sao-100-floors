// 迷宮與守層戰共用的效果：地面引導線、光束、光點、腳下影子、碎片與鎖鏈。每一種都只用一次繪製，數量再多也不增加負擔。守層戰招式的特效在 boss-fx.js。
// MIT. ai_assisted: true, human_reviewed: false
import * as THREE from 'three';

const TAIL = '#include <tonemapping_fragment>\n#include <colorspace_fragment>';
const hide = (m) => { m.frustumCulled = false; m.visible = false; return m; };

/** 承力線：沿折線畫在地上的流動光帶。draw 的 pts 是 [x, z] 的陣列 */
export function createRibbon(uTime, lite) {
  const N = 420, g = new THREE.BufferGeometry(), P = new Float32Array(N * 6), D = new Float32Array(N * 2);
  g.setAttribute('position', new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('d', new THREE.BufferAttribute(D, 1).setUsage(THREE.DynamicDrawUsage));
  g.setIndex(Array.from({ length: N - 1 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3]).flat());
  g.setDrawRange(0, 0);
  const m = hide(new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { uTime, k: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
    vertexShader: 'attribute float d; varying float D; void main(){ D = d; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }',
    fragmentShader: `uniform float uTime, k; varying float D; void main(){ float s = smoothstep( .0, .35, fract( D * .22 - uTime * .55 ) ); gl_FragColor = vec4( vec3( 3.4, 1.65, .46 ) * ${lite ? '.35' : '1.'} * ( .35 + s ), k * ( .35 + .6 * s ) );\n${TAIL} }`
  })));
  m.renderOrder = 4;
  return Object.assign(m, {
    draw(line, y) {
      const dense = line.length ? [line[0]] : [];
      for (const q of line.slice(1)) { const [x, z] = dense.at(-1), d = Math.hypot(q[0] - x, q[1] - z), n = Math.max(1, Math.ceil(d / 1.6)); if (d < .05) continue; for (let i = 1; i <= n; i++) dense.push([x + (q[0] - x) * i / n, z + (q[1] - z) * i / n]); }
      const n = Math.min(N, dense.length);
      let s = 0;
      for (let i = 0; i < n; i++) {
        const q = dense[i], b = dense[Math.min(n - 1, i + 1)], f = dense[Math.max(0, i - 1)], l = Math.hypot(b[0] - f[0], b[1] - f[1]) || 1, nx = -(b[1] - f[1]) / l * .09, nz = (b[0] - f[0]) / l * .09;
        if (i) s += Math.hypot(q[0] - f[0], q[1] - f[1]);
        P.set([q[0] + nx, y + .03, q[1] + nz, q[0] - nx, y + .03, q[1] - nz], i * 6);
        D[i * 2] = D[i * 2 + 1] = s;
      }
      g.attributes.position.needsUpdate = g.attributes.d.needsUpdate = true;
      g.setDrawRange(0, Math.max(0, (n - 1) * 6));
    },
    /** 漸亮；關掉時立刻藏起來 */
    show(on, dt) { const u = m.material.uniforms.k; m.visible = on; u.value = on ? Math.min(1, u.value + dt) : 0; }
  });
}

/** 折鏡之間的光束：折線的每一段是一片永遠面向鏡頭的光帶。set 的 pts 是 Vector3，len 是目前亮到第幾公尺 */
export function createBeam(uTime, lite, max = 16) {
  const g = new THREE.InstancedBufferGeometry(), A = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3), B = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3));
  g.setIndex([0, 1, 2, 2, 1, 3]);
  g.setAttribute('a', A);
  g.setAttribute('b', B);
  g.instanceCount = 0;
  const m = hide(new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { uTime }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 a, b; varying vec2 q; varying float L;
      void main(){ vec3 d = normalize( b - a ), p = mix( a, b, position.y ); p += normalize( cross( d, p - cameraPosition ) ) * position.x * .30; q = position.xy; L = distance( a, b ) * position.y; gl_Position = projectionMatrix * viewMatrix * vec4( p, 1. ); }`,
    fragmentShader: `uniform float uTime; varying vec2 q; varying float L;
      void main(){ float x = abs( q.x ), k = smoothstep( .22, .10, x ) * 1.9 + pow( 1. - x, 3. ) * ( .20 + .05 * sin( L * 3.1 - uTime * 5. ) ); gl_FragColor = vec4( vec3( .72, .93, 1.18 ) * k * ${lite ? '.6' : '1.'}, 1. );\n${TAIL} }`
  })));
  m.renderOrder = 7;
  const e = new THREE.Vector3();
  return Object.assign(m, {
    set(pts, len = Infinity) {
      let n = 0, left = len;
      for (let i = 0; i + 1 < pts.length && n < max && left > 0; i++) {
        const d = pts[i].distanceTo(pts[i + 1]);
        if (d < .01) continue;
        pts[i].toArray(A.array, n * 3);
        e.copy(pts[i]).lerp(pts[i + 1], Math.min(1, left / d)).toArray(B.array, n * 3);
        left -= d;
        n++;
      }
      A.needsUpdate = B.needsUpdate = true;
      g.instanceCount = n;
      m.visible = n > 0;
    }
  });
}

/** 光點：受光鎖、寶箱內光、落在鏡上的光斑。每幀 begin → add → end */
export function createGlows(lite, max = 48) {
  const g = new THREE.InstancedBufferGeometry(), at = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4), col = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
  g.setIndex([0, 1, 2, 2, 1, 3]);
  g.setAttribute('at', at);
  g.setAttribute('col', col);
  const m = hide(new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute vec4 at; attribute vec3 col; varying vec2 q; varying vec3 c; varying float hard; void main(){ q = position.xy; c = col; hard = step( 0., at.w ); vec4 p = viewMatrix * vec4( at.xyz, 1. ); p.xy += position.xy * abs( at.w ); p.z += min( .12, -p.z * .1 ); gl_Position = projectionMatrix * p; }',
    fragmentShader: `varying vec2 q; varying vec3 c; varying float hard; void main(){ float r = length( q ); if ( r > 1. ) discard; gl_FragColor = vec4( c * ( smoothstep( .34, .22, r ) * hard + .34 * pow( 1. - r, 2.4 ) ), 1. );\n${TAIL} }`
  })));
  m.renderOrder = 9;
  let n = 0;
  return Object.assign(m, {
    begin() { n = 0; },
    /** size 為負：只有柔邊的光暈，沒有中間的亮點 */
    add(p, size, c, k = 1) { if (n >= max || k <= .002) return; at.setXYZW(n, p.x, p.y, p.z, size); col.setXYZ(n, c[0] * k, c[1] * k, c[2] * k); n++; },
    end() { g.instanceCount = n; m.visible = n > 0; at.needsUpdate = col.needsUpdate = true; }
  });
}

/** 腳下的影子：貼地的柔邊暗圓。每幀 begin → shade → end。攻擊範圍用共用的 ground-warn */
export function createDecals(max = 40) {
  const g = new THREE.InstancedBufferGeometry(), at = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4), dark = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, -1, 0, 1, 1, 0, 1], 3));
  g.setIndex([0, 2, 1, 2, 3, 1]);
  g.setAttribute('at', at);
  g.setAttribute('dark', dark);
  const m = hide(new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6,
    vertexShader: 'attribute vec4 at; attribute float dark; varying vec2 q; varying float k; void main(){ q = position.xz; k = dark; gl_Position = projectionMatrix * viewMatrix * vec4( at.xyz + position * at.w, 1. ); }',
    fragmentShader: 'varying vec2 q; varying float k; void main(){ float r = length( q ); if ( r > 1. ) discard; gl_FragColor = vec4( .012, .016, .03, k * smoothstep( 1., .15, r ) ); }'
  })));
  m.renderOrder = 3;
  let n = 0;
  return Object.assign(m, {
    begin() { n = 0; },
    shade(x, y, z, r, k = .5) { if (n >= max || k <= .01) return; at.setXYZW(n, x, y + .02, z, r); dark.setX(n, k); n++; },
    end() { g.instanceCount = n; m.visible = n > 0; at.needsUpdate = dark.needsUpdate = true; }
  });
}

/** 倒下的構裝碎成多邊形片。位置由著色器依時間算，每次只寫入一批初始值 */
export function createShatter(lite, bursts = 4) {
  const PER = 64, N = PER * bursts, g = new THREE.InstancedBufferGeometry(), a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4), v = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4), uT = { value: 0 };
  g.setAttribute('position', new THREE.Float32BufferAttribute([-.6, -.4, 0, .7, -.3, 0, .05, .75, 0], 3));
  g.setAttribute('a', a);
  g.setAttribute('v', v);
  for (let i = 0; i < N; i++) a.setW(i, -99);
  g.instanceCount = N;
  const m = hide(new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { t: uT }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 a, v; uniform float t; varying float K; varying vec3 n;
      void main(){ float s = t - a.w, u = s / ( .7 + v.w * .8 ); K = 1. - u; vec3 p = position * ( .05 + .11 * v.w ) * smoothstep( 0., .06, s ) * ( 1. - .6 * u );
        float r = s * ( 2. + 7. * fract( v.w * 7.3 ) ) + v.w * 40., c = cos( r ), z = sin( r ); p.xz = mat2( c, z, -z, c ) * p.xz; p.yz = mat2( z, c, -c, z ) * p.yz; n = vec3( c, z, .4 );
        p += a.xyz + v.xyz * ( 1. - exp( -2.4 * s ) ) / 2.4 + vec3( 0., .35 * s, 0. );
        gl_Position = u >= 0. && u < 1. ? projectionMatrix * viewMatrix * vec4( p, 1. ) : vec4( 2., 2., 2., 1. ); }`,
    fragmentShader: `varying float K; varying vec3 n; void main(){ gl_FragColor = vec4( mix( vec3( .16, .42, 1.15 ), vec3( 1.15, 1.5, 1.8 ), pow( abs( n.x ), 3. ) ) * K * ${lite ? '.6' : '1.2'}, 1. );\n${TAIL} }`
  })));
  m.renderOrder = 8;
  let slot = 0, until = -1;
  return Object.assign(m, {
    /** 在高 h、半徑 r 的柱狀範圍裡碎開 */
    burst(p, h, r) {
      for (let i = 0; i < PER; i++) {
        const k = slot * PER + i, q = Math.random() * 6.2832, e = r * Math.sqrt(Math.random());
        a.setXYZW(k, p.x + Math.cos(q) * e, p.y + Math.random() * h, p.z + Math.sin(q) * e, uT.value + Math.random() * .12);
        v.setXYZW(k, Math.cos(q) * (1 + Math.random() * 2.6), .6 + Math.random() * 2.8, Math.sin(q) * (1 + Math.random() * 2.6), Math.random());
      }
      a.needsUpdate = v.needsUpdate = true;
      slot = (slot + 1) % bursts;
      until = uT.value + 1.8;
    },
    update(dt) { uT.value += dt; m.visible = uT.value < until; }
  });
}

/** 鎖鏈：所有鏈條共用一個實例網格，一節一節排在兩點之間；sag 是中段下垂幾公尺 */
export function createChains(scene, { max = 260, link = .92, shadow = false } = {}) {
  const g = new THREE.TorusGeometry(.30, .085, 4, 8).scale(.72, 1.55, 1), m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: '#56606f', metalness: .75, roughness: .42, flatShading: true }), max);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), T = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), q = new THREE.Vector3(), d = new THREE.Vector3(), s = new THREE.Vector3();
  m.frustumCulled = false;
  m.castShadow = shadow;
  scene.add(m);
  let n = 0;
  return {
    begin() { n = 0; },
    add(a, b, sag = 0, from = 0) {
      const L = a.distanceTo(b), c = Math.min(max - n, Math.max(1, Math.ceil(L / link))), at = (u, o) => { o.copy(a).lerp(b, u); o.y -= sag * 4 * u * (1 - u); return o; };
      for (let i = Math.floor(from * c); i < c; i++) {
        at(i / c, p); at((i + 1) / c, q);
        const l = d.copy(q).sub(p).length();
        Q.setFromUnitVectors(up, d.divideScalar(l || 1)).multiply(T.setFromAxisAngle(up, i % 2 ? Math.PI / 2 : 0));
        m.setMatrixAt(n++, M.compose(p.lerp(q, .5), Q, s.set(1, Math.max(1, l / link), 1)));
      }
    },
    end() { m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; },
    dispose() { g.dispose(); m.material.dispose(); m.dispose(); m.removeFromParent(); }
  };
}
