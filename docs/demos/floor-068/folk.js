// Everybody who is still here: six who will talk to you, and a great many who are waiting · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { createSequence } from '../../shared/puzzles/puzzles.js';
import { conversation } from './story.js';
import { crowd as waiting } from './level/south.js';
import { statues } from './level/north.js';
import { armours } from './level/hall.js';
import { city, moon } from './level/index.js';
import { views } from './quarry.js';
import { arm, armMaterial } from './arms.js';
import { inCity } from './surface.js';
import { canvasMap } from './materials.js';
import { t } from './words.js';

const { sin, cos, atan2, hypot, abs, min, max, PI, floor } = Math;
const wrap = a => atan2(sin(a), cos(a)), dice = (x, z, k = 1) => { const n = sin(x * 127.1 * k + z * 311.7) * 43758.5453; return n - floor(n); };

// `work` is what their hands do while nobody is near. `up` is where their eyes are.
const residents = {
  mira: { model: 'smith', at: [-11.95, 6, 48.55], yaw: -1.62, up: 1.44, prompt: t('和米拉說話', 'Talk to Mira'), work: ['knead', 'press', 1.7], view: 'south' },
  oren: { model: 'merchant', at: [13.35, 6, 50.9], yaw: PI / 2, up: 1.58, prompt: t('和奧倫說話', 'Talk to Oren'), work: ['rubOut', 'rubIn', 1.25], view: 'south' },
  holen: { model: 'guard', at: [-11.75, 6, 59.05], yaw: -1.02, up: 1.6, prompt: t('和霍倫說話', 'Talk to Holen'), work: ['hammerUp', 'hammerDown', 1.5], holds: 'hammer', view: 'south' },
  pedlar: { model: 'ranger', at: [10.05, 6, 59.1], yaw: 1.05, up: 1.5, prompt: t('和行商說話', 'Talk to the pedlar'), work: ['tally', 'tally', 3], view: 'south' },
  dagan: { model: 'kob', at: [-11.1, 0, -24.95], yaw: PI - 0.42, up: 1.62, ash: 0.34, prompt: t('和橋頭的人說話', 'Talk to the one at the bridgehead'), known: t('和達根說話', 'Talk to Dagan'), met: 'f068_met_dagan', pose: 'lean', view: 'south' },
  lighter: { model: 'lightknight', at: [0, 70, -157.6], yaw: PI, up: 1.58, ash: 0.3, prompt: t('走近點燈的人', 'Go up to the lamplighter'), known: t('和提歐說話', 'Talk to Teo'), met: 'f068_met_lighter', work: ['tend', 'talkUp', 5], view: 'sky' },
};
// The people of the city, by the models they borrow. All of them are under the same ash.
const faces = ['ranger', 'smith', 'merchant'];
const carved = 0xb7b0a2;

