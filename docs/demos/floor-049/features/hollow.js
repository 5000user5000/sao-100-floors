// Owner: quest builder. Scene "white-lamp-hollow": the village at the pillar feet (stones 4-5), plus a "ridge" stop where
// Vela, Marrie and Penny live. Enter from the valley walk (button or E) once stopped inside the 1200-1600 m span.
import {SHADOW_M} from '../world-data.js';
import {lerp, kelvinToRGB, cycleMin} from '../world-engine.js';

export const inHollow = m => m >= SHADOW_M[0] && m <= SHADOW_M[1];
const CAST = {hollow: ['oren'], ridge: ['vela', 'marrie', 'penny']};
const SCENE = 'white-lamp-hollow', FIG = {vela: '#d9d2c0', oren: '#c9d4de', marrie: '#9fd4e6', penny: '#e6c78f'};

function btn(label, fn, extra){
  const b = document.createElement('button');
  b.textContent = label; b.onclick = fn;
  if (extra) b.style.cssText = extra;
  return b;
}

function person(ctx, x, y, h, col){
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.moveTo(x - h * .22, y); ctx.lineTo(x - h * .14, y - h * .62); ctx.lineTo(x + h * .14, y - h * .62); ctx.lineTo(x + h * .22, y); ctx.fill();
  ctx.beginPath(); ctx.arc(x, y - h * .78, h * .15, 0, 7); ctx.fill();
}
function glow(ctx, x, y, r, rgb, a){
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
}

