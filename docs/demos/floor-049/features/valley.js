// Owner: core. The valley walk: scene "valley" (stone 1 -> 8, 180-minute light cycle, lantern, truss spiders).
import {glareStep, walkSpeed, spiderGrabs, stoneAt, totalMetres, lerp, kelvinToRGB} from '../world-engine.js';
import {SHADOW_M as SHADOW, SPIDER_EVERY_S} from '../world-data.js';

const $ = id => document.getElementById(id);
let inShadow = false;

const valley = {
  id: 'valley',

  update(G, {dtSim, phase: p}){
    const {spec, state: s} = G, pl = s.player, ext = s.ext.valley, total = totalMetres(spec);
    inShadow = pl.metres >= SHADOW[0] && pl.metres <= SHADOW[1];
    pl.glare = glareStep(spec, pl.glare, dtSim, p.phase === 'direct_noon', inShadow, null);
    if (pl.moving && pl.metres < total) pl.metres = Math.min(total, pl.metres + walkSpeed(pl.lamp) * dtSim);

    ext.spiderClock += dtSim;
    if (ext.spiderClock >= SPIDER_EVERY_S){
      ext.spiderClock = 0;
      if (spiderGrabs(p.phase, pl.metres, pl.lamp, pl.moving)){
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

  draw(G, ctx, W, H, {phase: p}){
    const {spec, state: s} = G, pl = s.player, total = totalMetres(spec), t = G.t;
    const k = lerp(p.kelvin[0], p.kelvin[1], p.min ? p.intoMin/p.min : 0);
    const [r,g,b] = kelvinToRGB(k);
    const night = p.phase === 'full_night';
    const lum = night ? 0.06 : p.phase === 'direct_noon' ? 1 : 0.3;

    const sky = ctx.createLinearGradient(0,0,0,H);
    sky.addColorStop(0, 'rgb(' + [r*lum*0.5|0, g*lum*0.5|0, b*lum*0.6|0] + ')');
    sky.addColorStop(1, 'rgb(' + [r*lum*0.16|0, g*lum*0.14|0, b*lum*0.18|0] + ')');
    ctx.fillStyle = sky; ctx.fillRect(0,0,W,H);

    const x = m => 40 + (m / total) * (W - 80);
    const ground = H * 0.72;   // 谷底約在下三分之一；說明面板已貼底，不再需要避讓

    ctx.fillStyle = 'rgba(24,20,16,.92)';
    ctx.fillRect(0,0,40,H); ctx.fillRect(W-40,0,40,H);
    const beamY = ground - (300/840) * (ground - 20);
    ctx.fillStyle = 'rgba(60,54,46,.85)'; ctx.fillRect(x(1100), beamY, x(1700)-x(1100), 10);
    ctx.fillStyle = 'rgba(72,64,54,.9)';
    for (const m of [1230, 1360, 1480, 1590]) ctx.fillRect(x(m)-5, beamY-40, 10, ground - beamY + 40);
    if (p.phase === 'direct_noon'){
      ctx.fillStyle = 'rgba(0,0,0,.45)';
      ctx.fillRect(x(SHADOW[0]), ground, x(SHADOW[1])-x(SHADOW[0]), 120);
    }
    ctx.fillStyle = 'rgba(26,22,18,1)'; ctx.fillRect(0, ground, W, H-ground);
    ctx.strokeStyle = 'rgba(120,104,80,.5)'; ctx.beginPath(); ctx.moveTo(0,ground); ctx.lineTo(W,ground); ctx.stroke();
    ctx.font = '11px ui-monospace,monospace';
    for (let i=1;i<=spec.stones;i++){
      const m = (i-1)*spec.stoneGapM, px = x(m);
      ctx.fillStyle = 'rgba(150,135,110,.8)'; ctx.fillRect(px-2, ground-14, 4, 14);
      ctx.fillStyle = 'rgba(170,158,135,.75)'; ctx.fillText(i, px-3, ground+16);
    }
    const px = x(pl.metres), py = ground - 9;
    if (pl.lamp !== 'dark'){
      const col = pl.lamp === 'coloured' ? [255,180,74] : [238,243,255];
      const rad = Math.max(26, Math.min(170, p.vis * 0.9));
      const gl = ctx.createRadialGradient(px,py,0,px,py,rad);
      gl.addColorStop(0, 'rgba(' + col + ',.55)'); gl.addColorStop(1, 'rgba(' + col + ',0)');
      ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(px,py,rad,0,7); ctx.fill();
    }
    ctx.fillStyle = pl.lamp === 'dark' ? '#6f7885' : pl.lamp === 'white' ? '#eef3ff' : '#ffc266';
    ctx.beginPath(); ctx.arc(px, py, 5, 0, 7); ctx.fill();
    if (night){
      ctx.strokeStyle = 'rgba(255,90,70,.5)'; ctx.setLineDash([5,5]);
      ctx.beginPath(); ctx.moveTo(x(SHADOW[0]), ground+3); ctx.lineTo(x(SHADOW[1]), ground+3); ctx.stroke();
      ctx.setLineDash([]);
    }
    if (inShadow && p.phase === 'direct_noon'){
      ctx.fillStyle = 'rgba(180,220,255,.8)'; ctx.fillText(t('core.canvas.shadow'), px-40, ground+34);
    }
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
