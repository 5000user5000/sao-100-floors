// Owner: core. The valley walk: scene "valley" (stone 1 -> 8, 180-minute light cycle, lantern, truss spiders).
import {glareStep, spiderGrabs, shadowBand, stoneAt, totalMetres} from '../world-engine.js';
import {SPIDER_EVERY_S} from '../world-data.js';
import {makeValleyScene3D} from '../scenes/valley3d.js';

const $ = id => document.getElementById(id);
let inShadow = false;

const valley = {
  id: 'valley',

  update(G, {dtSim, phase: p}){
    const {spec, state: s} = G, pl = s.player, ext = s.ext.valley, total = totalMetres(spec);
    const [bandFrom, bandTo] = shadowBand(spec);
    inShadow = pl.metres >= bandFrom && pl.metres <= bandTo;
    pl.glare = glareStep(spec, pl.glare, dtSim, p.phase === 'direct_noon', inShadow, null);
    // walking itself (WASD, collision, speed) is walk3d.js; this scene only reacts to where the player is

    ext.spiderClock += dtSim;
    if (ext.spiderClock >= SPIDER_EVERY_S){
      ext.spiderClock = 0;
      if (spiderGrabs(p.phase, pl.metres, pl.lamp, pl.moving, spec)){
        const back = Math.max(0, (stoneAt(spec, pl.metres) - 1) * spec.stoneGapM);
        pl.metres = back; pl.moving = false; pl.lost++;
        G.setMsg('core.msg.spider', {stone: stoneAt(spec, back)});
      }
    }

    if (pl.metres >= total){
      pl.moving = false;
      G.setMsg(pl.lamp === 'coloured' ? (pl.lost ? 'core.msg.arriveColouredLost' : 'core.msg.arriveColouredClean')
        : pl.lamp === 'white' ? 'core.msg.arriveWhite' : 'core.msg.arriveDark', {n: pl.lost});
      if (!G.getFlag('flag_f049_valley_crossed')){
        G.setFlag('flag_f049_valley_crossed', true);
        G.emit('valley:arrived', {lamp: pl.lamp, lost: pl.lost});
      }
    }
    if (p.phase === 'direct_noon' && pl.glare >= spec.glare.max && pl.metres < total && !(s.msg && s.msg.key === 'core.msg.glare'))
      G.setMsg('core.msg.glare', {max: spec.glare.max});
  },

  hud(G){
    const {spec, state: s} = G, pl = s.player, t = G.t, total = totalMetres(spec);
    $('glabel').textContent = t('core.hud.glare', {max: spec.glare.max});
    $('gnum').textContent = t('core.hud.glareValue', {n: pl.glare.toFixed(1)});
    $('gfill').style.width = (pl.glare / spec.glare.max * 100) + '%';
    $('pnum').textContent = pl.metres.toFixed(0) + ' / ' + total + ' m';
    $('pfill').style.width = (pl.metres / total * 100) + '%';
    $('state').textContent = t(pl.moving ? 'core.hud.moving' : 'core.hud.idle');
    document.querySelectorAll('[data-lamp]').forEach(b => b.classList.toggle('active', b.dataset.lamp === pl.lamp));
    document.querySelectorAll('[data-sp]').forEach(b => b.classList.toggle('active', +b.dataset.sp === s.clock.speed));
  },

  key(G, e){
    const pl = G.state.player;
    if (e.key === ' '){ e.preventDefault(); pl.moving = !pl.moving; }
    if (e.key === '1') G.setLamp('coloured');
    if (e.key === '2') G.setLamp('white');
    if (e.key === '3') G.setLamp('dark');
  }
};

export default {
  id: 'valley',
  flags: {flag_f049_valley_crossed: false},
  install(G){
    G.registerScene(valley);
    G.registerScene3D(makeValleyScene3D());
    G.on('reset', () => { G.state.ext.valley = {spiderClock: 0}; });
    document.querySelectorAll('[data-lamp]').forEach(b => b.onclick = () => G.setLamp(b.dataset.lamp));
    document.querySelectorAll('[data-sp]').forEach(b => b.onclick = () => { G.state.clock.speed = +b.dataset.sp; });
    document.querySelectorAll('[data-start]').forEach(b => b.onclick = () => {
      G.setClock(+b.dataset.start); G.state.player.glare = 0; G.setMsg(null);
    });
    $('move').onclick = () => { G.state.player.moving = !G.state.player.moving; };
    $('reset').onclick = () => { G.reset(); G.setScene('valley'); };
  }
};
