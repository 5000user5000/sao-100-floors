// Owner: the Dawncaller boss builder. 3D half of scene "boss": cliff arena, pivot tower, four mirror masts, the rig, shadows, telegraphs.
// It only DRAWS the fight held in G.state.ext.boss (logic half: features/boss.js). Arena size, drop, telegraph seconds, impact
// diameters and the 9/9 cycle are read from that state, which comes from floors/floor-049/boss.md; nothing about the fight is copied here.
// World mapping (project frame: x = metres to the west, north is -z, y up, valley floor y 0): arena ax (west->east) -> world x = width - ax,
// arena ay (north->south) -> world z = ay - depth/2, world y = open_edge_drop_m (the cliff top). The view is the shell's third person camera
// (camera3d.js); the logic half moves the player relative to ctx.cam.heading, which this scene hands over each frame as ext.boss.heading.
// Materials here have fog: false on purpose: the valley's night fog (8 m visibility) is a valley-floor effect and would hide the whole
// 52 x 34 m cliff-top arena, its telegraphs and the 480 m drop.

import {lockedOn, tintOpacity, vignetteOpacity} from './lockcue.js';
// the lock-on tint covers the whole screen: it pulses at 1 Hz at most (flash-safe) and holds still under prefers-reduced-motion
const REDUCED_MOTION = matchMedia('(prefers-reduced-motion: reduce)');
const TOWER_H = 11.4;          // boss.md: 高 11.4 m 的鉚接鋼製樞紐塔
const MAST_LEN = 16;           // boss.md: 柱長 16 m. A mast changes ANGLE, never length, so the phase table below is elevation, not reach
const HINGE_Y = 6.4;           // height on the shaft where the four masts hinge
const MAST_ANG = [-1.0, 1.0, 2.2, -2.0];   // compass direction (rad, arena plane) of each mast; none on the line from the start position to the tower, so the tower is in view on entry
const MAST_PITCH = [0.50, 0.72, 1.08, 0.88];   // elevation (rad) per phase; phase 3 is the steepest ("四柱同時抬到各自最大仰角"), phase 4 settles back as the heat vanes open
const RUST_PITCH = 0.28;       // the fourth mast's seized bearing: one low elevation, whatever the phase
const WEIGHT_RUN = 4.4;        // travel of a counterweight: it falls as its mast rises, which is why every angle change runs a chain
const DISC_R = 1.7, NOTCHES = 24;   // boss.md: 直徑 3.4 m 主鏡，銅框上二十四道角度刻痕
const GLARE_VEIL = [0, 0.1, 0.2, 0.4, 0.82];
const TELE_FLASH = t => 0.36 + Math.sin(t * 24) * 0.22;           // as floor 015's telegraph ring

