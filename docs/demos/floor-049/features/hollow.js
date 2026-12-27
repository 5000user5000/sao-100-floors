// Owner: quest builder. Scene "white-lamp-hollow": the village at the pillar feet (stones 4-5), plus Myujen on the ridge, where
// Vela, Marrie and Penny live. Two ways in from the valley walk, both button or E:
//   the Hollow, once stopped between stones 4 and 5 (shadowBand(spec));
//   Myujen, once the 900 m cargo ramp east of stone 1 has been walked up to the ridge (terrain.rampHeadX).
// README: "東端接脊上貨運坡道（貨從轉移門下來的地方）" -- the gate at the street's east end stands at the ramp's head,
// so walking back out through it returns to the valley scene at the top of the ramp (features/valley.js enter).
import {cycleMin, shadowBand} from '../world-engine.js';
import {BLEND_MIN} from '../daycycle.js';
import {rampHeadX} from '../render/terrain.js';
import {inVillage} from '../render/lowlands.js';
import {ridgeLots,onHighRoad} from '../scenes/hollow-layout.js';
import {makeHollowScene3D} from '../scenes/hollow3d.js';

export const inHollow = (spec, m) => { const [from, to] = shadowBand(spec); return m >= from && m <= to; };
export const RAMP_REACH = 60;   // m: the top of the ramp, where the ground is already at ridge height and the gate is a step away
/** Pure. True where the walk up the cargo ramp has reached the ridge and the transfer gate is in reach. */
export const atRampHead = m => m <= rampHeadX() + RAMP_REACH;

/** Pure. Is (x, z) on Myujen's ridge deck? The only way a reload can tell the ridge from the valley floor, since the
 *  hollow slice is not saved. scenes/hollow-layout.js owns the band: rail at the north lip, deckEnd past the terraces. */
export function onRidgeAt(metres, z){
  const RL = ridgeLots(rampHeadX());
  return onHighRoad(metres,z) || z != null && z >= RL.Z.rail && z <= RL.Z.deckEnd && metres >= RL.X0 - 10 && metres <= RL.X1 + 10;
}
const CAST = {hollow: ['oren'], ridge: ['vela', 'marrie', 'penny']};
const SCENE = 'white-lamp-hollow';

function btn(label, fn, extra){
  const b = document.createElement('button');
  b.textContent = label; b.onclick = fn;
  if (extra) b.style.cssText = extra;
  return b;
}

