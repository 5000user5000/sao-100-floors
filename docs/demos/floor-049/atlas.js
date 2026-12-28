// The supplied floor plan is schematic. Only the survey layer tracks game coordinates.
// Game x grows to the WEST and z to the SOUTH; the page is drawn north up, east on the right (the minimap's too), so toMap flips x and nothing else does. Metres, measured from the disc centre.
import * as T from './render/terrain.js';
import {village,hunt,falls,stream,tracks} from './render/lowlands.js';
import {lake,cave,shore} from './render/basin.js';
import {northTrails,court,ropeway} from './render/north.js';
import {training,orchard,flax,crossing,southGate,hollowLots, ridgeLots, terraceBand} from './scenes/hollow-layout.js';
import {stoneAt} from './world-engine.js';

export const DIAMETER_M = 5200;        // floors/floor-049/README.md frontmatter: diameter_km 5.2
export const RADIUS = DIAMETER_M / 2;
const CENTRE_Z = 75;                   // the disc is centred on the valley, rim to rim: north rim -472 (42 + 430), south rim 620 (290 + 330) -> middle 74
const MID_SLOPE_M = 190;               // environment.yaml vertical_bands: mid_slope (the lantern station's shelf); same value as terrain.js
const GATE_Z = 28;                     // centre of the 140 m pass gate (terrain.js GATE_C)
const CLIFF_M = [110, 260];            // estimates: how far past the tower's back face the west-cliff scree slope and the mirror-pillar base lie (README gives order only)

/** Pure. The disc's centre in game metres: the road's midpoint (stone 4.5) and the valley's rim-to-rim middle. */
export const centre = spec => ({x: spec.stoneGapM * (spec.stones - 1) / 2, z: CENTRE_Z});

/** Pure. The 15 named places, game metres. src: 'game' = taken from the sites the 3D scene uses, 'band' = from a README height band, 'est' = README gives the order but no distance. */
export function atlasPlaces(spec){
  const hl = hollowLots(T.pillarSites(spec)), rl = ridgeLots(T.rampHeadX()), tw = T.towerSite(spec), mid = (r, k) => ({x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2, ...k});
  let a = null, b = null;   // the mid-slope shelf north of the road: where the ground sits at the 190 m band
  for (let z = -42; z > -470; z -= 2) if (Math.abs(T.valleyHeight(centre(spec).x, z, spec, false) - MID_SLOPE_M) < 3){ a ??= z; b = z; }
  const stZ = a === null ? -246 : (a + b) / 2, stX = rl.reserved.register.x0 + 10, back = tw.face + tw.gd;
  const tb = terraceBand(rl, spec, T);   // the terraces are on the cliff face NORTH of the street, measured off the terrain, not estimated
  return [
    {id: 'town', x: rl.xc, z: (rl.Z.rail + rl.Z.deckEnd) / 2, src: 'game', w: rl.X1 - rl.X0, h: rl.Z.deckEnd - rl.Z.rail},
    {id: 'dome', x: rl.dome.x, z: rl.dome.z, src: 'game'},
    mid(rl.reserved.register, {id: 'register', src: 'game'}),
    mid(rl.reserved.oil, {id: 'oil', src: 'game'}),
    mid(rl.reserved.tea, {id: 'tea', src: 'game'}),
    mid(rl.reserved.gateMouth, {id: 'gate', src: 'game'}),
    {id: 'ramp', x: T.terrainBounds(spec).x0 / 2 + 50, z: T.roadZ(-450), src: 'game'},   // the ramp climbs from stone 1 (x 0) out to x -900
    {id: 'station', x: stX, z: stZ, src: 'band'},
    {id: 'cellar', x: stX + 90, z: stZ, src: 'est'},
    {id: 'hollow', x: (hl.hx0 + hl.hx1) / 2, z: (hl.hz0 + hl.hz1) / 2, src: 'game', w: hl.hx1 - hl.hx0, h: hl.hz1 - hl.hz0},
    {id: 'terraces', x: (tb.x0 + tb.x1) / 2, z: (tb.zTop + tb.zBot) / 2, src: 'game', w: tb.x1 - tb.x0, h: tb.zTop - tb.zBot},
    {id: 'beam', x: centre(spec).x, z: T.roadZ(centre(spec).x), src: 'game'},
    {id: 'scree', x: back + CLIFF_M[0], z: GATE_Z, src: 'est'},
    {id: 'tower', x: tw.gx, z: GATE_Z, src: 'game', w: tw.gd, h: 140},
    {id: 'base', x: back + CLIFF_M[1], z: GATE_Z, src: 'est'}
  ];
}

