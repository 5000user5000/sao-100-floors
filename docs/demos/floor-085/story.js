// 第 85 層劇情：NPC、互動點、對話框（下一句／跳過）、選擇、任務追蹤與目標標記、水流機關房的導板與石脊。
import * as T from '../floor-041/three.module.min.js';
import { GLTFLoader } from '../floor-010/vendor/loaders/GLTFLoader.js';
import { NODES, heightAt } from './data.js';
import { NPCS, SPOTS, STEPS, SLUICE, onRidge } from './quest.js';

const $ = (id) => document.getElementById(id);
const node = (id) => NODES.find((n) => n.id === id);

// NPC 替身：沿用第 024 層的村民 glb（Idle 動作）；手機或載入失敗時用簡易人形（第 85 層尚無專屬 NPC 模型）
async function npcFigure(id, def, lowSpec) {
  try {
    if (lowSpec) throw new Error('low'); // 手機：省三角形，用簡易人形
    const gl = await new GLTFLoader().loadAsync(`../floor-024/${def.model}.glb`);
    const g = gl.scene; const mixer = new T.AnimationMixer(g);
    const idle = gl.animations.find((a) => a.name === 'Idle'); if (idle) mixer.clipAction(idle).play();
    return { g, mixer };
  } catch {
    const g = new T.Group(), m = new T.MeshLambertMaterial({ color: id === 'heqing' ? '#6f8f4a' : id === 'cenzhou' ? '#3d5f86' : '#8a7a62' });
    const b = new T.Mesh(new T.CapsuleGeometry(0.3, 0.9, 4, 8), m); b.position.y = 0.9;
    const h = new T.Mesh(new T.SphereGeometry(0.22, 10, 8), new T.MeshLambertMaterial({ color: '#f0d2b8' })); h.position.y = 1.7;
    g.add(b, h);
    return { g, mixer: null };
  }
}

