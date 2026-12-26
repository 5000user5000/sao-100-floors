// Owner: hollow builder. The four NPCs as procedural rigs (basic solids in a Group, no model files) plus the name plates.
// Each rig faces local +z; yaw = atan2(dx, dz). Appearance follows floors/floor-049/npcs/*.md section 1.
// Each update() also takes the station the routine (scenes/hollow-routine.js) puts them at: {pose, walking}. The pose is
// the thing floors/floor-049/npcs/*.md daily_routine says they are doing in this phase; nothing here decides where they stand.

const COLOUR = {vela: '#d9d2c0', oren: '#c9d4de', marrie: '#9fd4e6', penny: '#e6c78f'};   // as features/dialogue.js

/** Canvas texture that can be redrawn when the language changes. draw(ctx2d, w, h) paints it. */
export function makeCanvasTex(T, w, h, draw){
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'), tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
  const redraw = () => { g.clearRect(0, 0, w, h); draw(g, w, h); tex.needsUpdate = true; };
  redraw();
  return {tex, redraw};
}

export function makeNpcs(T, {G, mat, fogMats, refresh}){
  const geo = {cyl: new T.CylinderGeometry(1, 1, 1, 12), ball: new T.SphereGeometry(1, 14, 10), box: new T.BoxGeometry(1, 1, 1)};
  const m = col => mat(col);
  const part = (parent, kind, col, x, y, z, sx, sy = sx, sz = sx, mm = m(col)) => {
    const o = new T.Mesh(geo[kind], mm); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; parent.add(o); return o;
  };
  // body: legs, coat, head, hair, two arms hung from the shoulders (pivot groups so they can swing)
  function body(o){
    const g = new T.Group(), k = o.tall || 1, w = o.wide || 1;
    if (!o.robe){ part(g, 'cyl', o.trouser, -0.1 * w, 0.42 * k, 0, 0.1 * w, 0.84 * k, 0.1 * w); part(g, 'cyl', o.trouser, 0.1 * w, 0.42 * k, 0, 0.1 * w, 0.84 * k, 0.1 * w); }
    const top = o.robe ? 1.5 * k : 1.5 * k, bot = o.robe ? 0.08 : 0.8 * k, torso = part(g, 'cyl', o.coat, 0, (top + bot) / 2, 0, 0.24 * w, top - bot, 0.19 * w);
    torso.geometry = new T.CylinderGeometry(0.82, o.robe ? 1.5 : 1.12, 1, 14);   // narrow shoulders, wider hem
    const head = part(g, 'ball', o.skin, 0, 1.68 * k, 0, 0.14, 0.16, 0.14);
    part(g, 'ball', o.hair, 0, 1.75 * k, -0.02, 0.152, 0.11, 0.155);
    part(g, 'ball', o.skin, 0, 1.66 * k, 0.13, 0.025, 0.03, 0.03);                 // nose, so the facing reads
    const arm = s => {
      const p = new T.Group(); p.position.set(s * 0.28 * w, 1.42 * k, 0); g.add(p);
      part(p, 'cyl', o.coat, 0, -0.28, 0, 0.065, 0.58, 0.065); part(p, 'ball', o.skin, 0, -0.6, 0, 0.06);
      return p;
    };
    return {g, torso, head, armL: arm(-1), armR: arm(1)};
  }

  const lamp = (parent, x, y, z, col = 0xeef3ff) => {   // a hand lantern: dark frame, glowing window (white = no filter)
    const l = new T.Group(); l.position.set(x, y, z); parent.add(l);
    part(l, 'box', '#2a2c30', 0, 0, 0, 0.2, 0.28, 0.2);
    const glass = part(l, 'box', '#ffffff', 0, 0, 0.011, 0.15, 0.22, 0.2, new T.MeshBasicMaterial({color: col, fog: true})); fogMats.push(glass.material);
    return l;
  };

  const R = {};
  // Oren: 43, right shoulder two fingers lower, carrying pole and crates, an empty lantern at the belt; sets the load down before he speaks.
  {
    const b = body({trouser: '#3d3a36', coat: '#5b5a55', skin: '#c49a78', hair: '#2b2a2a', wide: 1.08});
    b.torso.rotation.z = 0.05; b.armR.position.y -= 0.08;
    const pole = new T.Group(); pole.position.set(0.15, 1.5, 0); b.g.add(pole);
    part(pole, 'cyl', '#6a5238', 0, 0, 0, 0.03, 1.9, 0.03).rotation.z = Math.PI / 2;
    for (const s of [-1, 1]){ part(pole, 'box', '#7a6648', s * 0.85, -0.55, 0, 0.42, 0.34, 0.42); part(pole, 'cyl', '#5a4a38', s * 0.85, -0.25, 0, 0.015, 0.5, 0.015); }
    lamp(b.g, -0.27, 0.95, 0.12);
    // npc-oren-carn.md §1: 「習慣在說話前先把擔子放下，放穩了才開口」. Otherwise the load is down in the phases his hands are
    // free (分派挑夫 / 領清燈油) and on the shoulder in the ones he is carrying (要去交貨 / 回程挑貨).
    R.oren = {...b, pole, update(rig, t, near, dt, talk, st){
      const down = (near || (st && st.pose === 'ready')) && !(st && st.walking);
      rig.pole.position.y += ((down ? 0.62 : 1.5) - rig.pole.position.y) * Math.min(1, dt * 3);
    }};
  }
  // Marrie: 61, short and stocky, forearms uneven, apron dusted with crystal powder, grinding a crystal on the wheel; watches your mouth.
  {
    const b = body({trouser: '#4a4743', coat: '#6c5f52', skin: '#c8a283', hair: '#aeb0b2', tall: 0.9, wide: 1.25});
    part(b.g, 'box', '#c8dbe8', 0, 0.98, 0.2, 0.34, 0.62, 0.03, new T.MeshLambertMaterial({color: '#c8dbe8', emissive: '#4a6a7a'}));   // the apron, dust glittering
    b.armL.scale.set(1.25, 1, 1.25);
    // the wheel and its stand stay at the shop: she walks to the dome at noon, the bench does not (the scene places `bench`)
    const bench = new T.Group(), wheel = new T.Group();
    wheel.position.set(0, 0.95, 0); bench.add(wheel);
    part(wheel, 'cyl', '#6a737c', 0, 0, 0, 0.3, 0.07, 0.3).rotation.x = Math.PI / 2;
    part(wheel, 'cyl', '#9fb5c4', 0, 0.02, 0.05, 0.1, 0.1, 0.1).rotation.x = Math.PI / 2;
    part(bench, 'box', '#554a3e', 0, 0.45, 0, 0.5, 0.9, 0.4);
    // npc-marrie-hone.md: 「把當日磨好的鏡片拿到穹頂下驗色」— the pane she holds up, in hand only while she is checking it
    const pane = part(b.armR, 'box', '#c8dbe8', 0, -0.72, 0.02, 0.17, 0.22, 0.02, new T.MeshLambertMaterial({color: '#c8dbe8', emissive: '#4a6a7a'}));
    pane.visible = false;
    R.marrie = {...b, bench, wheel, pane, spin: 5, update(rig, t, near, dt, talk, st){
      const check = st && st.pose === 'checking';                         // 「開秤鐘一響先停磨」: the wheel stops at direct noon
      const stop = check || talk === 'verified';
      rig.spin += ((stop ? 0 : 5) - rig.spin) * Math.min(1, dt * 4);
      rig.wheel.rotation.z += rig.spin * dt;
      rig.pane.visible = !!check;
      if (check){ rig.armR.rotation.x = -2.25 + Math.sin(t * 1.6) * 0.07; rig.armL.rotation.x = -0.25; rig.torso.rotation.x = -0.12; }
      else { rig.armR.rotation.x = -0.9 + Math.sin(t * 5) * 0.08; rig.armL.rotation.x = -0.8; rig.torso.rotation.x = near ? 0.18 : 0.04; }   // leans in to read the mouth
    }};
  }
  // Penny: 47, slight, hair in a bun with a wooden pin, sleeves rolled, always has a cloth in hand.
  {
    const b = body({trouser: '#4b4440', coat: '#8a6a52', skin: '#d0a888', hair: '#3a2f2a', wide: 0.88});
    part(b.g, 'ball', '#3a2f2a', 0, 1.9, -0.03, 0.07);
    part(b.g, 'cyl', '#b58a5a', 0.02, 1.9, -0.03, 0.012, 0.22, 0.012).rotation.z = 1.2;
    const rag = part(b.armR, 'box', '#d8d0c0', 0, -0.66, 0.02, 0.14, 0.02, 0.12);
    // npc-penny.md: 「收秤風灌下來時她會走到窗邊，把那排燈一盞一盞扶正」— at the hooks she reaches up and steadies one
    R.penny = {...b, rag, update(rig, t, near, dt, talk, st){
      if (st && st.pose === 'lamps' && !st.walking){
        rig.armR.rotation.x = -1.95 + Math.sin(t * 2.2) * 0.12; rig.armR.rotation.z = -0.1; rig.armL.rotation.x = -0.2;
        return;
      }
      rig.armL.rotation.x = 0;
      rig.armR.rotation.x = near ? -0.2 : -0.9 + Math.sin(t * 3) * 0.12; rig.armR.rotation.z = Math.sin(t * 3) * 0.1;
    }};
  }
  // Vela: 54, grey hair in a plain knot, long robe, a blank filter pinned on the left lapel for twenty years, hands flat and still.
  {
    const b = body({trouser: '#37383c', coat: '#4a4f58', skin: '#c9a789', hair: '#a9a8a6', robe: true, tall: 1.04});
    part(b.g, 'ball', '#a9a8a6', 0, 1.78, -0.15, 0.07);
    part(b.g, 'box', '#e8ecf2', 0.13, 1.28, 0.2, 0.06, 0.08, 0.012, new T.MeshBasicMaterial({color: '#e8ecf2'}));
    b.armL.rotation.x = -0.5; b.armR.rotation.x = -0.5;
    // npc-vela-gorn.md §1: 「聽別人陳情時會把雙手平放在桌面上不動」. Off the table her hands come down; at the board she just looks at it.
    const ARMS = {table: -0.62, ledger: -0.78, market: -0.08, board: -0.06};
    R.vela = {...b, update(rig, t, near, dt, talk, st){
      const want = ARMS[(st && st.pose) || 'table'] ?? -0.5, k = Math.min(1, dt * 3);
      rig.armL.rotation.x += (want - rig.armL.rotation.x) * k;
      rig.armR.rotation.x += (want - rig.armR.rotation.x) * k;
      const lean = st && st.pose === 'board' ? -0.08 : 0;                 // 「寫完會站在板前看一會兒」: head up at the board
      rig.torso.rotation.x += (lean - rig.torso.rotation.x) * k;
    }};
  }

  // name plates: one sprite per NPC, redrawn on language change
  const plates = {};
  for (const id of Object.keys(R)){
    const {tex, redraw} = makeCanvasTex(T, 512, 128, (g, w, h) => {
      g.fillStyle = 'rgba(10,12,18,.74)'; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 18); g.fill();
      g.textAlign = 'center'; g.fillStyle = COLOUR[id]; g.font = '700 44px "Microsoft JhengHei","PingFang TC",system-ui,sans-serif';
      g.fillText(G.t('dialogue.' + id + '.name'), w / 2, 58);
      g.fillStyle = '#b9b2a3'; g.font = '26px "Microsoft JhengHei","PingFang TC",system-ui,sans-serif';
      g.fillText(G.t('dialogue.' + id + '.role'), w / 2, 100, w - 24);
    });
    const sm = new T.SpriteMaterial({map: tex, transparent: true, depthWrite: false}); fogMats.push(sm);
    const sp = new T.Sprite(sm); sp.scale.set(2.2, 0.55, 1); sp.position.set(0, 2.45, 0); R[id].g.add(sp);
    refresh.push(redraw);
  }
  return R;
}