/** Pure. A game point as seen on the map: metres from the disc centre, east on the right (x flipped), south down. */
export const toMap = (spec, p) => { const c = centre(spec); return {x: c.x - p.x, y: p.z - c.z}; };
/** Pure. The angle the 'you' arrow is drawn at (radians): heading runs from +x (west) toward +z (south); west is on the left of the page. */
export const youAngle = h => Math.PI - h;

/** Pure. The words of the map's accessible name, in walking order east to west. */
export const ORDER = ['gate', 'town', 'register', 'dome', 'tea', 'oil', 'terraces', 'ramp', 'station', 'cellar', 'hollow', 'beam', 'tower', 'scree', 'base'];

// Where each label sits (metres from the disc centre, map x: east on the right) and which way it is anchored; a leader line joins it to its marker when it is not right beside it.
// The town sits at the east end of the ridge (its gate is the ramp head), so its labels are 1650 map-metres right of the disc centre.
const LABEL = {
  gate: [2250, 380, 'middle'], register: [2050, 960, 'middle'], dome: [1650, 790, 'middle'], tea: [800, 790, 'middle'], oil: [1050, 960, 'middle'],
  town: [1650, 470, 'middle'], terraces: [1250, 300, 'middle'], ramp: [2050, 60, 'middle'],   // south of the road: the ramp is walkable now, and the 'you' label rides along it just north of the old spot
  station: [2060, -240, 'start'], cellar: [1430, -560, 'end'], beam: [-300, -330, 'end'], hollow: [2200, 200, 'middle'],
  tower: [-1450, -470, 'middle'], scree: [-1900, 330, 'middle'], base: [-2200, -300, 'middle']
};

const NS = 'http://www.w3.org/2000/svg', AMBER = '#ffd27a', INK = '#0b0e14', PAPER = '#f3ecdc';
const el = (tag, attrs = {}, kids = []) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); kids.forEach(c => e.append(c)); return e; };

