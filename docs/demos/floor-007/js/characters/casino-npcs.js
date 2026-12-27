// casino-npcs.js — 賭客/荷官/櫃員參數化人物（7.5頭身、日系半寫實比例）
// 造型參數比照 47/55/56 三層人物：雕塑頭模（下顎收尖）＋程序化臉部紋理
// （虹膜纖維/雙高光/睫毛/眉/鼻影/唇/腮紅）＋四層髮型（髮蓋/瀏海片/鬢角/外翹束，
// 短髮/長髮/髮髻/雙辮）＋服裝分層（襯衫/馬甲/外套/裙或褲/鞋/腰帶/領結，布料紋理）
// ＋兩段手臂與手指（荷官白手套）。
// 依賴：THREE（注入）。匯出：createCasinoNpcs(THREE) -> {group, npcs, update}
// npcs[i]：{...person, group, arms[肩], elbows, head(頭組), legs, phase}
// 站位：荷官在桌北緣外、賭客在桌南緣外，中心離桌緣扶手外側 ≥0.34m，裙襬（rz≈0.22）不穿桌面
// 固定事實（台詞逐句對照，不新增衝突說法；台詞不寫會變的數字）
// 荷官・潮汐桌：身分=潮汐桌荷官／固定事實=機率公開寫在桌邊／永不宣稱=保證獲利
// 荷官・骰子桌：身分=骰子桌荷官／固定事實=只認骰子點數／永不宣稱=能預測點數
// 荷官・21點桌：身分=21點桌荷官／固定事實=只發牌不代決／永不宣稱=替玩家保證勝負
// 兌換櫃員：身分=兌換櫃員／固定事實=籌碼不可兌回 Col／永不宣稱=目錄外商品可換
// 情報販子：身分=情報販子／固定事實=情報有價、等潮退／永不宣稱=沒把握的事
// 賭客・贏家：身分=贏錢賭客／固定事實=鬥技場下注未開放（傳聞口吻）／永不宣稱=有必勝秘訣
// 賭客・沉思：身分=算期望值賭客／固定事實=樣本小不下結論／永不宣稱=已算出必勝法
// 賭客・垂頭：身分=輸光賭客／固定事實=已一無所有／永不宣稱=已想好後路
// 巡邏守衛：身分=巡邏守衛／固定事實=只管秩序／永不宣稱=公開巡邏路線
const PEOPLE = [
  { name: '荷官・潮汐桌', lines: ['歡迎來到潮汐桌。平潮、漲潮、暗潮，機率都寫在桌邊，公開透明。','下注前先看清楚倍率，賭場不騙人——至少這張桌不騙。','潮汐桌看的是耐心，急著翻本的人通常先離席。','你又來了。先看兩局再出手，不收你錢。','桌外的事我不清楚，我只管這張桌的牌。'], x: -7, z: -3.25, ry: 0, skin: 0xf2c9a6, hair: 0x2b2118, cloth: 0x7a1f2b, mood: 'dealer', female: true, hairStyle: 'long', eyes: 0x5a3a22 },
  { name: '荷官・骰子桌', lines: ['骰子節奏，聽準了再出手。','常夏的第七層，連骰子都熱得發燙。','骰盅落下之前，誰的話都不算數。','站這麼久，手癢就下小注，別盯著我看。','場外的傳聞我不接，骰子只認點數。'], x: 0, z: -5.75, ry: 0, skin: 0xe8b48c, hair: 0x111111, cloth: 0x1f3a5f, mood: 'dealer', female: false, hairStyle: 'short', eyes: 0x3a2a1a },
  { name: '荷官・21點桌', lines: ['21 點，請下注。超過就爆，別貪。','以前有人在這層輸光財產……希望你不是下一個。','十六點要不要牌，看你今晚睡不睡得著。','又見面了。昨天的手氣不算數，今天重來。','我只發牌，不替人做決定。'], x: 7, z: -3.25, ry: 0, skin: 0xf7d7b5, hair: 0x6b3d16, cloth: 0x14532d, mood: 'dealer', female: true, hairStyle: 'bun', eyes: 0x2e5a3a },
  { name: '兌換櫃員', lines: ['兌換櫃在這裡，傳說門檻與每日上限都照公告走。','籌碼只能在這裡換商品與通行證，換不回 Col 喔。','要換的東西先想好，櫃台不退換。','排隊的人少了，你慢慢看目錄沒關係。','目錄以外的東西我沒有，問我也變不出來。'], x: -10.5, z: 4, ry: Math.PI / 2, skin: 0xf2c9a6, hair: 0x3a2a1a, cloth: 0xb8860b, mood: 'clerk', female: true, hairStyle: 'braids', eyes: 0x6b4423 },
  { name: '情報販子', lines: ['情報要買嗎？鬥技場的弊端、順風之路的近路，都有價。','落潮先生說過，情報要等潮退。急不得。','便宜的情報通常最貴，你懂的。','你問過的我記得，答案沒變，價錢也沒變。','沒把握的事我不賣，砸招牌比少賺更痛。'], x: 10.5, z: 5, ry: -Math.PI / 2, skin: 0xe8b48c, hair: 0x222222, cloth: 0x4a2c6d, mood: 'broker', female: false, hairStyle: 'short', eyes: 0x4a3a5a },
  { name: '賭客・贏家', lines: ['哈哈！今天手氣旺到爆，潮汐桌是我的提款機！','鬥技場那邊聽說還沒輪到我們下注，先在這裡過癮。','贏了就該請客，今晚椰子飲料我包了！','你也來沾喜氣？站我旁邊，別擋我的光。','別問我秘訣，問就是運氣，說破就不靈了。'], x: -6.2, z: -0.1, ry: Math.PI, skin: 0xf7d7b5, hair: 0x8a5a2b, cloth: 0xd97706, mood: 'win', female: false, hairStyle: 'short', eyes: 0x2a4a6b },
  { name: '賭客・沉思', lines: ['……漲潮的機率是公開的，但連開三次暗潮，這不合理。','別吵，我在算期望值。','樣本太小，結論先放著，這才是紀律。','你又來了。安靜站著，我不介意多一個觀眾。','我不知道的比知道的多，所以我下注很慢。'], x: 1.4, z: -2.6, ry: Math.PI, skin: 0xc98a5e, hair: 0x111111, cloth: 0x334155, mood: 'think', female: true, hairStyle: 'long', eyes: 0x33241a },
  { name: '賭客・垂頭', lines: ['一無所有了……跟以前那傢伙一樣。','早知道就走逆風之路，至少怪物不會騙錢。','海濱長椅睡起來其實不差，真的。','別可憐我，給我留點面子就好。','往後怎麼辦我還沒想好，別逼我現在回答。'], x: 7.6, z: -0.1, ry: Math.PI, skin: 0xf2c9a6, hair: 0x555555, cloth: 0x475569, mood: 'lose', female: false, hairStyle: 'short', eyes: 0x3d3d3d },
  { name: '巡邏守衛', lines: ['賭場內禁止鬧事，籌碼糾紛找櫃台。','夜賽快開始了，鬥技場那邊更熱鬧。','錢包看好，人多的地方手也多。','巡邏路線不公開，你跟著我走也沒用。','我只管秩序，誰贏誰輸不歸我管。'], x: 0, z: 7.5, ry: Math.PI, skin: 0xe8b48c, hair: 0x2b2118, cloth: 0x1e3a8a, mood: 'guard', female: false, hairStyle: 'short', eyes: 0x2a2a3a },
];

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function mulberry(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function createCasinoNpcs(THREE) {
  const group = new THREE.Group(); group.name = 'casino-npcs';
  const CC = c => (c && c.isColor ? c.clone() : new THREE.Color(c));
  const cShade = (c, dl, ds = 0) => { const x = CC(c); x.offsetHSL(0, ds, dl); return x; };
  const cMix = (a, b, t) => CC(a).lerp(CC(b), t);
  const css = (c, a) => {
    const x = CC(c);
    if (a === undefined) return '#' + x.getHexString();
    const s = x.clone().convertLinearToSRGB();
    return `rgba(${Math.round(clamp(s.r, 0, 1) * 255)},${Math.round(clamp(s.g, 0, 1) * 255)},${Math.round(clamp(s.b, 0, 1) * 255)},${a})`;
  };

  /* ---------- 程序化紋理 ---------- */
  function canvasTex(w, h, draw) {
    if (typeof document === 'undefined') return { repeat: { set() {} }, wrapS: 0, wrapT: 0 };
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }
  // 布料：近白織紋＋細直條，靠 material.color 染色
  const clothTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#f4f1ec'; g.fillRect(0, 0, w, h);
    const R = mulberry(4242);
    for (let y = 0; y < h; y += 2) { g.fillStyle = `rgba(60,50,60,${.04 + R() * .05})`; g.fillRect(0, y, w, 1); }
    for (let x = 0; x < w; x += 2) { g.fillStyle = `rgba(255,255,255,${.05 + R() * .06})`; g.fillRect(x, 0, 1, h); }
    for (let x = 0; x < w; x += 64) { g.fillStyle = 'rgba(70,60,80,.04)'; g.fillRect(x, 0, 1, h); }
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(40,34,44,${R() * .08})`; g.fillRect(R() * w, R() * h, 1.4, 1.4); }
  });
  clothTex.wrapS = clothTex.wrapT = THREE.RepeatWrapping; clothTex.repeat.set(1.6, 1.6);
  // 髮絲：縱向髮流，靠頂點色染色
  const hairTex = canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, w, h);
    const R = mulberry(777);
    for (let i = 0; i < 180; i++) {
      const x = R() * w, d = R();
      g.strokeStyle = d > .62 ? 'rgba(255,255,255,.35)' : `rgba(28,20,30,${.06 + R() * .14})`;
      g.lineWidth = .6 + R() * 1.6; g.beginPath(); g.moveTo(x, -6);
      g.bezierCurveTo(x + (R() - .5) * 9, 70, x + (R() - .5) * 9, 170, x + (R() - .5) * 6, 262); g.stroke();
    }
  });
  hairTex.wrapS = hairTex.wrapT = THREE.RepeatWrapping;

  /* ---------- 材質（快取） ---------- */
  const matCache = new Map();
  function mat(color, rough = .85, extra = {}) {
    const key = `${color}|${rough}|${extra.map ? 'm' : ''}|${extra.metalness || 0}|${extra.side || 0}`;
    if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, ...extra }));
    return matCache.get(key);
  }
  const clothMat = c => mat(c, .85, { map: clothTex, side: THREE.DoubleSide });
  const skinMat = c => mat(c, .72);
  const hairMat = new THREE.MeshPhysicalMaterial({
    vertexColors: true, roughness: .52, metalness: .08, side: THREE.DoubleSide,
    sheen: .45, sheenRoughness: .45, sheenColor: new THREE.Color(0xfff0e0), envMapIntensity: .55,
  });
  const brassMat = mat(0xc9a227, .28, { metalness: .9 });
  const whiteGloveMat = mat(0xf8f6f0, .6);

  /* ---------- 幾何工具 ---------- */
  function bufGeo(P, U, I, COL) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(U), 2));
    if (COL) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(COL), 3));
    g.setIndex(I); g.computeVertexNormals();
    return g;
  }
  // 環形放樣：rings=[{y,rx,rz,open?}]，a=0 為正面(+Z)；open=前開半角（馬甲/外套）
  // opts.deform(x,y,z,a,t)->[x,y,z]；opts.col(x,y,z,a,t)->Color（頂點色）
  function ringsGeo(rings, seg = 28, opts = {}) {
    const P = [], U = [], I = [], COL = opts.col ? [] : null;
    rings.forEach((r, j) => {
      const t = rings.length > 1 ? j / (rings.length - 1) : 0;
      const open = r.open || 0, a0 = open, a1 = TAU - open;
      for (let i = 0; i <= seg; i++) {
        const a = lerp(a0, a1, i / seg);
        let x = Math.sin(a) * r.rx, z = Math.cos(a) * r.rz, y = r.y;
        if (opts.deform) [x, y, z] = opts.deform(x, y, z, a, t);
        P.push(x, y, z); U.push(i / seg * 2, t);
        if (COL) { const c = opts.col(x, y, z, a, t); COL.push(c.r, c.g, c.b); }
        if (j && i < seg) { const b = (j - 1) * (seg + 1) + i; I.push(b, b + 1, b + seg + 1, b + 1, b + seg + 2, b + seg + 1); }
      }
    });
    return bufGeo(P, U, I, COL);
  }
  // 髮束/布條：沿 Catmull-Rom 曲線的尖尾片（三頂點截面：暗邊-亮脊-暗邊＋天使環高光）
  function lockGeo(pts, w0, cols, opts = {}) {
    const N = opts.seg || 10, P = [], U = [], I = [], COL = [];
    const cr = (p0, p1, p2, p3, t) => {
      const t2 = t * t, t3 = t2 * t;
      return [0, 1, 2].map(k => .5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3));
    };
    const curvePt = t => {
      const n = pts.length - 1, f = clamp(t, 0, .9999) * n, i = Math.floor(f);
      return cr(pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(n, i + 2)], f - i);
    };
    let nrm = (opts.nrm || [0, 0, 1]).slice();
    const norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
    for (let i = 0; i <= N; i++) {
      const t = i / N, p = curvePt(t), q = curvePt(Math.min(1, t + .02));
      const tan = norm([q[0] - p[0], q[1] - p[1], q[2] - p[2]]);
      const d = nrm[0] * tan[0] + nrm[1] * tan[1] + nrm[2] * tan[2];
      nrm = norm([nrm[0] - tan[0] * d, nrm[1] - tan[1] * d, nrm[2] - tan[2] * d]);
      const wid = norm([tan[1] * nrm[2] - tan[2] * nrm[1], tan[2] * nrm[0] - tan[0] * nrm[2], tan[0] * nrm[1] - tan[1] * nrm[0]]);
      const prof = opts.flat ? 1 - Math.pow(t, 2.4)
        : Math.min(1, .35 + t * 2.6) * (1 - Math.pow(clamp((t - .18) / .82, 0, 1), 1.7));
      const w = Math.max(.0006, w0 * prof), ridge = w * (opts.ridge ?? .42);
      const hi = Math.exp(-Math.pow((t - .65) / .17, 2));
      let base = cols[0].clone().lerp(cols[1], Math.pow(t, .8));
      if (cols[2]) base.lerp(cols[2], hi * (opts.hiAmt ?? .32));
      const edge = base.clone().multiplyScalar(.55), mid = base.clone().multiplyScalar(1.06);
      P.push(p[0] - wid[0] * w, p[1] - wid[1] * w, p[2] - wid[2] * w,
             p[0] + nrm[0] * ridge, p[1] + nrm[1] * ridge, p[2] + nrm[2] * ridge,
             p[0] + wid[0] * w, p[1] + wid[1] * w, p[2] + wid[2] * w);
      COL.push(edge.r, edge.g, edge.b, mid.r, mid.g, mid.b, edge.r, edge.g, edge.b);
      U.push(0, t, .5, t, 1, t);
      if (i) { const b = (i - 1) * 3; I.push(b, b + 3, b + 1, b + 1, b + 3, b + 4, b + 1, b + 4, b + 2, b + 2, b + 4, b + 5); }
    }
    return bufGeo(P, U, I, COL);
  }
  function mesh(geo, material, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); m.castShadow = true;
    return m;
  }
  const ball = (r, material, sx = 1, sy = 1, sz = 1, x = 0, y = 0, z = 0) => {
    const m = mesh(new THREE.SphereGeometry(r, 20, 15), material, x, y, z); m.scale.set(sx, sy, sz); return m;
  };
  // 兩點間的 tapered 肢段（圓柱，z 壓扁成橢圓截面）
  function limb(r0, r1, len, material, flat = .86) {
    const m = mesh(new THREE.CylinderGeometry(r1, r0, len, 14), material, 0, -len / 2, 0);
    m.scale.z = flat; return m;
  }

  /* ---------- 頭模雕塑（下顎收尖；參數比照三層人物） ---------- */
  const headDims = o => (o.female ? { rx: .082, ry: .114, rz: .090 } : { rx: .086, ry: .117, rz: .094 });
  function headPoint(u, o) {
    const d = headDims(o), F = o.female;
    let x = u[0] * d.rx, y = u[1] * d.ry, z = u[2] * d.rz;
    const t = clamp(-u[1], 0, 1), front = clamp(u[2] * 1.4 + .55, 0, 1);
    if (u[1] < 0) y *= .94;
    x *= 1 - (F ? .44 : .27) * Math.pow(sstep(.02, 1, t), 1.55) * (.45 + .55 * front); // 下顎→尖下巴
    x *= 1 + .075 * Math.exp(-Math.pow((u[1] + .14) / .26, 2)) * Math.abs(u[0]);        // 顴骨/臉頰
    if (u[1] < -.55) z -= (-u[1] - .55) * .02 * (u[2] > 0 ? .4 : 1);
    z += .006 * Math.exp(-Math.pow((u[1] - .62) / .3, 2)) * clamp(u[2], 0, 1);          // 額頭
    if (u[2] > .05) {
      const g = (cx, cy, sx, sy) => Math.exp(-(Math.pow((u[0] - cx) / sx, 2) + Math.pow((u[1] - cy) / sy, 2)));
      z += (F ? .0135 : .0165) * g(0, -.30, .15, .19);  // 鼻尖
      z += .0075 * g(0, -.02, .09, .30);                // 鼻樑
      z += .0048 * g(0, -.585, .20, .10);               // 嘴唇
      z += .005 * g(0, -.86, .22, .14);                 // 下巴尖
      z += (F ? .0018 : .0042) * g(0, .20, .62, .13);   // 眉骨
      z -= .0032 * (g(.42, .03, .24, .20) + g(-.42, .03, .24, .20)); // 眼窩
      z -= .0026 * g(0, -.44, .16, .07);                // 人中
    }
    return [x, y, z];
  }
  const onHead = (a, yu, o, off = 0) => {
    const r = Math.sqrt(Math.max(0, 1 - yu * yu));
    const u = [Math.sin(a) * r, yu, Math.cos(a) * r], p = headPoint(u, o);
    return [p[0] + u[0] * off, p[1] + u[1] * off, p[2] + u[2] * off];
  };
  function headGeo(o) {
    const NA = 36, NY = 26, P = [], U = [], I = [];
    for (let j = 0; j <= NY; j++) {
      const phi = j / NY * Math.PI, yu = Math.cos(phi), r = Math.sin(phi);
      for (let i = 0; i <= NA; i++) {
        const a = -Math.PI + i / NA * TAU;
        const p = headPoint([Math.sin(a) * r, yu, Math.cos(a) * r], o);
        P.push(...p); U.push(i / NA, 1 - j / NY);
        if (j && i < NA) { const b = (j - 1) * (NA + 1) + i; I.push(b, b + 1, b + NA + 1, b + 1, b + NA + 2, b + NA + 1); }
      }
    }
    return bufGeo(P, U, I);
  }

  /* ---------- 程序化臉部紋理（貼合頭模曲面的臉部貼片） ---------- */
  const FACE_A = 1.04, FACE_Y0 = .74, FACE_Y1 = -.96;
  function faceTexture(o) {
    const F = o.female, W = 400, H = Math.round(W * 1.26);
    const X = a => (a / FACE_A * .5 + .5) * W, Y = yu => (FACE_Y0 - yu) / (FACE_Y0 - FACE_Y1) * H;
    const PX = W / (FACE_A * 2), PY = H / (FACE_Y0 - FACE_Y1);
    const iris = CC(o.eyes), hairC = CC(o.hair);
    const browC = cShade(hairC, -.06, .02), lashC = cMix(cShade(hairC, -.16), 0x1c1016, .55);
    const mood = o.mood;
    return canvasTex(W, H, g => {
      g.clearRect(0, 0, W, H); g.lineCap = 'round'; g.lineJoin = 'round';
      const soft = (x, y, rx, ry, col) => {
        g.save(); g.translate(x, y); g.scale(rx, ry);
        const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
        gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore();
      };
      const cubic = (p0, p1, p2, p3, t) => {
        const u = 1 - t;
        return [u ** 3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t ** 3 * p3[0],
                u ** 3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t ** 3 * p3[1]];
      };
      // 膚色層次
      for (const s of [-1, 1]) {
        soft(X(s * .86), Y(.34), PX * .30, PY * .34, 'rgba(232,178,154,.20)');
        soft(X(s * .44), Y(.16), PX * .26, PY * .13, 'rgba(232,178,154,.16)');
        soft(X(s * .62), Y(-.34), PX * .20, PY * .26, 'rgba(232,178,154,.13)');
        soft(X(s * .30), Y(-.78), PX * .20, PY * .12, 'rgba(232,178,154,.15)');
      }
      soft(X(0), Y(.52), PX * .34, PY * .22, 'rgba(255,240,226,.34)');
      soft(X(0), Y(-.72), PX * .13, PY * .07, 'rgba(186,116,94,.20)');
      soft(X(0), Y(-.88), PX * .12, PY * .08, 'rgba(255,238,224,.26)');
      // 腮紅
      for (const s of [-1, 1]) {
        const a = F ? .32 : .10;
        soft(X(s * .54), Y(-.31), PX * .32, PY * .11, `rgba(244,128,138,${a})`);
        soft(X(s * .46), Y(-.26), PX * .16, PY * .08, `rgba(250,150,152,${a * .8})`);
        if (F) {
          g.strokeStyle = 'rgba(232,110,124,.30)'; g.lineWidth = W * .006;
          for (let i = 0; i < 4; i++) {
            const bx = X(s * (.40 + i * .075)), by = Y(-.335 + i * .012);
            g.beginPath(); g.moveTo(bx - PX * .035, by + PY * .02); g.lineTo(bx + PX * .035, by - PY * .025); g.stroke();
          }
        }
      }
      // 眼睛（垂頭者眼瞼半垂、虹膜下移）
      const eyeA = F ? .44 : .42, eyeY = -.10;
      const eW = (F ? .272 : .232) * PX, eH = (F ? .165 : .135) * PY * (mood === 'lose' ? .62 : 1);
      for (const s of [-1, 1]) {
        const cx = X(s * eyeA), cy = Y(eyeY);
        const inner = [cx - s * eW, cy + eH * .14], outer = [cx + s * eW * 1.02, cy - eH * .16];
        const u1 = [cx - s * eW * .42, cy - eH * 1.32], u2 = [cx + s * eW * .48, cy - eH * 1.30];
        const l1 = [cx + s * eW * .4, cy + eH * .92], l2 = [cx - s * eW * .45, cy + eH * .86];
        const eyePath = () => { g.beginPath(); g.moveTo(...inner); g.bezierCurveTo(...u1, ...u2, ...outer); g.bezierCurveTo(...l1, ...l2, ...inner); g.closePath(); };
        eyePath();
        const sg = g.createLinearGradient(0, cy - eH, 0, cy + eH);
        sg.addColorStop(0, '#c9a8a4'); sg.addColorStop(.32, '#f3e6e2'); sg.addColorStop(.72, '#fffaf6'); sg.addColorStop(1, '#e8c9c2');
        g.fillStyle = sg; g.fill();
        g.save(); eyePath(); g.clip();
        const ix = cx + s * eW * .03, iy = cy + eH * (mood === 'lose' ? .42 : .02), irx = eW * .60, iry = eH * 1.06;
        const ig = g.createLinearGradient(0, iy - iry, 0, iy + iry);
        ig.addColorStop(0, css(cMix(iris, 0x0d0a18, .78)));
        ig.addColorStop(.34, css(cShade(iris, -.05, .06)));
        ig.addColorStop(.68, css(cShade(iris, .10, .10)));
        ig.addColorStop(1, css(cMix(cShade(iris, .24, .08), 0xfff2d8, .28)));
        g.fillStyle = ig; g.beginPath(); g.ellipse(ix, iy, irx, iry, 0, 0, 7); g.fill();
        const R = mulberry(7000 + (s > 0 ? 13 : 7));
        for (let i = 0; i < 72; i++) { // 虹膜纖維
          const a = R() * TAU, r0 = .30 + R() * .14, r1 = .78 + R() * .20;
          g.strokeStyle = R() > .42 ? css(cMix(cShade(iris, .30, .05), 0xffffff, .35), .5 + R() * .4)
                                    : css(cMix(iris, 0x100a1c, .7), .45 + R() * .4);
          g.lineWidth = W * (.0022 + R() * .0035); g.beginPath();
          g.moveTo(ix + Math.cos(a) * irx * r0, iy + Math.sin(a) * iry * r0);
          g.quadraticCurveTo(ix + Math.cos(a + .14) * irx * (r0 + r1) / 2, iy + Math.sin(a + .14) * iry * (r0 + r1) / 2,
                             ix + Math.cos(a + .05) * irx * r1, iy + Math.sin(a + .05) * iry * r1);
          g.stroke();
        }
        g.strokeStyle = css(cMix(cShade(iris, .26, .1), 0xffe9c4, .45), .85); g.lineWidth = W * .008;
        g.beginPath(); g.ellipse(ix, iy, irx * .46, iry * .46, 0, 0, 7); g.stroke();
        soft(ix, iy + iry * .72, irx * .72, iry * .34, 'rgba(190,240,255,.74)'); // 下方反光月牙
        const pg = g.createRadialGradient(ix, iy, 1, ix, iy, irx * .42);
        pg.addColorStop(0, '#070510'); pg.addColorStop(.72, '#120c20'); pg.addColorStop(1, 'rgba(18,12,32,0)');
        g.fillStyle = pg; g.beginPath(); g.ellipse(ix, iy, irx * .42, iry * .44, 0, 0, 7); g.fill();
        g.strokeStyle = css(cMix(iris, 0x0c0816, .82), .95); g.lineWidth = W * .013;
        g.beginPath(); g.ellipse(ix, iy, irx * .97, iry * .97, 0, 0, 7); g.stroke();
        const sh = g.createLinearGradient(0, cy - eH * 1.1, 0, cy + eH * .25);
        sh.addColorStop(0, 'rgba(24,10,22,.55)'); sh.addColorStop(1, 'rgba(24,10,22,0)');
        g.fillStyle = sh; g.fillRect(cx - eW * 1.2, cy - eH * 1.2, eW * 2.4, eH * 1.5);
        // 雙高光：主光點（左上）＋副光點（右下）
        g.fillStyle = 'rgba(255,255,255,.98)';
        g.beginPath(); g.ellipse(ix - irx * .32, iy - iry * .38, irx * .16, iry * .14, -.4, 0, 7); g.fill();
        g.fillStyle = 'rgba(255,255,255,.9)';
        g.beginPath(); g.arc(ix + irx * .36, iy + iry * .42, irx * .07, 0, 7); g.fill();
        g.beginPath(); g.arc(ix + irx * .52, iy - iry * .12, irx * .07, 0, 7); g.fill();
        soft(ix - irx * .34, iy - iry * .40, irx * .5, iry * .36, 'rgba(255,255,255,.35)');
        g.restore();
        soft(inner[0] + s * eW * .05, inner[1], eW * .13, eH * .16, 'rgba(232,140,150,.65)'); // 淚阜
        // 上睫毛＋眼尾翼
        const N = 22, top = [], bot = [];
        for (let i = 0; i <= N; i++) {
          const t = i / N, p = cubic(inner, u1, u2, outer, t);
          const th = eH * (F ? .20 : .15) * Math.pow(Math.sin(Math.PI * clamp(t * .92 + .06, 0, 1)), .75) + eH * .035;
          top.push([p[0], p[1] - th]); bot.push([p[0], p[1] + th * .32]);
        }
        g.fillStyle = css(lashC); g.beginPath();
        g.moveTo(inner[0] - s * eW * .04, inner[1] + eH * .05);
        top.forEach(p => g.lineTo(p[0], p[1]));
        g.lineTo(outer[0] + s * eW * (F ? .30 : .16), outer[1] - eH * (F ? .34 : .18));
        g.lineTo(outer[0] + s * eW * .06, outer[1] + eH * .10);
        bot.reverse().forEach(p => g.lineTo(p[0], p[1]));
        g.closePath(); g.fill();
        if (F) {
          g.strokeStyle = css(lashC);
          [[.78, .30], [.88, .38], [.62, .20]].forEach(([t, l]) => {
            const p = cubic(inner, u1, u2, outer, t);
            g.lineWidth = eH * .075; g.beginPath(); g.moveTo(p[0], p[1] - eH * .06);
            g.quadraticCurveTo(p[0] + s * eW * .10, p[1] - eH * l * .8, p[0] + s * eW * .20, p[1] - eH * l); g.stroke();
          });
        }
        g.strokeStyle = css(cMix(lashC, 0x7a4a44, .35), .82); g.lineWidth = eH * .065;
        g.beginPath();
        for (let i = 0; i <= 18; i++) {
          const t = .08 + i / 18 * .86, p = cubic(outer, l1, l2, inner, t);
          i ? g.lineTo(p[0], p[1] + eH * .03) : g.moveTo(p[0], p[1] + eH * .03);
        }
        g.stroke();
        // 雙眼皮褶線
        g.strokeStyle = `rgba(172,106,92,${F ? .62 : .45})`; g.lineWidth = W * .0055;
        g.beginPath();
        for (let i = 0; i <= 18; i++) {
          const t = .06 + i / 18 * .88, p = cubic(inner, u1, u2, outer, t);
          const y = p[1] - eH * (.30 + Math.sin(t * Math.PI) * .14);
          i ? g.lineTo(p[0], y) : g.moveTo(p[0], y);
        }
        g.stroke();
        // 眉毛（守衛壓眉、沉思單眉上挑、垂頭八字眉）
        let by = Y(F ? .295 : .265);
        if (mood === 'think' && s > 0) by -= PY * .05;
        const bw = eW * 1.14, tilt = mood === 'guard' ? PY * .05 : mood === 'lose' ? -PY * .045 : 0;
        const bIn = [cx - s * bw * .92, by + PY * .028 + tilt], bOut = [cx + s * bw * 1.06, by + PY * .045 - tilt * .4];
        const bC1 = [cx - s * bw * .3, by - PY * (F ? .052 : .038)], bC2 = [cx + s * bw * .5, by - PY * (F ? .058 : .042)];
        const bt = [], bb = [];
        for (let i = 0; i <= 20; i++) {
          const t = i / 20, p = cubic(bIn, bC1, bC2, bOut, t);
          const th = PY * (F ? .020 : .030) * Math.sin(Math.PI * clamp(t * .9 + .08, 0, 1)) + .8;
          bt.push([p[0], p[1] - th]); bb.push([p[0], p[1] + th * .8]);
        }
        g.fillStyle = css(browC, F ? .88 : .95); g.beginPath();
        bt.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]));
        bb.reverse().forEach(p => g.lineTo(p[0], p[1])); g.closePath(); g.fill();
        g.strokeStyle = css(cShade(browC, -.07), .55); g.lineWidth = W * .0032;
        for (let i = 0; i < 15; i++) {
          const t = .06 + i / 15 * .88, p = cubic(bIn, bC1, bC2, bOut, t);
          g.beginPath(); g.moveTo(p[0], p[1] + PY * .012); g.lineTo(p[0] + s * PX * .035, p[1] - PY * .016); g.stroke();
        }
      }
      // 鼻：樑高光＋側影＋鼻頭＋鼻翼
      g.strokeStyle = 'rgba(255,242,230,.40)'; g.lineWidth = PX * .038;
      g.beginPath(); g.moveTo(X(-.012), Y(.05)); g.lineTo(X(-.008), Y(-.22)); g.stroke();
      soft(X(.075), Y(-.16), PX * .055, PY * .20, 'rgba(198,128,102,.34)');
      soft(X(-.085), Y(-.20), PX * .04, PY * .15, 'rgba(198,128,102,.18)');
      soft(X(0), Y(-.335), PX * .075, PY * .045, 'rgba(206,130,104,.42)');
      soft(X(-.02), Y(-.285), PX * .05, PY * .035, 'rgba(255,244,232,.7)');
      g.strokeStyle = `rgba(168,98,80,${F ? .55 : .78})`; g.lineWidth = W * .005;
      for (const s of [-1, 1]) {
        g.beginPath(); g.moveTo(X(s * .045), Y(-.355));
        g.quadraticCurveTo(X(s * .105), Y(-.365), X(s * .115), Y(-.315)); g.stroke();
      }
      // 嘴唇（贏家大笑、垂頭下撇）
      const mx = X(0), my = Y(-.545), mw = PX * (F ? .152 : .138), mh = PY * (F ? .046 : .034);
      const smile = mood === 'win' ? 1 : mood === 'lose' ? -.7 : mood === 'dealer' || mood === 'clerk' ? .6 : .25;
      const lipC = F ? CC(0xcf7079) : CC(0xb07a70);
      const cY = my - mh * .35 * smile;
      const lg = g.createLinearGradient(0, my - mh, 0, my + mh * 1.5);
      lg.addColorStop(0, css(cShade(lipC, -.04))); lg.addColorStop(.55, css(cShade(lipC, .07)));
      lg.addColorStop(1, css(cMix(lipC, 0xf6cdb2, .45)));
      g.fillStyle = lg; g.beginPath();
      g.moveTo(mx - mw, cY);
      g.quadraticCurveTo(mx - mw * .4, my + mh * 1.5, mx, my + mh * 1.55);
      g.quadraticCurveTo(mx + mw * .4, my + mh * 1.5, mx + mw, cY);
      g.quadraticCurveTo(mx, my + mh * .32, mx - mw, cY); g.fill();
      g.fillStyle = css(cShade(lipC, -.055, .03)); g.beginPath();
      g.moveTo(mx - mw, cY);
      g.quadraticCurveTo(mx - mw * .55, my - mh * 1.05, mx - mw * .20, my - mh * .92);
      g.quadraticCurveTo(mx - mw * .06, my - mh * .62, mx, my - mh * .66);
      g.quadraticCurveTo(mx + mw * .06, my - mh * .62, mx + mw * .20, my - mh * .92);
      g.quadraticCurveTo(mx + mw * .55, my - mh * 1.05, mx + mw, cY);
      g.quadraticCurveTo(mx, my + mh * .30, mx - mw, cY); g.fill();
      g.strokeStyle = css(cMix(lipC, 0x4a1c26, .62), .92); g.lineWidth = W * .006;
      g.beginPath(); g.moveTo(mx - mw * 1.02, cY - mh * .08 * smile);
      g.quadraticCurveTo(mx, my + mh * .34, mx + mw * 1.02, cY - mh * .08 * smile); g.stroke();
      soft(mx, my + mh * .95, mw * .42, mh * .4, 'rgba(255,226,220,.75)');
      g.fillStyle = 'rgba(255,255,255,.85)';
      g.beginPath(); g.ellipse(mx - mw * .16, my + mh * .88, mw * .15, mh * .17, -.25, 0, 7); g.fill();
    });
  }
  function facePatchGeo(o) {
    const NA = 30, NY = 24, P = [], U = [], I = [];
    for (let j = 0; j <= NY; j++) {
      const yu = lerp(FACE_Y0, FACE_Y1, j / NY);
      for (let i = 0; i <= NA; i++) {
        const a = lerp(-FACE_A, FACE_A, i / NA);
        P.push(...onHead(a, yu, o, .0045)); U.push(i / NA, 1 - j / NY);
        if (j && i < NA) { const b = (j - 1) * (NA + 1) + i; I.push(b, b + 1, b + NA + 1, b + 1, b + NA + 2, b + NA + 1); }
      }
    }
    return bufGeo(P, U, I);
  }

  /* ---------- 四層髮型 ---------- */
  function buildHair(o) {
    const g = new THREE.Group(); g.name = 'hair-' + o.hairStyle;
    const base = CC(o.hair), cols = [cShade(base, -.05), cShade(base, .05), cMix(base, 0xffffff, .55)];
    const lock = (pts, w, opts) => { const m = mesh(lockGeo(pts, w, cols, opts), hairMat); g.add(m); return m; };
    const style = o.hairStyle, F = o.female;
    // 第1層：髮蓋（貼合頭模，髮際線前高、側中、後低；長髮後腦更低）
    {
      const NA = 40, NY = 14, P = [], U = [], I = [], COL = [];
      const backLow = style === 'long' ? -.62 : style === 'braids' ? -.30 : -.38;
      for (let j = 0; j <= NY; j++) {
        for (let i = 0; i <= NA; i++) {
          const a = -Math.PI + i / NA * TAU;
          const frontness = Math.cos(a); // 1=正前 -1=正後
          const hairline = frontness > 0 ? lerp(.02, F ? .40 : .48, Math.pow(frontness, 1.4))
                                         : lerp(.02, backLow, Math.pow(-frontness, 1.2));
          const yu = lerp(.995, hairline, Math.pow(j / NY, .9));
          const p = onHead(a, yu, o, .0075 + .004 * Math.sin(j / NY * Math.PI));
          P.push(...p); U.push(i / NA * 3, j / NY);
          const c = cols[0].clone().lerp(cols[1], j / NY * .7)
            .lerp(cols[2], Math.exp(-Math.pow((j / NY - .45) / .18, 2)) * .22);
          COL.push(c.r, c.g, c.b);
          if (j && i < NA) { const b = (j - 1) * (NA + 1) + i; I.push(b, b + 1, b + NA + 1, b + 1, b + NA + 2, b + NA + 1); }
        }
      }
      g.add(mesh(bufGeo(P, U, I, COL), hairMat));
    }
    // 第2層：瀏海片（髮髻改側分梳攏，餘為分束瀏海）
    if (style === 'bun') {
      for (let i = 0; i < 5; i++) {
        const a = -.85 + i * .42, root = onHead(a, .62, o, .012);
        const tip = onHead(a + .55, .34, o, .014);
        lock([root, onHead(a + .3, .55, o, .016), tip], .030, { nrm: [Math.sin(a), .3, Math.cos(a)] });
      }
    } else {
      const n = F ? 7 : 6;
      for (let i = 0; i < n; i++) {
        const a = lerp(-.78, .78, i / (n - 1)) + (F ? 0 : .06);
        const len = (F ? .30 : .24) * (1 - Math.abs(a) * .35) * (i % 2 ? .88 : 1);
        const root = onHead(a * .82, .66, o, .010);
        const mid = onHead(a, .52, o, .015);
        const tip = onHead(a * 1.04, .52 - len, o, .013);
        lock([root, mid, [tip[0] + Math.sin(a) * .008, tip[1], tip[2] + .004]], .026, { nrm: [Math.sin(a), .25, Math.cos(a)] });
      }
    }
    // 第3層：鬢角（耳前垂束；長髮/雙辮加長）
    for (const s of [-1, 1]) {
      const a = s * 1.32, drop = style === 'long' ? .95 : style === 'braids' ? .55 : F ? .62 : .48;
      const root = onHead(a, .30, o, .010), mid = onHead(a, -.05, o, .013);
      const tip = [mid[0] + s * .006, mid[1] - drop * .16, mid[2] + .010];
      lock([root, mid, tip], .020, { nrm: [s, 0, .35] });
      if (style === 'long') { // 胸前側髮
        const r2 = onHead(s * 1.05, .05, o, .012);
        lock([r2, [r2[0] + s * .02, r2[1] - .22, r2[2] + .035], [r2[0] + s * .015, r2[1] - .44, r2[2] + .045]], .030, { nrm: [s * .4, 0, 1] });
      }
    }
    // 第4層：外翹束（髮蓋下緣向外翻翹的髮尾）
    {
      const n = style === 'short' ? 9 : 7;
      for (let i = 0; i < n; i++) {
        const a = lerp(-2.5, 2.5, i / (n - 1));
        if (Math.abs(a) < .95) continue; // 正面留給瀏海
        const yu = Math.cos(a) > 0 ? .02 : (style === 'long' ? -.55 : -.32);
        const root = onHead(a, yu + .22, o, .011), edge = onHead(a, yu, o, .013);
        const out = [edge[0] + Math.sin(a) * .045, edge[1] + .028, edge[2] + Math.cos(a) * .045];
        lock([root, edge, out], .022, { nrm: [Math.sin(a), .2, Math.cos(a)] });
      }
    }
    // 造型本體
    if (style === 'long') { // 背後長髮簾（寬髮束垂至腰背）
      for (let i = 0; i < 7; i++) {
        const a = Math.PI + lerp(-.85, .85, i / 6);
        const root = onHead(a, .45, o, .012), mid = onHead(a, -.35, o, .020);
        const sway = Math.sin(i * 2.1) * .02;
        lock([root, mid,
              [mid[0] * 1.25 + sway, mid[1] - .34, mid[2] - .045],
              [mid[0] * 1.3 + sway * 1.6, mid[1] - .58 - (i % 2) * .05, mid[2] - .03]],
             .038, { nrm: [Math.sin(a), 0, Math.cos(a)], seg: 14 });
      }
    } else if (style === 'bun') { // 髮髻＋纏繞＋髮簪
      const bunC = onHead(0, .92, o, .01); bunC[2] -= .075; bunC[1] += .035;
      const bun = ball(.052, hairMat, 1.05, .88, 1.05, ...bunC);
      // 球體無頂點色時 hairMat 會讀不到 color 屬性，補上
      const cnt = bun.geometry.attributes.position.count, col = new Float32Array(cnt * 3);
      for (let i = 0; i < cnt; i++) { col[i * 3] = cols[1].r; col[i * 3 + 1] = cols[1].g; col[i * 3 + 2] = cols[1].b; }
      bun.geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.add(bun);
      const wrap = mesh(new THREE.TorusGeometry(.045, .013, 8, 20), mat(0xc9a227, .35, { metalness: .85 }), bunC[0], bunC[1] - .018, bunC[2] + .012);
      wrap.rotation.x = 1.15; g.add(wrap);
      const pin = mesh(new THREE.CylinderGeometry(.0035, .0015, .17, 6), brassMat, bunC[0] + .01, bunC[1] + .012, bunC[2]);
      pin.rotation.z = 1.25; pin.rotation.y = .3; g.add(pin);
      g.add(ball(.011, mat(0xd43d5a, .25), 1, 1, 1, bunC[0] + .082, bunC[1] + .045, bunC[2] - .012));
    } else if (style === 'braids') { // 雙辮：交錯髮節＋尾端緞帶
      for (const s of [-1, 1]) {
        const root = onHead(s * 1.45, .18, o, .012);
        let prev = root;
        for (let k = 0; k < 7; k++) {
          const t = k / 6;
          const p = [root[0] + s * (.015 + Math.sin(t * 9) * .008), root[1] - .055 - k * .052, root[2] + .035 + t * .05];
          const segm = ball(.030 - t * .009, hairMat, 1, 1.25, .9, ...p);
          const cnt = segm.geometry.attributes.position.count, col = new Float32Array(cnt * 3);
          const c = cols[k % 2];
          for (let i = 0; i < cnt; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
          segm.geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
          segm.rotation.z = s * (k % 2 ? .5 : -.5); segm.rotation.x = .25;
          g.add(segm); prev = p;
        }
        const bowM = mat(0xd43d5a, .6);
        for (const bs of [-1, 1]) {
          const wing = mesh(new THREE.ConeGeometry(.020, .045, 8), bowM, prev[0] + bs * .024, prev[1] - .045, prev[2] + .01);
          wing.scale.z = .45; wing.rotation.z = bs * 1.9; g.add(wing);
        }
        g.add(ball(.010, bowM, 1, 1, 1, prev[0], prev[1] - .045, prev[2] + .012));
      }
    }
    return g;
  }

  /* ---------- 手（掌＋四指＋拇指；荷官白手套） ---------- */
  function buildHand(o, s, gloved) {
    const hand = new THREE.Group(); hand.name = gloved ? 'glove' : 'hand';
    const m = gloved ? whiteGloveMat : skinMat(o.skin);
    const palm = ball(.034, m, .92, 1.25, .48, 0, -.038, 0); hand.add(palm);
    const fingerLens = [.052, .060, .056, .044];
    for (let i = 0; i < 4; i++) {
      const fx = (i - 1.5) * .0155;
      const f = new THREE.Group(); f.position.set(fx, -.072, .002);
      const seg1 = limb(.0072, .0062, fingerLens[i] * .58, m, .9); f.add(seg1);
      const joint = new THREE.Group(); joint.position.y = -fingerLens[i] * .58; joint.rotation.x = -.38;
      joint.add(limb(.0062, .0042, fingerLens[i] * .46, m, .9));
      f.add(joint); f.rotation.x = -.14; f.rotation.z = (i - 1.5) * .05;
      hand.add(f);
    }
    const thumb = new THREE.Group(); thumb.position.set(-s * .028, -.030, .010);
    thumb.rotation.z = s * .75; thumb.rotation.x = -.3;
    thumb.add(limb(.008, .0055, .046, m, .9)); hand.add(thumb);
    if (gloved) { // 手套袖口
      const cuff = mesh(new THREE.CylinderGeometry(.040, .046, .035, 14), whiteGloveMat, 0, .012, 0);
      cuff.scale.z = .86; hand.add(cuff);
    }
    return hand;
  }

  /* ---------- 單人組裝（身高 1.72m、頭長 0.229m = 7.5 頭身） ---------- */
  function buildPerson(p, idx) {
    const g = new THREE.Group(); g.position.set(p.x, 0, p.z); g.rotation.y = p.ry; g.name = p.name;
    const F = p.female, dealer = p.mood === 'dealer';
    const cloth = clothMat(p.cloth), clothDark = clothMat(cShade(p.cloth, -.09).getHex());
    const shirt = clothMat(dealer || p.mood === 'clerk' || p.mood === 'guard' ? 0xf7f1e2 : cMix(p.cloth, 0xffffff, .55).getHex());
    const pants = clothMat(F ? cShade(p.cloth, -.16).getHex() : 0x2f3542);
    const shoeM = mat(0x2a1d16, .42);

    /* 腿與鞋（裙：裙襬褶＋裸腿；褲：褲管） */
    const legs = [];
    for (const s of [-1, 1]) {
      const leg = new THREE.Group(); leg.position.set(s * .082, .94, 0); leg.name = 'leg';
      if (F) {
        leg.add(limb(.058, .040, .40, skinMat(p.skin)));                    // 大腿（裙內）
        const shin = new THREE.Group(); shin.position.y = -.40;
        shin.add(limb(.040, .026, .42, skinMat(p.skin))); leg.add(shin);
      } else {
        leg.add(limb(.078, .058, .46, pants));                              // 褲管上段
        const shin = new THREE.Group(); shin.position.y = -.46;
        shin.add(limb(.058, .044, .42, pants));
        const cuff = mesh(new THREE.CylinderGeometry(.047, .049, .035, 14), clothDark, 0, -.40, 0);
        cuff.scale.z = .86; shin.add(cuff); leg.add(shin);
      }
      const shoe = ball(.052, shoeM, .95, .52, 2.15, 0, -.905, .038); leg.add(shoe);
      if (F) leg.add(mesh(new THREE.CylinderGeometry(.016, .020, .045, 8), shoeM, 0, -.918, -.045)); // 鞋跟
      g.add(leg); legs.push(leg);
    }
    if (F) { // 裙（褶襇放樣）
      const skirt = mesh(ringsGeo([
        { y: 1.045, rx: .148, rz: .104 }, { y: .94, rx: .175, rz: .128 },
        { y: .78, rx: .222, rz: .168 }, { y: .615, rx: .268, rz: .205 },
      ], 44, { deform: (x, y, z, a, t) => { const pleat = 1 + Math.sin(a * 14) * .045 * t; return [x * pleat, y + Math.abs(Math.sin(a * 14)) * .008 * t, z * pleat]; } }), cloth);
      g.add(skirt);
      const hem = mesh(ringsGeo([{ y: .635, rx: .262, rz: .200 }, { y: .605, rx: .272, rz: .208 }], 44,
        { deform: (x, y, z, a) => { const pleat = 1 + Math.sin(a * 14) * .045; return [x * pleat, y, z * pleat]; } }), clothDark);
      g.add(hem);
    } else { // 臀部褲身
      g.add(mesh(ringsGeo([
        { y: .84, rx: .150, rz: .105 }, { y: .95, rx: .162, rz: .112 }, { y: 1.045, rx: .150, rz: .104 },
      ], 28), pants));
    }

    /* 軀幹分層：襯衫 → 馬甲（前開 V）→ 外套（前開＋翻領＋後燕尾） */
    const chestRx = F ? .152 : .166, chestRz = F ? .102 : .108;
    g.add(mesh(ringsGeo([ // 襯衫
      { y: .96, rx: .140, rz: .096 }, { y: 1.06, rx: .132, rz: .090 },
      { y: 1.22, rx: chestRx, rz: chestRz }, { y: 1.36, rx: .162, rz: .098 },
      { y: 1.44, rx: .128, rz: .082 }, { y: 1.475, rx: .062, rz: .058 },
    ], 30), shirt));
    g.add(mesh(ringsGeo([ // 馬甲
      { y: .985, rx: .152, rz: .106, open: .16 }, { y: 1.10, rx: .146, rz: .102, open: .24 },
      { y: 1.24, rx: chestRx + .013, rz: chestRz + .012, open: .40 },
      { y: 1.38, rx: .172, rz: .106, open: .58 }, { y: 1.44, rx: .140, rz: .090, open: .72 },
    ], 30), cloth));
    g.add(mesh(ringsGeo([ // 外套
      { y: .925, rx: .172, rz: .122, open: .52 }, { y: 1.06, rx: .160, rz: .112, open: .60 },
      { y: 1.24, rx: chestRx + .028, rz: chestRz + .024, open: .72 },
      { y: 1.38, rx: .186, rz: .118, open: .86 }, { y: 1.455, rx: .150, rz: .098, open: 1.0 },
    ], 32), clothDark));
    // 翻領（兩片布條沿前開邊緣）＋口袋巾＋燕尾
    const lapelCols = [cShade(p.cloth, -.02), cShade(p.cloth, .06), null];
    for (const s of [-1, 1]) {
      const lapel = mesh(lockGeo([
        [s * .052, 1.465, .072], [s * .105, 1.36, .098], [s * .128, 1.22, .092], [s * .118, 1.08, .088],
      ], .034, lapelCols, { flat: true, ridge: .18, nrm: [s * .5, 0, 1] }),
        new THREE.MeshStandardMaterial({ vertexColors: true, map: clothTex, roughness: .85, side: THREE.DoubleSide }));
      g.add(lapel);
      const tail = mesh(lockGeo([
        [s * .055, 1.00, -.105], [s * .072, .88, -.12], [s * .068, .78, -.11],
      ], .052, lapelCols, { flat: true, ridge: .1, nrm: [0, 0, -1] }), lapel.material);
      g.add(tail);
    }
    const pocket = mesh(new THREE.ConeGeometry(.020, .045, 4), mat(0xffffff, .8), -.118, 1.315, .082);
    pocket.scale.z = .35; pocket.rotation.z = .25; g.add(pocket);
    // 馬甲鈕扣（沿 V 邊）＋外套鈕扣
    for (let i = 0; i < 4; i++) {
      const y = 1.04 + i * .085, a = .20 + i * .11;
      g.add(ball(.0095, brassMat, 1, 1, .55, Math.sin(a) * .152, y, Math.cos(a) * .108));
    }
    g.add(ball(.011, brassMat, 1, 1, .55, Math.sin(.60) * .164, 1.07, Math.cos(.60) * .114));
    // 腰帶＋帶扣
    g.add(mesh(ringsGeo([{ y: 1.005, rx: .156, rz: .110 }, { y: 1.052, rx: .154, rz: .108 }], 30), mat(0x241812, .5)));
    const buckle = mesh(new THREE.BoxGeometry(.045, .032, .010), brassMat, 0, 1.028, .112); g.add(buckle);
    // 襯衫領＋領結
    const collar = mesh(new THREE.TorusGeometry(.058, .017, 8, 20), shirt, 0, 1.472, .004);
    collar.rotation.x = Math.PI / 2 - .18; collar.scale.set(1, 1.12, 1); g.add(collar);
    const bowM = clothMat(dealer ? 0x8b1e2d : cShade(p.cloth, -.14).getHex());
    for (const s of [-1, 1]) {
      const wing = mesh(new THREE.ConeGeometry(.024, .052, 10), bowM, s * .030, 1.462, .068);
      wing.scale.set(1, 1, .42); wing.rotation.z = s * (Math.PI / 2 + .18); g.add(wing);
    }
    g.add(ball(.013, bowM, 1, .9, .7, 0, 1.462, .072));
    if (dealer) g.add(mesh(new THREE.BoxGeometry(.052, .020, .006), brassMat, .098, 1.345, .096)); // 名牌

    /* 脖子與頭（頭組原點=頭中心，mood 動畫轉頭組） */
    const neck = mesh(new THREE.CylinderGeometry(.040, .048, .11, 14), skinMat(p.skin), 0, 1.478, .002);
    neck.scale.z = .9; g.add(neck);
    const head = new THREE.Group(); head.name = 'head'; head.position.y = 1.602;
    head.add(mesh(headGeo(p), new THREE.MeshPhysicalMaterial({
      color: p.skin, roughness: .72, metalness: 0,
      sheen: .22, sheenRoughness: .6, sheenColor: new THREE.Color(0xffdcc6), envMapIntensity: .45,
    })));
    const faceTex = faceTexture(p);
    if (faceTex && THREE.LinearFilter) { faceTex.generateMipmaps = false; faceTex.minFilter = THREE.LinearFilter; }
    const face = mesh(facePatchGeo(p), new THREE.MeshStandardMaterial({
      map: faceTex, transparent: true, alphaTest: .06, depthWrite: false, side: THREE.DoubleSide, roughness: .72, metalness: 0,
      polygonOffset: true, polygonOffsetFactor: -4,
    }));
    face.renderOrder = 3;
    face.castShadow = false; head.add(face);
    for (const s of [-1, 1]) head.add(ball(.020, skinMat(p.skin), .45, .85, .62, s * (headDims(p).rx - .002), -.012, -.004)); // 耳
    head.add(buildHair(p));
    g.add(head);

    /* 兩段手臂：肩→上臂（外套袖）→肘→前臂（袖＋襯衫袖口）→手 */
    const arms = [], elbows = [];
    for (const s of [-1, 1]) {
      const shoulder = new THREE.Group(); shoulder.position.set(s * .188, 1.405, 0); shoulder.name = 'arm';
      shoulder.add(ball(.054, clothDark, 1, 1.1, 1, s * .006, .01, 0)); // 肩墊/袖山
      shoulder.add(limb(.044, .036, .29, clothDark));
      const elbow = new THREE.Group(); elbow.position.y = -.29; elbow.name = 'elbow';
      elbow.add(ball(.041, clothDark, 1, 1, .9));
      elbow.add(limb(.035, .028, .25, clothDark));
      const cuff = mesh(new THREE.CylinderGeometry(.037, .040, .045, 14), shirt, 0, -.238, 0);
      cuff.scale.z = .86; elbow.add(cuff);
      const hand = buildHand(p, s, dealer);
      hand.position.y = -.265; hand.rotation.y = s * .25; elbow.add(hand);
      shoulder.add(elbow);
      shoulder.rotation.z = s * .15;
      elbow.rotation.x = dealer ? -.55 : -.28;
      g.add(shoulder); arms.push(shoulder); elbows.push(elbow);
    }
    const hf = F ? .965 + (idx % 3) * .012 : .995 + (idx % 3) * .012; // 身高微差
    g.scale.setScalar(hf);
    group.add(g);
    return { ...p, group: g, arms, elbows, head, legs, phase: idx * 1.7, baseX: p.x, baseRy: p.ry };
  }

  const npcs = PEOPLE.map(buildPerson);

  /* ---------- 效能：NPC 身體部件合併（降 draw calls） ----------
     9 名 NPC 原本每人數十個小 mesh（髮束/手指/鈕扣…），大廳 draw calls
     大部分耗在這裡。依「動畫節點」分組烘焙：group（軀幹/裙褲）、head、
     左右 arm、左右 elbow（含手/手指）、左右 leg，各節點內同材質桶合併成
     單一 mesh，節點本身的動畫（轉頭/擺臂/肘彎/擺腿/巡邏）完全保留。
     一般標準材質統一成共用 vertexColors 材質、顏色烘進頂點色（布料紋理
     保留）；髮（physical+sheen）、臉（透明貼圖）、頭皮（physical）、
     黃銅（金屬）維持原材質分桶，不犧牲辨識度。
     rollback：?npcmerge=0 停用（對照量測）。mock THREE（無矩陣/幾何
     array）自動跳過，邏輯測試不受影響。 */
  const npcMergeStats = { before: 0, after: 0, disabled: false };
  (() => {
    if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('npcmerge') === '0') { npcMergeStats.disabled = true; return; }
    if (!THREE.Matrix4?.prototype?.multiplyMatrices || !THREE.BufferGeometry?.prototype?.setAttribute) { npcMergeStats.disabled = true; return; }
    const sharedStd = new THREE.MeshStandardMaterial({ vertexColors: true, map: clothTex, roughness: .85, metalness: 0, side: THREE.DoubleSide });
    const bucketOf = (m) => {
      if (m === hairMat || m.transparent || m.isMeshPhysicalMaterial || (m.metalness || 0) > .5) return m;
      return sharedStd;
    };
    for (const n of npcs) {
      const anim = [n.group, n.head, ...n.arms, ...n.elbows, ...n.legs];
      const animSet = new Set(anim);
      for (const node of anim) {
        const items = []; // {mesh, parent, matrix(相對 node)}
        const walk = (o, parent, acc, isRoot) => {
          if (!isRoot && animSet.has(o)) return;
          let m = acc;
          if (!isRoot) {
            if (!o.updateMatrix || !o.matrix) return;
            o.updateMatrix();
            m = new THREE.Matrix4().multiplyMatrices(acc, o.matrix);
          }
          if (o.isMesh) items.push({ mesh: o, parent, matrix: m });
          for (const c of o.children || []) walk(c, o, m, false);
        };
        walk(node, null, new THREE.Matrix4(), true);
        if (items.length < 2) continue;
        if (items.some(({ mesh }) => !mesh.geometry?.attributes?.position?.array || !mesh.geometry.clone)) continue;
        const buckets = new Map(); // material -> Map(renderOrder -> items)
        for (const it of items) {
          const mat = bucketOf(it.mesh.material);
          if (!buckets.has(mat)) buckets.set(mat, new Map());
          const byRo = buckets.get(mat), ro = it.mesh.renderOrder || 0;
          if (!byRo.has(ro)) byRo.set(ro, []);
          byRo.get(ro).push(it);
        }
        npcMergeStats.before += items.length;
        for (const [mat, byRo] of buckets) for (const [ro, list] of byRo) {
          const parts = list.map(({ mesh, matrix }) => {
            const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
            g.applyMatrix4(matrix);
            if (!g.attributes.normal) g.computeVertexNormals();
            const count = g.attributes.position.count;
            if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
            // 顏色烘焙：原頂點色 × 材質色（共用材質靠頂點色區分衣著/膚色）
            const src = g.attributes.color; // 用 getX/Y/Z：兼容 RGBA 四通道與 normalized 整數色，不假設 itemSize=3 的 Float32Array
            const base = mesh.material.color || { r: 1, g: 1, b: 1 };
            const col = new Float32Array(count * 3);
            for (let i = 0; i < count; i++) {
              col[i * 3] = (src ? src.getX(i) : 1) * base.r;
              col[i * 3 + 1] = (src ? src.getY(i) : 1) * base.g;
              col[i * 3 + 2] = (src ? src.getZ(i) : 1) * base.b;
            }
            g.setAttribute('color', new THREE.BufferAttribute(col, 3));
            return g;
          });
          const total = parts.reduce((sum, g) => sum + g.attributes.position.count, 0);
          const merged = new THREE.BufferGeometry();
          for (const attr of ['position', 'normal', 'uv', 'color']) {
            const itemSize = parts[0].attributes[attr].itemSize;
            const arr = new Float32Array(total * itemSize); let off = 0;
            for (const g of parts) { arr.set(g.attributes[attr].array, off); off += g.attributes[attr].array.length; }
            merged.setAttribute(attr, new THREE.BufferAttribute(arr, itemSize));
          }
          merged.computeBoundingSphere();
          const m = new THREE.Mesh(merged, mat);
          m.name = 'npc-merged-part'; m.renderOrder = ro;
          m.castShadow = false; m.receiveShadow = false;
          node.add(m);
          npcMergeStats.after++;
          for (const { mesh, parent } of list) (parent || node).remove(mesh);
        }
      }
    }
    if (npcMergeStats.before) console.info('[floor-007 perf] NPC 部件合併', `${npcMergeStats.before}→${npcMergeStats.after} mesh`);
  })();
  group.traverse(m => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; } }); // 避免室內陰影 acne 格紋
  // 對話泡泡：Canvas Sprite 浮在頭頂，talk() 輪替台詞、顯示 4 秒
  for (const n of npcs) {
    n.lineIdx = 0; n.bubbleUntil = -1;
    if (typeof document !== 'undefined' && THREE.Sprite && THREE.SpriteMaterial) {
      const c = document.createElement('canvas'); c.width = 512; c.height = 160;
      n.bubbleCanvas = c;
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
      n.bubbleTex = tex;
      n.bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
      n.bubble.scale.set(1.9, .59, 1); n.bubble.position.set(0, 2.05, 0); n.bubble.visible = false;
      n.bubble.renderOrder = 20; n.group.add(n.bubble);
    }
  }
  function drawBubble(n, text) {
    if (!n.bubbleCanvas) return;
    const g = n.bubbleCanvas.getContext('2d'); g.clearRect(0, 0, 512, 160);
    g.fillStyle = 'rgba(255,252,244,.96)'; g.strokeStyle = '#c9a227'; g.lineWidth = 5;
    g.beginPath(); g.roundRect(8, 8, 496, 118, 26); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(232, 126); g.lineTo(256, 154); g.lineTo(280, 126); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#8b1e2d'; g.font = 'bold 30px "Noto Sans TC",sans-serif'; g.fillText(n.name, 28, 48);
    g.fillStyle = '#2a2118'; g.font = '27px "Noto Sans TC",sans-serif';
    const chars = [...text]; let line = '', y = 88;
    for (const ch of chars) { if (g.measureText(line + ch).width > 452) { g.fillText(line, 28, y); y += 34; line = ''; } line += ch; }
    if (line && y < 130) g.fillText(line, 28, y);
    n.bubbleTex.needsUpdate = true;
  }
  let lastT = 0;
  function talk(n) {
    const text = n.lines[n.lineIdx % n.lines.length]; n.lineIdx++;
    drawBubble(n, text); if (n.bubble) n.bubble.visible = true;
    n.bubbleUntil = lastT + 4;
    return text;
  }

  /* ---------- mood 動畫（保持原行為，補肘/腿次級動作） ---------- */
  function update(t) {
    lastT = t;
    for (const n of npcs) if (n.bubble && t > n.bubbleUntil) n.bubble.visible = false;
    for (const n of npcs) {
      const s = Math.sin(t * 2 + n.phase);
      n.group.position.y = 0;
      if (n.mood === 'dealer') { // 發牌：雙臂交替前送
        n.arms[0].rotation.x = -.7 + s * .25; n.arms[1].rotation.x = -.7 - s * .25;
        n.arms[0].rotation.z = -.15; n.arms[1].rotation.z = .15;
        n.elbows[0].rotation.x = -.55 - s * .30; n.elbows[1].rotation.x = -.55 + s * .30;
        n.head.rotation.y = Math.sin(t * .7 + n.phase) * .22;
        n.head.rotation.x = .10 + Math.sin(t * 2 + n.phase) * .04;
      } else if (n.mood === 'win') { // 歡呼跳躍
        n.group.position.y = Math.abs(Math.sin(t * 3 + n.phase)) * .12;
        n.arms[0].rotation.z = -2.4 + Math.sin(t * 6 + n.phase) * .18;
        n.arms[1].rotation.z = 2.4 - Math.sin(t * 6 + n.phase) * .18;
        n.arms[0].rotation.x = n.arms[1].rotation.x = 0;
        n.elbows[0].rotation.x = n.elbows[1].rotation.x = -.25;
        n.head.rotation.x = -.16; n.head.rotation.y = 0;
      } else if (n.mood === 'lose') { // 垂頭喪氣
        n.head.rotation.x = .45; n.group.rotation.x = .08;
        n.arms[0].rotation.z = -.06; n.arms[1].rotation.z = .06;
        n.arms[0].rotation.x = n.arms[1].rotation.x = .06;
        n.elbows[0].rotation.x = n.elbows[1].rotation.x = -.10;
      } else if (n.mood === 'guard') { // 巡邏踱步＋擺臂擺腿
        const ph = t * .35 + n.phase;
        n.group.position.x = n.baseX + Math.sin(ph) * 4;
        n.group.rotation.y = Math.cos(ph) > 0 ? Math.PI / 2 : -Math.PI / 2;
        const step = Math.sin(t * 3.4 + n.phase);
        n.legs[0].rotation.x = step * .42; n.legs[1].rotation.x = -step * .42;
        n.arms[0].rotation.x = -step * .38; n.arms[1].rotation.x = step * .38;
        n.arms[0].rotation.z = -.13; n.arms[1].rotation.z = .13;
        n.elbows[0].rotation.x = n.elbows[1].rotation.x = -.35;
        n.head.rotation.y = Math.sin(t * .9 + n.phase) * .35; n.head.rotation.x = 0;
        n.group.position.y = Math.abs(Math.cos(t * 3.4 + n.phase)) * .025;
      } else if (n.mood === 'think') { // 沉思：托腮＋歪頭
        n.arms[1].rotation.x = -.55; n.arms[1].rotation.z = .30;
        n.elbows[1].rotation.x = -2.15;
        n.arms[0].rotation.x = s * .10; n.arms[0].rotation.z = -.15;
        n.elbows[0].rotation.x = -.85;
        n.head.rotation.z = .10; n.head.rotation.x = .14;
        n.head.rotation.y = Math.sin(t * .45 + n.phase) * .18;
      } else { // clerk / broker：待機呼吸＋環顧
        n.arms[0].rotation.x = s * .12; n.arms[1].rotation.x = -s * .12;
        n.arms[0].rotation.z = -.15; n.arms[1].rotation.z = .15;
        n.elbows[0].rotation.x = n.elbows[1].rotation.x = -.42 + s * .06;
        n.head.rotation.y = Math.sin(t * .6 + n.phase) * .3;
        n.head.rotation.x = Math.sin(t * 1.1 + n.phase) * .05;
        n.group.position.y = Math.sin(t * 1.6 + n.phase) * .006;
      }
    }
  }
  return { group, npcs, update, talk, mergeStats: npcMergeStats };
}
