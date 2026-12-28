// 第 34 層 3D 哨站鎮 — NPC 具象（程序版首幀＋全服擴充模型庫 GLB 延遲熱替換，見 main.js loadNpcGlbs）與人格卡資料
// ai_assisted: true | ai_role: 人類層主定 NPC 定位，AI 協助人格卡與實作，待層主逐字審校 | human_curator: @jacky013579
// 資料來源：floors/floor-034/npcs/ 五張人格卡（作息、對話鉤子、知識邊界）
export const NPC_DEFS = [
  {
    id: "harrow", name: "哈洛・芬恩", role: "獵場監", color: 0x5a6e8c, accent: 0xd8c98a, skin: 0xd9a37e, hair: 0x4a3a28,
    route: [["board", 26], ["office", 20], ["scale", 14], ["auction", 12]],
    build: { h: 1.02, w: 1.0, hair: "short", pants: 0x3c4654, shirt: 0xe8e2d2, eye: 0x3a4a5e },
    model: { file: "npcs/npc_assault_light_knight.glb", height: 1.76, label: "攻略組制式輕甲騎士" },
    greet: "新面孔。轉移門那頭來的？我是哈洛，獵場監。\n先講清楚：這層樓的獵場不是無主之地，獵得太狠，整層樓會反過來獵你。數字不會說謊——告示板上的族群指數，就是這座鎮的命。",
    topics: [
      { label: "領取獵照與驅獸哨", quest: true },
      { label: "告示板怎麼看？", lines: "五個獵區，A 到 D 每週競標獵權，E 區古森邊緣禁獵。\n指數 70 以上繁盛、40 到 69 穩定、20 到 39 枯竭，跌破 20 就是崩落——獸群會沿獸道遷徙，鄰接鎮子的區會衝擊護欄線。\nC 區現在 44，旁邊那個向下箭頭，是我今早畫的。畫得很用力。" },
      { label: "C 區帳目異常", needFlag: "flag_f034_hunting_license_issued",
        lines: "……你也看出來了。秤重帳目和告示板指數對不上，差額不大，但一直都在。\n我的人全是嫌疑人，我需要局外人。先在鎮上走走，聽聽各方說法——米拉、塞西、圖克、凜，他們每個人都只握著一塊拼圖。\n（主線第一幕後段：調查將於後續版本開放）" },
      { label: "舊哨站事件", lines: "制度是踩著那次過度獵殺建立的。細節……官方說法寫在紀錄裡，你去查得到。\n我能說的只有：攻略再急，也不能把獵場獵到崩落。這不是權力，是贖罪。" }
    ]
  },
  {
    id: "mira", name: "米拉・哨", role: "哨站長", color: 0x3f5a4a, accent: 0xc0c8cc, skin: 0xc98d64, hair: 0x22201e,
    route: [["tower", 22], ["gateN", 14], ["board", 10], ["gateNW", 14]],
    build: { h: 1.05, w: 0.94, hair: "ponytail", pants: 0x33383f, shirt: 0xd8dee2, eye: 0x2e3a2a },
    model: { file: "npcs/npc_town_gate_guard.glb", height: 1.82, label: "主城城門衛兵" },
    greet: "站住。……新來的，腳步聲沒受過訓練。\n米拉，哨站長。護欄線內歸我管。聽聲音，不要看數字。",
    topics: [
      { label: "獸群動向", lines: "北邊草原，蹄聲成片，速度慢，遷徙主幹道正常。\n東北溪谷——獸鳴比上週少。先聽不見獸鳴，只剩水聲，那就是崩落前兆。告示板要晚半天才寫得出來。" },
      { label: "守鎮事件", lines: "任一區崩落，獸群衝護欄線，我指揮，你聽令或自行其是，自己選。\n命令可以被質疑，但要在打完之後。護欄線內的人，一個都不能少。" },
      { label: "夜哨（支線）", lines: "入夜後上哨塔，我教你聽方位。東北兩百，獸群，速度快——聽得懂這種句子，再來。\n（支線《夜哨》將於後續版本開放）" }
    ]
  },
  {
    id: "ceci", name: "塞西・帳", role: "競標師", color: 0x7a4a5e, accent: 0xe8d8a8, skin: 0xe8b48f, hair: 0x6e3a2a,
    route: [["auction", 30], ["inn", 16], ["board", 10]],
    build: { h: 0.97, w: 0.92, hair: "long", pants: 0x4a3542, shirt: 0xf4e8dc, eye: 0x5e3a2a },
    model: { file: "npcs/npc_potion_crystal_merchant.glb", height: 1.70, label: "藥水＆結晶道具商人" },
    greet: "歡迎來到競標所。我是塞西，獵權競標由我主持。\n價高者得，童叟無欺。——你剛才是不是想問我各公會的底價？每個人第一次都想問。",
    topics: [
      { label: "競標規則", lines: "密封投標，每週一輪，A 到 D 四區。防壟斷：單一公會同時最多兩區、同區連續持有上限兩週。\n散人有 20% 配額抽籤，不可轉讓；每日試獵照 300 Col 上下，依當日族群狀態浮動。保證金依獵區而定，得標後計入獵權費用。" },
      { label: "買情報", lines: "（微笑，敲兩下桌面）競標所的信譽是我唯一的資產。賣一次情報，密封投標就沒人信了，我跟著完蛋。\n倒是有人借我的名聲在賣——行為特徵我可以告訴你：只收現金、從不在競標所附近交易、報價永遠比市價低一成。剩下的，自己查。" },
      { label: "休獵補償", lines: "休獵決議通過，補償由哨站基金支付，競標收入與試獵照費用都進基金。\n制度活著，我才有飯吃。所以我站在制度這一邊——不是清高，是生意。" }
    ]
  },
  {
    id: "tuck", name: "圖克・皮", role: "皮革工匠", color: 0x6e4a2f, accent: 0x3a2a1c, skin: 0xb57a4e, hair: 0x8a8a86,
    route: [["workshop", 34], ["scale", 10]],
    build: { h: 0.99, w: 1.14, hair: "grey", pants: 0x4a3c2e, shirt: 0xd8c8a8, eye: 0x3a2a1c },
    model: null, // 圖克約五十歲男性，共用庫無合適模型，保留程序版（層主決定）
    greet: "看皮還是看人？工坊只收帶獵照印記的貨。\n圖克。皮不會說謊，秤會——這句話你遲早會懂。",
    topics: [
      { label: "皮革加工與收購", lines: "合法皮貨依成色計價，防具訂製 1,500 Col 起，依素材階梯浮動。\n走私品不收，任何價格都不行。摸一下邊緣就知道是不是洗白貨——經我手的皮，我認得。" },
      { label: "秤重所的異常", lines: "（繼續手上的活，沉默一會兒）秤重所每個人的手我都認得。哪隻手在秤桿上停留得久一點，我比誰都清楚。\n但上次我說真話，換來的是制度。拿證據來，再談。" },
      { label: "舊哨站事件", lines: "制度踩著死人建立，就不該拿來表演贖罪。\n……現在不談。等你證明這次說出來會有不一樣的結果。" }
    ]
  },
  {
    id: "rin", name: "凜・錄", role: "生態紀錄員兼獸醫", color: 0x4a7a6e, accent: 0xf0e6cc, skin: 0xe0aa84, hair: 0x2e4a3a,
    route: [["record", 28], ["board", 12], ["gateNW", 12]],
    build: { h: 0.98, w: 0.90, hair: "bob", pants: 0x3a4a42, shirt: 0xeef0e2, eye: 0x2e4a3a },
    model: { file: "npcs/npc_intel_ranger.glb", height: 1.72, label: "情報游俠" },
    greet: "噓，收容棚裡有幼獸在睡。我是凜，生態紀錄員，兼獸醫。\n先說好：我不是馴獸師。救好的幼獸一律野放，不建立夥伴關係。",
    topics: [
      { label: "遷徙情報", lines: "告示板寫的是昨天，獸群走的是今天。我的紀錄比告示板和哨塔都準。\n但情報只給證明過自己的人——公會出多少錢我都不賣。獵團的人看幼獸的眼神是秤重的眼神，我拉門簾就是做給他們看的。" },
      { label: "族群狀態判讀", lines: "C 區 44，還在往下掉。溪谷水邊獸鳴先消失，這是崩落徵兆，米拉也聽到了。\n休獵決議的關鍵票在我手上——數據支持休獵，我就投休獵。就這麼簡單。" },
      { label: "支線《幼獸》", lines: "在獵區發現受傷幼獸，先固定、止血，不要抱著跑。處置抉擇會決定我信不信你。\n最近 C 區溪谷溪邊有幼獸的嗚咽——你若遇見，帶回來給我，或至少告訴我你的選擇。" }
    ]
  }
];