/** Browser only. Builds the button and the overlay, wires N / Esc; waits for the game to be running. */
export function mountAtlas(G){
  const view = document.getElementById('view'), css = document.createElement('style');
  css.textContent = `
#atlasbtn[hidden]{display:none}
#atlasbtn{position:absolute;right:10px;top:calc(10px + min(176px,44vh) + 8px);z-index:5;width:46px;margin:0;padding:0;display:flex;flex-direction:column;align-items:center;gap:1px;background:none;border:0;color:#fff;font-family:inherit}
#atlasbtn .ic{display:grid;place-items:center;width:44px;height:44px;border-radius:50%;background:rgba(21,37,61,.57);border:1px solid rgba(255,255,255,.75);box-shadow:0 3px 14px rgba(20,34,49,.25),inset 0 0 0 3px rgba(255,255,255,.11)}
#atlasbtn svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
#atlasbtn .key{font-size:10px;line-height:11px;letter-spacing:.04em;text-shadow:0 1px 4px #000,0 0 8px #000}
#atlasbtn[aria-expanded="true"] .ic,#atlasbtn:active .ic{background:#8a5a1b;border-color:#ffae52}
body.touch #atlasbtn .key{display:none}
#atlas{position:absolute;inset:0;z-index:13;display:none;flex-direction:column;align-items:center;background:rgba(8,10,14,.93);outline:none;box-sizing:border-box;padding-bottom:44px}
#atlas.open{display:flex}
#atlas header{align-self:stretch;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px 12px 0 58px;font-weight:700;letter-spacing:.06em;color:${AMBER}}
#atlas header button{width:44px;height:44px;margin:0;padding:0;border-radius:50%;font-size:22px;line-height:1;background:rgba(21,37,61,.57);border:1px solid rgba(255,255,255,.75);color:#fff}
#atlas header button:focus-visible,#atlasbtn:focus-visible .ic{outline:3px solid #fff;outline-offset:2px}
#atlas header .layer{font-size:14px;border-radius:20px;width:auto;padding:0 14px;white-space:nowrap}
#atlas img{flex:1;width:100%;min-height:0;object-fit:contain;padding-top:6px}
#atlas svg{flex:1;min-height:0;width:100%;max-width:100vh}
#atlas .pulse{animation:atlasPulse 1.6s ease-out infinite;transform-box:fill-box;transform-origin:center}
@keyframes atlasPulse{from{opacity:.9;transform:scale(.6)}to{opacity:0;transform:scale(1.7)}}
@media (prefers-reduced-motion:reduce){#atlas .pulse{animation:none;opacity:.5}}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}`;
  document.head.append(css);
  const btn = Object.assign(document.createElement('button'), {id: 'atlasbtn', type: 'button', hidden: true});
  btn.setAttribute('aria-controls', 'atlas'); btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-keyshortcuts', 'N');
  btn.innerHTML = '<span class="ic"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 3v3M3 12h3M12 18v3M18 12h3"/><circle cx="12" cy="12" r="1.6"/></svg></span><span class="key" aria-hidden="true">N</span>';
  const dlg = document.createElement('div'); dlg.id = 'atlas'; dlg.tabIndex = -1; dlg.setAttribute('role', 'dialog'); dlg.setAttribute('aria-modal', 'true');
  const title = document.createElement('span'), close = Object.assign(document.createElement('button'), {type: 'button', textContent: '×'});
  const head = document.createElement('header'); const layer=Object.assign(document.createElement('button'),{type:'button',className:'layer'});
  const plan=Object.assign(new Image(),{src:new URL('./floor-plan.jpg',import.meta.url).href});
  let survey=false;
  function showLayer(){
    const zh=document.documentElement.lang.startsWith('zh');
    plan.alt=zh?'邁延南門進城，向北跨橋至北嶺驛站。瀑後迷宮在鏡松湖南側。':'Enter Myujen from the south. Cross north to the ridge station. The labyrinth lies south of the lake.';
    layer.textContent=survey?(zh?'全域圖':'Floor plan'):(zh?'即時定位':'Live position');
    title.textContent=survey?t('core.atlas.title'):(zh?'第 49 層 · 全域示意圖':'49 · Floor plan');
    plan.hidden=survey;
    if(svg)svg.style.display=survey?'':'none';
    if(!survey)dlg.removeAttribute('aria-label');
    last='';
  }
  layer.onclick=()=>{survey=!survey;showLayer();if(survey)place();};
  head.append(title, layer, close);
  const desc = Object.assign(document.createElement('p'), {id: 'atlas-desc', className: 'sr'});
  dlg.setAttribute('aria-labelledby', 'atlas-title'); title.id = 'atlas-title'; dlg.setAttribute('aria-describedby', 'atlas-desc');
  view.append(btn, dlg);

  let svg = null, you = null, spec = null, places = null, last = '';
  const t = G.t, name = id => t('core.atlas.' + id), isOpen = () => dlg.classList.contains('open');
  const pos = () => { const p = G.state.player; return {x: p.metres, z: p.z ?? T.roadZ(p.metres)}; };

  function build(){
    spec = G.spec; places = atlasPlaces(spec);
    const c = centre(spec), P = Object.fromEntries(places.map(p => [p.id, {...p, ...toMap(spec, p)}])), M = (x, z) => toMap(spec, {x, z});
    const road = (x0, x1) => { const pts = []; for (let x = x0; x <= x1; x += 40){ const m = M(x, T.roadZ(x)); pts.push(m.x.toFixed(0) + ',' + m.y.toFixed(0)); } return pts.join(' '); };
    const tw = T.towerSite(spec), end = T.valleyLength(spec), b = T.terrainBounds(spec), x0 = c.x - (b.x0 + 100), x1 = c.x - tw.face;   // map x of the ramp's east end and of the tower's face
    const nrim = -472 - CENTRE_Z, srim = 620 - CENTRE_Z, fn = -42 - CENTRE_Z, fs = 290 - CENTRE_Z, g0 = -42 - CENTRE_Z, g1 = 98 - CENTRE_Z;
    const s = el('svg', {viewBox: '-2950 -2980 5900 5900', role: 'img', 'preserveAspectRatio': 'xMidYMid meet'});
    s.append(el('circle', {r: RADIUS, fill: '#121722', stroke: AMBER, 'stroke-width': 18}), el('circle', {r: RADIUS - 70, fill: 'none', stroke: 'rgba(255,210,122,.3)', 'stroke-width': 6}));
    // the valley: its walls, then its floor narrowing to the 140 m gate at the pass tower
    s.append(el('polygon', {points: `${x0},${nrim} ${x1},${nrim} ${x1},${srim} ${x0},${srim}`, fill: '#262d3d'}));
    s.append(el('polygon', {points: `${x0},${fn} ${x1 + 170},${fn} ${x1},${g0} ${x1},${g1} ${x1 + 170},${fs} ${x0},${fs}`, fill: '#0d1119', stroke: 'rgba(255,210,122,.35)', 'stroke-width': 8}));
    // the ridge town's strip, and the terrace band on the cliff face just north of it. The band is 100 m deep on a 5.2 km
    // map, so nineteen separate steps would be one smear: it is drawn as the one strip it reads as, flax grey-violet.
    const town = P.town, tb = P.terraces;
    s.append(el('rect', {x: tb.x - tb.w / 2, y: tb.y - tb.h / 2, width: tb.w, height: tb.h, fill: 'rgba(111,95,120,.65)', stroke: 'rgba(255,210,122,.4)', 'stroke-width': 6}));
    s.append(el('rect', {x: town.x - town.w / 2, y: town.y - town.h / 2, width: town.w, height: town.h, rx: 30, fill: '#5b4d2c', stroke: AMBER, 'stroke-width': 10}));
    // the road: the ramp and the last stretch to the tower dashed, the 2.8 km between stone 1 and stone 8 solid
    s.append(el('polyline', {points: road(b.x0 + 100, tw.face), fill: 'none', stroke: AMBER, 'stroke-width': 22, 'stroke-dasharray': '60 50', opacity: .55}));
    s.append(el('polyline', {points: road(0, end), fill: 'none', stroke: AMBER, 'stroke-width': 36, 'stroke-linecap': 'round'}));
    // Hollow footprint, north crossing and west tower.
    const h = P.hollow; s.append(el('rect', {x: h.x - h.w / 2, y: h.y - h.h / 2, width: h.w, height: h.h, fill: 'rgba(244,246,251,.12)', stroke: '#f4f6fb', 'stroke-width': 8, 'stroke-dasharray': '24 16'}));
    const south=M(crossing.east,southGate.z), north=M(crossing.west,crossing.z);
    s.append(el('line',{x1:south.x,y1:south.y,x2:north.x,y2:north.y,stroke:PAPER,'stroke-width':22}));
    for(const p of [south,north])s.append(el('rect',{x:p.x-39,y:p.y-29,width:78,height:58,fill:AMBER,stroke:INK,'stroke-width':8}));
    const project=points=>points.map(([x,z])=>{const m=M(x,z);return m.x+','+m.y;}).join(' ');
    for(const trail of northTrails)s.append(el('polyline',{points:project(trail),stroke:'#a2b87b','stroke-width':12,fill:'none'}));
    s.append(el('polygon',{points:project(Array.from({length:48},(_,i)=>shore(i*Math.PI/24))),fill:'#308a97',stroke:'#76ece5','stroke-width':9}));
    const top=M(ropeway.x,ropeway.z),bottom=M(ropeway.endX,ropeway.endZ);
    s.append(el('line',{x1:top.x,y1:top.y,x2:bottom.x,y2:bottom.y,stroke:AMBER,'stroke-width':10,'stroke-dasharray':'22 14'}));
    s.append(el('polyline',{points:project(Array.from({length:89},(_,i)=>[-680+i*8,stream(-680+i*8)])),stroke:'#67e1eb','stroke-width':22,fill:'none'}));
    for(const line of tracks)s.append(el('polyline',{points:project(line),stroke:'#e0c483','stroke-width':9,fill:'none'}));
    const districts=[
      [hunt,1920,312,'南岸獵場','South hunt'],
      [falls,2420,-32,'瀑潭','Falls'],
      [court,1290,-1150,'西北圓庭','Northwest court'],
      [training,795,1320,'練劍場','Practice court'],[orchard,718,1115,'果園','Orchard'],
      [flax,2060,1220,'亞麻梯田','Flax fields'],[lake,2020,-1010,'鏡松湖','Mirror Pine Lake'],
      [cave,2390,-760,'瀑後迷宮','Labyrinth'],[{x:crossing.west,z:crossing.z},1630,-790,'北嶺驛站','North Ridge'],
      [{x:60,z:-500},1080,-930,'風茸原','Windgrass Plain']
    ];
    for(const [site,x,y,zh,en] of districts){
      const p=M(site.x,site.z);
      s.append(el('line',{x1:p.x,y1:p.y,x2:x,y2:y,stroke:'#f0da97','stroke-width':5}),
        el('circle',{cx:p.x,cy:p.y,r:20,fill:'#f9d681',stroke:INK,'stroke-width':5}));
      const label=el('text',{x,y,'font-size':84,'text-anchor':'middle',fill:'#ffe4ae',stroke:INK,'stroke-width':25,'paint-order':'stroke'});
      label.dataset.zh=zh;label.dataset.en=en;s.append(label);
    }
    const tr = P.tower; s.append(el('rect', {x: tr.x - 45, y: tr.y - 80, width: 90, height: 160, fill: '#2a3140', stroke: AMBER, 'stroke-width': 10}));
    for (const st of T.stoneSites(spec)){ const m = M(st.x, st.z); s.append(el('circle', {cx: m.x, cy: m.y, r: 62, fill: INK, stroke: '#fff', 'stroke-width': 10}), Object.assign(el('text', {x: m.x, y: m.y + 1, 'font-size': 84, 'font-weight': 700, fill: '#fff', 'text-anchor': 'middle', 'dominant-baseline': 'central'}), {textContent: st.n})); }
    // the named places: a dot (the hidden cellar, hollow), its label, a leader line when the label stands off
    const labels = [], dot = (p, hid) => el('circle', {cx: p.x, cy: p.y, r: 52, fill: hid ? 'none' : AMBER, stroke: hid ? AMBER : INK, 'stroke-width': hid ? 14 : 10, 'stroke-dasharray': hid ? '22 14' : ''});
    for (const id of ORDER){
      const p = P[id], [lx, ly, an] = LABEL[id];
      if (!['town', 'hollow', 'tower', 'terraces'].includes(id)) s.append(dot(p, id === 'cellar'));
      if (id === 'terraces') s.append(el('path', {d: `M${p.x - 60} ${p.y + 40}l60 -90l60 90z`, fill: AMBER, stroke: INK, 'stroke-width': 10}));
      if (Math.hypot(lx - p.x, ly - p.y) > 240) s.append(el('line', {x1: p.x, y1: p.y, x2: lx, y2: ly + (ly > p.y ? -105 : 40), stroke: 'rgba(255,236,200,.7)', 'stroke-width': 7}));
      const tx = el('text', {x: lx, y: ly, 'text-anchor': an, 'font-size': 124, 'font-weight': 700, fill: PAPER, stroke: INK, 'stroke-width': 30, 'paint-order': 'stroke', 'stroke-linejoin': 'round'}); tx.dataset.id = id; labels.push(tx); s.append(tx);
    }
    // frame furniture: north, the 1 km bar, the 5.2 km across the disc
    const bar = (x1b, x2b, y) => el('path', {d: `M${x1b} ${y - 40}V${y + 40}M${x1b} ${y}H${x2b}M${x2b} ${y - 40}V${y + 40}`, stroke: PAPER, 'stroke-width': 14, fill: 'none'});
    const fur = (x, y, key, size = 110, an = 'middle') => { const e = el('text', {x, y, 'font-size': size, 'font-weight': 700, fill: PAPER, 'text-anchor': an}); e.dataset.fur = key; labels.push(e); s.append(e); };
    s.append(bar(-2880, -1880, -2640)); fur(-2380, -2700, 'km1');
    s.append(bar(-RADIUS, RADIUS, 2780)); fur(0, 2700, 'km52');
    s.append(el('path', {d: 'M0 -2850l-60 150h120z', fill: PAPER})); fur(0, -2880, 'n', 100);
    // you: an arrow that turns with the camera, a ring that breathes
    you = el('g', {}, [el('circle', {r: 120, fill: 'none', stroke: '#fff', 'stroke-width': 14, class: 'pulse'}), el('g', {class: 'turn'}, [el('path', {d: 'M170 0L-110 105L-50 0L-110 -105Z', fill: '#fff', stroke: INK, 'stroke-width': 26, 'stroke-linejoin': 'round'})])]);
    const yl = el('text', {x: 0, y: -190, 'font-size': 124, 'font-weight': 700, fill: '#fff', stroke: INK, 'stroke-width': 30, 'paint-order': 'stroke', 'text-anchor': 'middle'}); yl.dataset.fur = 'you'; labels.push(yl);
    you.append(yl); s.append(you);
    if (svg) svg.remove(); svg = s; s.labels = labels; dlg.append(s);
  }

  const words = () => {
    for(const e of svg.querySelectorAll('[data-zh]'))e.textContent=document.documentElement.lang.startsWith('zh')?e.dataset.zh:e.dataset.en;
    for (const e of svg.labels) e.textContent = e.dataset.id ? name(e.dataset.id) : t('core.atlas.' + e.dataset.fur);
    title.textContent = t('core.atlas.title'); close.setAttribute('aria-label', t('core.atlas.close')); btn.setAttribute('aria-label', t('core.atlas.open'));
    desc.textContent = t('core.atlas.desc', {places: ORDER.map(name).join(t('core.atlas.sep'))});
    svg.setAttribute('aria-label', t('core.atlas.aria', {km: (DIAMETER_M / 1000).toFixed(1)}));
  };
  const place = () => {
    if(!survey)return;
    const p = pos(), m = toMap(spec, p), a = G.app3d.cam.heading;
    you.setAttribute('transform', `translate(${m.x.toFixed(0)} ${m.y.toFixed(0)})`);
    you.querySelector('.turn').setAttribute('transform', `rotate(${(youAngle(a) * 180 / Math.PI).toFixed(0)})`);
    const key = stoneAt(spec, p.x) + ':' + Math.round(p.x / 10);
    if (key !== last){ last = key; dlg.setAttribute('aria-label', t('core.atlas.here', {stone: stoneAt(spec, p.x), m: Math.round(p.x)})); }
  };
  let from = null;
  function open(on){
    if (on === isOpen()) return;
    if (on && !svg){ build(); words(); }
    dlg.classList.toggle('open', on); btn.setAttribute('aria-expanded', String(on));
    if (on){ showLayer(); from = document.activeElement; place(); dlg.focus(); }
    else if (from && from.isConnected) { from.focus(); from = null; }
  }
  btn.onclick = e => { open(!isOpen()); if (e.detail) btn.blur(); };   // a mouse click must not leave focus here, or Space would press the button again
  close.onclick = e => { open(false); if (e.detail) close.blur(); };
  dlg.append(head, desc, plan);
  dlg.addEventListener('keydown', e => {
    if(e.key==='Tab'){
      e.preventDefault();
      (document.activeElement===layer?close:document.activeElement===close?layer:e.shiftKey?close:layer).focus();
    }
  });
  addEventListener('keydown',e=>{
    if(isOpen() && dlg.contains(e.target) && ['Space','Enter'].includes(e.code))e.stopImmediatePropagation();
  },true);
  const available=()=>['valley','white-lamp-hollow'].includes(G.state.scene) && !G.state.ext.hollow?.talking;
  G.on('key', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || !available()) return;
    if (e.key === 'n' || e.key === 'N') open(!isOpen());
    else if (e.key === 'Escape' && isOpen()) open(false);
  });
  G.on('tick', () => {
    const on = available(); btn.hidden = !on;
    if (!on && isOpen()) open(false);
    else if (isOpen()) place();
  });
  G.on('dialogue:opened', () => open(false));
  G.on('lang:change', () => { btn.setAttribute('aria-label', t('core.atlas.open')); if (svg){words();showLayer();} });
  btn.setAttribute('aria-label', t('core.atlas.open'));
}