export function makeBossScene3D(K){
  const {MV, TOWER, RANGE, BACK_SHADOW, FOURTH_SHADOW, SHADOW_SETS, ZCOL, LEAF, moveParams, paneLocked, inShadow, leafOn, clamp} = K;
  let S = null;   // everything built in build()

  const hex = c => parseInt(c.replace('#', ''), 16);
  const rgb = s => { const [r, g, b] = s.split(',').map(Number); return (r << 16) | (g << 8) | b; };
  const ease = (v, to, dt, rate = 10) => v + (to - v) * (1 - Math.exp(-rate * dt));
  const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  const hash = (i, j) => { const x = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return x - Math.floor(x); };

  /* ---------------- victory light ---------------- */
  // White spiral bands that rise round the player, and three rings (purple, green, pink) that swell off the rig. Generated geometry, no assets.
  // The bands are pushed to full white so the existing bloom (post.js) lifts them; nothing here adds a pass.
  const BANDS = 20, SEG = 120, BAND_H = 30, RISE_S = 1.6, HALO_COL = [0xa66bff, 0x6bffa8, 0xff6bd0];
  function buildVictory(T, group){
    const pos = [], col = [], idx = [], TINT = [[0.85, 0.85, 0.85], [0.85, 0.85, 0.85], [0.85, 0.72, 0.85], [0.72, 0.85, 0.8]];
    for (let b = 0; b < BANDS; b++){
      const r0 = 3.5 + hash(b, 1) * 11, turns = 1.5 + hash(b, 2) * 2, ph0 = hash(b, 3) * Math.PI * 2, hw = 0.06 + hash(b, 4) * 0.22, dir = b % 2 ? 1 : -1, tint = TINT[b % 4];
      for (let k = 0; k <= SEG; k++){
        const u = k / SEG, a = ph0 + dir * u * turns * Math.PI * 2, r = r0 * (1 + 0.18 * Math.sin(u * 6 + b)), y = u * BAND_H, h = hw * (1 + u), fade = Math.min(1, u * 30) * (1 - u) ** 0.7;   // full from the floor up, so the low turns are in the view at eye height
        const x = Math.cos(a) * r, z = Math.sin(a) * r;
        pos.push(x, y - h, z, x, y + h, z); col.push(...tint.map(c => c * fade), ...tint.map(c => c * fade));
        if (k < SEG){ const i = (b * (SEG + 1) + k) * 2; idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); }
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(col, 3)); geo.setIndex(idx);
    const add = o => ({transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, side: T.DoubleSide, ...o});
    const bands = new T.Mesh(geo, new T.MeshBasicMaterial(add({vertexColors: true})));
    bands.frustumCulled = false;   // the bounding sphere is of the unscaled helix; the group grows from the floor
    S.vic = new T.Group(); S.vic.visible = false; S.vic.add(bands); S.vicBands = bands;
    S.halo = HALO_COL.map(c => { const m = new T.Mesh(S.geo.torus, new T.MeshBasicMaterial(add({color: c}))); m.frustumCulled = false; m.visible = false; group.add(m); return m; });
    group.add(S.vic);
  }
  function updateVictory(won, dt, towerTop, p){
    if (!won){ S.wonT = 0; S.vic.visible = false; S.halo.forEach(m => { m.visible = false; }); return; }
    const first = S.wonT === 0, still = REDUCED_MOTION.matches; S.wonT += dt;
    if (first) S.pos(p.x, p.y, 0, S.vic.position);
    const rise = still ? 1 : Math.min(1, S.wonT / RISE_S), k = 1 - (1 - rise) * (1 - rise);
    S.vic.visible = true; S.vic.scale.set(1, Math.max(0.02, k), 1); S.vic.rotation.y = still ? 0 : S.wonT * 0.7;
    S.halo.forEach((m, i) => {
      const u = still ? 0.2 + i * 0.25 : (S.wonT * 0.3 + i / 3) % 1;
      m.visible = true; m.position.copy(towerTop); m.scale.setScalar(1.5 + u * 26); m.material.opacity = (1 - u) * Math.min(1, S.wonT * 2);
      m.lookAt(S.ctx.camera.position);
    });
  }

  /* ---------------- build ---------------- */
  function build(ctx){
    const {THREE, group, G} = ctx;
    const T = THREE;
    S = {ctx, G, T, clock: 0, wonT: 0, sig: '', staticMeshes: [], fall: 0, yaw: 0, pose: {hoist: 0, pitch: 0, twist: 0, lean: 0, halo: 1}};
    const v3 = new T.Vector3(), up = new T.Vector3(0, 1, 0);
    S.v3 = v3;
    // Distant silhouettes never enter the arena or obscure combat markers.
    // The shared horizon luminance keeps the pass dark during full night.
    if (ctx.noiseTex){
      const horizon = new T.Mesh(new T.SphereGeometry(620,36,20), new T.ShaderMaterial({
        side:T.BackSide, depthWrite:false,
        uniforms:{grain:{value:ctx.noiseTex}, lightLevel:{value:ctx.scene.fog.color}},
        vertexShader:`varying vec3 dir;
          void main(){ dir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader:`varying vec3 dir;
          uniform sampler2D grain;
          uniform vec3 lightLevel;
          void main(){
            vec3 d=normalize(dir);
            float h=d.y;
            vec2 uv=vec2(atan(d.z,d.x)/6.2831853+.5,h);
            float cloud=textureLod(grain,uv*vec2(2.,1.65),3.2).r;
            vec3 sky=mix(vec3(1.,.41,.17),vec3(.12,.19,.43),smoothstep(.04,.58,h));
            sky+=vec3(.38,.21,.15)*smoothstep(.49,.62,cloud)*smoothstep(0.,.46,h);
            for(int i=0;i<3;i++){
              float k=float(i);
              vec2 line=vec2(uv.x*2.,.19+k*.23);
              vec3 n=textureLod(grain,line,4.).rgb;
              float ridge=.12-k*.073+(n.x-.5)*.49+abs(n.y-.5)*.18
                +.05*(textureLod(grain,line,1.5).b-.5);
              vec3 rock=mix(vec3(.34,.24,.32),vec3(.044,.054,.115),k*.48);
              rock*=.65+.6*n.z+.33*smoothstep(0.,.15,ridge-h);
              sky=mix(rock,sky,smoothstep(ridge-.003,ridge,h));
            }
            float lum=max(lightLevel.r,max(lightLevel.g,lightLevel.b));
            gl_FragColor=vec4(sky*clamp(lum*10.,.048,1.),1.);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`
      }));
      group.add(horizon);
      S.horizon=horizon;
    }

    const basic = (col, o = {}) => new T.MeshBasicMaterial({color: col, transparent: true, depthWrite: false, fog: false, side: T.DoubleSide, ...o});
    const lam = col => new T.MeshLambertMaterial({color: col, fog: false});   // no fog: the valley's night fog (8 m) would hide the telegraphs
    const flat = g => g.rotateX(-Math.PI / 2);
    S.geo = {
      circle: flat(new T.CircleGeometry(1, 48)), ring: flat(new T.RingGeometry(0.9, 1, 64)),
      rect: flat(new T.PlaneGeometry(1, 1)).translate(0.5, 0, 0),
      cyl: new T.CylinderGeometry(1, 1, 1, 14), ball: new T.SphereGeometry(1, 14, 10), box: new T.BoxGeometry(1, 1, 1),
      disc: new T.CylinderGeometry(1, 1, 0.16, 24).rotateX(Math.PI / 2),
      wall: new T.BoxGeometry(1, 1, 1).translate(0.5, 0.5, 0),
      torus: new T.TorusGeometry(1, 0.07, 8, 40), beam: new T.CylinderGeometry(1, 1, 1, 8, 1, true).translate(0, 0.5, 0),
      frame: new T.RingGeometry(0.98, 1.2, 48)   // upright (XY), so it rims the mirror disc rather than lying flat
    };
    const mesh = (geo, mat, parent, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx) => {
      const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); parent.add(m); return m;
    };
    S.mesh = mesh; S.basic = basic; S.lam = lam;
    S.arenaMat = new T.MeshLambertMaterial({fog: false});   // per-instance colours from the batcher
    group.add(new T.HemisphereLight(0xc8d6ff, 0x3a3a48, 1.6));   // the arena stays readable at any hour of the light cycle

    // arena -> world (reads the current dimensions, so a re-read boss.md moves everything consistently)
    S.dim = {w: 52, d: 34, drop: 480};
    S.pos = (ax, ay, h = 0, out = new T.Vector3()) => out.set(S.dim.w - ax, S.dim.drop + h, ay - S.dim.d / 2);

    /* shadows of the masts: dark decal + cold rim */
    S.shadows = Array.from({length: 5}, () => {
      const g = new T.Group();
      mesh(S.geo.circle, basic(0x000008, {opacity: 0.66, polygonOffset: true, polygonOffsetFactor: -2}), g);
      mesh(S.geo.ring, basic(0x8fd2ff, {opacity: 0.85, polygonOffset: true, polygonOffsetFactor: -3}), g);
      g.visible = false; group.add(g); return g;
    });

    /* telegraph zones: one pool item per zone shown at once (the current move + the impact flashes) */
    S.zones = Array.from({length: 4}, () => {
      const z = {root: new T.Group()};
      const po = {polygonOffset: true, polygonOffsetFactor: -4};
      z.circ = new T.Group(); z.circFill = mesh(S.geo.circle, basic(0xffffff, po), z.circ); z.circRing = mesh(S.geo.ring, basic(0xffffff, po), z.circ);
      z.inner = mesh(S.geo.ring, basic(0xffffff, po), z.root);
      z.rect = new T.Group(); z.rectFill = mesh(S.geo.rect, basic(0xffffff, po), z.rect);
      const edge = new T.LineLoop(new T.BufferGeometry().setFromPoints([[0, 0, -0.5], [1, 0, -0.5], [1, 0, 0.5], [0, 0, 0.5]].map(p => new T.Vector3(...p))), new T.LineBasicMaterial({transparent: true, fog: false}));
      z.rect.add(edge); z.edge = edge;
      z.wall = mesh(S.geo.wall, basic(0xffffff, {blending: T.AdditiveBlending}), z.rect);   // standing curtain of light over a sweep / dust footprint
      z.col = mesh(S.geo.beam, basic(0xfff0b0, {blending: T.AdditiveBlending, side: T.DoubleSide}), z.root);   // light column of the noon strike
      z.root.add(z.circ, z.rect); z.root.visible = false; group.add(z.root); return z;
    });
    S.washShell = mesh(S.geo.beam, basic(0xffffff, {blending: T.AdditiveBlending}), group); S.washShell.visible = false;   // wash: a colour wave rolling out from the tower
    S.beams = Array.from({length: 4}, () => { const m = mesh(S.geo.cyl, basic(0xfff0b0, {blending: T.AdditiveBlending}), group); m.visible = false; return m; });

    /* prep: both possible noon footprints, side by side */
    S.prep = [false, true].map(() => { const g = new T.Group(); mesh(S.geo.circle, basic(0xffffff), g); mesh(S.geo.ring, basic(0xffffff), g); g.visible = false; group.add(g); return g; });

    /* masts: four 16 m booms hinged on the shaft, each with the counterweight that makes its angle change audible */
    const notchMat = new T.MeshBasicMaterial({map: notchTexture(T), transparent: true, side: T.DoubleSide, fog: false});
    const drive = S.transmission = buildTransmission();
    group.add(drive.g);
    S.masts = MAST_ANG.map((ang, i) => {
      const g = new T.Group(), rust = i === 3;
      g.rotation.y = Math.atan2(-Math.cos(ang), Math.sin(ang));   // local +z is the way this mast reaches, in world terms
      mesh(S.geo.cyl, lam(0x2c2f38), g, 0, HINGE_Y, 0, 1.15, 1.5, 1.15);          // the pitch bearing
      const boom = new T.Group(); boom.position.y = HINGE_Y; g.add(boom);         // local +y runs out along the mast
      const rails = new T.InstancedMesh(S.geo.box,lam(0xffffff),26);
      const joint = new T.Object3D();
      let next = 0;
      function strut(y,z,w,len,h,angle,color){
        joint.position.set(0,y,z); joint.rotation.x=angle; joint.scale.set(w,len,h);
        joint.updateMatrix(); rails.setMatrixAt(next,joint.matrix);
        rails.setColorAt(next++,new T.Color(color));
      }
      const span=MAST_LEN/16, steel=rust?0x7a4832:0x37303a;
      for(const s of [-1,1]) strut(MAST_LEN/2,s*.39,.4,MAST_LEN,.16,0,steel);
      for(let k=0;k<16;k++) strut((k+.5)*span,0,.2,Math.hypot(span,.78),.14,(k%2?1:-1)*Math.atan2(.78,span),rust?0x88432b:0x986339);
      for(let k=1;k<=8;k++) strut(k*2*span,0,.53,.22,1,0,0xb77b41);
      boom.add(rails);
      mesh(drive.truss,drive.metal,boom);
      const head = new T.Group(); head.position.y = MAST_LEN; boom.add(head);
      mesh(S.geo.box, lam(0x3a3d47), head, 0, 0, -0.2, 0.5, 0.5, 0.5);
      const disc = mesh(S.geo.disc, new T.MeshBasicMaterial({color: 0x6b727c}), head, 0, 0, 0.1, DISC_R, DISC_R, 1);
      mesh(drive.backing,drive.metal,head);
      mesh(S.geo.frame, notchMat, head, 0, 0, 0.19, DISC_R * 1.08, DISC_R * 1.08, 1);   // the copper frame and its twenty-four angle notches
      const glow = mesh(S.geo.disc, basic(0xfff3c0, {opacity: 0, blending: T.AdditiveBlending}), head, 0, 0, .26, DISC_R, DISC_R, .2);
      const clamp3 = new T.Group(); clamp3.visible = false; boom.add(clamp3);   // the lock on the fourth mast: gold bands + plate, riding the boom
      mesh(S.geo.torus, new T.MeshBasicMaterial({color: 0xffd27a}), clamp3, 0, 3.2, 0, 0.9, 0.9, 0.9).rotation.x = Math.PI / 2;
      mesh(S.geo.torus, new T.MeshBasicMaterial({color: 0xffd27a}), clamp3, 0, 4.4, 0, 0.9, 0.9, 0.9).rotation.x = Math.PI / 2;
      mesh(S.geo.box, new T.MeshBasicMaterial({color: 0xffd27a}), clamp3, 0, 3.8, 0.55, 1.2, 1.6, 0.25);
      // counterweight: hangs at the root on a chain over a pulley, and runs the other way to the mast
      const WZ = TOWER.r + 1.1, PY = HINGE_Y + 1.5;
      mesh(S.geo.torus, lam(0x6b7080), g, 0, PY, WZ, 0.6, 0.6, 0.6).rotation.y = Math.PI / 2;
      const chain = mesh(S.geo.cyl, lam(0x8a8f9c), g, 0, 0, WZ, 0.085, 1, 0.085);
      const weight = new T.Group(); weight.position.z = WZ; g.add(weight);
      mesh(S.geo.box, lam(0x716053), weight, 0, 0, 0, 1.5, 1.9, 1.1);
      const strap = lam(0x342f34), brass = lam(0xc28a46);
      for (const sgn of [-1, 1]){
        mesh(S.geo.box, brass, weight, 0, sgn * 0.85, 0, 1.75, 0.24, 1.3);
        mesh(S.geo.box, strap, weight, sgn * 0.48, 0, 0, 0.16, 1.96, 1.22);
      }
      group.add(g);
      return {g, boom, head, disc, glow, clamp: clamp3, weight, chain, rust, pulleyY: PY, pitch: RUST_PITCH, init: false};
    });

    /* leaves of the tower collar: the cliff's colour shutters */
    S.leafGroup = new T.Group(); group.add(S.leafGroup);
    S.leaves = Array.from({length: 12}, (_, i) => {
      const a = i / 12 * Math.PI * 2, m = mesh(S.geo.box, new T.MeshBasicMaterial({color: 0x4a4e59}), S.leafGroup, 0, 0, 0, 1, 1.5, 0.14);
      mesh(drive.shutter,drive.metal,m);
      m.userData.a = a; return m;
    });

    /* phase 4 cycle clock on the tower plate: lit arc / dark arc / needle */
    S.cycle = new T.Group(); S.cycle.visible = false; group.add(S.cycle);
    buildVictory(T, group);
    S.needle = mesh(S.geo.box, new T.MeshBasicMaterial({color: 0xffffff}), S.cycle, 0, 0, 0, 0.25, 0.12, 2.1);

    /* the rig */
    S.rig = buildHead();
    group.add(S.rig.g);

    /* player */
    const pl = new T.Group(); group.add(pl);
    S.player = {g: pl, body: mesh(S.geo.cyl, lam(0xffd27a), pl, 0, 0.6, 0, 0.32, 1.2, 0.32), head: mesh(S.geo.ball, lam(0xf2d8b8), pl, 0, 1.5, 0, 0.27),
      lamp: mesh(S.geo.ball, basic(0xffb44a, {opacity: 0.7, blending: T.AdditiveBlending}), pl, 0.45, 1.1, 0, 0.16),
      ring: mesh(S.geo.ring, basic(0xffd27a, {opacity: 0.9, polygonOffset: true, polygonOffsetFactor: -5}), pl, 0, 0.1, 0, 0.75),
      light: new T.PointLight(0xffb44a, 0, 60, 1.6)};
    pl.scale.set(1.6, 1.6, 1.6); group.userData.boss3d = S;   // debug handle (inspect zones / masts from the console)
    pl.add(S.player.light); S.player.light.position.set(0, 1.4, 0);
    S.range = mesh(S.geo.ring, basic(0x9ad0ff, {opacity: 0.16, polygonOffset: true, polygonOffsetFactor: -1}), group, 0, 0, 0, RANGE);

    /* lights of the arena (day cycle lights are the shell's) */
    S.towerLight = new T.PointLight(0xdce8ff, 0, 70, 1.4); group.add(S.towerLight);
    S.coreLight = new T.PointLight(0x78ffa0, 0, 40, 1.6); group.add(S.coreLight);

    /* backdrop planes: far valley floor and two cloud decks, so the 480 m under the east edge reads as depth */
    S.far = mesh(S.geo.circle, new T.MeshBasicMaterial({color: 0x34453f, side: T.DoubleSide, fog: false}), group, 0, 0, 0, 3000);
    S.road = mesh(S.geo.box, new T.MeshBasicMaterial({color: 0x9a8a68, fog: false}), group, 0, 0.3, 0, 3000, 0.4, 14);   // the trade road, 480 m under the east edge
    S.clouds = Array.from({length: 14}, (_, i) => {   // patches of cloud between the cliff and the valley floor, with gaps to see through
      const r = hash(i, 3), m = mesh(S.geo.circle, basic(0xd5dfec, {opacity: 0.3, depthWrite: false}), group, 0, 0, 0, 70 + r * 120);
      m.userData = {ox: -40 - hash(i, 5) * 520, dy: 40 + hash(i, 7) * 400, oz: (hash(i, 9) - 0.5) * 700}; return m;
    });

    /* labels */
    const mkLabel = () => {
      const c = document.createElement('canvas'); c.width = 512; c.height = 96;
      const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
      const sp = new T.Sprite(new T.SpriteMaterial({map: tex, transparent: true, depthTest: false, fog: false})); sp.renderOrder = 900; sp.layers.set(1); sp.scale.set(6.5, 1.22, 1);   // layer 1 = drawn after the bloom (app3d.js), never smeared by it
      let last = '';
      sp.userData.set = (text, col = '#e8e0d0') => {
        if (last === text + col) return; last = text + col;
        const x = c.getContext('2d'); x.clearRect(0, 0, 512, 96);
        x.font = 'bold 40px "Microsoft JhengHei",system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
        x.lineWidth = 7; x.strokeStyle = 'rgba(0,0,0,.85)'; x.strokeText(text, 256, 48, 500); x.fillStyle = col; x.fillText(text, 256, 48, 500); tex.needsUpdate = true;
      };
      group.add(sp); return sp;
    };
    S.labels = Object.fromEntries(['tower', 'back', 'exit', 'drop', 'mast4', 'shade', 'p0', 'p1', 'hint'].map(k => [k, mkLabel()]));

    /* screen overlays: glare veil, wash, night, dark-lamp vignette */
    const vig = document.createElement('canvas'); vig.width = vig.height = 256;
    const vx = vig.getContext('2d'), gr = vx.createRadialGradient(128, 128, 30, 128, 128, 128);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,6,1)'); vx.fillStyle = gr; vx.fillRect(0, 0, 256, 256);
    const quad = (col, map) => {
      const m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({color: col, map, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false}));
      m.renderOrder = 1000; m.layers.set(1); m.frustumCulled = false; group.add(m); return m;
    };
    S.veil = quad(0xfffcf0); S.washQ = quad(0xffffff); S.shadeQ = quad(0x2a6aa8);   // shadeQ: cold tint while standing in a mast shadow
     S.night = quad(0x00000a); S.vig = quad(0xffffff, new T.CanvasTexture(vig));
    S.vig.renderOrder = 999;
    // lock-on edge darkening above the glare veil: a hue tint vanishes into a white-out, a luminance edge only gets clearer; static (no animation) so reduced motion needs nothing
    S.lockVig = quad(0x200000, new T.CanvasTexture(vig)); S.lockVig.renderOrder = 1001;
  }

  /** Twenty-four angle notches round a copper frame, as one texture: four frames share it, so the notches cost no extra draw call. */
  function notchTexture(T, doc = globalThis.document){
    const n = 128, c = doc.createElement('canvas'); c.width = c.height = n;
    const x = c.getContext('2d'), mid = n / 2;
    x.strokeStyle = '#b87333'; x.lineWidth = n * 0.1; x.beginPath(); x.arc(mid, mid, n * 0.44, 0, Math.PI * 2); x.stroke();
    x.strokeStyle = '#4a3016'; x.lineWidth = Math.max(1, n * 0.016);
    for (let i = 0; i < NOTCHES; i++){
      const a = i / NOTCHES * Math.PI * 2, co = Math.cos(a), si = Math.sin(a);
      x.beginPath(); x.moveTo(mid + co * n * 0.40, mid + si * n * 0.40); x.lineTo(mid + co * n * 0.48, mid + si * n * 0.48); x.stroke();
    }
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; return tex;
  }

  function assembly(draw){
    const T = S.T;
    const pos = [], normals = [], colors = [];
    const xf = new T.Object3D(), normal = new T.Matrix3(), v = new T.Vector3(), tint = new T.Color();
    function add(shape, color, x, y, z, sx=1, sy=sx, sz=sx, angle=0,yaw=0,tilt=0){
      xf.position.set(x,y,z); xf.scale.set(sx,sy,sz); xf.rotation.set(tilt,yaw,angle,'YXZ');
      xf.updateMatrix(); normal.getNormalMatrix(xf.matrix); tint.setHex(color);
      const a = shape.attributes;
      for (let i=0; i<(shape.index || a.position).count; i++){
        const j = shape.index ? shape.index.getX(i) : i;
        v.fromBufferAttribute(a.position,j).applyMatrix4(xf.matrix);
        pos.push(v.x,v.y,v.z);
        v.fromBufferAttribute(a.normal,j).applyNormalMatrix(normal);
        normals.push(v.x,v.y,v.z);
        colors.push(tint.r,tint.g,tint.b);
      }
    }
    draw(add);
    const result = new T.BufferGeometry();
    for (const [key,data] of [['position',pos],['normal',normals],['color',colors]])
      result.setAttribute(key,new T.Float32BufferAttribute(data,3));
    return result;
  }

  // Rigid parts are baked once per design and shared between the four masts.
  function buildTransmission(){
    const {T,geo,mesh}=S;
    const iron=0x383343, black=0x201e28, rim=0x8c542e, brass=0xd3934a, gold=0xffca75;
    const tau=Math.PI*2;
    const metal=new T.MeshPhongMaterial({vertexColors:true,specular:0x795a3f,shininess:28,fog:false});
    const bolt=new T.CylinderGeometry(.084,.1,.11,6).rotateX(Math.PI/2);
    const axle=new T.CylinderGeometry(1,1,1,16).rotateZ(Math.PI/2);
    const collar=new T.TorusGeometry(1,.082,6,24);
    const flatRing=new T.TorusGeometry(1,.048,6,32).rotateX(Math.PI/2);
    const shell=assembly(add=>{
      // Segmented drum with a tapered plinth and crown above the shutters.
      const band=(bottom,top,y,h,c)=>add(new T.CylinderGeometry(top,bottom,h,24),c,0,y,0);
      band(3.48,3.03,2.18,3.22,iron);
      band(3.52,3.52,.87,.36,rim);
      band(3.43,3.43,1.16,.16,brass);
      band(3.05,3.47,5.72,.95,black);
      band(3.46,3.46,6.47,.68,iron);
      band(3.5,3.5,6.89,.14,brass);
      band(3.45,3.02,7.31,.72,rim);
      band(3.12,3.86,10.96,1.42,black);
      for(const y of [8.31,10.28,11.65]) add(flatRing,brass,0,y,0,y>11?3.75:3.25,2,y>11?3.75:3.25);
      for(let i=0;i<12;i++){
        const a=i*tau/12, sin=Math.sin(a), cos=Math.cos(a);
        const part=(shape,c,r,y,w,h,d,tilt=0)=>add(shape,c,r*sin,y,r*cos,w,h,d,0,a,tilt);
        part(geo.box,black,3.3,2.3,.84,3.4,.35,-.15);
        part(geo.box,rim,3.49,2.3,.48,3.35,.14,-.15);
        for(const y of [1.15,2.28,3.48]) part(bolt,gold,3.59-(y-2.3)*.15,y,1.38,1.38,1);
        part(geo.box,iron,3.22,4.18,1.34,1.54,.25);
        for(let k=-2;k<=2;k++) part(geo.box,black,3.36,4.2+k*.23,1.04,.12,.11,.3);
        part(geo.box,iron,3.53,10.98,1.34,1.46,.3,.41);
        part(geo.box,rim,3.7,10.98,.3,1.36,.14,.41);
        part(bolt,gold,3.85,11,1.35,1.35,1);
      }
    });
    const g=new T.Group();
    g.rotation.y=-Math.PI/2;
    mesh(shell,metal,g);
    // Recessed drive wheel on the face of the shaft. It turns with the hoist.
    const housing=assembly(add=>{
      add(geo.disc,black,0,0,0,1.92,1.92,3.6);
      add(collar,rim,0,0,.28,1.87,1.87,1.5);
      add(collar,brass,0,0,.36,1.7,1.7,.8);
      for(let i=0;i<16;i++){
        const a=i*tau/16;
        add(bolt,gold,1.86*Math.cos(a),1.86*Math.sin(a),.42);
      }
    });
    const rotor=assembly(add=>{
      add(collar,brass,0,0,0,1.28,1.28,1.5);
      add(collar,rim,0,0,.04,1.07,1.07,1);
      for(let i=0;i<32;i++){
        const a=i*tau/32;
        add(geo.box,brass,1.4*Math.cos(a),1.4*Math.sin(a),0,.24,.14,.19,a);
        if(i%4===0) add(geo.box,rim,.71*Math.cos(a),.71*Math.sin(a),0,.98,.19,.17,a+.28);
      }
      add(geo.disc,iron,0,0,.09,.62,.62,2.1);
      add(collar,gold,0,0,.25,.52,.52,1);
      add(bolt,brass,0,0,.31,3.8,3.8,2);
    });
    mesh(housing,metal,g,0,5.52,3.46);
    const drive=mesh(rotor,metal,g,0,5.52,3.94);
    // Radial reinforcing ribs and a stepped hub make the backs readable from below.
    const backing=assembly(add=>{
      add(geo.disc,black,0,0,-.12,1.98,1.98,1.65);
      add(collar,rim,0,0,-.24,1.94,1.94,1.46);
      add(collar,brass,0,0,-.29,1.65,1.65,.76);
      for(let i=0;i<12;i++){
        const a=i*tau/12, x=Math.cos(a), y=Math.sin(a);
        add(geo.box,i%2?iron:rim,1.15*x,1.15*y,-.31,1.34,.155,.17,a);
        add(bolt,gold,1.88*x,1.88*y,-.38);
      }
      add(geo.disc,rim,0,0,-.41,.76,.76,2.42);
      add(collar,brass,0,0,-.6,.68,.68,1.17);
      add(geo.disc,black,0,0,-.65,.55,.55,1.6);
      add(bolt,brass,0,0,-.83,3.5,3.5,2.2);
    });
    const truss=assembly(add=>{
      for(const side of [-1,1]){
        // Twin suspension rods running to the elbow, then to the mirror yoke.
        add(geo.box,iron,side*.36,5.47,0,.24,4.2,1.08);
        add(geo.box,rim,side*.51,5.48,0,.105,3.76,.55);
        for(const y of [3.9,5.55,7.1,11.7,15.12]){
          const r=y===7.1?.58:.36;
          add(axle,black,side*.43,y,0,.42,r,r);
          add(axle,brass,side*.66,y,0,.14,r*.83,r*.83);
          add(axle,iron,side*.76,y,0,.11,r*.45,r*.45);
        }
        for(const z of [-1,1]){
          add(geo.box,brass,side*.34,9.4,z*.5,.11,4.6,.11);
          add(geo.box,iron,side*.36,13.75,z*.37,.18,3.82,.2);
        }
      }
      for(const y of [3.97,6.93,7.45,11.6,14.88])
        add(geo.box,rim,0,y,0,1.08,.19,1.32);
      add(axle,iron,0,MAST_LEN-.37,0,1.36,.56,.56);
    });
    const shutter=assembly(add=>{
      for(const side of [-1,1]){
        add(geo.box,rim,side*.48,0,0,.12,1.1,1.35);
        add(geo.box,brass,0,side*.5,0,1.06,.085,1.52);
        add(bolt,gold,side*.46,.36,.9,.68,.46,2);
      }
    });
    return {g,drive,backing,truss,shutter,metal};
  }

  /** The pivot head on top of the shaft: the drum that turns, and the focal lamp inside it. No body, no limbs — boss.md: 不是一具可以走動的軀體. */
  function buildHead(){
    const {T, mesh, basic, geo} = S;
    const g = new T.Group(), R = {g, vanes: [], iris: [], gears: []};
    const drum = R.drum = new T.Group();
    g.add(drum);
    const iron = 0x353443, black = 0x1c1923, edge = 0x726050, copper = 0x96552b, gold = 0xe6a452;
    const tau = Math.PI * 2;

    // Combine the rigid parts of each moving assembly into one draw call.
    const metal = new T.MeshPhongMaterial({vertexColors: true, specular: 0x917763, shininess: 24, fog: false});
    const bolt = new T.CylinderGeometry(0.085,0.1,0.09,6).rotateX(Math.PI/2);
    function plate(points, depth, bevel){
      const shape = new T.Shape(points.map(([x,y]) => new T.Vector2(x,y)));
      return new T.ExtrudeGeometry(shape, {depth, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1});
    }
    // Stylised dusk sky reflected in the glass. The reflection tracks the camera
    // and each hinge independently without rendering the arena seven more times.
    R.glass = new T.ShaderMaterial({
      vertexShader: `
        varying vec3 ray;
        varying vec2 pane;
        void main(){
          vec4 p = modelViewMatrix * vec4(position,1.);
          vec3 n = normalize(normalMatrix * normal);
          ray = reflect(normalize(p.xyz),n) * mat3(viewMatrix);
          pane = position.xy;
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `
        varying vec3 ray;
        varying vec2 pane;
        float hash(vec2 p){
          vec3 q = fract(p.xyx * vec3(.1031,.1030,.0973));
          q += dot(q,q.yzx+33.33);
          return fract((q.x+q.y)*q.z);
        }
        float noise(vec2 p){
          vec2 i=floor(p), f=fract(p);
          f=f*f*(3.-2.*f);
          return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                     mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
        }
        void main(){
          vec3 r=normalize(ray);
          vec2 p=vec2(r.x-.68*r.z,r.y)*vec2(5.,12.);
          float h=r.y;
          float clouds=noise(p)*.54+noise(p*2.3)*.26+noise(p*5.)*.14+noise(p*12.)*.06;
          vec3 sky=mix(vec3(1.55,.77,.34),vec3(.125,.29,.56),smoothstep(.17,.76,h));
          sky=mix(sky,vec3(1.28,.96,.76),smoothstep(.48,.6,clouds));
          sky+=vec3(.94,.57,.25)*exp(-abs(h-.24)*14.);
          sky=mix(vec3(.065,.08,.15),sky,smoothstep(.035,.065,h-.09*noise(vec2(p.x*4.,2.))));
          float bevel=1.-smoothstep(.0,.08,min(3.64-pane.y,.41+.106*pane.y-abs(pane.x)));
          sky*=1.-.45*bevel;
          gl_FragColor=vec4(sky,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    R.spent = S.lam(0x413641);
    // Slim, separate mirrors with steel backs, clipped corners and brass shoes.
    const panel = plate([[-.42,.44],[-.75,3.53],[-.66,3.64],[.66,3.64],[.75,3.53],[.42,.44]],.03,.014);
    const frame = assembly(add=>{
      const back = plate([[-.5,.28],[-.84,3.59],[-.71,3.73],[.71,3.73],[.84,3.59],[.5,.28]],.13,.04);
      add(back,copper,0,0,-.12);
      add(back,gold,0,.025,.035,.975,.983,.65);
      add(geo.box,iron,0,1.8,-.22,.21,3.55,.2);
      add(geo.box,black,0,.32,.12,1.14,.23,.22);
      add(geo.disc,edge,0,0,.12,.34,.34,2.4);
      add(geo.disc,gold,0,0,.35,.215,.215,.9);
      add(bolt,black,0,0,.45,1.35);
      for(const s of [-1,1]){
        add(geo.box,edge,s*.68,3.62,.14,.24,.2,.12);
        add(bolt,black,s*.68,3.62,.22,.65);
        add(bolt,gold,s*.43,.32,.26,.72);
      }
    });
    for(let i=-3;i<=3;i++){
      const pivot = new T.Group(), wing = new T.Group();
      drum.add(pivot); pivot.add(wing);
      pivot.position.z = .95;
      pivot.rotation.z = i*.418;
      wing.position.y = 2.57;
      mesh(frame,metal,wing);
      const mirror = mesh(panel,R.glass,wing,0,0,.16);
      R.vanes.push({wing,mirror,index:i,rank: Math.abs(i)*2+(i<=0?1:0)});
    }
    const cage = assembly(add=>{
      add(geo.cyl,black,0,-.65,0,2.9,1.6,2.9);
      add(geo.cyl,edge,0,-1.32,0,3.24,.25,3.24);
      add(geo.cyl,copper,0,-1.09,0,3.1,.14,3.1);
      add(geo.disc,black,0,0,1.68,1.65,1.65,11);
      for(const [r,color,z] of [[1.62,copper,2.51],[1.54,gold,2.58],[1.38,edge,2.63],[1.21,black,2.68],[1.13,gold,2.72]]){
        add(geo.torus,color,0,0,z,r,r,.9);
      }
      for(let j=0;j<32;j++){
        const a=j*tau/32;
        add(bolt,j%2?black:gold,1.39*Math.cos(a),1.39*Math.sin(a),2.72,.8);
      }
      for(let i=-3;i<=3;i++){
        const a=i*.418;
        for(const s of [-1,1]){
          add(geo.box,iron,-2*Math.sin(a)+s*.135*Math.cos(a),2*Math.cos(a)+s*.135*Math.sin(a),.86,.21,1.51,.55,a);
        }
        add(geo.box,copper,-2.08*Math.sin(a),2.08*Math.cos(a),1.15,.52,.16,.13,a);
      }
      // Armoured bearing housings, with a stepped sill and exposed fasteners.
      for(const s of [-1,1]){
        add(geo.box,black,s*3.66,-1.14,1.48,1.87,.36,.45,s*.22);
        add(geo.disc,edge,s*4.42,-.96,1.92,.22,.22,6);
        add(bolt,gold,s*4.42,-.96,2.45,1.65);
        const cheek=plate([[-1,-.95],[-1,.44],[-.69,.82],[.25,.82],[1,.16],[1,-.95]].map(([x,y])=>[s*x,y]),.32,.065);
        add(cheek,edge,s*2.18,-.66,2.27);
        add(cheek,iron,s*2.18,-.66,2.58,.935,.918,.4);
        for(const [x,y] of [[-.65,.46],[.08,.46],[.63,-.09],[-.65,-.54],[.65,-.54]])
          add(bolt,gold,s*(2.18+x),y-.66,2.8);
        add(geo.disc,black,s*2.23,-.77,2.72,.35,.35,1.4);
        add(geo.disc,copper,s*2.23,-.77,2.86,.26,.26,1.2);
        add(bolt,gold,s*2.23,-.77,3,1.8);
      }
      add(geo.box,black,0,-1.65,2.12,7.4,.3,1.5);
      add(geo.box,copper,0,-1.53,2.88,7.25,.09,.08);
    });
    mesh(cage,metal,drum);
    const wheel = assembly(add=>{
      add(geo.torus,edge,0,0,0,1.29,1.29,3);
      add(geo.torus,gold,0,0,.18,1.26,1.26,1.2);
      add(geo.torus,copper,0,0,.13,1.09,1.09,1.6);
      add(geo.disc,iron,0,0,0,.44,.44,4);
      for(let j=0;j<28;j++){
        const a=j*tau/28;
        add(geo.box,j%2?gold:copper,1.42*Math.cos(a),1.42*Math.sin(a),0,.31,.182,.36,a);
        if(j%4===0) add(geo.box,edge,.68*Math.cos(a),.68*Math.sin(a),0,.89,.18,.22,a);
      }
    });
    for(const s of [-1,1]){
      R.gears.push(mesh(wheel,metal,drum,s*2.23,-.77,1.97));
      R.gears.push(mesh(wheel,metal,drum,s*4.42,-.96,1.97,.5));
    }
    // Curved overlapping blades turn about pins on the outer ring.
    const blade = plate([[0,0],[-.08,.36],[-.38,.63],[-.82,.62],[-1,.41],[-.61,.38],[-.32,.19]],.045,.019);
    for(let i=0;i<10;i++){
      const socket = new T.Group();
      socket.rotation.z = i*tau/10;
      drum.add(socket);
      R.iris.push(mesh(blade, i%2 ? S.lam(0xab6531) : S.lam(0x815039),socket,1.14,0,2.78+(i%2)*.07));
    }
    R.coreMat = new T.MeshBasicMaterial({color:0xff9a21,fog:false});
    R.core = mesh(geo.ball,R.coreMat,drum,0,0,2.46,.53);
    R.halo = mesh(new T.PlaneGeometry(2,2), new T.ShaderMaterial({
      transparent:true, depthWrite:false, blending:T.AdditiveBlending,
      uniforms:{tint:{value:R.coreMat.color}},
      vertexShader:`varying vec2 v;
        void main(){ v=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader:`varying vec2 v; uniform vec3 tint;
        void main(){
          float d=length(v);
          float glow=pow(max(0.,1.-d),3.);
          gl_FragColor=vec4(tint*glow*2.+vec3(1.,.84,.43)*pow(glow,3.)*3.,1.);
        }`
    }),drum,0,0,3.04);
    return R;
  }

  /* ---------------- static arena (batched) ---------------- */
  function buildStatic(B){
    const {batcher: b, group, THREE: T} = S.ctx, A = B.arena, AW = A.w, AD = A.d, Y = A.drop;
    S.dim = {w: AW, d: AD, drop: Y};
    const X = ax => AW - ax, Z = ay => ay - AD / 2;

    // deck: steel plate cells over a dark slab
    b.box(0x23242b, AW / 2, Y - 0.75, 0, AW, 1.5, AD);
    const tints = [0x30323b, 0x353740, 0x2d2f37, 0x3a3c46];
    for (let i = 0, ax = 0; ax < AW; ax += 4, i++) for (let j = 0, ay = 0; ay < AD; ay += 4, j++){
      const sx = Math.min(4, AW - ax) - 0.14, sy = Math.min(4, AD - ay) - 0.14;
      b.box(ax < 14 ? 0x3d3f4b : tints[Math.floor(hash(i, j) * tints.length)], X(ax + sx / 2 + 0.07), Y + 0.02, Z(ay + sy / 2 + 0.07), sx, 0.06, sy);
    }
    // east edge: no rail, red tick marks every 2 m, a dark lip
    b.box(0x16171c, X(AW), Y - 0.1, 0, 0.5, 0.5, AD);
    for (let ay = 0; ay < AD; ay += 2) b.box(0xc2382e, X(AW - 0.5), Y + 0.07, Z(ay + 0.55), 0.7, 0.05, 1.1);
    // under the deck: the cliff undercuts toward the east
    for (let i = 0; i < 6; i++){
      const w = AW * (1.04 - i * 0.14), h = 12;
      b.box(0x1b1a1d, X(w / 2), Y - 1.5 - i * h - h / 2, 0, w, h, AD * (1 - i * 0.06));
    }
    // west: the broken-mirror slope (down to the 50th-floor road), shards of mirror glass lying on it
    for (let i = 0; i < 7; i++){
      const ax = -3 - i * 6, drop = 1.6 + i * 2.3;
      b.box(0x2b2a2e, X(ax), Y - drop - 1, 0, 6.2, 2, 11 + i * 0.5);
      for (let k = 0; k < 7; k++){
        const r = hash(i, k + 7), r2 = hash(k, i + 3);
        const sx = ax + (r - 0.5) * 5, sz = (r2 - 0.5) * 9;
        b.cone(i % 2 ? 0xbfd6ea : 0x8ea9c4, X(sx), Y - drop + 0.5, sz, 0.35 + r * 0.45, 1.3 + r2 * 1.4);
      }
    }
    b.box(0x18181b, X(-26), Y - 22, 0, 60, 40, 28);                       // mass of the mountain behind the slope
    b.box(0x242227, X(-5), Y + 1.4, -(AD / 2 + 4), 12, 3, 8); b.box(0x242227, X(-5), Y + 1.4, AD / 2 + 4, 12, 3, 8);   // gate shoulders
    // north / south rims: low boulders, a far wall behind
    for (let i = 0; i < 18; i++) for (const s of [-1, 1]){
      const r = hash(i, s + 5);
      b.rock(0x2a2a2f, X(i * (AW / 17)), Y + 0.2, s * (AD / 2 + 0.6 + r), 1 + r * 1.6, r * 6);
    }
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]){
      const r = hash(i + 2, s + 9);
      b.box(0x1d1d22, X(i * (AW / 8) - 8), Y + 8 + r * 30, s * (AD / 2 + 38 + r * 20), 12 + r * 10, 40 + r * 60, 10 + r * 8);
    }

    // pivot tower on its steel base plate
    const tx = X(TOWER.x), tz = Z(TOWER.y);
    b.cyl(tx, Y + 0.25, tz, 4.8, 0.5, 0x4a4d58);
    for (let i = 0; i < 16; i++){
      const a = i / 16 * Math.PI * 2;
      b.box(i % 2 ? 0xd9b13a : 0x1c1d22, tx + Math.cos(a) * 4.1, Y + 0.54, tz + Math.sin(a) * 4.1, 0.9, 0.08, 0.5, 0, -a, 0);   // hazard band: the trip-plate
      b.box(0x6b7080, tx + Math.cos(a) * 4.6, Y + 0.6, tz + Math.sin(a) * 4.6, 0.25, 0.25, 0.25);                           // rivets
    }
    b.cyl(tx, Y + 0.5 + TOWER_H / 2, tz, TOWER.r, TOWER_H, 0x3a3d47);
    // Riveted ribs and alternating recessed plates below the moving signal collar.
    for (let i=0; i<16; i++){
      const a=i*Math.PI/8;
      const rib=(r,h,w,height,depth,color)=>b.box(color,tx+r*Math.cos(a),Y+h,tz+r*Math.sin(a),depth,height,w,0,-a,0);
      rib(3,4.45,.3,7.85,.29,0x25212a);
      rib(3.18,4.45,.095,7.8,.09,0x93643b);
      rib(3.17,1.38,.58,1.68,.42,0x484048);
      for (const y of [1,1.92,4.92,7.74]) rib(3.39,y,.15,.15,.12,0xc08e56);
    }
    for(const y of [.7,2.04,2.36,4.82,5.18,7.62,7.98])
      b.cyl(tx,Y+y,tz,3.34,.085,0x99643a);
    for (const h of [2.2, 5, 9.2]) b.cyl(tx, Y + h, tz, TOWER.r + 0.3, 0.35, 0x59606d);
    b.cyl(tx, Y + TOWER_H + 0.7, tz, TOWER.r + 0.7, 0.8, 0x2d3039);
    for (let i = 0; i < 16; i++){ const a = i / 16 * Math.PI * 2; b.box(0x59606d, tx + Math.cos(a) * (TOWER.r + 0.9), Y + TOWER_H + 0.7, tz + Math.sin(a) * (TOWER.r + 0.9), 0.5, 0.7, 0.4, 0, -a, 0); }
    // chains: tower to the back-of-tower shade, the ratchet's hardware
    for (const a of [0.9, 2.4, 3.9, 5.4]) b.rod([tx + Math.cos(a) * TOWER.r, Y + 1, tz + Math.sin(a) * TOWER.r], [tx + Math.cos(a) * 4.9, Y + 0.3, tz + Math.sin(a) * 4.9], 0.12, 0x8a8f9c);
    S.staticMeshes = b.flush(group, S.arenaMat, {chunk: 100000, castShadow: false, receiveShadow: false});

    // phase 4 cycle clock, proportions from boss.md
    const cyc = B.phases[3].cycle;
    for (const c of S.cycle.userData.arcs || []){ S.cycle.remove(c); c.geometry.dispose(); }
    S.cycle.userData.arcs = [];
    if (cyc){
      const lit = cyc.lit / cyc.period * Math.PI * 2;
      for (const [from, len, col] of [[0, lit, 0xffd96a], [lit, Math.PI * 2 - lit, 0x2b4a8a]]){
        const m = new T.Mesh(new T.RingGeometry(5.0, 5.7, 48, 1, from, len).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({color: col, side: T.DoubleSide, fog: false}));
        m.position.y = 0.1; S.cycle.add(m); S.cycle.userData.arcs.push(m);
      }
    }
    S.cycle.position.copy(S.pos(TOWER.x, TOWER.y, 0.6));
    S.far.position.set(AW / 2, 0, 0);   // geo.circle is already flat
    S.road.position.set(AW / 2 - 1000, 0.3, 40);
    S.clouds.forEach(c => c.position.set(AW + c.userData.ox, Y - c.userData.dy, c.userData.oz));
  }

  function ensureStatic(B){
    const sig = [B.arena.w, B.arena.d, B.arena.drop, JSON.stringify(B.phases[3].cycle)].join();
    if (sig === S.sig) return;
    for (const m of S.staticMeshes){ S.ctx.group.remove(m); m.dispose(); }
    S.sig = sig; buildStatic(B);
    if (S.horizon) S.horizon.position.y = S.dim.drop;
  }

  /* ---------------- per frame ---------------- */
  function disc(g, x, y, r, rimCol, a){   // set a shadow-style decal group
    S.pos(x, y, 0.07, g.position); g.scale.set(r, 1, r); g.visible = a > 0;
    g.children[0].material.opacity = 0.66 * a; g.children[1].material.opacity = 0.85 * a;
    if (rimCol) g.children[1].material.color.setHex(rimCol);
  }

  const inZone = m => { const cp = S.ctx.cam.pos; return m.r > 0 && Math.hypot(cp.x - (S.dim.w - m.x), cp.z - (m.y - S.dim.d / 2)) < m.r; };
  function showZone(z, m, op, gray, k){
    // standing inside a column the camera sees its far wall everywhere: keep it a tint, not a white-out (the outside view is the full strength one)
    const inside = inZone(m), shy = inside ? 0.3 : 1;
    if (lockedOn(m, inside)) S.lockedIn = true;   // the zone froze on you: the screen flashes (the avatar stands over the ring, so the screen carries the cue)
    const col = gray ? 0xebebeb : rgb(ZCOL[m.id]), isRect = m.id === 'sweep' || m.id === 'dust';
    z.root.visible = true; z.root.position.set(0, 0, 0);
    z.circ.visible = !isRect && m.r > 0; z.rect.visible = isRect; z.inner.visible = false; z.col.visible = false;
    // the vertical part is what a first-person eye reads: a wall for the lines, a column for the circles; the ground shape stays as the size evidence
    if (isRect){
      const sweep = m.id === 'sweep', len = 60, wid = sweep ? 3.2 : 7.6;
      S.pos(sweep ? TOWER.x : TOWER.x + 2.8, sweep ? TOWER.y : m.y, 0.09, z.rect.position);
      z.rect.rotation.y = Math.atan2(sweep ? -Math.sin(m.a) : 0, sweep ? -Math.cos(m.a) : -1);
      z.rect.scale.set(len, 1, wid);
      z.rectFill.material.color.setHex(col); z.rectFill.material.opacity = op * 0.62;
      z.edge.material.color.setHex(col); z.edge.material.opacity = Math.min(1, op * 1.6 + (m.locked ? 0.2 : 0));
      z.wall.scale.set(1, sweep ? 9 : 6, 1); z.wall.material.color.setHex(col); z.wall.material.opacity = Math.min(sweep ? 0.5 : 0.4, op * (sweep ? 1.1 : 0.9));
    } else if (m.r > 0){
      S.pos(m.x, m.y, 0.09, z.circ.position); z.circ.scale.set(m.r, 1, m.r);
      z.circFill.material.color.setHex(col); z.circFill.material.opacity = op * 0.62;
      z.circRing.material.color.setHex(col); z.circRing.material.opacity = Math.min(1, op * 1.6 + (m.locked ? 0.2 : 0));
      if (m.id === 'drop'){   // the counterweight's fall line
        z.col.visible = true; S.pos(m.x, m.y, 0, z.col.position); z.col.scale.set(m.r, 16, m.r);
        z.col.material.color.setHex(col); z.col.material.opacity = Math.min(0.8, op * (0.8 + 0.8 * k)) * shy;
      }
      if (m.id === 'noon'){   // inner ring grows to the footprint as the telegraph runs out; the column shows the diameter in the air too
        z.inner.visible = true; S.pos(m.x, m.y, 0.1, z.inner.position); z.inner.scale.set(m.r * k, 1, m.r * k);
        z.inner.material.color.setHex(0xffffff); z.inner.material.opacity = Math.min(1, op * 1.3);
        z.col.visible = true; S.pos(m.x, m.y, 0, z.col.position); z.col.scale.set(m.r, 40, m.r);
        z.col.material.color.setHex(col); z.col.material.opacity = Math.min(0.65, op * (1.2 + 1.2 * k)) * shy;
      }
    }
  }

  function orient(m, a, b, w){   // thin cylinder from a to b
    const d = S.v3.copy(b).sub(a), len = d.length();
    m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new S.T.Vector3(0, 1, 0), d.divideScalar(len || 1)); m.scale.set(w, len, w);
  }

  function update(ctx, dt){
    const G = ctx.G, e = G.state.ext.boss, T = S.T; if (!e) return;
    S.clock += dt;
    const c = S.clock, t = G.t, f = e.f, B = e.B, ph = f ? f.ph : 0, lamp = G.state.player.lamp;
    ensureStatic(B);
    const p = f ? f.p : {x: 22, y: 17}, mode = e.mode;
    const gl = f ? Math.floor(f.glare + 1e-9) : 0, vis = gl >= 4 ? 0 : gl >= 3 ? 0.35 : gl >= 2 ? 0.8 : 1;
    const dark4 = !!f && ph === 3 && !f.lit, lit4 = !!f && ph === 3 && f.lit;
    const washAge = f && f.washLeft > 0 ? clamp(f.washAge / f.B.phases[1].moves[MV.wash].washIn, 0, 1) : 0, gray = washAge > 0.4;
    const locked = f ? f.locked : paneLocked(G, e);
    const m = f && f.move && !f.move.fired ? f.move : null;
    const toTower = S.pos(TOWER.x, TOWER.y, TOWER_H + 2.2, new T.Vector3());
    const wide = !!(f && f.win && ph !== 1);
    animateTower(f, toTower, p, dt, c, wide, mode, B.barsTotal);   // before the masts and the collar: they read this frame's S.pose, not last frame's

    /* shadows */
    // only the shadows that really shelter (same rule as inShadow): tower back always, the fixed fourth mast in phase 3, the moving ones otherwise
    const spots = [BACK_SHADOW];
    if (!f || ph === 2) spots.push(FOURTH_SHADOW);
    if (!f || ph !== 2) for (const s of f ? f.shadow : SHADOW_SETS[0].map(([x, y]) => ({x, y, r: 3.2}))) spots.push(s);
    S.shadows.forEach((g, i) => { const s = spots[i]; if (!s || dark4) g.visible = false; else disc(g, s.x, s.y, s.r, s === FOURTH_SHADOW && locked ? 0xffd27a : 0x8fd2ff, 1); });

    /* masts: the phase sets the elevation, the move nudges it, and each counterweight runs the opposite way */
    const base = MAST_PITCH[f ? ph : 0], target = m && m.id === 'noon' ? S.pos(m.x, m.y, 0, new T.Vector3()) : null, nb = [];
    const mastFoot = S.pos(TOWER.x, TOWER.y, 0, new T.Vector3());
    S.transmission.g.position.copy(mastFoot);
    S.transmission.drive.rotation.z = S.yaw*.4 + S.pose.hoist*2.5 + S.pose.pitch + S.pose.twist;
    S.masts.forEach((ms, i) => {
      const fourthLocked = i === 3 && locked, goal = clamp(ms.rust ? RUST_PITCH : base + S.pose.pitch, 0.1, 1.45);
      ms.pitch = ms.init ? ms.pitch + (goal - ms.pitch) * (1 - Math.exp(-3 * dt)) : (ms.init = true, goal);
      ms.g.position.copy(mastFoot);
      ms.boom.rotation.x = Math.PI / 2 - ms.pitch;
      // a mast rising drops its weight; hauling the weight to the top is what 配重墜擊 telegraphs
      const wy = ms.pulleyY - 1.6 - WEIGHT_RUN * Math.sin(ms.pitch) + WEIGHT_RUN * S.pose.hoist;
      ms.weight.position.y = wy;
      ms.chain.position.y = (ms.pulleyY + wy + 0.95) / 2; ms.chain.scale.y = Math.max(0.05, ms.pulleyY - wy - 0.95);
      ms.g.updateMatrixWorld(true);
      const on = f && !dark4 && !fourthLocked && (ph !== 3 || f.lit);
      ms.clamp.visible = fourthLocked;
      const headPos = ms.head.getWorldPosition(new T.Vector3());
      if (fourthLocked) { ms.head.rotation.set(0.5, ms.head.rotation.y, 0); }
      else ms.head.lookAt(target && on ? target : toTower);
      ms.disc.material.color.setHex(on ? 0xdfe9f5 : 0x4a505a);
      ms.glow.material.opacity = on ? (lit4 ? 0.5 + Math.sin(c * 6) * 0.1 : f ? 0.18 : 0) : 0;
      if (target && on && vis > 0.1 && !m.fired) nb.push(headPos);
    });
    S.beams.forEach((bm, i) => {
      bm.visible = !!nb[i];
      if (nb[i]){ orient(bm, nb[i], target, 0.05 + 0.06 * clamp(m.t / m.tele, 0, 1)); bm.material.opacity = (0.1 + 0.3 * clamp(m.t / m.tele, 0, 1)) * vis * (0.7 + 0.3 * Math.sin(c * 24)); }
    });

    /* zones */
    S.lockedIn = false;
    let zi = 0; const zs = S.zones; zs.forEach(z => { z.root.visible = false; });
    if (f){
      // the lock-on tint is the accessibility cue for "you stand in the strike": glare hides the marker, never the tint
      if (lockedOn(m, m && inZone(m))) S.lockedIn = true;
      if (m && vis > 0.01){
        const k = clamp(m.t / m.tele, 0, 1);
        if (m.id !== 'wash') showZone(zs[zi++], m, TELE_FLASH(c) * vis, gray, k);
      }
      for (const x of f.fx) if (x.kind === 'zone' && zi < zs.length && x.m.id !== 'wash'){
        showZone(zs[zi++], {...x.m, t: x.m.tele, locked: true}, clamp(x.life * 2.5, 0, 1) * Math.max(vis, 0.5) * 0.95, gray, 1);
      }
    }
    // wash has no ground shape: a wall of colour expands from the tower while it telegraphs and holds
    const wm = f && f.move && f.move.id === 'wash' ? f.move : null, hold = wm && wm.fired;
    S.washShell.visible = !!wm && vis > 0.01;
    if (S.washShell.visible){
      const k = hold ? 1 : clamp(wm.t / wm.tele, 0, 1), R = 4 + 26 * k;
      S.pos(TOWER.x, TOWER.y, 0, S.washShell.position); S.washShell.scale.set(R, 10, R);
      S.washShell.material.color.setHSL((c * 0.6) % 1, 0.9, 0.6); S.washShell.material.opacity = (hold ? 0.18 : TELE_FLASH(c) * 0.7) * vis;
    }
    // prep footprints
    S.prep.forEach((g, i) => {
      g.visible = mode === 'prep';
      if (mode !== 'prep') return;
      const P = moveParams(B, 'noon', !!i), cx = 30 + (i ? 6 : -6), on = locked === !!i;
      S.pos(cx, 17, 0.09, g.position); g.scale.set(P.dia / 2, 1, P.dia / 2);
      g.children[0].material.color.setHex(on ? 0xffe9a8 : 0xffffff); g.children[0].material.opacity = on ? 0.4 : 0.08;
      g.children[1].material.color.setHex(on ? 0xffe9a8 : 0xaaaaaa); g.children[1].material.opacity = on ? 1 : 0.5;
      const lb = S.labels['p' + i]; lb.visible = true; S.pos(cx, 17 + P.dia / 2 + 1.4, 1.2, lb.position);
      lb.userData.set(G.t(i ? 'boss.canvas.locked' : 'boss.canvas.open', {dia: P.dia}), on ? '#ffe9a8' : '#9a9388');
    });
    if (mode !== 'prep'){ S.labels.p0.visible = S.labels.p1.visible = false; }

    /* tower collar leaves, cycle clock, lights */
    S.leaves.forEach((lf, i) => {
      const a = lf.userData.a, on = f && leafOn(f, i);
      const aw = a + S.pose.twist * 0.26;   // boss.md: 樞紐塔上半部環繞著一圈可獨立開合的小型快門葉片
      const rad = TOWER.r + 0.5 + S.pose.twist * 0.45;   // they sit against the shaft and only flare when the shutters open
      S.pos(TOWER.x + Math.cos(aw) * rad, TOWER.y + Math.sin(aw) * rad, TOWER_H - 2.1, lf.position);
      lf.rotation.y = Math.atan2(-Math.cos(aw), Math.sin(aw)); lf.scale.set(0.95, 1.5, 0.18);
      lf.material.color.setHex(on ? hex(LEAF[i % 4]) : 0x4a4e59);
    });
    S.cycle.visible = !!f && ph === 3;
    if (S.cycle.visible){ const cy = B.phases[3].cycle, u = ((f.cycT % cy.period) / cy.period) * Math.PI * 2; S.needle.position.set(Math.cos(u) * 5.35, 0.2, -Math.sin(u) * 5.35); S.needle.rotation.y = Math.PI / 2 + u; S.needle.scale.set(0.3, 0.12, 1.5); }
    S.towerLight.position.copy(toTower).add(new T.Vector3(0, 2, 0));
    S.towerLight.intensity = mode === 'won' || dark4 ? 0 : lit4 ? 2200 : 500;   // won: the tower lamp is out, so the white light below reads against the room
    S.coreLight.position.copy(toTower).add(new T.Vector3(0, -3, 0)); S.coreLight.intensity = wide && mode !== 'won' ? 500 : 0;

    updateVictory(mode === 'won', dt, toTower, p);

    /* player */
    const pl = S.player, hurtF = f && f.flash > 0;
    if (mode === 'dead' && e.dead && e.dead.cause === 'fall') S.fall += dt; else S.fall = 0;
    S.pos(p.x, p.y, (Math.hypot(p.x - TOWER.x, p.y - TOWER.y) < 4.8 ? 0.5 : 0) - 0.5 * 30 * S.fall * S.fall, pl.g.position);   // standing on the tower's 0.5 m base plate (radius 4.8) lifts the feet onto it
    pl.body.visible = pl.head.visible = pl.lamp.visible = false;   // the avatar (avatar3d.js) is the body; this marker carries the lamp light, the position and the ring
    pl.ring.visible = mode !== 'won';   // the ring under the avatar's feet is the glare cue: cyan = standing in a mast shadow, amber = in the light, grey = lantern out
    pl.g.scale.y = (f && f.crouch ? 0.6 : 1) * 1.6;
    pl.body.material.color.setHex(hurtF ? 0xff6a5a : lamp === 'dark' ? 0x8a96a6 : 0xffd27a);
    const inSh = f ? inShadow(f, p) : false;
    pl.ring.material.color.setHex(inSh ? 0x6ad0ff : lamp === 'dark' ? 0x8a96a6 : 0xffd27a);   // cyan ring = standing in a mast shadow
    const lc = {coloured: 0xffb44a, white: 0xeef3ff}[lamp];
    pl.light.intensity = lc ? 70 : 0; if (lc){ pl.light.color.setHex(lc); pl.lamp.material.color.setHex(lc); }
    S.pos(TOWER.x, TOWER.y, 0.07, S.range.position);
    const inRange = Math.hypot(p.x - TOWER.x, p.y - TOWER.y) <= RANGE;
    S.range.material.color.setHex(inRange ? 0x9dffb8 : 0x9ad0ff); S.range.material.opacity = inRange ? 0.3 : 0.14;

    /* labels (text is re-read each frame, so the language toggle works) */
    const tl = S.labels, W = B.arena;
    tl.tower.userData.set(G.t('boss.canvas.tower')); S.pos(TOWER.x, TOWER.y + TOWER.r + 3, 2.2, tl.tower.position);
    tl.back.userData.set(G.t('boss.canvas.back'), '#9aa4b2'); S.pos(BACK_SHADOW.x, BACK_SHADOW.y + BACK_SHADOW.r + 1.5, 1.6, tl.back.position);
    tl.shade.userData.set(G.t('boss.canvas.shade'), '#8fd2ff'); S.pos(FOURTH_SHADOW.x, FOURTH_SHADOW.y + FOURTH_SHADOW.r + 1.5, 1.6, tl.shade.position);
    tl.exit.userData.set(G.t('boss.canvas.exit'), '#c9b58a'); S.pos(-6, 5, 3.4, tl.exit.position);
    tl.drop.userData.set(G.t('boss.canvas.drop', {drop: W.drop}), '#ff8a7a'); S.pos(W.w - 5, 3, 3, tl.drop.position);
    tl.mast4.userData.set(G.t(locked ? 'boss.canvas.mast4locked' : 'boss.canvas.mast4'), locked ? '#ffd27a' : '#c9b58a');
    S.masts[3].head.getWorldPosition(tl.mast4.position); tl.mast4.position.y += 3.4;
    tl.shade.visible = !dark4 && spots.includes(FOURTH_SHADOW);
    if (mode === 'won') for (const k in tl) tl[k].visible = false;   // the clear picture is bare: no signposts

    /* Pull back along the normal shoulder view when facing the tower.
       Hand back to the short arm on approach, on a turn, or during a fall. */
    const cam = ctx.cam, pw = pl.g.position;
    cam.pos.copy(pw); e.heading = cam.heading;
    cam.manual = false;
    cam.apply();
    const fx = Math.cos(cam.heading), fz = Math.sin(cam.heading);
    const facing = (p.x-TOWER.x)*fx + (TOWER.y-p.y)*fz;
    const pull = T.MathUtils.smoothstep(facing, 6, 12) * (1-T.MathUtils.smoothstep(S.fall,0,.25));
    if (pull > 0){
      cam.manual = true;
      const tilt = clamp(cam.look.pitch,-.86,1.05);
      const arm = .34-tilt*.76, back = 14.5*Math.cos(arm);
      ctx.camera.position.lerp(S.v3.set(pw.x-back*fx-.55*fz,pw.y+Math.max(.7,1.25+14.5*Math.sin(arm)),pw.z-back*fz+.55*fx),pull);
      const pitch = .2-cam.look.pitch + pull*(-.24+.2*tilt);
      ctx.camera.lookAt(S.v3.set(fx,-Math.tan(pitch),fz).add(ctx.camera.position));
    }
    // a signpost that would sit half under the status block is left out for that frame instead (the block is DOM, drawn over the canvas)
    const plate = document.getElementById('bplate'), hud = plate && !plate.classList.contains('hidden') ? plate.getBoundingClientRect() : null;
    ctx.camera.updateMatrixWorld();
    for (const k of ['tower', 'back', 'shade', 'exit', 'drop', 'mast4']){
      const lb = tl[k], base = k === 'shade' || mode === 'won' ? lb.visible : true;
      let under = false;
      if (hud && base){
        const cv = document.getElementById('c').getBoundingClientRect(), p = S.v3.copy(lb.position).project(ctx.camera), d = ctx.camera.position.distanceTo(lb.position);
        if (p.z < 1){
          const hw = lb.scale.x / 2 / (d * Math.tan(T.MathUtils.degToRad(ctx.camera.fov / 2)) * ctx.camera.aspect) * cv.width / 2, hh = hw * lb.scale.y / lb.scale.x;
          const cx = cv.left + (p.x * 0.5 + 0.5) * cv.width, cy = cv.top + (0.5 - p.y * 0.5) * cv.height;
          under = cx + hw > hud.left - 6 && cx - hw < hud.right + 6 && cy + hh > hud.top - 6 && cy - hh < hud.bottom + 6;
        }
      }
      lb.visible = base && !under;
    }

    /* overlays */
    const calm = mode === 'won';   // the fight is over: no glare veil, wash or shade over the clear picture
    const veil = calm ? 0 : GLARE_VEIL[gl] || 0, wash = calm ? 0 : 0.62 * washAge, shade = inSh && !dark4 && !calm ? 0.16 : 0;
    const place = (q, d, a) => {
      const h = 2 * Math.tan(T.MathUtils.degToRad(ctx.camera.fov / 2)) * d * 1.06;
      q.position.copy(ctx.camera.position).add(S.v3.set(0, 0, -d).applyQuaternion(ctx.camera.quaternion)); q.quaternion.copy(ctx.camera.quaternion);
      q.scale.set(h * ctx.camera.aspect, h, 1); q.material.opacity = a;
    };
    /* on-screen action prompt: the dodge during a telegraph, "Space + seconds" while the output window is open, nothing otherwise */
    const hint = S.labels.hint, hm = f && f.move, hid = mode === 'fight' && hm && (hm.id === 'wash' ? (!hm.fired || hm.hold) : !hm.fired) ? hm.id : null;
    const htext = hid ? G.t('boss.act.' + hid) : (mode === 'fight' && f && f.win && !hm ? G.t('boss.act.hit', {s: Math.ceil(f.win.left)}) : '');
    hint.visible = !!htext;
    if (htext){
      const hh = 2 * Math.tan(T.MathUtils.degToRad(ctx.camera.fov / 2)) * 1;
      hint.userData.set(htext, hid ? '#ffd27a' : '#9dffb8');
      hint.position.copy(ctx.camera.position).add(S.v3.set(0, -hh * 0.3, -1).applyQuaternion(ctx.camera.quaternion));
      hint.scale.set(hh * 0.16 * 512 / 96, hh * 0.16, 1);
    }
    place(S.veil, 0.6, veil); S.washQ.material.color.setHex(S.lockedIn ? 0xff3a1a : 0xffffff); place(S.washQ, 0.55, S.lockedIn ? tintOpacity(performance.now(), REDUCED_MOTION.matches) : wash); place(S.shadeQ, 0.57, shade); place(S.night, 0.5, dark4 ? 0.6 : 0); place(S.vig, 0.52, lamp === 'dark' ? 0.93 : 0); place(S.lockVig, 0.53, vignetteOpacity(S.lockedIn, veil, GLARE_VEIL[4]));
  }

  /** Drives the pivot head, and leaves in S.pose what the masts and the collar read the SAME frame (it runs before them, never after). */
  function animateTower(f, towerTop, p, dt, c, wide, mode, bars){
    const R = S.rig, T = S.T, ps = S.pose, m = f && f.move;
    R.g.position.copy(towerTop);
    let hoist = 0, pitch = 0, twist = 0, lean = 0, halo = 1, rate = 8;
    const toP = S.pos(p.x, p.y, 0, new T.Vector3()), face = Math.atan2(toP.x - R.g.position.x, toP.z - R.g.position.z);
    let yaw = face, core = 0x8a5a2a, shake = 0;
    if (m && !m.fired){
      const k = clamp(m.t / m.tele, 0, 1); shake = 0.05 * k;
      core = rgb(ZCOL[m.id] || '255,255,255');   // wash has no zone colour
      if (m.id === 'sweep'){ yaw = Math.atan2(-Math.cos(m.a), Math.sin(m.a)); pitch = -0.26 * Math.min(1, k * 2); }
      else if (m.id === 'drop'){ const tg = S.pos(m.x, m.y, 0, new T.Vector3()); yaw = Math.atan2(tg.x - R.g.position.x, tg.z - R.g.position.z); hoist = k; }   // boss.md: 配重塊被抬到最高點後鏈條停止
      else if (m.id === 'dust'){ yaw = -Math.PI / 2 + Math.sin(c * 5) * 0.5; pitch = -0.38; }                                                                  // the low sweep: the masts rake the deck
      else if (m.id === 'noon'){ pitch = 0.34 * k; halo = 1 + 0.9 * k; lean = -0.25 * k; }                                                                     // 四柱同時抬到各自最大仰角
      else if (m.id === 'wash'){ twist = 1.2; core = new T.Color().setHSL((c * 1.5) % 1, 1, 0.6).getHex(); halo = 1.4; }
    } else if (m){   // just fired
      rate = 22; core = rgb(ZCOL[m.id] || '255,255,255');
      if (m.id === 'drop'){ lean = 0.3; }                                   // the weight is down and the tower leans after it: 塔身微傾
      else if (m.id === 'sweep'){ pitch = -0.26; yaw = Math.atan2(-Math.cos(m.a), Math.sin(m.a)); }
      else if (m.id === 'noon'){ lean = 0.35; halo = 1.8; } else if (m.id === 'dust'){ pitch = -0.38; yaw = -Math.PI / 2; }
      else if (m.id === 'wash'){ twist = 1.2; halo = 1.6; core = 0xffffff; }
    }
    if (f && f.trans > 0){ halo = 1.5; core = 0xffffff; }
    if (wide){ lean = 0.5; halo = 0.55; core = 0x78ffa0; yaw = face; }      // the switch window: the chain is slack, so every weight is at the bottom
    if (mode === 'won'){ lean = 1; halo = 0.2; core = 0x222222; }
    S.yaw += angDiff(S.yaw, yaw) * (1 - Math.exp(-6 * dt));
    ps.hoist = ease(ps.hoist, hoist, dt, rate); ps.pitch = ease(ps.pitch, pitch, dt, rate); ps.twist = ease(ps.twist, twist, dt, rate);
    ps.lean = ease(ps.lean, lean, dt, rate); ps.halo = ease(ps.halo, halo, dt, 6);
    R.drum.rotation.y = S.yaw; R.drum.rotation.x = ps.lean * 0.22;
    R.drum.position.set((Math.random() - 0.5) * shake * 2, 0, (Math.random() - 0.5) * shake * 2);
    const won = mode === 'won';
    const charge = !won && m && !m.fired ? clamp(m.t/m.tele,0,1) : 0;
    R.halo.visible = !won;
    R.halo.scale.setScalar(1.06 + charge*.55 + .1*ps.halo);
    R.coreMat.color.setHex(core === 0x8a5a2a ? 0xff870e : core);
    const left = won ? 0 : f ? Math.max(1, Math.ceil(f.hp * bars - 1e-9)) : bars;
    for (const {wing, mirror, rank, index} of R.vanes){
      const spent = rank > Math.ceil(left * R.vanes.length / bars);
      mirror.material = spent ? R.spent : R.glass;
      const angle = -.11 + .04*Math.sin(c*1.3+index) + ps.pitch*.4 - charge*.23;
      wing.rotation.x = ease(wing.rotation.x, spent ? -1.22 : angle, dt, 5);
      wing.rotation.y = index*.048;
    }
    for (const leaf of R.iris) leaf.rotation.z = won ? .46 : .15 - .36*charge - .12*ps.halo;
    const turn = S.yaw*.5 + ps.hoist + ps.pitch + ps.halo*.37 + (won ? 0 : .08*Math.sin(c));
    R.gears.forEach((gear,i)=>{ gear.rotation.z = (i<2?1:-1) * (i%2 ? -2*turn+.11 : turn); });
    R.core.scale.setScalar(won ? .14 : .5 + charge*.14 + .03*Math.sin(c*5));
    R.g.visible = true;
  }

  return {
    id: 'boss',
    build,
    enter(ctx){
      S.fall = 0; ctx.cam.heading = 0; ctx.cam.look.pitch = 0;   // face the tower (west) at the start of every visit
      const e = ctx.G.state.ext.boss; if (e) ensureStatic(e.B);
    },
    update,
    exit(){}
  };
}
