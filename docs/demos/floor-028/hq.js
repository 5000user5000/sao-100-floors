// 鐵爪聯隊本部（兩層、可進入）的互動【本計畫原創】：門（E 開關、走遠自動關）、樓層（一樓／樓梯／二樓，
// 決定地板高度與哪一層的家具會擋人）、室內燈（走遠熄成 0，燈數固定）、討伐公告板、葛雷桌上的文件、陣形地圖、狼王頭顱獎盃、
// 室內相機（不穿牆、不穿天花板）。幾何在 town-district.js 的 buildHQ。
// AI-assisted（Claude），human_curator: @clktease。
import * as THREE from 'three';

/**
 * @param hq    town-district.js 的 out.hq
 * @param hooks { bounty: () => { step, kills, need, done }, onOpen(kind), onClose(), sfx(kind) }
 */
export function createHQ(hq, hooks = {}) {
  const door = hq.door, st = hq.storey;
  const D = { open: 0, want: 0, farT: 0, hold: 0 };
  let inside = false, panel = null, lastLevel = 1;
  const $ = (id) => document.getElementById(id);

  const nearDoorBox = (x, z) => x > door.col.x0 - 0.35 && x < door.col.x1 + 0.35 && z > door.col.z0 - 0.35 && z < door.col.z1 + 0.35;
  const levelNum = () => (st.level === 2 ? 2 : 1);

  const NAME = { door: '鐵爪聯隊本部', board: '討伐公告板', desk: '葛雷的辦公桌', map: '陣形地圖桌', trophy: '狼王頭顱' };
  const LABEL = { door: () => (D.want ? '關門' : '開門'), board: () => '看討伐公告', desk: () => '翻看桌上的文件', map: () => '看地圖', trophy: () => '端詳獎盃' };
  const SUB = { door: '一樓櫃台・二樓公會長辦公室', board: '討伐令・懸賞・調查', desk: '名冊・信件・草圖', map: '狼之原的陣形與路線', trophy: '第 27 層帶回來的東西' };
  function nearest(px, pz) {
    if (st.level === 'stairs') return null;
    let best = null, bd = Infinity;
    for (const [key, pt] of Object.entries(hq.points)) {
      if (pt.lv !== levelNum()) continue;
      const d = Math.hypot(px - pt.p.x, pz - pt.p.z);
      if (d < pt.reach && d < bd) { bd = d; best = key; }
    }
    return best;
  }
  const promptHtml = (key) => `<kbd>E</kbd> ${LABEL[key]()}・<b>${NAME[key]}</b><span>${SUB[key]}</span>`;
  function toggleDoor(px, pz) {
    if (D.want && nearDoorBox(px, pz) && px > door.col.x0 && px < door.col.x1 && pz > door.col.z0 && pz < door.col.z1) return;
    D.want = D.want ? 0 : 1; D.farT = 0;
    hooks.sfx?.(D.want ? 'open' : 'close');
  }

  // ---- 面板 ----
  const card = (h, b, by) => `<div class="note-card"><b>${h}</b><p>${b}</p><i>——${by}</i></div>`;
  function render() {
    const el = $('innCard');
    if (panel === 'board') {
      const B = hooks.bounty?.() || { step: 0, kills: 0, need: 3, done: false };
      const status = B.done ? '已完成。米拉把你的名字寫進了討伐名冊。'
        : B.step <= 1 ? '還沒登記。到櫃台找米拉登記，就算正式接下。'
        : B.step === 2 ? `進行中：已擊倒 ${B.kills}/${B.need} 隻。` : '已擊倒足夠的數量。回櫃台向米拉回報。';
      const notes = [
        ['【討伐令】血狼 3 隻', `狼之原北半邊的血狼最近會跟到城門外。擊倒 3 隻回報櫃台，聯隊付賞金。獨行者也可以接。<br><em>${status}</em>`, '鐵爪聯隊・葛雷'],
        ['【懸賞】人狼斥候', '西坡斷柱後面的樹線有人狼斥候。目擊位置請告訴櫃台，不要一個人追。', '鐵爪聯隊'],
        ['【調查】狼王舊巢', '東邊針葉林深處有洞口，風從裡面吹出來帶著舊狼的味道。調查隊集合日另行公告。', '葛雷'],
        ['【招募】盾兵兩名', '能扛住血狼撲擊三次以上者。有塔盾的優先，沒有的話托爾格那裡可以訂。', '鐵爪聯隊'],
        ['【公告】出城規定', '黑旗升起、三聲鐘響，所有討伐隊立刻回城。違者這個月的賞金減半。', '索爾維（代貼）']
      ];
      el.innerHTML = `<h2>討伐公告板<span class="badge">鐵爪聯隊本部</span></h2>
        <div class="notes">${notes.map(([h, t, by]) => card(h, t, by)).join('')}</div>
        <div class="inn-row"><button id="innClose">離開（E）</button></div>`;
    } else if (panel === 'desk') {
      el.innerHTML = `<h2>葛雷的辦公桌<span class="badge">二樓・公會長辦公室</span></h2>
        <div class="notes">
          ${card('聯隊名冊（第 28 層）', '在籍 31 人。坦克 9、輸出 14、支援 8。這個月新加入 3 人，離隊 1 人（轉往第 30 層）。最後一行空著，墨水還沒乾。', '名冊')}
          ${card('一封沒寄出的信', '「……第 25 層那天，站在一起的人活下來了。我不打算再讓任何一個人一個人走出城門。凜如果看到這封信，大概會笑吧。」', '葛雷')}
          ${card('狼王舊巢草圖', '東邊森林的洞口往下約三十步，左邊有水聲，右邊是礦脈。最深處的石室地上有爪痕，數不清。圖上用紅筆圈了一個「×」。', '調查隊')}
          ${card('賞金帳', '血狼硬皮收購價維持 40 珂爾。利齒這個月改為 120——托爾格抱怨了，記下來，下個月再談。', '米拉')}
        </div>
        <div class="inn-row"><button id="innClose">放回去（E）</button></div>`;
    } else if (panel === 'map') {
      el.innerHTML = `<h2>陣形地圖桌<span class="badge">二樓・公會長辦公室</span></h2>
        <p class="note">一張畫滿紅線的狼之原地圖。北邊是崖壁與黑岩山道，中間是溪；東邊用炭筆塗黑的一大片是針葉人狼森林，旁邊寫著「×1.5」——森林裡的氣味比草原重一半。</p>
        <div class="notes">
          ${card('圓陣', '遇到狼群先收成圓陣，盾在外、輸出在內，背對背。三十人剛好。', '葛雷的筆記')}
          ${card('楔陣', '要突破的時候用楔陣，最前面兩面塔盾。先排隊形，再談別的。', '葛雷的筆記')}
          ${card('風向', '永遠站在下風。索爾維的旗子比任何斥候都準。', '葛雷的筆記')}
        </div>
        <div class="inn-row"><button id="innClose">離開（E）</button></div>`;
    } else if (panel === 'trophy') {
      el.innerHTML = `<h2>狼王頭顱<span class="badge">二樓・公會長辦公室</span></h2>
        <p class="note">黑毛、琥珀色的眼睛（是嵌進去的寶石）。底下的銅牌寫著：「第 27 層・霜牙之王。鐵爪聯隊 23 人討伐，0 人陣亡。」<br>
        銅牌最後一行被刮掉了，看得出原本刻的是「下一個：朔牙」。</p>
        <div class="inn-row"><button id="innClose">離開（E）</button></div>`;
    }
    const c = $('innClose'); if (c) c.onclick = () => close();
  }
  function open(kind) { panel = kind; render(); $('innPanel').classList.add('show'); hooks.onOpen?.(kind); }
  function close() { if (!panel) return; panel = null; $('innPanel').classList.remove('show'); hooks.onClose?.(); }

  // ---- 每幀 ----
  function update(dt, t, px, pz) {
    const lv = st.step(px, pz);
    inside = hq.inInterior(px, pz);
    // 只屬於某一層的碰撞：樓梯上兩層都不擋（樓梯側邊另有常駐的擋板）
    const L = lv === 2 ? 2 : lv === 1 ? 1 : 0;
    if (L !== lastLevel) {
      for (const c of hq.L1) { if ('off' in c) c.off = L !== 1; else c.r = L === 1 ? c.r0 : 0; }
      for (const c of hq.L2) { if ('off' in c) c.off = L !== 2; else c.r = L === 2 ? c.r0 : 0; }
      lastLevel = L;
    }
    // 門：在二樓時門板不擋（陽台門洞與一樓大門在同一條線上）
    D.hold = Math.max(0, D.hold - dt);
    D.open += (Math.max(D.want, D.hold > 0 ? 1 : 0) - D.open) * Math.min(1, dt * 5);
    door.leaf.rotation.y = D.open * 1.62;
    door.col.off = D.open > 0.55 || L !== 1;
    const dd = Math.hypot(px - door.pos.x, pz - door.pos.z);
    if (D.want && dd > 7) { D.farT += dt; if (D.farT > 4) { D.want = 0; D.farT = 0; } } else D.farT = 0;
    // 室內燈：本部 26 m 內才點
    const dc = Math.hypot(px - hq.centre.x, pz - hq.centre.z);
    const on = THREE.MathUtils.clamp((30 - dc) / 8, 0, 1);
    for (const Lt of hq.lights) {
      const f = 1 - Lt.flicker * 0.5 + Lt.flicker * 0.5 * (0.6 * Math.sin(t * 12.3) * Math.sin(t * 6.9) + 0.4 * Math.sin(t * 19.7));
      Lt.light.intensity = Lt.base * on * f;
    }
    return inside;
  }

  /** 室內相機：把「玩家→相機」縮短到牆內、該層天花板下。 */
  const tmp = new THREE.Vector3();
  function clampCamera(px, py, pz, cx, cy, cz) {
    if (!hq.inInterior(px, pz)) return [cx, cy, cz];
    const [plx, plz] = hq.toLocal(px, pz), [clx, clz] = hq.toLocal(cx, cz);
    const bx = hq.ix - 0.3, bz = hq.iz - 0.3;
    const top = (py > hq.FY1 + 2.6 ? hq.ceil2 : hq.ceil1) - 0.1, bot = py - 1.1;
    let k = 1;
    const lim = (p, c, lo, hi) => { const dv = c - p; if (Math.abs(dv) < 1e-5) return 1; return Math.max(0, ((dv > 0 ? hi : lo) - p) / dv); };
    if (Math.abs(clx) > bx) k = Math.min(k, lim(plx, clx, -bx, bx));
    if (Math.abs(clz) > bz) k = Math.min(k, lim(plz, clz, -bz, bz));
    if (cy > top) k = Math.min(k, Math.max(0, (top - py) / (cy - py)));
    k = Math.max(0.12, k);
    tmp.set(px + (cx - px) * k, Math.max(bot, py + (cy - py) * k), pz + (cz - pz) * k);
    return [tmp.x, Math.min(tmp.y, top), tmp.z];
  }

  return {
    update, nearest, promptHtml, toggleDoor, open, close, clampCamera,
    holdDoor(sec = 1.2) { D.hold = Math.max(D.hold, sec); return door.col.off; },
    get inside() { return inside; }, get panel() { return panel; }, get doorOpen() { return D.want; }, get level() { return st.level; }
  };
}
