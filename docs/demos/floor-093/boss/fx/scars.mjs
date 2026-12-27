// 劍痕：每一劍在空中劃出一道橫過整個畫面的光，留在原地一道一道疊起來，最後一擊時全部碎掉（層主 2026-12-25：看不出有幾劍、沒有魄力）。
//
//   const scars = createScars({ root, flash, count });。count 是最多同時幾道，預設十六
//   scars.cut({ x, y, z, deg, long, wide, color });。deg 是螢幕上的角度；keep 是留在空中時還剩幾成亮；flare 是落下那一瞬間漲多寬；age 是一出現就當作已經劃了幾秒；stay 是最多留幾秒，沒人叫它碎也會自己碎
//   scars.shatter();。一道接一道碎掉；scars.flash();。留著的全部再亮一次，看得出疊成什麼形狀
//
// 永遠平行於畫面：手機直拿時左右很窄，貼著地面的弧光會跑到框外，這樣才保證每一劍都看得到。
// 四招連擊最多十六劍，所以預設十六道；她其他的招式另外用一組六道的（weight.mjs）。遮罩圖 textures/arts/slash.webp 是 Codex 畫的。
import * as THREE from 'three';
import { PI, max, min } from '../../core/math.mjs';

const u = value => ({ value }),
  // 碎掉要幾秒
  BREAK = 0.38,
  // 沒有人叫它碎的時候，最多留幾秒
  STAY = 5;

// 遮罩圖只載一次：四招連擊和她其他的招式各有一組劍痕
let sheet = null;
function mask() {
  if (sheet) return sheet;
  sheet = new THREE.TextureLoader().load(new URL('../../textures/arts/slash.webp', import.meta.url).href);
  sheet.generateMipmaps = false;
  sheet.minFilter = THREE.LinearFilter;
  return sheet;
}

export function createScars({ root, flash, count = 16 }) {
  const map = mask(),
    shape = new THREE.PlaneGeometry(2, 2, 14, 1);
  const list = Array.from({ length: count }, () => {
    const m = new THREE.Mesh(
      shape,
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        toneMapped: false,
        uniforms: {
          uMap: u(map), uAt: u(new THREE.Vector3()), uAng: u(0), uLong: u(9), uWide: u(0.5), uBend: u(0), uT: u(0), uGo: u(0),
          uKeep: u(0.3), uFlare: u(1.7), uA: u(1), uC: u(new THREE.Color()), uSeed: u(Math.random() * 9),
        },
        vertexShader: `uniform vec3 uAt; uniform float uAng, uLong, uWide, uBend, uT, uGo, uFlare; varying vec2 v;
          void main(){ v = position.xy; float fat = uWide * (.55 + uFlare * exp(-uT * 20.)); vec2 p = vec2(position.x * uLong * .5 + sign(position.x) * uGo * uGo * .8, position.y * fat * .5 + uBend * (1. - position.x * position.x) - uGo * uGo * .35);
            float s = sin(uAng), c = cos(uAng); vec4 e = viewMatrix * vec4(uAt, 1.); e.xy += vec2(p.x * c - p.y * s, p.x * s + p.y * c); gl_Position = projectionMatrix * e; }`,
        fragmentShader: `uniform sampler2D uMap; uniform float uT, uGo, uKeep, uA, uSeed; uniform vec3 uC; varying vec2 v; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
          void main(){ float x = v.x * .5 + .5, head = uT / .045, on = smoothstep(head + .02, head - .1, x), hot = exp(-uT * 13.), m = texture2D(uMap, vec2(x, .5 + v.y * .5)).r, core = exp(-v.y * v.y * mix(420., 60., hot)) * smoothstep(1., .72, abs(v.x));
            // 碎掉：一小段一小段熄滅
            float bit = h(vec2(floor(x * 46.), uSeed)), left = 1. - smoothstep(bit * .7, bit * .7 + .3, uGo), spark = step(.01, uGo) * exp(-uGo * 7.);
            float a = (m * (hot * 1.5 + uKeep * .4) + core * (hot * 1.3 + uKeep * (1. + .25 * sin(uT * 23. + uSeed * 9.)) + spark * 1.6)) * on * left; gl_FragColor = vec4(mix(uC, vec3(1.), min(1., hot * .9 + core * .25 + spark * .5)) * a * uA, 1.); }`,
      }),
    );
    Object.assign(m, { name: 'art-scar', visible: false, frustumCulled: false, renderOrder: 6 });
    root.add(m);
    return { m, q: m.material.uniforms, t: 99, go: -1, stay: STAY };
  });
  let next = 0;
  return {
    // 圖先送進顯示卡，第一劍才不會卡
    get ready() {
      return !!map.image;
    },
    warm: renderer => renderer.initTexture(map),
    cut({
      x,
      y,
      z,
      deg,
      long = 9,
      wide = 0.5,
      bend = 0,
      color = '#7fa8ff',
      keep = 0.3,
      flare = 1.7,
      power = 1,
      age = 0,
      stay = STAY,
    }) {
      const s = list[next++ % count];
      Object.assign(s, { t: age, go: -1, stay });
      s.q.uAt.value.set(x, y, z);
      s.q.uAng.value = (deg * PI) / 180;
      s.q.uLong.value = long;
      s.q.uWide.value = wide;
      s.q.uBend.value = bend;
      s.q.uKeep.value = keep;
      s.q.uFlare.value = flare;
      s.q.uA.value = power * (flash.calm ? 0.5 : 1);
      s.q.uC.value.set(color).convertLinearToSRGB();
      s.q.uGo.value = 0;
      s.q.uT.value = age;
      s.m.visible = true;
    },
    flash() {
      for (const s of list) if (s.m.visible && s.go < 0) s.t = 0.05;
    },
    // 一道接一道碎：隔 each 秒碎一道，0 是同時
    shatter(each = 0) {
      let i = 0;
      for (const s of list) if (s.m.visible && s.go < 0) s.go = -0.001 - each * i++;
    },
    // 還留著幾道
    get left() {
      return list.filter(s => s.m.visible && s.go === -1).length;
    },
    update(dt) {
      for (const s of list) {
        if (!s.m.visible) continue;
        s.t += dt;
        s.q.uT.value = s.t;
        if (s.go === -1 && s.t > s.stay) s.go = 0;
        if (s.go !== -1) s.go += dt;
        s.q.uGo.value = s.go === -1 ? 0 : min(1, max(0, s.go) / BREAK);
        if (s.go > BREAK) s.m.visible = false;
      }
    },
    clear() {
      for (const s of list) s.m.visible = false;
    },
    dispose() {
      for (const s of list) {
        s.m.removeFromParent();
        s.m.material.dispose();
      }
      shape.dispose();
      map.dispose();
    },
  };
}
