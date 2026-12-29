// 小地圖與大地圖。小地圖在走路的地圖上一直看得到，北方朝上；點它（電腦也可以按 T）打開大地圖，選地點再按一次就轉移過去。
// 平面在 scene/floor-plan.mjs，怎麼畫在 ui/atlas-draw.mjs，能不能去由 core/journey.mjs 決定。眠櫻庭裡沒有地圖。
import { STOPS, skips } from '../scene/floor-plan.mjs';
import { INK, drawFloor, flower, diamond, you } from './atlas-draw.mjs';
import { buildJournal } from './journal.mjs';
import { WHERE } from '../quest/main.mjs';
import { PI, hypot, round, min, max, abs } from '../core/math.mjs';
const $ = s => document.querySelector(s),
  RANGE = 48, // 小地圖從中心到邊緣幾公尺
  RATE = 1 / 15, // 小地圖一秒最多畫幾次
  BOX = { x0: -600, x1: 250, z0: -545, z1: 568 }; // 大地圖至少要放得下的範圍

// zone()、id()：現在的區域與它的名稱；journey：轉移；free()：現在可不可以打開；go(id) → 不能走的原因（文字的代號），空字串代表出發了
// story：主線的進度（quest/main.mjs），寫在標題旁邊
export function createAtlas({ t, world, story, replay, zone, id, journey, free, go, onOpen, onClose }) {
  const mini = $('#mini'),
    disc = mini.querySelector('canvas'),
    box = $('#atlas'),
    tile = document.createElement('canvas'),
    dpr = () => min(2, devicePixelRatio || 1);
  let wait = 0,
    wide = 0, // 小地圖在畫面上多寬。介面藏起來時是 0，不能拿來除，直接不畫
    size = 0,
    tx = 1e9,
    tz = 1e9,
    seen = '',
    pick = null;
  const el = (n, cls, text) => {
    const e = document.createElement(n);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  };
  const walking = () => !!zone()?.on && id() !== 'court',
    // 城外的路石，還沒走到過
    unlit = o => !o.sealed && !journey.lit.has(o.id),
    // 鏡頭與身體的方向換成 0 朝北、順時針
    look = () => -(zone().S?.yaw ?? 0),
    face = () => PI - (zone().S?.face ?? PI);

  /* ---------- 小地圖 ---------- */
  // 平面先畫在一張三倍大的底圖上，走出一段路才重畫；每次更新只搬底圖、再畫會動的東西
  function under(x, z, k) {
    const side = size * 3;
    if (tile.width !== side) tile.width = tile.height = side;
    const c = tile.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = INK.sky;
    c.fillRect(0, 0, side, side);
    c.setTransform(k, 0, 0, k, side / 2 - x * k, side / 2 - z * k);
    drawFloor(c, k, true);
    [tx, tz] = [x, z];
  }
  function draw() {
    const z = zone(),
      p = z.game.player,
      c = disc.getContext('2d'),
      R = size / 2,
      k = R / RANGE,
      s = size / wide,
      put = (x, y) => [R + (x - p.x) * k, R + (y - p.z) * k];
    if (abs(p.x - tx) > RANGE * 0.9 || abs(p.z - tz) > RANGE * 0.9) under(p.x, p.z, k);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.save();
    c.beginPath();
    c.arc(R, R, R, 0, PI * 2);
    c.clip();
    c.drawImage(tile, R - tile.width / 2 + (tx - p.x) * k, R - tile.height / 2 + (tz - p.z) * k);
    for (const o of STOPS) {
      const [x, y] = put(o.x, o.z);
      if (o.zone === id() && hypot(x - R, y - R) < R && hypot(o.x - p.x, o.z - p.z) > 5)
        flower(c, x, y, 5.4 * s, unlit(o) ? INK.dark : INK.petal);
    }
    for (const m of z.marks?.() ?? []) {
      const [x, y] = put(m.x, m.z);
      if (hypot(x - R, y - R) > R) continue;
      if (m.kind === 'goal') diamond(c, x, y, 5.6 * s, INK.goal);
      else if (m.kind === 'folk') {
        c.fillStyle = INK.folk;
        c.beginPath();
        c.arc(x, y, 2.4 * s, 0, PI * 2);
        c.fill();
      } else diamond(c, x, y, 4.6 * s, INK.foe, m.kind === 'still');
    }
    you(c, R, R, 6.2 * s, face(), look());
    c.restore();
  }
  const measure = () => {
    const want = round(wide * dpr());
    if (!want || want === size) return;
    size = disc.width = disc.height = want;
    tx = 1e9;
  };

  /* ---------- 大地圖 ---------- */
  const at = (w, h) => {
    const k = min(w / (BOX.x1 - BOX.x0), h / (BOX.z1 - BOX.z0));
    return { k, x: w / 2 - ((BOX.x0 + BOX.x1) / 2) * k, y: h / 2 - ((BOX.z0 + BOX.z1) / 2) * k };
  };
  function plan() {
    const pane = box.querySelector('.plan'),
      c = pane.querySelector('canvas'),
      w = pane.clientWidth,
      h = pane.clientHeight,
      s = dpr(),
      m = at(w, h),
      place = (e, x, z) => {
        e.style.left = (m.x + x * m.k).toFixed(1) + 'px';
        e.style.top = (m.y + z * m.k).toFixed(1) + 'px';
      };
    if (!w || !h) return;
    c.width = round(w * s);
    c.height = round(h * s);
    const g = c.getContext('2d');
    g.fillStyle = INK.sky;
    g.fillRect(0, 0, c.width, c.height);
    g.setTransform(m.k * s, 0, 0, m.k * s, m.x * s, m.y * s);
    drawFloor(g, m.k, false);
    for (const e of pane.querySelectorAll('[data-x]')) place(e, Number(e.dataset.x), Number(e.dataset.z));
  }
  const why = o => journey.why(o.id),
    far = (o, p) =>
      o.sealed
        ? t('map.shut')
        : unlit(o)
          ? t('map.dark')
          : journey.here(o.id)
            ? t('map.here')
            : `${round(hypot(o.x - p.x, o.z - p.z))} m`;
  function choose(k, quiet) {
    if (k && k === pick && !quiet) return leave();
    pick = k;
    for (const b of box.querySelectorAll('[data-id]')) {
      const on = b.dataset.id === k;
      b.classList.toggle('on', on);
      if (b.matches('.stops *')) b.setAttribute('aria-pressed', on);
    }
    const o = STOPS.find(s => s.id === k),
      no = o ? why(o) : '',
      over = o && !no ? skips(k, world.yielded).map(i => i + 1) : [],
      yes = box.querySelector('.primary');
    tell(
      !o
        ? t('map.pick')
        : t(o.note) + (over.length ? t('map.over', { n: over.join(t('map.and')) }) : '') + (no && !o.sealed ? ' ' + t(no) : ''),
      !!no,
    );
    yes.disabled = !o || !!no;
    yes.textContent = o && !o.sealed ? t('map.goTo', { place: t(o.name) }) : t('map.go');
  }
  const tell = (text, bad) => {
    const e = box.querySelector('.why');
    e.textContent = text;
    e.classList.toggle('bad', !!bad);
  };
  function leave() {
    const o = STOPS.find(s => s.id === pick);
    if (!o) return;
    const no = go(pick);
    if (no) return tell(t(no), true);
    box.close();
  }
  function build() {
    const head = el('header'),
      h2 = el('h2', '', t('map.title')),
      pane = el('div', 'plan'),
      list = el('div', 'stops'),
      row = el('div', 'row'),
      yes = el('button', 'primary'),
      no = el('button', '', t('map.close')),
      p = zone().game.player;
    h2.id = 'atlasTitle';
    head.append(h2, el('p', 'at', t('map.at', { place: zone().here })), buildJournal({ t, story, again: replay }));
    pane.setAttribute('aria-hidden', 'true');
    pane.append(el('canvas'));
    for (const [k, x, z] of [
      ['hillName', -430, -250],
      ['roadName', 34, -320],
      ['cityName', -300, 470],
    ]) {
      const e = el('span', 'area ' + k, t('map.' + k));
      Object.assign(e.dataset, { x, z });
      pane.append(e);
    }
    const me = el('i', 'me');
    Object.assign(me.dataset, { x: p.x, z: p.z });
    me.style.setProperty('--turn', face().toFixed(3) + 'rad');
    list.setAttribute('role', 'group');
    list.setAttribute('aria-label', t('map.pick'));
    for (const o of STOPS) {
      // 地圖上的花和下面的按鈕是同一件事；鍵盤與報讀軟體用按鈕就好
      const state = o.sealed ? 'sealed' : unlit(o) ? 'dark' : '',
        pin = el('button', `pin ${o.side} ${state}`),
        b = el('button', state);
      pin.type = b.type = 'button';
      pin.tabIndex = -1;
      pin.append(el('i'), el('span', '', t(o.name)));
      b.append(el('strong', '', t(o.name)), el('em', '', far(o, p)));
      Object.assign(pin.dataset, { id: o.id, x: o.x, z: o.z });
      b.dataset.id = o.id;
      pin.onclick = b.onclick = () => choose(o.id);
      pane.append(pin);
      list.append(b);
    }
    // 主線下一步在哪裡
    const aim = story.next && WHERE[story.next];
    if (aim) {
      const e = el('i', 'aim');
      Object.assign(e.dataset, { x: aim.x, z: aim.z });
      pane.append(e);
    }
    pane.append(me);
    sizes.disconnect();
    sizes.observe(pane);
    list.firstElementChild.autofocus = true;
    yes.type = no.type = 'button';
    yes.onclick = leave;
    no.onclick = () => box.close();
    const note = el('p', 'why');
    note.setAttribute('role', 'status');
    row.append(note, yes, no);
    box.replaceChildren(head, pane, list, row);
    choose(null);
  }
  box.addEventListener('close', () => onClose());
  box.addEventListener('keydown', e => {
    if (e.code === 'KeyT' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault();
      e.stopPropagation(); // 不然外面又會把它打開
      return box.close();
    }
    const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.code],
      all = [...box.querySelectorAll('.stops button')],
      i = all.indexOf(document.activeElement);
    if (!step || i < 0) return;
    e.preventDefault();
    all[max(0, min(all.length - 1, i + step))].focus();
  });
  addEventListener('resize', measure);
  // 寬度變了瀏覽器會來說，不必每次畫都去問（問了它就得當場重新排版）
  new ResizeObserver(() => (wide = disc.clientWidth)).observe(disc);
  // 圖的大小變了就重畫：轉手機、字變多把圖擠小
  const sizes = new ResizeObserver(() => box.open && plan());
  mini.onclick = () => show();
  function show() {
    if (box.open || !walking() || journey.moving || !free()) return;
    build();
    onOpen();
    box.showModal();
    plan();
  }
  return {
    show,
    get open() {
      return box.open;
    },
    // 每格呼叫；小地圖一秒最多重畫十五次
    update(dt, lang) {
      const on = walking();
      if (mini.hidden === on) {
        mini.hidden = !on;
        document.body.classList.toggle('mapped', on);
        wait = 1;
        tx = 1e9;
      }
      if (seen !== lang) {
        seen = lang;
        mini.setAttribute('aria-label', t('map.title'));
        mini.querySelector('b').textContent = t('map.open');
      }
      if (!on || (wait += dt) < RATE) return;
      wait = 0;
      measure();
      if (size && wide) draw();
    },
  };
}