function makeNameSprite(THREE, text, sub) {
  const c = document.createElement("canvas"); c.width = 640; c.height = 200;
  const g = c.getContext("2d");
  // 深色圓角底板＋金邊：逆光/淺色建築前也讀得清（原純文字陰影在亮背景會糊）
  const plate = (x, y, w, h, r) => {
    g.beginPath();
    g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
  };
  plate(70, 18, 500, 128, 26);
  g.fillStyle = "rgba(16,20,26,.78)"; g.fill();
  g.lineWidth = 4; g.strokeStyle = "rgba(216,201,138,.95)"; g.stroke();
  plate(82, 30, 476, 104, 20);
  g.lineWidth = 1.6; g.strokeStyle = "rgba(216,201,138,.4)"; g.stroke();
  g.textAlign = "center"; g.textBaseline = "middle";
  g.font = "700 58px 'Noto Sans TC',sans-serif";
  g.shadowColor = "rgba(0,0,0,.9)"; g.shadowBlur = 6;
  g.fillStyle = "#ffffff"; g.fillText(text, 320, 66);
  g.font = "600 37px 'Noto Sans TC',sans-serif"; g.fillStyle = "#ffd98a";
  g.fillText(sub, 320, 114);
  // SAO 菱形游標
  g.shadowBlur = 0; g.fillStyle = "#7fd95e";
  g.beginPath(); g.moveTo(320, 152); g.lineTo(339, 172); g.lineTo(320, 194); g.lineTo(301, 172); g.closePath(); g.fill();
  g.fillStyle = "rgba(255,255,255,.85)";
  g.beginPath(); g.moveTo(320, 161); g.lineTo(330, 172); g.lineTo(320, 183); g.lineTo(310, 172); g.closePath(); g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({
    map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(2.9, 0.906, 1);
  sp.position.y = 2.42;
  sp.renderOrder = 6;
  return sp;
}

/* 頂點色合併：多件小幾何併成單一 mesh（1 draw），細節加量不加 draw call。
   parts: {geo, c:顏色, p:[x,y,z], r:[rx,ry,rz], s:[sx,sy,sz]} */
function mergeColored(THREE, parts) {
  const pos = [], nor = [], col = [];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const c = new THREE.Color();
  for (const p of parts) {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    e.set(...(p.r || [0, 0, 0])); q.setFromEuler(e);
    m4.compose(new THREE.Vector3(...(p.p || [0, 0, 0])), q,
      new THREE.Vector3(...(p.s || [1, 1, 1])));
    g.applyMatrix4(m4);
    for (const v of g.attributes.position.array) pos.push(v);
    for (const v of g.attributes.normal.array) nor.push(v);
    const n = g.attributes.position.count;
    c.set(p.c);
    for (let i = 0; i < n; i++) col.push(c.r, c.g, c.b);
    g.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return geo;
}

/* 程序化 humanoid：臉/髮/服裝分色/身高體型依 def.build 區分，關節 Group 姿態，
   步態擺臂跨步＋呼吸/眨眼/張望/對話手勢。靜態件全合併（每人約 13 draw）。 */
export function createNpcFigure(THREE, def) {
  const group = new THREE.Group();
  const build = def.build || {};
  const hScale = build.h || 1, wScale = build.w || 1;
  const hairStyle = build.hair || "short";
  const pants = build.pants ?? 0x3a3f45;
  const shirt = build.shirt ?? 0xf0e6cc;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 });
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const S = (r, w = 14, hh = 11) => new THREE.SphereGeometry(r, w, hh);
  const CY = (rt, rb, h, seg = 10) => new THREE.CylinderGeometry(rt, rb, h, seg);
  const meshOf = parts => {
    const m = new THREE.Mesh(mergeColored(THREE, parts), mat);
    m.castShadow = true;
    return m;
  };
  const coat = def.color, accent = def.accent, skin = def.skin, hairC = def.hair;
  const dark = 0x2c2118;

  const bodyRoot = new THREE.Group(); // 身高/體型縮放只作用身體（名牌/影子/GLB 不受影響）
  bodyRoot.scale.set(wScale, hScale, wScale);
  group.add(bodyRoot);

  // 軀幹（pivot 在髖部 y=0.84，lean/呼吸不脫節）：長外套＋內襯＋飾邊＋腰帶＋領巾
  const torsoParts = [
    { geo: CY(0.235, 0.29, 0.74, 10), c: coat, p: [0, 0.30, 0], s: [1, 1, 0.62] },
    { geo: CY(0.27, 0.39, 0.56, 10), c: coat, p: [0, -0.20, 0], s: [1, 1, 0.78] }, // 外套下襬
    { geo: B(0.20, 0.52, 0.05), c: shirt, p: [0, 0.36, 0.145] },                  // 內襯前襟
    { geo: B(0.045, 0.58, 0.03), c: accent, p: [-0.125, 0.32, 0.155] },          // 飾邊
    { geo: B(0.045, 0.58, 0.03), c: accent, p: [0.125, 0.32, 0.155] },
    { geo: CY(0.30, 0.31, 0.10, 10), c: dark, p: [0, 0.08, 0], s: [1, 1, 0.68] }, // 腰帶
    { geo: B(0.11, 0.075, 0.03), c: 0xc9a84c, p: [0, 0.08, 0.20] },              // 帶扣
    { geo: new THREE.TorusGeometry(0.155, 0.055, 8, 16), c: accent, p: [0, 0.66, 0], r: [Math.PI / 2.25, 0, 0], s: [1, 0.82, 1] }, // 領巾
    { geo: S(0.105), c: coat, p: [-0.27, 0.60, 0], s: [1, 0.82, 1] },            // 肩
    { geo: S(0.105), c: coat, p: [0.27, 0.60, 0], s: [1, 0.82, 1] },
    { geo: CY(0.055, 0.068, 0.16, 10), c: skin, p: [0, 0.72, 0] },               // 頸
    { geo: B(0.17, 0.22, 0.09), c: 0x6e5138, p: [-0.30, -0.02, -0.10], r: [0, 0.3, 0.08] } // 腰包
  ];
  for (let i = 0; i < 3; i++) // 鈕扣
    torsoParts.push({ geo: S(0.018, 8, 6), c: 0xc9a84c, p: [0, 0.50 - i * 0.15, 0.175] });
  if (def.id === "tuck") // 皮圍裙併入軀幹（GLB 模式整體隱藏，不穿模）
    torsoParts.push(
      { geo: B(0.40, 0.62, 0.035), c: 0x8a6a48, p: [0, 0.18, 0.175] },
      { geo: B(0.40, 0.07, 0.04), c: 0x6e5138, p: [0, 0.46, 0.175] },
      { geo: B(0.16, 0.14, 0.045), c: 0x75573c, p: [0.08, 0.02, 0.185] });
  const torso = meshOf(torsoParts);
  torso.position.y = 0.84;
  bodyRoot.add(torso);

  // 頭（pivot 在頸部）：臉型/五官/腮紅＋依角色髮型；眼睛獨立 mesh 供眨眼
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.60;
  const headParts = [
    { geo: S(0.155, 16, 13), c: skin, p: [0, 0.14, 0], s: [0.90, 1.08, 0.96] },
    { geo: S(0.105, 14, 10), c: skin, p: [0, 0.015, 0.035], s: [0.82, 0.72, 0.82] }, // 下頜/下巴
    { geo: new THREE.ConeGeometry(0.021, 0.06, 8), c: skin, p: [0, 0.105, 0.152], r: [Math.PI / 2.35, 0, 0] }, // 鼻
    { geo: S(0.034, 8, 8), c: skin, p: [-0.138, 0.13, 0], s: [0.45, 1, 0.7] },  // 耳
    { geo: S(0.034, 8, 8), c: skin, p: [0.138, 0.13, 0], s: [0.45, 1, 0.7] },
    { geo: B(0.052, 0.011, 0.014), c: 0x8a4a3a, p: [0, 0.042, 0.128] },          // 嘴
    { geo: S(0.032, 10, 8), c: 0xd98a6e, p: [-0.082, 0.075, 0.112], s: [1, 0.62, 0.4] }, // 腮紅
    { geo: S(0.032, 10, 8), c: 0xd98a6e, p: [0.082, 0.075, 0.112], s: [1, 0.62, 0.4] },
    { geo: B(0.052, 0.013, 0.014), c: hairC, p: [-0.056, 0.205, 0.138], r: [0, 0, 0.14] }, // 眉
    { geo: B(0.052, 0.013, 0.014), c: hairC, p: [0.056, 0.205, 0.138], r: [0, 0, -0.14] }
  ];
  const hairCap = (r, y, z, sy = 1.05) => ({
    geo: new THREE.SphereGeometry(r, 16, 11, 0, Math.PI * 2, 0, Math.PI * 0.60),
    c: hairC, p: [0, y, z], s: [0.94, sy, 0.99] });
  if (hairStyle === "ponytail") { // 米拉：高馬尾＋髮圈
    headParts.push(hairCap(0.168, 0.175, -0.02),
      { geo: S(0.055), c: accent, p: [0, 0.27, -0.13] },
      { geo: CY(0.045, 0.028, 0.52, 8), c: hairC, p: [0, -0.02, -0.20], r: [0.22, 0, 0] },
      { geo: B(0.20, 0.07, 0.05), c: hairC, p: [0, 0.255, 0.10], r: [0.35, 0, 0] }); // 瀏海
  } else if (hairStyle === "long") { // 塞西：長髮垂肩＋側分瀏海
    headParts.push(hairCap(0.172, 0.18, -0.025),
      { geo: B(0.30, 0.62, 0.10), c: hairC, p: [0, -0.16, -0.13] },
      { geo: B(0.09, 0.48, 0.14), c: hairC, p: [-0.155, -0.10, 0.01] },
      { geo: B(0.09, 0.48, 0.14), c: hairC, p: [0.155, -0.10, 0.01] },
      { geo: B(0.22, 0.08, 0.05), c: hairC, p: [-0.03, 0.26, 0.10], r: [0.3, 0, 0.18] });
  } else if (hairStyle === "bob") { // 凜：齊肩鮑伯＋髮箍
    headParts.push(hairCap(0.175, 0.185, -0.02, 1.12),
      { geo: B(0.32, 0.34, 0.10), c: hairC, p: [0, -0.02, -0.125] },
      { geo: B(0.085, 0.32, 0.15), c: hairC, p: [-0.155, 0.0, 0.0] },
      { geo: B(0.085, 0.32, 0.15), c: hairC, p: [0.155, 0.0, 0.0] },
      { geo: new THREE.TorusGeometry(0.155, 0.018, 6, 18, Math.PI), c: accent, p: [0, 0.17, 0.01], r: [0, 0, 0] },
      { geo: B(0.24, 0.07, 0.05), c: hairC, p: [0, 0.265, 0.10], r: [0.32, 0, 0] });
  } else if (hairStyle === "grey") { // 圖克：灰髮後梳＋滿鬍
    headParts.push(
      { geo: new THREE.SphereGeometry(0.168, 16, 11, 0, Math.PI * 2, 0, Math.PI * 0.52),
        c: hairC, p: [0, 0.19, -0.045], s: [0.94, 1.0, 0.99] },
      { geo: B(0.07, 0.20, 0.16), c: hairC, p: [-0.145, 0.10, -0.03] },
      { geo: B(0.07, 0.20, 0.16), c: hairC, p: [0.145, 0.10, -0.03] },
      { geo: B(0.19, 0.20, 0.07), c: hairC, p: [0, -0.035, 0.10] },   // 鬍鬚
      { geo: B(0.13, 0.035, 0.04), c: hairC, p: [0, 0.055, 0.135] }); // 髭
  } else { // short：哈洛/玩家，短髮＋側分瀏海＋後腦收尾
    headParts.push(hairCap(0.168, 0.18, -0.018),
      { geo: B(0.23, 0.075, 0.06), c: hairC, p: [0.025, 0.262, 0.095], r: [0.34, 0, -0.10] },
      { geo: B(0.26, 0.20, 0.08), c: hairC, p: [0, 0.06, -0.13] });
  }
  const head = meshOf(headParts);
  headGroup.add(head);
  const eyeParts = [];
  for (const sx of [-1, 1]) {
    eyeParts.push(
      { geo: S(0.027, 10, 8), c: 0xffffff, p: [0.056 * sx, 0.155, 0.132], s: [0.82, 1.05, 0.5] },
      { geo: S(0.0165, 10, 8), c: build.eye ?? 0x3a2a1c, p: [0.056 * sx, 0.155, 0.148], s: [0.85, 1.1, 0.45] },
      { geo: S(0.0075, 8, 6), c: 0x14100c, p: [0.056 * sx, 0.155, 0.158], s: [1, 1.15, 0.4] });
  }
  const eyes = meshOf(eyeParts);
  eyes.castShadow = false;
  headGroup.add(eyes);
  bodyRoot.add(headGroup);

  // 手臂（肩 pivot＋肘 pivot）：上臂/前臂袖口分色＋手掌拇指
  function arm(side) {
    const pivot = new THREE.Group();
    pivot.position.set(0.295 * side, 1.44, 0);
    pivot.add(meshOf([
      { geo: CY(0.062, 0.052, 0.34, 9), c: coat, p: [0, -0.17, 0], s: [1, 1, 1.12] },
      { geo: S(0.056, 10, 8), c: coat, p: [0, -0.345, 0] } // 肘
    ]));
    const elbow = new THREE.Group(); elbow.position.y = -0.36;
    elbow.add(meshOf([
      { geo: CY(0.050, 0.043, 0.27, 9), c: coat, p: [0, -0.125, 0], s: [1, 1, 1.12] },
      { geo: CY(0.058, 0.058, 0.075, 9), c: accent, p: [0, -0.265, 0], s: [1, 1, 1.12] }, // 袖口
      { geo: S(0.054, 12, 10), c: skin, p: [0, -0.355, 0.008], s: [0.82, 1.3, 0.9] },   // 手掌
      { geo: S(0.020, 8, 6), c: skin, p: [-0.042 * side, -0.335, 0.035], s: [0.8, 1.4, 0.8] } // 拇指
    ]));
    pivot.add(elbow);
    pivot.rotation.z = 0.09 * side;
    pivot.userData.elbow = elbow;
    bodyRoot.add(pivot);
    return pivot;
  }
  // 腿（髖 pivot＋膝 pivot）：長褲分色＋靴筒/鞋頭
  function leg(side) {
    const pivot = new THREE.Group();
    pivot.position.set(0.13 * side, 0.84, 0);
    pivot.add(meshOf([
      { geo: CY(0.082, 0.064, 0.42, 9), c: pants, p: [0, -0.20, 0], s: [1, 1, 1.15] },
      { geo: S(0.064, 10, 8), c: pants, p: [0, -0.415, 0] } // 膝
    ]));
    const knee = new THREE.Group(); knee.position.y = -0.43;
    knee.add(meshOf([
      { geo: CY(0.058, 0.048, 0.30, 9), c: pants, p: [0, -0.14, 0], s: [1, 1, 1.12] },
      { geo: CY(0.062, 0.066, 0.13, 9), c: dark, p: [0, -0.335, 0], s: [1, 1, 1.15] }, // 靴筒
      { geo: B(0.115, 0.075, 0.27), c: dark, p: [0, -0.40, 0.055] }                   // 靴
    ]));
    pivot.add(knee);
    pivot.userData.knee = knee;
    bodyRoot.add(pivot);
    return pivot;
  }
  const armL = arm(-1), armR = arm(1), legL = leg(-1), legR = leg(1);

  // 道具（合併 1 draw）：米拉長槍、哈洛粉筆袋/鑰匙圈、塞西帳本、圖克剝皮刀、凜筆記本
  let propParts = [];
  if (def.id === "mira") {
    propParts = [
      { geo: CY(0.021, 0.021, 2.3, 8), c: 0x6d5136, p: [0.43, 1.15, 0] },
      { geo: new THREE.ConeGeometry(0.052, 0.36, 8), c: 0xc9cdd4, p: [0.43, 2.47, 0] },
      { geo: B(0.20, 0.035, 0.035), c: 0xc9a84c, p: [0.43, 2.27, 0] },
      { geo: B(0.05, 0.30, 0.02), c: accent, p: [0.43, 2.05, 0.03], r: [0.15, 0, 0.1] }];
  } else if (def.id === "harrow") {
    propParts = [
      { geo: B(0.17, 0.21, 0.09), c: 0xf2efe4, p: [0.31, 0.84, 0.10] },
      { geo: B(0.17, 0.06, 0.095), c: accent, p: [0.31, 0.93, 0.10] },
      { geo: new THREE.TorusGeometry(0.068, 0.013, 8, 20), c: 0xc9a84c, p: [-0.31, 0.82, 0.08] },
      { geo: B(0.03, 0.11, 0.015), c: 0xc9a84c, p: [-0.35, 0.73, 0.08], r: [0, 0, 0.2] },
      { geo: B(0.03, 0.09, 0.015), c: 0xb0b6bc, p: [-0.27, 0.74, 0.08], r: [0, 0, -0.15] }];
  } else if (def.id === "ceci") {
    propParts = [
      { geo: B(0.30, 0.40, 0.055), c: 0x4a2f3a, p: [0.35, 1.04, 0.17], r: [0, -0.25, 0.06] },
      { geo: B(0.27, 0.37, 0.06), c: 0xf2efe4, p: [0.35, 1.04, 0.165], r: [0, -0.25, 0.06] },
      { geo: B(0.07, 0.07, 0.07), c: 0xc9a84c, p: [0.35, 1.04, 0.20], r: [0, -0.25, 0] }];
  } else if (def.id === "tuck") {
    propParts = [
      { geo: B(0.045, 0.28, 0.018), c: 0xc9cdd4, p: [0.35, 0.80, 0.13], r: [0, 0, 0.12] },
      { geo: B(0.05, 0.12, 0.04), c: 0x4a3423, p: [0.335, 0.97, 0.13], r: [0, 0, 0.12] }];
  } else if (def.id === "rin") {
    propParts = [
      { geo: B(0.26, 0.34, 0.05), c: 0x7a5a3e, p: [-0.35, 1.02, 0.15], r: [0, 0.25, -0.05] },
      { geo: B(0.23, 0.31, 0.055), c: 0xf0e6cc, p: [-0.35, 1.02, 0.145], r: [0, 0.25, -0.05] },
      { geo: B(0.05, 0.34, 0.06), c: accent, p: [-0.35, 1.02, 0.15], r: [0, 0.25, -0.05] }];
  }
  const props = propParts.length ? meshOf(propParts) : new THREE.Group();
  props.name = "npc-props";
  bodyRoot.add(props);

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 24),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.02; shadow.name = "npc-shadow";
  const nameSprite = def.name ? makeNameSprite(THREE, def.name, def.role) : null;
  if (nameSprite) {
    nameSprite.name = "npc-name";
    nameSprite.position.y = 2.42 * hScale;
    group.add(nameSprite);
  }
  group.add(shadow);
  const bodyParts = [torso, headGroup, armL, armR, legL, legR];

  let phase = Math.random() * 6, t = Math.random() * 10, curSpeed = 0, amp = 0;
  const seed = phase * 1.7;
  return {
    group, bodyParts, props, shadow, nameSprite,
    update(dt, speed, opts = {}) {
      t += dt;
      // 速度/擺幅平滑（起步停步不瞬跳），步頻隨速度（跨步長一致）
      curSpeed += (speed - curSpeed) * Math.min(1, dt * 5.5);
      if (curSpeed < 0.02 && speed === 0) curSpeed = 0;
      const walking = curSpeed > 0.04;
      phase += dt * (walking ? curSpeed * 3.15 : 0);
      amp += ((walking ? Math.min(0.62, 0.22 + curSpeed * 0.30) : 0) - amp) * Math.min(1, dt * 6);
      const s = Math.sin(phase), c = Math.cos(phase);
      const talking = !!opts.talking;
      const gesture = talking ? Math.max(0, Math.sin(t * 1.5 + seed)) ** 2 : 0;
      armL.rotation.x = s * amp + (talking ? Math.sin(t * 1.1 + seed) * 0.08 : 0);
      armR.rotation.x = -s * amp - gesture * 0.85;
      armL.rotation.z = -0.09 - amp * 0.10;
      armR.rotation.z = 0.09 + amp * 0.10 + gesture * 0.25;
      armL.userData.elbow.rotation.x = -0.30 - Math.max(0, s) * amp * 0.75
        - (talking ? Math.max(0, Math.sin(t * 0.9 + seed)) * 0.25 : 0);
      armR.userData.elbow.rotation.x = -0.30 - Math.max(0, -s) * amp * 0.75 - gesture * 0.55;
      legL.rotation.x = -s * amp * 0.92;
      legR.rotation.x = s * amp * 0.92;
      legL.userData.knee.rotation.x = Math.max(0, c) * amp * 1.05 + 0.03;
      legR.userData.knee.rotation.x = Math.max(0, -c) * amp * 1.05 + 0.03;
      // 軀幹：起伏＋側傾＋前傾；待機呼吸
      const bob = Math.abs(c) * amp * 0.055;
      torso.position.y = 0.84 + bob;
      torso.rotation.z = s * amp * 0.07;
      torso.rotation.x = amp * 0.10;
      const breathe = walking ? 0 : Math.sin(t * 1.55 + seed) * 0.011;
      torso.scale.set(1 + breathe, 1 + breathe * 0.6, 1 + breathe);
      headGroup.position.y = 1.60 + bob * 0.92;
      // 頭：行走微晃；待機張望；對話點頭注視
      if (talking) {
        headGroup.rotation.y = Math.sin(t * 0.7 + seed) * 0.10;
        headGroup.rotation.x = 0.05 + Math.sin(t * 2.1 + seed) * 0.055;
      } else if (walking) {
        headGroup.rotation.y = s * 0.06;
        headGroup.rotation.x = -amp * 0.06;
      } else {
        headGroup.rotation.y = Math.sin(t * 0.38 + seed) * 0.38
          + Math.sin(t * 0.13 + seed * 2) * 0.18;
        headGroup.rotation.x = Math.sin(t * 0.5 + seed) * 0.05;
      }
      // 眨眼（每約 3.7 秒閉 0.12 秒）
      const blinkPhase = (t + seed) % 3.7;
      eyes.scale.y = blinkPhase < 0.12 ? 0.12 : 1;
    }
  };
}