export function createFolk(game) {
  const { scene, cast, state, talk, audio, hud, pos, fx, save, record } = game;
  const people = {}, crowds = []; let time = 0, risen = null, rising = false, prepared = false;

  // ── The six ────────────────────────────────────────────────────────────────
  for (const [id, r] of Object.entries(residents)) {
    const p = people[id] = { id, ...r, home: r.yaw, look: null, beat: 0, facing: r.yaw };
    p.pos = new T.Vector3(...r.at); p.actor = null;
  }
  const spawn = id => {
    const p = people[id]; if (p.actor) return p.actor.loaded;
    p.actor = cast.spawn(p.model, { ash: p.ash ?? 0, holds: p.holds }); p.actor.root.position.copy(p.pos); p.actor.root.rotation.y = p.home; scene.add(p.actor.root); return p.actor.loaded;
  };
  function animate(p, dt) {
    const { actor } = p; if (!actor?.ready || !actor.root.visible) return;
    const far = hypot(pos.x - p.pos.x, pos.z - p.pos.z) + abs(pos.y - p.pos.y) * 2; if (far > 34) return;
    const to = atan2(p.pos.x - pos.x, p.pos.z - pos.z), off = wrap(to - p.home), near = far < 5.4 && abs(off) < 2, talking = p.talking;
    // The head follows you first. The rest of them turns only when you speak.
    const want = talking ? to : p.home; p.facing += wrap(want - p.facing) * min(1, dt * 4); actor.root.rotation.y = p.facing;
    let look = p.pose ?? null, rate = 6;
    if (!talking && p.work && !(near && far < 3) && !(p.id === 'lighter' && (state.f068_promise || state.f068_morning))) {
      const [a, b, span] = p.work, k = (time + p.home * 3) % span, struck = k < span * 0.56 ? 0 : 1; look = struck ? b : a; rate = p.id === 'holen' ? (struck ? 24 : 5) : 4.5;
      if (p.id === 'holen' && struck && !p.beat && far < 30) { audio.at(p.pos, 'hammer', 0.4); if (far < 22) fx.spark({ x: -10.7, y: 6.95, z: 58.4 }, 'ember', 7); }
      if (p.id === 'oren' && struck !== p.beat && far < 9) audio.at(p.pos, 'rustle', 1300, 0.035, 0.3);
      p.beat = struck;
    } else if (talking && !p.pose) { look = (time % 5.2) < 1.5 ? 'talkUp' : null; rate = 4; }
    const turn = near || talking ? max(-1, min(1, wrap(to - p.facing))) : sin(time * 0.31 + p.home) * 0.16;
    actor.show(look, { dt, rate, time: time + p.home * 5, turn, sway: 1.5, nod: talking ? sin(time * 2.3) * 0.03 : 0 });
  }

  // ── What they say ──────────────────────────────────────────────────────────
  function shot(id) {
    if (id === 'mason') { const [x, y, z, yaw] = city.sites.stele; return { ...talk.frame({ x, y, z }, yaw, { up: 0.95, back: 1.9, aside: 0.5 }) }; }
    const p = people[id], to = atan2(p.pos.x - pos.x, p.pos.z - pos.z), off = max(-0.7, min(0.7, wrap(to - p.home)));
    return talk.frame(p.pos, p.pose ? p.home : p.home + off, { up: p.up, back: id === 'lighter' ? 2.3 : 1.85 });
  }
  function speak(id) {
    const p = people[id], frame = shot(id), end = () => { if (p) p.talking = false; }; if (p) p.talking = true;
    const act = (o = {}) => {
      for (const f of o.set ?? []) state[f] = true; if (o.set) { save(); record(); } if (o.sound) audio[o.sound]?.(); if (o.give) game.give(o.give);
      if (o.next) return sheet(o.next);
      if (o.open === 'returning') game.trade.returning('oren', frame).then(end); else if (o.open === 'forge') game.trade.smith(frame, t('「放上來。」', '“Set it down here.”')).then(end); else if (o.open === 'cart') game.trade.pedlar(frame, t('「都是撿來的。價錢也是隨便定的。」', '“All of it found. I made the prices up as well.”')).then(end); else if (o.open === 'song') song(frame, end);
    };
    const sheet = q => { if (q.meet) { state[q.meet] = true; save(); } return { title: q.title, text: q.text, frame, choices: (q.choices ?? []).map(c => ({ label: c.label, sub: c.sub, main: c.main, run: () => act(c.do) })) }; };
    audio.rustle?.(1500, 0.05, 0.3); talk.say(sheet(conversation(id, state))).then(end);
  }

  // Four notes, hummed by somebody who learned them from a child. Give them back in order.
  const names = [t('低', 'Low'), t('中', 'Middle'), t('高', 'High'), t('最高', 'Highest')], tune = [2, 1, 0, 1];
  function song(frame, end) {
    let i = 0; const game4 = createSequence({ length: 4, symbols: names, maxFails: 0, hintAfter: 1, rng: () => (tune[i++ % 4] + 0.5) / 4 });
    const hum = () => tune.forEach((n, k) => setTimeout(() => talk.open && audio.note(n), 350 + k * 520)); hum();
    let line = t('他又哼了一遍。你把每個音記在心裡。', 'He hums it through again. You hold each note in your head.');
    talk.say(() => ({ title: t('四個音', 'Four notes'), frame, text: `${line}\n\n${names.map((_, k) => k < game4.state.step ? '●' : '○').join('　').slice(0, 7)}`,
      choices: [...names.map((name, k) => ({ label: name, run() {
        audio.note(k); const r = game4.input(name);
        if (r.solved) { state.f068_met_lighter = true; save(); record(); setTimeout(() => audio.chime?.(), 700); return met(frame); }
        line = r.correct ? t('他的手停了一下。', 'His hands pause.') : game4.canHint() ? t('他搖搖頭，繼續加油。\n\n（順序是：', 'He shakes his head and goes on pouring.\n\n(It goes: ') + tune.map(n => names[n]).join(t('、', ', ')) + t('）', ')') : t('他搖搖頭，繼續加油。', 'He shakes his head and goes on pouring.'); return true;
      } })), { label: t('再聽一次', 'Hear it again'), run() { hum(); return true; } }] })).then(end);
  }
  const met = frame => ({ title: t('點燈的人', 'The lamplighter'), frame, text: t('桶子停在半空中。油還在往下滴。\n\n「……誰教你的？」\n\n他轉過身來。是個十五歲的孩子，臉上全是煤煙，只有眼睛底下是乾淨的。', 'The pail stops in mid-air, still dripping.\n\n“…Who taught you that?”\n\nHe turns round. He is fifteen, black with soot except beneath the eyes.'),
    choices: [{ label: t('是在育幼庭聽來的', 'I heard it at the Foundling Court'), main: true, run: () => { speak('lighter'); } }] });

  // ── The kneeling, the carved, the armoured, the seated ─────────────────────
  const left = q => q.leaves && state[q.leaves];
  function gather() {
    const sets = Object.fromEntries(faces.map(f => [f, []]));
    waiting.forEach((q, i) => {
      const d = dice(q.x, q.z), e = dice(q.z, q.x, 1.7), first = i === 0;
      const pose = first ? 'clasp' : q.pose === 'bowed' ? (d < 0.1 ? 'fold' : d < 0.2 ? 'sag' : 'kneel') : d < 0.13 ? 'weep' : 'clasp';
      sets[first ? 'merchant' : faces[floor(e * 3)]].push({ x: q.x, y: q.y ?? 0, z: q.z, yaw: q.yaw + PI, pose, size: q.size, shade: 0.82 + d * 0.3, leaves: q.leaves, first });
    });
    return sets;
  }
  async function kneel() {
    for (const [name, places] of Object.entries(gather())) {
      if (game.signal?.aborted) return;
      const mesh = await cast.crowd(name, places, { tag: 'south' }); crowds.push(mesh); scene.add(mesh); for (const q of places) if (left(q)) mesh.userData.hide(q);
      if (rising) mesh.visible = false;
    }
  }
  // The same people, on their feet and facing the light. One of them stays where he is.
  async function rise() {
    if (prepared) return; prepared = true; risen = [];
    for (const [name, places] of Object.entries(gather())) {
      if (game.signal?.aborted) return;
      const up = places.filter(q => !left(q)).map(q => ({ ...q, close: false, pose: q.first ? 'clasp' : dice(q.x, q.z, 2.3) < 0.34 ? 'shade' : 'gaze', yaw: q.first ? q.yaw : wrap(atan2(q.x * 0.5, q.z + 150) + (dice(q.z, q.x, 3.1) - 0.5) * 0.7) }));
      const mesh = await cast.crowd(name, up, { tag: 'south', ash: 0.42 }); mesh.visible = false; scene.add(mesh); risen.push(mesh);
    }
  }
  const stony = inCity(new T.MeshStandardMaterial({ color: carved, roughness: 0.92 }), { key: ':carved' });
  // Hands folded on the pommel, the point between the feet.
  function swords(places, tag, material, size) {
    const g = arm('greatsword').geometry, mesh = new T.InstancedMesh(g, material, places.length), o = new T.Object3D();
    places.forEach((q, i) => { const s = (q.size ?? 1) * size; o.position.set(q.x - sin(q.yaw) * 0.4 * s, (q.y ?? 0) + 1.72 * s, q.z - cos(q.yaw) * 0.4 * s); o.rotation.set(PI, q.yaw, 0, 'YXZ'); o.scale.setScalar(s); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); });
    mesh.castShadow = mesh.receiveShadow = true; mesh.userData = { tag }; scene.add(mesh); crowds.push(mesh); mesh.computeBoundingSphere(); return mesh;
  }
  // Whoever keeps still among them is placed by the plan of ambushes, not here.
  const alive = new Set(city.foes.filter(f => f.among).map(f => f.among)), stands = (list, kind) => list.filter(q => !alive.has(kind + ':' + q.id));
  async function guard() {
    const stone = stands(statues, 'statue').map(q => ({ x: q.x, y: 1.05, z: q.z, yaw: q.yaw + PI, pose: 'attend', size: 1.14 })), steel = stands(armours, 'armour').map(q => ({ x: q.x, y: 0.24, z: q.z, yaw: q.yaw + PI, pose: 'attend', size: 1 }));
    const a = await cast.crowd('knight', stone, { tag: 'north', dust: carved, near: 9 }), b = await cast.crowd('knight', steel, { tag: 'hall', ash: 0, near: 9 }); for (const m of [a, b]) { scene.add(m); crowds.push(m); }
    swords(stone, 'north', stony, 1); swords(steel, 'hall', armMaterial(), 1);
  }
  async function dine() {
    const seats = Object.fromEntries(faces.map(f => [f, []])), taken = new Set(city.foes.filter(f => f.seat).map(f => f.seat));
    for (const [r, z] of [-103.6, -112].entries()) for (let i = 0; i < 11; i++) for (const s of [-1, 1]) {
      const d = dice(i * 3.1 + r, s * 7.7 + r); if (d > 0.62 || taken.has(`${r}:${i}:${s}`)) continue;
      const e = dice(i + s, r * 5 + i * 2.2); seats[faces[floor(e * 3)]].push({ x: 46.3 + i * 2.14, y: 0.02, z: z + s * 1.24, yaw: s > 0 ? 0 : PI, pose: d < 0.1 ? 'toast' : d < 0.24 ? 'slump' : 'sit', size: 0.96 + e * 0.1, shade: 0.8 + d * 0.4 });
    }
    for (const [name, places] of Object.entries(seats)) if (places.length) { const m = await cast.crowd(name, places, { tag: 'hall', ash: 0.94 }); scene.add(m); crowds.push(m); }
  }

  // Everybody the plan has put down somewhere for good.
  async function lie() {
    const sets = new Map(); for (const q of city.bodies) { const key = q.name + q.tag; if (!sets.has(key)) sets.set(key, []); sets.get(key).push(q); }
    for (const list of sets.values()) {
      if (game.signal?.aborted) return;
      const { name, tag, stone } = list[0], m = await cast.crowd(name, list.map(q => ({ x: q.at[0], y: q.at[1], z: q.at[2], yaw: q.yaw, pose: q.pose, size: q.size ?? 1, shade: 0.8 + dice(q.at[0], q.at[2]) * 0.34 })), { tag, near: stone ? 15 : 7.5, dot: stone ? 40 : 19, dust: stone ? carved : undefined });
      scene.add(m); crowds.push(m);
    }
  }

  // ── A figure on the moon ───────────────────────────────────────────────────
  const paper = canvasMap(128, g => { g.clearRect(0, 0, 128, 128); g.fillStyle = '#0b0e16'; g.beginPath(); g.arc(60, 24, 10, 0, 7); g.fill(); g.beginPath(); g.moveTo(50, 36); g.lineTo(72, 36); g.lineTo(76, 78); g.lineTo(70, 122); g.lineTo(62, 122); g.lineTo(61, 84); g.lineTo(56, 122); g.lineTo(48, 122); g.closePath(); g.fill(); g.lineWidth = 6; g.strokeStyle = '#0b0e16'; g.beginPath(); g.moveTo(70, 42); g.lineTo(86, 70); g.stroke(); g.fillRect(78, 70, 18, 20); });
  const figure = new T.Mesh(new T.PlaneGeometry(2.2, 2.2), new T.MeshBasicMaterial({ map: paper, transparent: true, toneMapped: false, fog: false, depthTest: false })); figure.visible = false; figure.renderOrder = 6; scene.add(figure);

  const ready = (async () => { await Promise.all(['mira', 'oren', 'holen', 'pedlar'].map(spawn)); })();
  // Everybody else comes in behind the first picture, one model at a time.
  ready.then(async () => {
    // A reload during the background crowd build cancels outstanding fetches.
    // Stop scheduling the remaining districts as soon as the floor is gone.
    try {
      if (game.signal?.aborted) return;
      if (state.f068_mourner_defeated) {
        rising = true; await rise();
        for (const m of risen) m.visible = true;
      } else await kneel();
      for (const load of [() => spawn('dagan'), lie, guard, dine, () => spawn('lighter')]) {
        if (game.signal?.aborted) return;
        await load();
      }
      api.full = true;
    } catch (error) {
      if (!game.signal?.aborted) console.warn('Floor 068: the crowd is thinner than it should be', error);
    }
  });

  const api = {
    ready, people, crowds, speak, full: false,
    near() {
      const out = [];
      for (const p of Object.values(people)) {
        if (!p.actor?.ready || p.gone) continue; const distance = hypot(p.pos.x - pos.x, p.pos.z - pos.z); if (distance > 2.75 || abs(p.pos.y - pos.y) > 1.4) continue;
        out.push({ id: 'talk:' + p.id, distance: distance - 0.3, range: 2.9, prompt: p.met && state[p.met] ? p.known : p.prompt, use: () => speak(p.id) });
      }
      return out;
    },
    // One of them hears the bell and gets up while nobody is looking.
    rung(id) { for (const m of crowds) for (const q of m.userData.places ?? []) if (q.leaves === 'f068_bell_' + id && !q.gone) { m.userData.hide(q); fx.shatter({ x: q.x, y: 0.6, z: q.z }, 'ash', 60); } },
    shadow(on) { figure.visible = on; figure.age = 0; }, out() { rise(); game.stage.snuff(); },
    rise() { rise(); rising = true; }, wake: rise,
    cull(eye, show) {
      const tags = views[show];
      for (const m of [...crowds, ...(risen ?? [])]) { const up = risen?.includes(m), old = rising && risen?.length === 3 && m.userData.places && m.userData.tag === 'south' && !up; m.visible = tags.includes(m.userData.tag) && !old && (!up || rising); if (m.visible) m.userData.look?.(eye); }
      for (const p of Object.values(people)) if (p.actor) p.actor.root.visible = tags.includes(p.view) && p.pos.distanceToSquared(eye) < 70 ** 2, p.actor.shade(p.pos.distanceToSquared(eye) < 32 ** 2);
    },
    update(dt) {
      time += dt; for (const p of Object.values(people)) animate(p, dt);
      if (figure.visible) {
        if (!state.f068_morning) figure.age += dt;
        figure.position.set(moon.at[0] - 4 + figure.age * 0.62, moon.at[1] - 4.6 + abs(sin(figure.age * 5)) * 0.09, moon.at[2] + 5); figure.lookAt(game.camera.position);
      }
    },
  };
  return api;
}