export class Story {
  constructor({ scene, quest, hud, collider, state, lowSpec, onTravel, fight }) {
    Object.assign(this, { scene, quest, hud, collider, state, lowSpec, onTravel, fight });
    this.npcs = {}; this.open = false; this.lines = []; this.choice = null; this.near = null;
    this.box = $('dialog'); this.who = $('dwho'); this.text = $('dtext'); this.choices = $('dchoices');
    $('dnext').onclick = () => this.next();
    $('dskip').onclick = () => this.skip();
    $('prompt').onclick = () => this.interact();
    this.tracker = $('tracker');
    // 目標標記
    this.marker = new T.Mesh(new T.OctahedronGeometry(0.6), new T.MeshBasicMaterial({ color: '#ffd24a', fog: false }));
    this.marker.scale.set(1, 1.6, 1); scene.add(this.marker);
    this.buildSluice();
    this.paintTracker();
  }
  async loadNpcs() {
    await Promise.all(Object.entries(NPCS).map(async ([id, def]) => {
      const f = await npcFigure(id, def, this.lowSpec);
      f.g.position.set(def.x, heightAt(def.x, def.y), -def.y); f.g.name = `npc_${id}`;
      this.scene.add(f.g); this.npcs[id] = { ...f, def };
      this.collider.addCircle(def.x, def.y, 0.45, 'npc');
    }));
  }
  buildSluice() {
    const { c, u, p, halfLen, halfW } = SLUICE, h = heightAt(c.x, c.y);
    const rot = Math.atan2(p.y, p.x);
    const g = new T.Group(); g.position.set(c.x, h, -c.y); g.rotation.y = rot; this.scene.add(g);
    const water = new T.Mesh(new T.BoxGeometry(halfLen * 2, 0.2, halfW * 2), new T.MeshLambertMaterial({ color: '#3fa6c8', transparent: true, opacity: 0.85 }));
    const bed = new T.Mesh(new T.BoxGeometry(halfLen * 2, 0.2, halfW * 2 + 1), new T.MeshLambertMaterial({ color: '#4c5a5e' }));
    bed.position.y = -0.9;
    const ridge = new T.Mesh(new T.BoxGeometry(2.2, 0.5, halfW * 2 + 0.8), new T.MeshLambertMaterial({ color: '#d8dee0' }));
    const side = new T.Mesh(new T.BoxGeometry(halfLen * 2, 0.15, 1.4), new T.MeshLambertMaterial({ color: '#3fa6c8', transparent: true, opacity: 0.4 }));
    side.position.set(0, 0.2, -halfW - 1.6);
    g.add(bed, water, ridge, side);
    // 導板與拉桿
    const plate = new T.Mesh(new T.BoxGeometry(2.6, 1.8, 0.25), new T.MeshLambertMaterial({ color: '#c8b27a' }));
    plate.position.set(SPOTS.plate.x, heightAt(SPOTS.plate.x, SPOTS.plate.y) + 0.9, -SPOTS.plate.y);
    const lever = new T.Group(), lh = heightAt(SPOTS.lever.x, SPOTS.lever.y);
    const base = new T.Mesh(new T.BoxGeometry(0.8, 0.5, 0.8), new T.MeshLambertMaterial({ color: '#6e6a62' }));
    const arm = new T.Mesh(new T.CylinderGeometry(0.12, 0.12, 2.2, 6), new T.MeshLambertMaterial({ color: '#5a4a3c' })); arm.position.y = 1.1;
    const knob = new T.Mesh(new T.IcosahedronGeometry(0.3), new T.MeshBasicMaterial({ color: '#ffd080' })); knob.position.y = 2.2;
    const armG = new T.Group(); armG.add(arm, knob); armG.position.y = 0.25; lever.add(base, armG);
    lever.position.set(SPOTS.lever.x, lh, -SPOTS.lever.y);
    this.scene.add(plate, lever);
    this.sl = { water, ridge, plate, armG };
    // 碰撞：未退水時整條主槽擋路；退水後只留石脊
    const C = this.collider;
    this.blockFull = C.addBox(c.x, c.y, halfLen, halfW, rot, 'channel');
    const off = (halfLen + 1.4) / 2;
    this.blockSides = [-1, 1].map((s) => C.addBox(c.x + p.x * s * (off + 0.2), c.y + p.y * s * (off + 0.2), (halfLen - 1.4) / 2, halfW, rot, 'channel'));
    this.syncSluice(true);
  }
  syncSluice(instant = false) {
    const open = this.quest.ridgeOpen, fixed = this.quest.flag('flag_f085_ridge_open');
    this.blockFull.off = open; for (const b of this.blockSides) b.off = !open;
    this.sl.waterY = open ? -0.7 : 0.15; this.sl.ridgeY = open ? 0.1 : -0.6;
    this.sl.plate.rotation.y = this.quest.s.sluice.plate || fixed ? 1.1 : 0;
    this.sl.armG.rotation.z = fixed ? 1.0 : 0;
    if (instant) { this.sl.water.position.y = this.sl.waterY; this.sl.ridge.position.y = this.sl.ridgeY; }
  }
  // ── 對話 ──
  say(lines, choice = null) {
    this.lines = lines.slice(); this.pendingChoice = choice; this.open = true;
    this.box.classList.add('on'); this.choices.innerHTML = '';
    this.next();
  }
  next() {
    if (!this.open) return;
    if (this.lines.length) {
      const [who, txt] = this.lines.shift();
      this.who.textContent = who; this.text.textContent = txt;
      $('dnext').style.display = ''; $('dskip').style.display = '';
      return;
    }
    if (this.pendingChoice) return this.showChoice(this.pendingChoice);
    this.close();
  }
  // 跳過：只略過台詞，顯示一行目標；選擇與調查不代做
  skip() {
    if (!this.open) return;
    this.lines = [];
    if (this.pendingChoice) return this.showChoice(this.pendingChoice);
    this.close();
    const s = this.quest.step; if (s.id !== 'done') this.hud.flash(`目標：${s.goal}${s.where ? `（${s.where}）` : ''}`);
  }
  showChoice(ch) {
    this.pendingChoice = null; this.choice = ch;
    this.who.textContent = '選擇'; this.text.textContent = ch.id === 'lights' ? '在巡路圖上，第四盞燈該怎麼走？' : ch.id === 'follow' ? '要沿哪一條槽逆流而上？' : '導板要轉向哪條槽？';
    $('dnext').style.display = 'none'; $('dskip').style.display = 'none';
    this.choices.innerHTML = '';
    ch.options.forEach((o, i) => {
      const b = document.createElement('button'); b.textContent = `${i + 1}. ${o}`; b.dataset.choice = i;
      b.onclick = () => this.pick(i); this.choices.appendChild(b);
    });
  }
  pick(i) {
    const ch = this.choice; this.choice = null; this.choices.innerHTML = '';
    const r = this.quest.choose(ch.id, i);
    this.sfx?.play(r.pickup ? 'pickup' : 'click');
    this.syncSluice();
    this.paintTracker();
    this.say(r.lines, r.retry ? ch : null);
  }
  close() { this.open = false; this.box.classList.remove('on'); this.paintTracker(); }
  interact() {
    if (this.open) return this.next();
    const id = this.near; if (!id) return false;
    const r = this.quest.interact(id);
    this.sfx?.play(r.pickup ? 'pickup' : 'click');
    this.syncSluice(); this.paintTracker();
    this.say(r.lines, r.choice);
    if (r.travel) setTimeout(() => this.onTravel(r.travel), 50);
    return true;
  }
  paintTracker() {
    const s = this.quest.step;
    this.tracker.innerHTML = `<b>第${'一二三四五'[s.ch - 1]}章　第四盞燈往哪走</b><span>${s.goal}</span><small>${s.where}</small>`;
  }
  // 目標位置（標記用）
  target() {
    const s = this.quest.step, q = this.quest.s;
    let id = s.spot;
    if (s.id === 'lights') id = !q.seen.cenzhou ? 'cenzhou' : ['flowers', 'stone', 'slope'].find((k) => !q.lights[k]) || 'cenzhou';
    if (s.id === 'flow') id = !q.seen.shaoheng ? 'shaoheng' : !q.studs.L ? 'studL' : !q.studs.R ? 'studR' : 'inlet';
    if (s.id === 'ridge') id = !q.sluice.spied ? 'spyLever' : !q.sluice.plate ? 'plate' : 'lever';
    if (s.id === 'done') id = this.quest.flag('flag_f085_trihead_defeated') ? 'exit' : null;
    if (id) return SPOTS[id];
    if (s.node) return node(s.node);
    return null;
  }
  update(dt, t) {
    const { x, y } = this.state;
    for (const n of Object.values(this.npcs)) {
      const d = Math.hypot(x - n.def.x, y - n.def.y);
      n.g.visible = d < (this.lowSpec ? 50 : 140);
      if (!n.g.visible) continue;
      n.mixer?.update(dt);
      if (d < 8) n.g.rotation.y = Math.atan2(x - n.def.x, -(y - n.def.y)) + Math.PI;
    }
    // 最近的可用互動點
    let best = null, bd = Infinity;
    const avail = this.quest.available();
    avail.forEach((id, i) => {
      const s = SPOTS[id], d = Math.hypot(x - s.x, y - s.y);
      if (d < s.r && d < bd) { bd = d; best = id; }
    });
    if (best !== this.near) {
      this.near = best;
      const p = $('prompt');
      p.classList.toggle('on', !!best);
      if (best) p.textContent = `E　${SPOTS[best].label}`;
    }
    const tg = this.target();
    this.marker.visible = !!tg;
    if (tg) { this.marker.position.set(tg.x, heightAt(tg.x, tg.y) + 4 + Math.sin(t * 2) * 0.3, -tg.y); this.marker.rotation.y = t; }
    // 抵達節點
    const { node: nd, dist } = nearest(x, y);
    if (dist < 40 && this.quest.reachNode(nd.id)) { this.paintTracker(); this.hud.flash('抵達幻燈湖畔：找湖畔西岸的岑舟'); }
    // 固定前離開機關房（往入口方向）→ 導板復位
    const du = (x - SLUICE.c.x) * SLUICE.u.x + (y - SLUICE.c.y) * SLUICE.u.y;
    if (du < -32 && this.quest.leaveSluice(x, y)) { this.syncSluice(); this.paintTracker(); this.hud.flash('離開刻紋石室，導板復位。可從入口重做'); }
    // 水位與石脊緩動
    const sl = this.sl;
    sl.water.position.y += (sl.waterY - sl.water.position.y) * Math.min(1, dt * 1.5);
    sl.ridge.position.y += (sl.ridgeY - sl.ridge.position.y) * Math.min(1, dt * 1.5);
  }
}

function nearest(x, y) {
  let best = NODES[0], bd = Infinity;
  for (const n of NODES) { const d = Math.hypot(x - n.x, y - n.y); if (d < bd) { bd = d; best = n; } }
  return { node: best, dist: bd };
}
export { onRidge, STEPS };