export default {
  id: 'hollow',
  flags: {},
  install(G){
    const ext = () => G.state.ext.hollow;
    G.on('reset', () => { G.state.ext.hollow = {place: 'hollow', talking: false}; });
    G.on('dialogue:opened', () => { ext().talking = true; });
    G.on('dialogue:closed', () => { ext().talking = false; });

    const scene = {
      id: SCENE,
      pauseClock: false,
      enter(G){ ext().place = 'hollow'; G.setMsg('hollow.msg.enter'); },
      update(G){ scene.pauseClock = ext().talking; },   // the light cycle waits while someone is talking

      draw(G, ctx, W, H, {phase: p}){
        const ridge = ext().place === 'ridge', t = performance.now() / 1000;
        const [r, g, b] = kelvinToRGB(lerp(p.kelvin[0], p.kelvin[1], p.min ? p.intoMin / p.min : 0));
        const night = p.phase === 'full_night', noon = p.phase === 'direct_noon';
        const lum = night ? 0.08 : noon ? 1 : ridge ? 0.55 : 0.3;
        const sky = ctx.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, 'rgb(' + [r * lum * .5 | 0, g * lum * .5 | 0, b * lum * .6 | 0] + ')');
        sky.addColorStop(1, 'rgb(' + [r * lum * .2 | 0, g * lum * .17 | 0, b * lum * .2 | 0] + ')');
        ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
        const ground = H * .64, L = Math.min(400, W * .3), R = Math.max(L + 320, W - 500);
        ctx.font = '13px "Microsoft JhengHei",system-ui,sans-serif';

        if (ridge){
          ctx.fillStyle = 'rgba(60,44,70,.55)';
          for (let i = 0; i < 6; i++) ctx.fillRect(0, ground - 14 - i * 12, W, 6);          // flax terraces
          const cx = (L + R) / 2, rad = Math.min(250, (R - L) * .55);
          ctx.fillStyle = 'rgba(30,34,48,.8)'; ctx.beginPath(); ctx.arc(cx, ground, rad, Math.PI, 0); ctx.fill();   // dome
          ctx.strokeStyle = 'rgba(150,160,185,.45)';
          for (let i = 1; i < 12; i++){ const a = Math.PI + i * Math.PI / 12; ctx.beginPath(); ctx.moveTo(cx, ground); ctx.lineTo(cx + Math.cos(a) * rad, ground + Math.sin(a) * rad); ctx.stroke(); }
          ctx.fillStyle = 'rgb(28,24,20)'; ctx.fillRect(0, ground, W, H - ground);
          if (noon) ['#e0605a', '#e8b84a', '#5ab0a0', '#6a7ee0'].forEach((c, i) => { ctx.fillStyle = c; ctx.globalAlpha = .5; ctx.beginPath(); ctx.ellipse(L + 40 + i * (R - L) / 4, ground + 40 + (i % 2) * 24, 34, 12, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; });
        } else {
          const px1 = W * .03, pw = W * .15, px2 = Math.min(W * .62, R - 40);        // two of the four pillar feet
          ctx.fillStyle = 'rgba(46,42,38,.95)'; ctx.fillRect(px1, 0, pw, ground); ctx.fillRect(px2, 0, pw, ground);
          ctx.fillStyle = 'rgba(8,8,10,.9)'; ctx.fillRect(px1 + pw, H * .07, px2 - px1 - pw, 26);                // night beam
          ctx.fillStyle = 'rgba(110,100,86,.55)';
          for (let y = 20; y < ground; y += 34) for (const px of [px1, px2]) for (let x = px + 12; x < px + pw; x += 38){ ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill(); }
          ctx.fillStyle = 'rgb(26,22,18)'; ctx.fillRect(0, ground, W, H - ground);
          const shacks = 7, span = px2 - px1 - pw - 60;
          for (let i = 0; i < shacks; i++){
            const w = 54 + (i * 37 % 26), h = 40 + (i * 53 % 34), x = px1 + pw + 30 + i * span / shacks;
            ctx.fillStyle = ['#3a342c', '#33302c', '#40382e'][i % 3]; ctx.fillRect(x, ground - h, w, h);
            ctx.fillStyle = '#2b2824'; ctx.fillRect(x - 4, ground - h - 6, w + 8, 8);
            const flick = .8 + .15 * Math.sin(t * 3 + i * 2);
            glow(ctx, x + w / 2, ground - 14, noon ? 14 : 46, '238,243,255', (noon ? .25 : .5) * flick);
            ctx.fillStyle = '#eef3ff'; ctx.fillRect(x + w / 2 - 2, ground - 17, 4, 7);
          }
          ctx.fillStyle = 'rgba(170,158,135,.8)'; ctx.fillText(G.t('hollow.canvas.stone', {n: 4}), px1 + pw + 6, ground + 20);
          ctx.fillText(G.t('hollow.canvas.stone', {n: 5}), px2 - 62, ground + 20);
          if (noon){                                                           // direct light reaches the valley floor
            const sh = ctx.createLinearGradient(W * .7, 0, W * .35, ground);
            sh.addColorStop(0, 'rgba(255,248,225,.32)'); sh.addColorStop(1, 'rgba(255,248,225,0)');
            ctx.fillStyle = sh; ctx.beginPath(); ctx.moveTo(W * .56, 0); ctx.lineTo(W * .76, 0); ctx.lineTo(W * .46, ground); ctx.lineTo(W * .22, ground); ctx.fill();
          }
        }
        ctx.strokeStyle = 'rgba(120,104,80,.5)'; ctx.beginPath(); ctx.moveTo(0, ground); ctx.lineTo(W, ground); ctx.stroke();

        const cast = CAST[ext().place];
        cast.forEach((id, i) => {
          const x = L + 60 + (cast.length === 1 ? (R - L) * .55 : i * (R - L - 80) / (cast.length - 1)), y = ground + 30;
          person(ctx, x, y, 70, FIG[id]);
          if (id === 'oren'){ ctx.strokeStyle = '#7a6850'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 36, y - 56); ctx.lineTo(x + 36, y - 52); ctx.stroke(); ctx.lineWidth = 1; glow(ctx, x + 22, y - 18, 30, '238,243,255', .45); }
          if (id === 'marrie'){ ctx.fillStyle = '#6a737c'; ctx.beginPath(); ctx.arc(x + 36, y - 14, 15, 0, 7); ctx.fill(); }
          if (id === 'vela'){ ctx.fillStyle = '#5b4a36'; ctx.fillRect(x + 28, y - 70, 70, 44); ctx.fillStyle = '#e8e3d8'; ctx.fillText(G.t('hollow.canvas.board'), x + 31, y - 44); }
          if (id === 'penny'){ glow(ctx, x + 40, y - 58, 26, '255,180,74', .5); glow(ctx, x + 40, y - 20, 22, '238,243,255', .45); }
          ctx.fillStyle = FIG[id]; ctx.fillText(G.t('dialogue.' + id + '.name'), x - 34, y + 22);
        });
        const you = L - 10, pl = G.state.player;
        person(ctx, you, ground + 30, 70, '#8c93a0');
        if (pl.lamp !== 'dark') glow(ctx, you + 18, ground + 8, 34, pl.lamp === 'coloured' ? '255,180,74' : '238,243,255', .5);
        ctx.fillStyle = '#8c93a0'; ctx.fillText(G.t('hollow.canvas.you'), you - 8, ground + 52);
        if (noon && G.state.ext.quest.stage === 'active' && !ridge){                // the pane, catching the light
          ctx.fillStyle = 'rgba(255,250,230,.9)'; ctx.fillRect(you + 20, ground - 62, 14, 20);
        }
      }
    };
    G.registerScene(scene);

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
      } else row.appendChild(btn(t('hollow.btn.down'), () => go('hollow')));
      panel.appendChild(row);
      const time = document.createElement('div');
      time.appendChild(document.createTextNode(t('hollow.time.speed')));
      [60, 300, 1].forEach(v => { const b = btn(t('core.speed.' + v), () => { G.state.clock.speed = v; }); b.classList.toggle('active', G.state.clock.speed === v); time.appendChild(b); });
      time.appendChild(document.createElement('br'));
      time.appendChild(document.createTextNode(t('hollow.time.skip')));
      G.spec.phases.forEach((ph, i) => time.appendChild(btn(t('hollow.btn.skip', {phase: t('core.phase.' + ph.phase)}),
        () => G.setClock(Math.floor(G.state.clock.tMin / cycleMin(G.spec)) * cycleMin(G.spec) + G.spec.phases.slice(0, i).reduce((a, q) => a + q.min, 0)))));
      panel.appendChild(time);
    });

    // ---- Gate panel (valley scene only): the way in. ----
    const gate = G.panel('hollow-gate', 'valley');
    let gsig = '';
    const enter = () => {
      const pl = G.state.player;
      if (G.state.scene === 'valley' && inHollow(pl.metres) && !pl.moving) G.setScene(SCENE, {from: 'valley'});
    };
    G.on('key', e => { if ((e.key === 'e' || e.key === 'E') && !e.ctrlKey && !e.metaKey) enter(); });
    G.on('tick', () => {
      if (G.state.scene !== 'valley') return;
      const pl = G.state.player, state = !inHollow(pl.metres) ? 'far' : pl.moving ? 'moving' : 'ready';
      const s = [G.i18n.getLang(), state, state === 'far' ? Math.round(pl.metres) : ''].join('|');
      if (s === gsig) return;
      gsig = s;
      gate.textContent = '';
      const d = document.createElement('div');
      d.innerHTML = '<b>' + G.t('hollow.gate.title') + '</b><br>' + G.t('hollow.gate.' + state, {m: Math.round(pl.metres)});
      gate.appendChild(d);
      if (state === 'ready') gate.appendChild(btn(G.t('hollow.btn.enter'), enter));
    });
  }
};