export default {
  id: 'hollow',
  flags: {},
  install(G){
    const ext = () => G.state.ext.hollow;
    G.on('reset', () => { G.state.ext.hollow = {place: 'hollow', talking: false, opening: false, brink: false}; });
    G.on('dialogue:opened', () => { ext().talking = true; });
    G.on('dialogue:closed', () => { ext().talking = false; });

    const RL = ridgeLots(rampHeadX());                       // the same street scenes/hollow3d.js builds
    const gateZ = (RL.Z.street0 + RL.Z.street1) / 2;
    const scene = {
      id: SCENE,
      pauseClock: false,
      enter(G, params){
        // Fresh arrivals use the south gate. The east transfer gate still serves freight.
        const how = params && params.from;
        // Boot restoring a save: the hollow slice is transient (talking must not persist), so where you were is read back off the
        // saved x/z instead -- the ridge deck and the Hollow are 480 m apart in height and never overlap in z. Entering must not move you.
        if (!how){ ext().place = onRidgeAt(G.state.player.metres, G.state.player.z) ? 'ridge' : 'hollow'; return; }
        const ridge = how === 'ramp' || how === 'start';
        ext().place = ridge ? 'ridge' : 'hollow';
        ext().opening = how === 'start';
        G.setMsg(how === 'start' ? 'hollow.msg.open' : ridge ? 'hollow.msg.gate' : 'hollow.msg.enter');
      },
      update(G){
        scene.pauseClock = ext().talking;                    // the light cycle waits while someone is talking
        // walking back out east through the transfer gate drops you onto the cargo ramp (the valley scene owns it)
        const pl = G.state.player;
        if (ext().place === 'ridge' && !ext().talking && pl.z != null && pl.metres < RL.X0 + 1 && Math.abs(pl.z - gateZ) < 5) G.setScene('valley', {from: 'ridge'});
        // the second beat of the opening: reaching the rail is where the README's "低頭" happens, so it is said once, the first time.
        if (ext().place === 'ridge' && !ext().brink && pl.z != null && pl.z <= RL.Z.edge){ ext().brink = true; G.setMsg('hollow.msg.brink'); }
      }
    };
    G.registerScene(scene);
    G.registerScene3D(makeHollowScene3D());

    // ---- Controls panel (hollow scene only). ----
    const panel = G.panel('hollow', SCENE);
    let sig = '';
    const go = place => { ext().place = place; G.setMsg(place === 'ridge' ? 'hollow.msg.up' : 'hollow.msg.down'); };
    G.on('tick', ({phase}) => {
      if (G.state.scene !== SCENE) return;
      const s = [G.i18n.getLang(), ext().place, G.state.ext.quest.stage, phase.phase, G.state.clock.speed].join('|');
      if (s === sig) return;
      sig = s;
      const place = ext().place, t = G.t;
      panel.textContent = '';
      const head = document.createElement('div');
      head.innerHTML = '<b>' + t('hollow.title') + '</b>・' + t('hollow.place.' + place) + '<br>' +
        '<span style="color:#b9b2a3">' + t('hollow.scene.' + place + '.' + phase.phase) + '</span>';
      panel.appendChild(head);
      const row = document.createElement('div'); row.style.margin = '8px 0';
      CAST[place].forEach(id => row.appendChild(btn(t('hollow.btn.talk', {name: t('dialogue.' + id + '.name')}), () => G.emit('dialogue:open', {npc: id}))));
      if (place === 'hollow'){
        row.appendChild(btn(t('hollow.btn.verify'), () => G.emit('quest:verify')));
        row.appendChild(btn(t('hollow.btn.up'), () => go('ridge')));
        row.appendChild(btn(t('hollow.btn.leave'), () => G.setScene('valley')));
      } else {
        row.appendChild(btn(t('hollow.btn.down'), () => go('hollow')));
        row.appendChild(btn(t('hollow.btn.ramp'), () => G.setScene('valley', {from: 'ridge'})));
      }
      panel.appendChild(row);
      const time = document.createElement('div');
      time.appendChild(document.createTextNode(t('hollow.time.speed')));
      [60, 300, 1].forEach(v => { const b = btn(t('core.speed.' + v), () => { G.state.clock.speed = v; }); b.classList.toggle('active', G.state.clock.speed === v); time.appendChild(b); });
      time.appendChild(document.createElement('br'));
      time.appendChild(document.createTextNode(t('hollow.time.skip')));
      G.spec.phases.forEach((ph, i) => time.appendChild(btn(t('hollow.btn.skip', {phase: t('core.phase.' + ph.phase)}),
        () => G.setClock(Math.floor(G.state.clock.tMin / cycleMin(G.spec)) * cycleMin(G.spec) + G.spec.phases.slice(0, i).reduce((a, q) => a + q.min, 0) + BLEND_MIN))));   // land on the plateau, not on the half-blended boundary
      panel.appendChild(time);
    });

    // ---- Gate panel (valley scene only): the way in. ----
    const gate = G.panel('hollow-gate', 'valley');
    let gsig = '';
    const enter = () => {
      const pl = G.state.player;
      if (G.state.scene === 'valley' && (inVillage(pl.metres,pl.z) || inHollow(G.spec, pl.metres)) && !pl.moving) G.setScene(SCENE, {from: 'valley'});
    };
    G.on('key', e => { if ((e.key === 'e' || e.key === 'E') && !e.ctrlKey && !e.metaKey) enter(); });
    G.on('tick', () => {
      if (G.state.scene !== 'valley') return;
      // On the cargo ramp (metres < 0) this panel would read "you are at -900 m" and fight the ridge panel beside it, so it stays empty there.
      const pl = G.state.player, state = inVillage(pl.metres,pl.z) ? (pl.moving?'moving':'ready') : pl.metres < 0 ? 'off' : !inHollow(G.spec, pl.metres) ? 'far' : pl.moving ? 'moving' : 'ready';
      const s = [G.i18n.getLang(), state, state === 'far' ? Math.round(pl.metres) : ''].join('|');
      if (s === gsig) return;
      gsig = s;
      gate.textContent = '';
      if (state === 'off') return;
      const d = document.createElement('div');
      d.innerHTML = '<b>' + G.t('hollow.gate.title') + '</b><br>' + G.t('hollow.gate.' + state, {m: Math.round(pl.metres)});
      gate.appendChild(d);
      if (state === 'ready') gate.appendChild(btn(G.t('hollow.btn.enter'), enter));
    });

    // ---- Ridge gate panel (valley scene): the head of the cargo ramp. Shown only once the climb is done. ----
    const ridge = G.panel('ridge-gate', 'valley');
    let rsig = '';
    const up = () => {
      const pl = G.state.player;
      if (G.state.scene === 'valley' && atRampHead(pl.metres) && !pl.moving) G.setScene(SCENE, {from: 'ramp'});
    };
    G.on('key', e => { if ((e.key === 'e' || e.key === 'E') && !e.ctrlKey && !e.metaKey) up(); });
    G.on('tick', () => {
      if (G.state.scene !== 'valley') return;
      const pl = G.state.player, state = !atRampHead(pl.metres) ? 'off' : pl.moving ? 'moving' : 'ready';
      const s = [G.i18n.getLang(), state].join('|');
      if (s === rsig) return;
      rsig = s;
      ridge.textContent = '';
      if (state === 'off') return;   // off the ramp head the panel is empty, so it takes no room in the column
      const d = document.createElement('div');
      d.innerHTML = '<b>' + G.t('hollow.ridge.title') + '</b><br>' + G.t('hollow.ridge.' + state);
      ridge.appendChild(d);
      if (state === 'ready') ridge.appendChild(btn(G.t('hollow.btn.toridge'), up));
    });
  }
};
