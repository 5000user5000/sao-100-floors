import {buildFlora} from './terrace-flora.js';
import {wallMaterial} from './terrace-wall.js';
import {buildRavine} from './ravine3d.js';
import {buildLowlands} from './lowlands.js';
import {northRoads,court,ropeway} from '../render/north.js';
import {buildDistricts} from './districts.js';
import {buildWilds} from './wild-landmarks.js';
// Owner: hollow builder. 3D half of scene "white-lamp-hollow": Whitelamp Hollow on the valley floor between the four pillar feet,
// and Myujen on the south ridge crest (market courts and lanes, balconies to the north, the Dome Market in the middle, and the nineteen terraces
// on the cliff face below those balconies -- NOT on the south side: they were moved, and hollow-layout's terraceBand is where they live now).
// The logic half (features/hollow.js) says where the player is (ext.hollow.place = 'hollow' | 'ridge'); this file only draws and walks.
// Nothing about the rules is copied here: light comes from daycycle.lookAt(G.spec, tMin), pillar feet from terrain.pillarSites(spec),
// ground levels from the terrain functions. Sizes the yaml does not carry are in hollow-layout.js (LAYOUT), each with its source.
// Fog: the shell's valley fog (40 m at dusk) is right on the valley floor and would erase the ridge street, so every material of this scene
// switches fog off while the player is on the ridge (see setRealm).
import {lookAt} from '../daycycle.js';
import {phaseAt} from '../world-engine.js';   // the one rule for which 35 minutes the market weighs in
import {onHighRoad,stationLots,crossing, southGate, freightLine, LAYOUT, rng, rect, hollowLots, ridgeLots, terraceBand} from './hollow-layout.js';
import {ridgeWoods} from './ridge-woods.js';
import {ridgeSpots, routine, stationAt, retarget, walkStep, furniture, WALK} from './hollow-routine.js';
import {makeNpcs, makeCanvasTex} from './hollow-npc.js';
import {buildRidgeShop, buildMarketStall} from './ridge-shop.js';
import {buildGuild} from './ridge-guild.js';
import {buildWindowTrim} from './ridge-window.js';
import {ridgeMaterial, windowLight} from './ridge-material.js';
import {buildStreet} from './ridge-street.js';
import {buildHall, buildSunGate, crownMarket, drawPaving} from './ridge-halls.js';
import {buildHouse, houseDesign, crateStack, makeSink} from './buildings.js';
import {shadeGrove,span,dock} from './gorge.js';
import {buildHollowGround} from './hollow-ground.js';
import {place as placePlayer} from '../walk3d.js';

export const SCENE_ID = 'white-lamp-hollow';
const FILTER = ['#ffb347', '#5c6bff', '#2fd0b0', '#ff5e5b'];   // amber, indigo, teal, scarlet (README: the four filter colours)
const STEEL = '#565c66', WARM = '#ffcf7a', WHITE = '#eef3ff';
// Kept from before the merge: the re-waxing yard still uses them. Codex's ridge modules carry their own palettes.
const WOOD = ['#6b5a46', '#5a4b3a', '#7a6a52', '#4e4234'];
const pick = (r, a) => a[Math.floor(r() * a.length)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export function makeHollowScene3D(){
  let S = null;

  function build(ctx){
    const {THREE: T, group, G, batcher: B, terrain: TR, spec} = ctx;
    if (!B || !TR){ S = {ok: false}; return; }   // render/ unavailable: the shell already shows its stand-in message
    S = {ok: true, ctx, T, G, TR, spec, place: null, yS: null, t: 0, lightT: 9, armed: {}, fogMats: [], refresh: [], blockers: [], platforms: [], lamps: []};
    const {fogMats, refresh, blockers, platforms, lamps} = S;

    // ---- materials ----
    const mat = ctx.material.clone();   // valley look, own fog switch (terrain.js does the same clone)
    mat.onBeforeCompile = ctx.material.onBeforeCompile; mat.customProgramCacheKey = ctx.material.customProgramCacheKey; mat.userData = ctx.material.userData;
    const glowMat = windowLight(T);
    fogMats.push(mat, glowMat);
    const lamCache = {};
    const lam = col => lamCache[col] || (fogMats.push(lamCache[col] = new T.MeshLambertMaterial({color: col})), lamCache[col]);
    S.glowMat = glowMat;

    // ---- queues: emissive pieces and solid pieces are flushed with different materials ----
    const SOL = [], SOLH = [], GLO = [], s = {}, sH = {}, g = {};   // SOLH: the Hollow's own solids, flushed with a bigger chunk (fewer draw calls)
    // 開秤／收秤 now rides on the clock and the bell only: the two-state stall geometry it used to switch was ours, and
    // Codex's buildMarketStall has replaced it. Re-plumbing the visual onto his stalls is a follow-up, not a silent drop.
    for (const k of ['box', 'cyl', 'ball', 'rock', 'cone', 'rod']){
      s[k] = (...a) => SOL.push([k, a]); sH[k] = (...a) => SOLH.push([k, a]); g[k] = (...a) => GLO.push([k, a]);
    }
    const lampAt = (x, y, z, col = 0xeef3ff, pow = 1) => lamps.push({x, y, z, col, pow});
    const block = (x0, x1, z0, z1) => blockers.push(rect(x0, x1, z0, z1));
    const blockRect = r => blockers.push(r);   // the furniture rects are shared with hollow-routine.js, so they are pushed as they are

    // ---- text on planks (signs, plates): redrawn when the language changes ----
    const font = px => `700 ${px}px "Microsoft JhengHei","PingFang TC",system-ui,sans-serif`;
    function sign(x, y, z, w, h, text, ry, bg = '#3b3228', fg = '#e6dcc4'){
      const {tex, redraw} = makeCanvasTex(T, 512, Math.round(512 * h / w), (c, cw, ch) => {
        c.fillStyle = bg; c.fillRect(0, 0, cw, ch); c.strokeStyle = '#00000055'; c.lineWidth = 6; c.strokeRect(3, 3, cw - 6, ch - 6);
        c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = font(Math.round(ch * 0.46));
        c.fillText(typeof text === 'function' ? text() : G.t(text), cw / 2, ch / 2 + 2, cw - 30);
      });
      const m = new T.MeshBasicMaterial({map: tex}); fogMats.push(m);
      const p = new T.Mesh(new T.PlaneGeometry(w, h), m); p.position.set(x, y, z); p.rotation.y = ry; group.add(p); refresh.push(redraw);
      return p;
    }

    // ---- terrain (own copy: this scene is not the valley scene) ----
    const ridgeLift = .6;
    const terrainMesh = TR.buildTerrain(T, spec, mat, {ridgeLift});
    group.add(terrainMesh); fogMats.push(terrainMesh.material);
    const groundY = (x, z) => TR.surfaceY(x, z, spec);   // before this scene adds its platforms

    // ==== four pillar feet (bare shafts: the valley builder owns the night beam, braces and ladders) ====
    const pillars = TR.pillarSites(spec), HL = hollowLots(pillars), RL = ridgeLots(TR.rampHeadX());
    const band = terraceBand(RL, spec, TR);
    S.woods = ridgeWoods(T, terrainMesh, TR, spec, RL, HL, band,ctx.noiseTex);
    northRoads(T,terrainMesh,fogMats);
    S.wilds=buildWilds(T,terrainMesh,true);
    fogMats.push(S.woods.material,S.wilds.material,...S.wilds.fieldMaterials);
    const SPOT = ridgeSpots(RL);   // the board, the long table, the counter, the row of hooks, the grinding shop: one source, shared with the routine
    S.spot = SPOT; S.route = routine(HL, RL);   // not `P`: the dome block below has a local P() for the rib points
    const FURN = furniture(RL); S.furn = FURN.all;   // the solid furniture, from one set of numbers: it blocks the player below, and keeps the NPCs' legs out of it
    let ridgeY = -1e9;
    for (let x = RL.X0 - 20; x <= RL.X1 + 20; x += 6) for (let z = RL.Z.edge - 6; z <= RL.Z.deckEnd + 6; z += 6) ridgeY = Math.max(ridgeY, TR.valleyHeight(x, z, spec));
    const Y = ridgeY + ridgeLift;   // deck level: just above the highest natural crest in the town footprint
    const level=(x,z)=>Y+TR.ridgeRise(x,z);
    const marketY=level(RL.dome.x,RL.dome.z);
    S.Y = marketY; S.HL = HL; S.RL = RL;
    shadeGrove(sH,TR,spec);

    // ==== Whitelamp Hollow ====
    {
      const r = rng(4907), {xc} = HL, s = sH;   // everything in this block goes to the Hollow's batch
      // houses, the inn and the depot's roof are built in buildings.js (the setting's "遮光布與舊貨箱板拼成" roofs); the sink puts flat polygons into vertex-coloured meshes
      const sink = makeSink(T, {s, g, mat, group, fogMats});
      const footY = (b) => {   // ground under a footprint: the walls stand on the lowest corner, the footing hides the rest
        const ys = [[b.x0, b.z0], [b.x1, b.z0], [b.x0, b.z1], [b.x1, b.z1], [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2]].map(([x, z]) => groundY(x, z));
        return Math.min(...ys) + 0.02;
      };
      const mk = (b, kind, h, over = {}) => {
        const y0 = footY(b), design = houseDesign(b);
        sink.at((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2);
        buildHouse(sink, b, {kind, y0, h, design, doorW: kind === 'inn' ? 1.4 : 1.0, lamp: (x, y, z) => lampAt(x, y, z), block, ...over});
      };
      for (const hh of HL.houses) mk(hh, 'house', hh.h, {block: (x0, x1, z0, z1) => blockers.push(rect(x0, x1, z0, z1))});
      // the inn (and porters' dorm) and Oren's depot
      const innB = {...HL.inn, slope: 'x', flip: false, door: 'n', seed: 7771}, depB = {...HL.depot, slope: 'x', flip: true, door: 'n', seed: 8881};
      mk(innB, 'inn', 3.8, {block: (x0, x1, z0, z1) => blockers.push(rect(x0, x1, z0, z1))});
      {
        const b = HL.depot, hh = 3.2, y0 = groundY((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2) - 0.05;   // open on the gate side: posts, a patched roof, scales, crates, poles
        mk(depB, 'house', hh, {open: ['n', 'e', 'w'], doorFace: 's', noDoor: true, design: {...houseDesign(depB), awning: false, pipe: true, line: false, pole: false, crates: false, curtain: false, gable: false, doorAt: (b.x1 - b.x0) / 2, windows: 0}, doorW: 0.01, lamp: () => {}, block: () => {}});
        for (const x of [b.x0, (b.x0 + b.x1) / 2, b.x1]) s.cyl(x, y0 + hh / 2, b.z0, 0.12, hh, '#5a4a38');
        crateStack(sink, b.x0 + 2, y0, b.z1 - 1.4, 9, r);
        s.cyl(b.x1 - 3, y0 + 1.4, b.z0 + 4, 0.06, 2.8, STEEL); s.box(STEEL, b.x1 - 3, y0 + 2.7, b.z0 + 4, 2.2, 0.08, 0.08); s.box('#5a4a38', b.x1 - 4, y0 + 1.6, b.z0 + 4, 0.5, 0.05, 0.5);
        for (let i = 0; i < 5; i++) s.rod([b.x1 - 6 - i * 0.35, y0, b.z1 - 0.5], [b.x1 - 6 - i * 0.35 - 0.2, y0 + 2.3, b.z1 - 0.3], 0.05, '#6a5238');
        block(b.x0 - 0.3, b.x1 + 0.3, b.z1 - 2.2, b.z1 + 0.3);
      }
      block(HL.inn.x0 - 0.3, HL.inn.x1 + 0.3, HL.inn.z0 - 0.3, HL.inn.z1 + 0.3);
      S.hollowSink = sink;
      sign(HL.inn.x0 + 14, groundY(HL.inn.x0, HL.inn.z0) + 3.3, HL.inn.z0 - 0.12, 4.6, 0.9, 'hollow.sign.inn', Math.PI);
      sign(HL.depot.x0 + 13, groundY(HL.depot.x0, HL.depot.z0) + 3.9, HL.depot.z0 - 0.2, 4.2, 0.8, 'hollow.sign.depot', Math.PI);
      // the way in: a plank arch with strung empty lantern frames (every lamp here kept its frame; the colour was taken)
      const gz = HL.gate.z, gy = groundY(xc, gz);
      for (const sx of [-1, 1]){ s.cyl(xc + sx * 7, gy + 1.8, gz, 0.2, 3.6, '#5a4a38'); lampAt(xc + sx * 7, gy + 3.7, gz); g.box(WHITE, xc + sx * 7, gy + 3.9, gz, 0.3, 0.4, 0.3); }
      s.box('#4a3e30', xc, gy + 3.7, gz, 14.6, 0.3, 0.3);
      for (const sx of [-1, 1]){   // footings and diagonal braces: the arch is built from the same crate timber as the roofs
        s.box('#58544c', xc + sx * 7, gy + 0.1, gz, 0.9, 0.5, 0.9); s.rod([xc + sx * 7, gy + 2.6, gz + 0.12], [xc + sx * 5.2, gy + 3.7, gz + 0.12], 0.07, '#4a3c2e'); s.rod([xc + sx * 7, gy + 2.6, gz - 0.12], [xc + sx * 5.2, gy + 3.7, gz - 0.12], 0.07, '#4a3c2e');
        for (const yy of [0.9, 1.9]) s.box('#2a2c30', xc + sx * 7, gy + yy, gz, 0.46, 0.08, 0.46);   // iron straps round the posts
      }
      sign(xc, gy + 4.6, gz - 0.1, 5, 1.0, 'hollow.title', Math.PI);
      for (let i = 0; i < 14; i++){
        const fx = xc - 6.2 + i * 0.95, fy = gy + 3.2 - Math.abs(Math.sin(i * 0.9)) * 0.1;
        s.box('#2a2c30', fx, fy, gz, 0.3, 0.42, 0.3); g.box(WHITE, fx, fy, gz - 0.02, 0.2, 0.3, 0.24);
      }
      // milestones 4 and 5 on the road shoulder
      for (const st of TR.stoneSites(spec).filter(q => q.n === 4 || q.n === 5)){
        const y0 = groundY(st.x, st.z); s.box('#8a8070', st.x, y0 + 1.2, st.z, 0.8, 2.4, 0.8);
        sign(st.x, y0 + 1.5, st.z - 0.42, 0.7, 0.55, () => G.t('hollow.canvas.stone', {n: st.n}), Math.PI, '#8a8070', '#2a2620');
      }
      S.hollowDisc = {x: xc, z: (HL.hz0 + HL.hz1) / 2, w: HL.hx1 - HL.hx0, d: HL.hz1 - HL.hz0};
    }

    // README's opening: from the rail you look 480 m down and see "一排燈在動，很慢，一盞一盞，顏色各不相同：琥珀、靛、青、兩盞白".
    // They are Points with the size fixed in pixels, because that is what a lantern most of a kilometre away is: a point of
    // light, not a shape. Five of them, one mesh, one draw call, and they keep to the valley road the whole way.
    {
      const COLS = [FILTER[0], FILTER[1], FILTER[2], WHITE, WHITE], cg = new T.BufferGeometry();
      S.carry = {x0: -880, x1: 320, gap: 24, n: COLS.length, pos: new Float32Array(COLS.length * 3)};   // the stretch of road that lies under the town, so from the rail they really are below you
      cg.setAttribute('position', new T.BufferAttribute(S.carry.pos, 3));
      cg.setAttribute('color', new T.Float32BufferAttribute(COLS.flatMap(c => { const q = new T.Color(c); return [q.r, q.g, q.b]; }), 3));
      const cm = new T.PointsMaterial({size: 5, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false});
      fogMats.push(cm);
      S.carryPts = new T.Points(cg, cm); S.carryPts.frustumCulled = false; group.add(S.carryPts);
    }

    // ==== Myujen on the south ridge ====
    const {X0, X1, Z, dome} = RL, mid = (X0 + X1) / 2;
    const houseMat=ridgeMaterial(T,ctx.noiseTex);
    fogMats.push(houseMat);
    const houseBoxes=[];
    const house={...s,box:(...args)=>houseBoxes.push(args)};
    const facade=makeSink(T,{s:house,g,mat:houseMat,group,fogMats,cell:64});
    {
      const W = X1 - X0 + 16, roadMid=8*Math.round(mid/8), roadWidth=8*Math.ceil((W+8)/8);
      const {tex} = makeCanvasTex(T,768,768,(c,size)=>drawPaving(c,size,rng(49)));
      tex.wrapS = tex.wrapT = T.RepeatWrapping;
      const paving = new T.MeshLambertMaterial({map:tex});
      fogMats.push(paving);
      // Share one stone texture across the road, its sidewalks and the market.
      function pave(geo,width,depth,z,height,material=paving){
        const uv=geo.attributes.uv;
        for(let i=0;i<uv.count;i++)
          uv.setXY(i,uv.getX(i)*width/8,uv.getY(i)*depth/8);
        const surface=new T.Mesh(geo,material);
        surface.rotation.x=-Math.PI/2;
        surface.position.set(material===paving?mid:roadMid,Y+height,z);
        surface.receiveShadow=true;
        group.add(surface);
      }
      // Draw the connected lanes once. The mask uses town coordinates while
      // the stone texture repeats independently at its original metre scale.
      const D=Z.deckEnd-Z.edge;
      const {tex:mask}=makeCanvasTex(T,4096,768,(c,w,h)=>{
        c.scale(w/roadWidth,h/D); c.translate(-roadMid+roadWidth/2,-Z.edge);
        c.fillStyle='black'; c.fillRect(mid-W/2,Z.edge,W,D);
        c.lineCap=c.lineJoin='round';
        for(const margin of [2,0]){
          c.strokeStyle=c.fillStyle=margin?'#999':'#fff';
          for(const {width,points} of [...RL.roads,...RL.walks]){
            c.lineWidth=width+margin;
            c.beginPath();
            for(const [x,z] of points) c.lineTo(x,z);
            c.stroke();
          }
          for(const {x,z,radius} of RL.courts){
            c.beginPath(); c.arc(x,z,radius+margin/2,0,Math.PI*2); c.fill();
          }
          for(const b of [...RL.houses,...Object.values(RL.reserved)]){
            c.fillRect(b.x0-1-margin,b.z0-1-margin,b.x1-b.x0+2+2*margin,b.z1-b.z0+2+2*margin);
          }
        }
      });
      mask.colorSpace=T.NoColorSpace; mask.channel=1;
      const laneGeo=new T.PlaneGeometry(roadWidth,D,roadWidth/8,D/4);
      const v=laneGeo.attributes.position;
      for(let i=0;i<v.count;i++) v.setZ(i,TR.ridgeRise(roadMid+v.getX(i),Z.edge+D/2-v.getY(i)));
      laneGeo.computeVertexNormals();
      laneGeo.setAttribute('uv1',laneGeo.attributes.uv.clone());
      const laneMat=new T.MeshLambertMaterial({map:tex,alphaMap:mask,alphaTest:.45});
      fogMats.push(laneMat);
      pave(laneGeo,roadWidth,D,(Z.edge+Z.deckEnd)/2,.04,laneMat);
      pave(new T.PlaneGeometry(W,16),W,16,Z.rail+8,.025);
      buildDistricts(T,group,s,level,block,fogMats,RL);
      // Garden trees are placed explicitly in free parcels, never by the
      // mountain forest sampler. Keep each trunk solid and the canopy high.
      const plant=rng(49157);
      for(const {x,z,radius:r} of RL.gardens){
        const Y=level(x,z), h=3.4+r*.55, tint=plant();
        const leaf=tint<.13?'#e29ca0':tint<.54?'#77943d':'#456c3f';
        s.cyl(x,Y+h/2,z,.24,h,'#704632');
        s.ball(leaf,x,Y+h+.6,z,r*.75);
        for(let j=0;j<3;j++){
          const a=j*2.094+x;
          s.ball(j===0 && tint>.13?'#95aa51':leaf,x+Math.sin(a)*r*.48,Y+h+plant()*.8,z+Math.cos(a)*r*.48,r*.51);
        }
        block(x-.32,x+.32,z-.32,z+.32);
      }
      s.box('#4a4f57', mid, Y - 0.35, (Z.rail + Z.edge) / 2, W, 0.7, Z.edge - Z.rail);   // the cantilevered gallery slab out past the rim
      platforms.push({x0: X0 - 10, x1: X1 + 10, z0: Z.rail, z1: Z.deckEnd, y: Y});
      platforms[platforms.length-1].heightAt=level;
      for (let x = X0; x < X1; x += 36){   // steel braces hung on the gallery's face, and raking struts back into the cliff
        s.rod([x, Y - 3, Z.rail - 0.3], [x + 18, Y - 24, Z.rail - 0.3], 0.5, STEEL); s.rod([x + 18, Y - 3, Z.rail - 0.3], [x, Y - 24, Z.rail - 0.3], 0.5, STEEL);
        s.rod([x, Y - 3, Z.rail - 0.3], [x + 18, Y - 3, Z.rail - 0.3], 0.5, STEEL);
      }
      for (let x = X0; x <= X1; x += 12) s.rod([x, Y - 0.7, Z.rail + 0.5], [x, Y - 22, Z.rail - 12], 0.35, STEEL);
      // north: one long run of balconies facing the valley: steel rail, low partitions, benches, awnings, hanging lamps
      const bx=crossing.east, bz=crossing.z;
      for(const [left,right] of [[X0,bx-6],[bx+6,X1]]){
        for(let x=left;x<=right;x+=4)s.cyl(x,Y+.55,Z.rail+.3,.06,1.1,STEEL);
        for(const h of [.65,1.1])s.rod([left,Y+h,Z.rail+.3],[right,Y+h,Z.rail+.3],.07,STEEL);
        block(left-1,right+1,560,Z.rail+.6);
      }
      const bridgeStart=blockers.length;
      // Only this scene owns the deck. The freight ramp below remains on the valley floor.
      platforms.push({x0:bx-6,x1:bx+6,z0:bz-52,z1:Z.rail,y:Y,viaduct:true});
      for(const side of [-1,1]){
        const x=bx+side*9;
        block(x-4,x+4,bz-2,Z.rail);
      }
      S.bridgeRails=blockers.slice(bridgeStart);
      S.bridgeDeck=platforms[platforms.length-1];
      block(-750,bx-5,bz-15,bz+5); block(bx+5,260,bz-15,bz+5);
      block(-750,-725,-660,bz); block(235,260,-660,bz); block(-750,260,-660,-641);
      block(ropeway.x-5,ropeway.x+5,ropeway.z-68,ropeway.z+5);
      for(let i=0;i<64;i++){
        if(i<=1 || i===63 || Math.abs(i-16)<=1)continue;
        const a=i*Math.PI/32,x=court.x+30*Math.sin(a),z=court.z+30*Math.cos(a);
        block(x-1.9,x+1.9,z-1.9,z+1.9);
      }
      for(const [dx,dz,w,d] of stationLots)
        block(bx+dx-w/2-1.5,bx+dx+w/2+1.5,bz+dz-d/2-1.5,bz+dz+d/2+1.5);
      let unit = 0;
      for (let x = X0 + 6; x < X1 - 6; x += 22, unit++){
        if(Math.abs(x+8-freightLine.x)<15 || Math.abs(x+8-crossing.east)<19)continue;
        if (x > RL.reserved.tea.x0 - 24 && x < RL.reserved.tea.x1 + 8) continue;
        s.box('#6a6256', x, Y + 0.6, Z.rail + 6, 0.25, 1.2, 11);
        s.box('#6a5238', x + 6, Y + 0.25, Z.rail + 2.2, 3, 0.5, 0.7);
        if (unit % 2 === 0){ s.box(FILTER[unit % 4], x + 8, Y + 3.3, Z.rail + 4, 9, 0.12, 6, 0.12, 0, 0); for (const px of [x + 3.6, x + 12.4]) for (const pz of [Z.rail + 1.2, Z.rail + 7]) s.cyl(px, Y + 1.6, pz, 0.07, 3.2, STEEL); }
        g.box(WARM, x + 8, Y + 3.0, Z.rail + 1.4, 0.3, 0.4, 0.3); lampAt(x + 8, Y + 3.0, Z.rail + 1.4, 0xffcf7a, 0.8);
      }
      buildStreet(s,g,RL,Y,WARM);
      block(X0 - 30, X0 - 1.5, 560, 900); block(X1 + 1.5, X1 + 30, 560, 900);
      // The nineteen terraces, cut into the CLIFF FACE on the valley side -- the concept art puts them there and you see them
      // over the balustrade. They stop partway down, and that lower edge is this floor's shadow line: README says
      // "谷底燒的燈油，全部長在照得到太陽的脊上", and direct noon comes almost straight down (74.8 deg at the peak, falling
      // to ~43 deg at each end of the 35 minutes), so the top of the face catches it and the foot of the face never does.
      // The band below is left bare, which is what makes the line readable from the valley floor.
      // The flax is one strip mesh whose vertex shader runs a wave along it: README "風一過像水波".
      {
        const SEG = 584, flaxP = [], flaxC = [], flaxI = [], vio = new T.Color('#bb89e2'), grn = new T.Color('#788e39');
        // The band -- how high it reaches, how far down it stops, where the cliff starts in the east -- is hollow-layout's
        // terraceBand, so the whole-floor map draws the same strip these steps are built on.
        const {TOP, BOT, zOf} = band, N = band.steps, xT0 = band.x0;
        S.terraceSpan = band;
        const col = new T.Color();
        const wallUV = [], stoneP = [], stoneC = [], stoneI = [], stone = new T.Color('#c6ab90');
        // Shallow upper fields, deeper benches where the ravine narrows.
        const levels=Array.from({length:N},(_,k)=>{
          const t=k/(N-1);
          return TOP-(TOP-BOT)*(.36*t+.64*t*t);
        });
        // Vary each field's depth independently. A shared boundary keeps
        // the soil, coping, planted rows and adjoining wall stitched together.
        const front=zOf(TOP)-13, last=zOf(BOT)-24;
        function profile(x){
          const lip=front+TR.terraceInset(x)+7*Math.sin(x*.045)+2*Math.cos(x*.087);
          const foot=last+TR.terraceInset(x)+3*Math.cos(x*.053);
          const spans=[0];
          for(let k=1;k<N;k++){
            const bulge=Math.sin(x*.049+k*1.42)+.58*Math.cos(x*.088-k*.76);
            spans.push(spans[k-1]+Math.exp(-k*.195)*(1+.61*bulge));
          }
          return spans.map((s,k)=>lip-3.15*k-(lip-foot-3.15*(N-1))*s/spans[N-1]);
        }
        const contours=Array.from({length:SEG+1},(_,i)=>profile(xT0+(X1-xT0)*i/SEG));
        const edge=(k,x)=>profile(x)[k];

        const stems=[], colors=[], tex=[], indices=[], rand=rng(491937);
        const shoulder=terrainMesh.userData.apronY;
        const parcel=(k,x)=>(x+23*Math.sin(k*1.8)+7*Math.sin(x*.047+k))/(69+12*Math.cos(k));
        // Bend the seams and wheat together. Both ends meet the exact wall
        // samples, so the planted surface cannot slide through the parapet.
        function sample(k,x,t){
          const bend=(k===0 ? 7 : 2.7)*Math.sin(Math.PI*t)*Math.sin(x*.058+3*t+k);
          const px=x+bend*Math.min(1,(x-xT0)/12,(X1-x)/12);
          const u=Math.max(0,Math.min(SEG,(px-xT0)*SEG/(X1-xT0)));
          const n=Math.min(Math.floor(u),SEG-1);
          const at=l=>contours[n][l]+(u-n)*(contours[n+1][l]-contours[n][l]);
          const z=at(k), back=k ? at(k-1) : Z.rail-2.2+.78*Math.sin(px*.13);
          const pz=z+.84+(back-z-(k ? 2.04 : 1.16))*t;
          return [px,k ? levels[k] : Math.max(TOP,shoulder(px,pz)+.04),pz];
        }
        buildFlora(T,group,band,edge,fogMats,levels,parcel,sample);
        for(let k=0;k<N;k++){
          const top=levels[k], rows=k===0 ? 55 : Math.ceil(4+10*Math.exp(-k*.22));
          let planted=false;
          for(let i=0;i<=SEG;i++){
            const x=xT0+(X1-xT0)*i/SEG, z=contours[i][k];
            const back=k ? contours[i][k-1] : Z.rail-2.2+.78*Math.sin(x*.13);
            const bottom=k===N-1 ? TR.valleyHeight(x,z,spec)-3 : levels[k+1]-.45;
            const base=stoneP.length/3;
            // the retaining wall, face out over the valley
            stoneP.push(x,bottom,z-1.12, x,top,z, x,top,z, x,top,back,
              x,top-.22,z-.05, x,top+.36,z+.21, x,top+.36,z+.21, x,top+.21,z+1.04);
            wallUV.push(x,top-bottom,x,0,x,-1,x,-1,x,-.5,x,-.5,x,-1,x,-1);
            for(const f of [.48,1.13,1,.69,1.13,1.37,1.48,1.27]) stoneC.push(stone.r*f,stone.g*f,stone.b*f);
            if(i<SEG) for(const j of [base,base+2,base+4,base+6])
              stoneI.push(j,j+1,j+8,j+1,j+9,j+8);
            const u=parcel(k,x);
            const stage=Math.sin(Math.floor(u)*41+k*13.1);
            const violet=k>6 && stage>.92;
            const green=!violet && (stage>.29 || (k>0 && stage<-.76));
            const meadow=new T.Color(green ? (stage<0 ? 0x84962f : 0xbac742) : 0xf7bf42);
            const margin=Math.min(1,Math.abs(u-Math.round(u))*24,i/3,(SEG-i)/3);
            const grain=!violet && margin>.34 && (k>1 || Math.abs(x-freightLine.x)>8);
            const light=1+.11*Math.sin(x/12+k)+.07*Math.cos(x/4+k);
            // Each row follows the previous one with lateral jitter and small
            // changes in pitch, so the ears overlap even from the balcony.
            for(let j=0;j<=rows;j++){
              const t=(j+(j && j<rows ? (rand()-.5)*.66 : 0))/rows;
              const [px,y,pz]=sample(k,x,t);
              const a=flaxP.length/3;
              const shade=light*(.86+.27*rand())*(1-.29*t**9);
              col.copy(grn).lerp(violet ? vio : meadow,margin*margin);
              flaxP.push(px,y+(j===rows ? -.38 : (.58+.19*rand())*margin),pz);
              flaxC.push(col.r*shade,col.g*shade,col.b*shade);
              if(i && j){
                const b=a-rows-1;
                flaxI.push(b-1,b,a-1,a-1,b,a);
              }
              if(!grain || !j)continue;
              const v=stems.length/3, h=1.56+.39*rand(), lean=.72+.48*rand();
              stems.push(px,y-.59,pz,px+.45*(rand()-.5),y+h,pz-lean);
              const s=x*.56+j*.41+k*.17+.19*rand();
              tex.push(s,0,s,1);
              if(green) colors.push(.15,.62,.12,(stage<0?.31:.68)*shade,1.57*shade,.39*shade);
              else colors.push(.65,.65,.18,1.55*shade,1.72*shade,.83*shade);
              if(planted){
                const q=v-rows*2;
                indices.push(q,q+1,v,v,q+1,v+1);
              }
            }
            planted=grain;
          }
        }
        const heads=new T.BufferGeometry();
        heads.setAttribute('position',new T.Float32BufferAttribute(stems,3));
        heads.setAttribute('color',new T.Float32BufferAttribute(colors,3));
        heads.setAttribute('uv',new T.Float32BufferAttribute(tex,2));
        heads.setIndex(indices);
        heads.computeVertexNormals();
        group.add(new T.Mesh(heads,S.wilds.crop));
        const walls = new T.BufferGeometry();
        walls.setAttribute('uv',new T.Float32BufferAttribute(wallUV,2));
        walls.setAttribute('position',new T.Float32BufferAttribute(stoneP,3));
        walls.setAttribute('color',new T.Float32BufferAttribute(stoneC,3));
        walls.setIndex(stoneI); walls.computeVertexNormals();
        const masonry = wallMaterial(T);
        fogMats.push(masonry);
        group.add(new T.Mesh(walls,masonry));
        const fg = new T.BufferGeometry();
        fg.setAttribute('position', new T.Float32BufferAttribute(flaxP, 3));
        fg.setAttribute('color', new T.Float32BufferAttribute(flaxC, 3));
        fg.setIndex(flaxI); fg.computeVertexNormals();
        S.flaxT = {value: 0};
        const fm = new T.MeshLambertMaterial({vertexColors: true, side: T.DoubleSide});
        fm.onBeforeCompile = sh => {
          sh.uniforms.uT = S.flaxT;
          sh.vertexShader='varying vec2 plot;\n'+sh.vertexShader.replace('#include <project_vertex>',
            'plot=position.xz;\n#include <project_vertex>');
          sh.fragmentShader='varying vec2 plot;\n'+sh.fragmentShader.replace('#include <color_fragment>',`
            #include <color_fragment>
            float speck=fract(sin(dot(floor(plot*47.),vec2(13.17,51.77)))*4192.);
            diffuseColor.rgb*=.91+.31*speck*speck;
          `);
          // x grows to the WEST, so a crest at x*K + uT*W = const travels toward smaller x: west to east, the way the wind blows.
          const wave = 'float wA = sin(position.x * 0.055 + uT * 1.25) * sin(position.x * 0.013 - uT * 0.62);';
          sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader
            .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + wave.replace('wA', 'wN') + '\n' +
              'float dW = 0.055 * cos(position.x * 0.055 + uT * 1.25) * sin(position.x * 0.013 - uT * 0.62) + 0.013 * sin(position.x * 0.055 + uT * 1.25) * cos(position.x * 0.013 - uT * 0.62);\n' +
              'objectNormal = normalize(vec3(-0.30 * dW, 1.0, 0.0));')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + wave + '\ntransformed.y += 0.30 * wA;');
        };
        fm.customProgramCacheKey = () => 'f049-flax-wave';
        fogMats.push(fm);
        const flax = new T.Mesh(fg, fm); flax.receiveShadow = true; flax.frustumCulled = false; group.add(flax);
      }
      block(X0 - 30, X1 + 30, Z.deckEnd, 900);   // the terraces left the south side; the wall starts exactly where the deck platform ends, or you drop through the strip between them

      // houses: stone and plaster, gable roofs, warm windows
      const guild = RL.houses.filter(b=>b.door==='s' && b.z1<=Z.front)
        .sort((a,b)=>Math.abs(a.x0-mid)-Math.abs(b.x0-mid))[0];
      for (const b of RL.houses){
        const cx=(b.x0+b.x1)/2, cz=(b.z0+b.z1)/2;
        const Y=level(cx,b.door==='s'?b.z1:b.z0);
        // Cut the uphill side into the rock. Keep the front door on the
        // road and raise the eaves above the highest rear corner.
        const corners=[b.x0,cx,b.x1].flatMap(x=>[level(x,b.z0),level(x,cz),level(x,b.z1)]);
        const foot=Math.min(...corners), rise=Math.max(...corners)-Y;
        const lot={...b,h:b.h+Math.max(0,rise-1.4)};
        if(Y-foot>.06){
          const h=Y-foot+.35, w=b.x1-b.x0, d=b.z1-b.z0;
          house.box('#776356',cx,Y-h/2,cz,w+.24,h,d+.24);
          house.box('#bc9f80',cx,Y-.14,cz,w+.38,.28,d+.38);
          for(let step=1;step<h;step+=.82)
            house.box('#655447',cx,Y-step,cz,w+.27,.065,d+.27);
          if(h>1.6) for(const side of [-1,1])
            house.box('#96826b',cx+side*(w/2-.32),Y-h/2,cz,.76,h,d+.38);
        }
        const build = b===guild ? buildGuild : buildRidgeShop;
        build(house,g,lot,Y,WARM,facade,lampAt);
        if(b!==guild && Math.abs(cx-dome.x)<160)
          buildWindowTrim(house,g,lot,Y,WARM,facade);
        block(b.x0 - 0.3, b.x1 + 0.3, b.z0 - 0.3, b.z1 + 0.3);
      }
      // Inlaid stone borders mark the ring and the six smaller courts.
      for(const {x,z,radius} of RL.courts){
        const rings=radius>30 ? [46.5,62,66] : [radius*.4,radius-2];
        S.hollowSink.at(x,z);
        for(const r of rings){
          const point=(i,d)=>{
            const px=x+d*Math.sin(i*Math.PI/36), pz=z+d*Math.cos(i*Math.PI/36);
            return [px,level(px,pz)+.092,pz];
          };
          for(let i=0;i<72;i++)
            S.hollowSink.quad(point(i,r),point(i,r+.55),point(i+1,r+.55),point(i+1,r),{hex:i%6?'#815f4c':'#d29c4b'});
        }
      }
      // Pairs of lamps frame the smaller squares and market approaches.
      const lampsites=[];
      for(const {x,z,radius} of RL.courts){
        const n=radius>30 ? 20 : 6;
        for(let i=0;i<n;i++){
          const a=(i+.5)*2*Math.PI/n;
          lampsites.push([x+(radius-1)*Math.cos(a),z+(radius-1)*Math.sin(a)]);
        }
      }
      for(let x=X0+12;x<X1-16;x+=29) if(Math.abs(x-mid)>74)
        lampsites.push([x,RL.avenueZ(x)-5.6],[x,RL.avenueZ(x)+5.6]);
      for(const [x,z] of lampsites){
        const Y=level(x,z);
        if(Object.values(RL.reserved).some(b=>x>b.x0-2 && x<b.x1+2 && z>b.z0-4 && z<b.z1+4)) continue;
        s.cyl(x,Y+.32,z,.22,.64,'#665444');
        s.cyl(x,Y+2,z,.085,3.7,'#45352b');
        s.cyl(x,Y+3.8,z,.32,.14,'#b68140');
        g.cyl(x,Y+4.16,z,.245,.6,WARM);
        s.cone('#5c4431',x,Y+4.64,z,.43,.4);
        if(Math.abs(x-mid)<160){
          for(const h of [.66,3.55,4.48]) s.cyl(x,Y+h,z,h===4.48?.34:.15,.09,'#c48d4e');
          for(const k of [-1,1]) s.box('#573a27',x+k*.244,Y+4.16,z,.045,.61,.055);
          s.ball('#c48d4e',x,Y+4.9,z,.09);
        }
        lampAt(x,Y+4.1,z,0xffcf7a,1);
      }

      // South gate. Step the masonry down with the slope and keep the arch clear.
      {
        const z=southGate.z, y=level(mid,z);
        buildSunGate(s,g,mid,y,z,WARM,true);
        sign(mid,y+11.55,z+1.45,6,1.1,'hollow.sign.south',0);
        for(const side of [-1,1]){
          const x=mid+side*6.4;
          block(x-1.7,x+1.7,z-1.7,z+1.7);
          s.box('#695849',x,y-.65,z,3,1.35,3);
          for(let j=0;j<8;j++){
            const px=mid+side*(8.8+2*j);
            s.box('#a98b71',px,y+1.8,z,2,5.6,1.75);
            s.box('#604843',px,y+4.61,z,2,.25,2);
            s.box('#ceb392',px,y+5,z,1.12,.68,1.87);
          }
          block(mid+side*15.8-8,mid+side*15.8+8,z-1,z+1);
        }
      }
      // the transfer gate at the east end of the street
      {
        const gz = (Z.street0 + Z.street1) / 2;
        buildSunGate(s,g,X0+.5,Y,gz,WARM);
        for (const sz of [-1, 1]) block(X0 + 0.5 - 1.7, X0 + 0.5 + 1.7, gz + sz * 6.4 - 1.7, gz + sz * 6.4 + 1.7);   // the posts are solid; 0.5 m clear of the stone
        S.portal = new T.Mesh(new T.PlaneGeometry(10.4, 9), new T.MeshBasicMaterial({color: 0x9ed4ff, transparent: true, opacity: 0.35, blending: T.AdditiveBlending, side: T.DoubleSide, depthWrite: false}));
        S.portal.position.set(X0 + 0.5, Y + 4.5, gz); S.portal.rotation.y = Math.PI / 2; group.add(S.portal); fogMats.push(S.portal.material);
        sign(X0 + 2.1, Y + 11.55, gz, 6, 1.1, 'hollow.sign.gate', Math.PI / 2);
      }

      // the Lamp Register (east of the market): hall, sign, and the board "Panes returned today"
      {
        const b = RL.reserved.register, cx = (b.x0 + b.x1) / 2;
        buildHall(house,g,b,Y,'register',WARM);
        s.box('#2a2018', cx, Y + 1.2, b.z1 + 0.05, 1.8, 2.4, 0.1);
        sign(cx, Y + 4.4, b.z1 + 0.1, 6, 1.1, 'hollow.sign.register', 0);
        block(b.x0 - 0.3, b.x1 + 0.3, b.z0 - 0.3, b.z1 + 0.3);
        // the long table at the street face: npc-vela-gorn.md §1 「她的工作是在一張長桌後面核對帳、發濾片、退濾片」, §daily_routine 「長桌後」
        s.box('#6a5238', SPOT.table.x, Y + 0.52, SPOT.table.z, SPOT.table.w, 1.04, SPOT.table.d);
        s.box('#4a3a2a', SPOT.table.x, Y + 1.07, SPOT.table.z, SPOT.table.w + 0.2, 0.07, SPOT.table.d + 0.2);
        for (const sx of [-1, 1]) s.cyl(SPOT.table.x + sx * (SPOT.table.w / 2 - 0.5), Y + 0.26, SPOT.table.z, 0.06, 0.52, '#3a2c20');
        blockRect(FURN.table);   // hollow-routine.js furniture(): one source for the furniture the NPCs must walk round
        const bx = SPOT.board.x, bz = SPOT.board.z;   // the board
        s.box('#5b4a36', bx, Y + 1.0, bz, 2.4, 1.7, 0.12); s.cyl(bx - 1.0, Y + 0.45, bz, 0.06, 0.9, '#3a2c20'); s.cyl(bx + 1.0, Y + 0.45, bz, 0.06, 0.9, '#3a2c20');
        const tb = makeCanvasTex(T, 512, 360, (c, cw, ch) => {
          c.fillStyle = '#3d3226'; c.fillRect(0, 0, cw, ch); c.fillStyle = '#e8e3d8'; c.textAlign = 'center'; c.font = font(54); c.fillText(G.t('hollow.canvas.board'), cw / 2, 78, cw - 30);
          c.strokeStyle = '#d8d2c4'; c.lineWidth = 4; c.lineCap = 'round';   // chalked lines: names we do not make up
          for (let i = 0; i < 4; i++){ c.beginPath(); c.moveTo(60, 140 + i * 52); c.lineTo(60 + 150 + ((i * 97) % 200), 140 + i * 52 + ((i * 13) % 7)); c.stroke(); }
        });
        const bm = new T.MeshBasicMaterial({map: tb.tex}); fogMats.push(bm); refresh.push(tb.redraw);
        const bp = new T.Mesh(new T.PlaneGeometry(2.2, 1.5), bm); bp.position.set(bx, Y + 1.0, bz + 0.07); group.add(bp);
        blockRect(FURN.board);
      }
      // the Inn on the ridge and the oil press (steam from the louvres is the one warm cloud up here)
      {
        const b = RL.reserved.inn, cx = (b.x0 + b.x1) / 2;
        buildHall(house,g,b,Y,'inn',WARM);
        s.box('#2a2018', cx, Y + 1.2, b.z1 + 0.05, 1.8, 2.4, 0.1); sign(cx, Y + 3.9, b.z1 + 0.1, 5, 1.0, 'hollow.sign.ridgeinn', 0); block(b.x0 - 0.3, b.x1 + 0.3, b.z0 - 0.3, b.z1 + 0.3);
        const o = RL.reserved.oil, ox = (o.x0 + o.x1) / 2;
        buildHall(house,g,o,marketY,'oil',WARM);
        s.box('#2a2018', ox, marketY + 1.2, o.z0 - 0.05, 2, 2.4, 0.1); sign(ox, marketY + 4.2, o.z0 - 0.1, 4.6, 0.9, 'hollow.sign.oil', Math.PI); block(o.x0 - 0.3, o.x1 + 0.3, o.z0 - 0.3, o.z1 + 0.3);
        S.steam = Array.from({length: 7}, (_, i) => {
          const m = new T.Mesh(new T.SphereGeometry(1, 8, 6), new T.MeshBasicMaterial({color: 0xf2eee6, transparent: true, opacity: 0, depthWrite: false}));
          m.userData = {i, x: o.x0 + 3 + (i % 5) * 4.5, z: (o.z0 + o.z1) / 2}; group.add(m); fogMats.push(m.material); return m;
        });
      }
      // the re-waxing yard, just inside the gate: cargo off the ramp is re-sealed here before it goes down into the dark
      // (README "未經脊上重新封蠟的外來貨箱，在全夜的谷底等於自己掛了一盞燈" / "脊上的重封服務，本身也要看濾片").
      // No steam and no fire here: the oil press's roof louvres are "脊上唯一一團暖霧" and must stay the only one.
      {
        const Y=marketY, b = RL.reserved.wax, r = rng(4912), cx = (b.x0 + b.x1) / 2, w = b.x1 - b.x0, d = b.z1 - b.z0, zf = b.z0;
        s.box('#6e675c', cx, Y + 0.03, (b.z0 + b.z1) / 2, w, 0.06, d);                         // the yard's paving
        for (const x of [b.x0 + 1, cx, b.x1 - 1]) for (const z of [zf + 1, b.z1 - 1]) s.cyl(x, Y + 1.9, z, 0.15, 3.8, '#5a4a38');   // the open shed: posts only, so the yard is a yard
        for (let k = 0; k < 7; k++) s.box(pick(r, WOOD), b.x0 + 2 + k * 8, Y + 3.9, (b.z0 + b.z1) / 2, 8.4, 0.18, d - 1, 0, 0, 0.04);   // patched plank roof
        for (let k = 0; k < 6; k++){   // crate stacks waiting their turn
          const x = b.x0 + 4 + k * 8.4, z = b.z1 - 3 - r() * 3, n = 2 + Math.floor(r() * 3);
          for (let i = 0; i < n; i++) s.box(pick(r, WOOD), x + (i % 2) * 0.2, Y + 0.55 + i * 1.05, z, 1.9, 1, 1.4, 0, (r() - 0.5) * 0.25);
        }
        for (const x of [b.x0 + 9, b.x0 + 19]){   // the wax vats: linseed oil and beeswax, cold until they are worked
          s.cyl(x, Y + 0.55, zf + 6, 1.5, 1.1, '#4a4038'); s.cyl(x, Y + 1.14, zf + 6, 1.42, 0.08, '#6a5a3a');
          s.box('#2a2c30', x + 2.1, Y + 0.5, zf + 6, 0.5, 1, 0.5);
        }
        s.box('#6a5238', b.x1 - 9, Y + 0.5, zf + 5.6, 7, 1, 1.3); s.box('#4a3a2a', b.x1 - 9, Y + 1.05, zf + 5.6, 7.2, 0.08, 1.5);   // the bench, with brushes stood in a tub
        for (let i = 0; i < 6; i++) s.cyl(b.x1 - 11.6 + i * 1.1, Y + 1.5, zf + 5.6, 0.05, 0.9, '#6a5238');
        block(b.x0, b.x1, zf + 4.6, b.z1);
        // the pane check at the yard mouth: a post with a slotted plate, because the re-waxing itself is a service that looks at your filter
        const px = b.x0 + 3;
        s.cyl(px, Y + 1.2, zf - 1.2, 0.12, 2.4, STEEL); s.box('#2a2c30', px, Y + 2.3, zf - 1.2, 0.9, 0.5, 0.18);
        for (let i = 0; i < 4; i++) g.box(FILTER[i], px - 0.33 + i * 0.22, Y + 2.3, zf - 1.3, 0.16, 0.3, 0.05);
        block(px - 0.4, px + 0.4, zf - 1.6, zf - 0.8);
        sign(cx, Y + 4.8, zf - 0.1, 6, 1.1, 'hollow.sign.wax', Math.PI);
      }
      // the Merchant Alliance house: the notch numbers cut into a filter's edge are its membership numbers
      // (README "刻緣編號就是脊上商會聯盟的成員編號。單獨破價的商會，其他家拒認它的刻緣").
      {
        const b = RL.reserved.guild, cx = (b.x0 + b.x1) / 2, w = b.x1 - b.x0, d = b.z1 - b.z0, cz = (b.z0 + b.z1) / 2;
        s.box('#9a8a72', cx, Y + 3.4, cz, w, 6.8, d);
        for (const sg of [-1, 1]) s.box('#3f4a52', cx, Y + 7.5, cz + sg * d * 0.25, w + 1, 0.25, d * 0.55, -sg * 0.35, 0, 0);
        s.box('#2a2018', cx, Y + 1.2, b.z1 + 0.05, 1.8, 2.4, 0.1);
        for (const x of [cx - 9, cx + 9]) g.box(WARM, x, Y + 2.6, b.z1 + 0.03, 1.4, 1.5, 0.06);
        // over the door: four plates, the first with one notch cut out of its edge, the last with four
        for (let n = 1; n <= 4; n++){
          const px = cx - 3.3 + (n - 1) * 2.2;
          s.box('#2a2c30', px, Y + 4.3, b.z1 + 0.06, 1.5, 1.1, 0.12);
          g.box(FILTER[n - 1], px, Y + 4.3, b.z1 + 0.14, 1.1, 0.8, 0.04);
          for (let k = 0; k < n; k++) s.box('#9a8a72', px - 0.45 + k * (0.9 / Math.max(1, n - 1 || 1)), Y + 4.78, b.z1 + 0.17, 0.12, 0.2, 0.06);   // the notches, bitten out of the top edge
        }
        sign(cx, Y + 5.6, b.z1 + 0.1, 6.4, 1.1, 'hollow.sign.guild', 0);
        block(b.x0 - 0.3, b.x1 + 0.3, b.z0 - 0.3, b.z1 + 0.3);
      }
      // the teahouse "Two Lamps" on the ridge edge: posts and roof, nine tables (four on the valley side), counter, hooks outside with eight lamps
      {
        const b = RL.reserved.tea, cx = (b.x0 + b.x1) / 2, d = b.z1 - b.z0;
        for (const x of [b.x0, b.x1]) for (const z of [b.z0, b.z1]) s.cyl(x, Y + 2, z, 0.14, 4, '#5a4a38');
        buildHall(house,g,b,Y,'tea',WARM);
        s.box('#3a3026', b.x0, Y + 1.3, (b.z0 + b.z1) / 2, 0.15, 2.6, d); s.box('#3a3026', b.x1, Y + 1.3, (b.z0 + b.z1) / 2, 0.15, 2.6, d);
        for (let i = 0; i < 9; i++){
          const valley = i < 4, tx = valley ? b.x0 + 4.5 + i * 5.2 : b.x0 + 3.5 + (i - 4) * 5.4, tz = valley ? b.z0 + 3 : b.z0 + 8.5;
          s.box('#6a5238', tx, Y + 0.7, tz, 1.5, 0.1, 1.5); s.cyl(tx, Y + 0.35, tz, 0.07, 0.7, '#3a2c20'); blockRect(FURN.teaTables[i]);
        }
        const kz = SPOT.counterZ;   // counter, a little in from the street edge; Penny stands north of it
        s.box('#6a5238', cx, Y + 0.55, kz, 11, 1.1, 1.2); s.box('#4a3a2a', cx, Y + 1.12, kz, 11.2, 0.08, 1.4); blockRect(FURN.counter);
        s.box('#2a2c30', cx - 1.5, Y + 2.9, kz - 2.5, 0.3, 0.42, 0.3); g.box('#4fd3b9', cx - 1.5, Y + 2.9, kz - 2.45, 0.2, 0.3, 0.24);   // her own lamp: one teal filter, two notches
        const lz = SPOT.lampRowZ;   // hooks outside the valley-side window
        // the count of eight is an inference, not setting text: "seven others on credit" (npcs/penny) plus the white lamp; the colours are ours
        for (let i = 0; i < 8; i++){
          const lx = SPOT.lampX[i], col = i === 0 ? WHITE : FILTER[i % 4];
          s.rod([lx, Y + 3.5, lz], [lx, Y + 2.6, lz], 0.03, STEEL); s.box('#2a2c30', lx, Y + 2.35, lz, 0.36, 0.5, 0.36); g.box(col, lx, Y + 2.35, lz - 0.03, 0.26, 0.38, 0.3); lampAt(lx, Y + 2.35, lz - 0.2, new T.Color(col).getHex(), 0.5);
        }
        s.rod([b.x0, Y + 3.5, lz], [b.x1, Y + 3.5, lz], 0.05, STEEL);
        // One lit lamp and one that has not been lit for eleven months.
        const dz = b.z1+.9;
        for(const side of [-1,1]){
          const x=cx+side*1.86;
          s.cyl(x,Y+3.58,dz,.035,.5,STEEL);
          for(const h of [2.58,3.35]) s.cyl(x,Y+h,dz,.35,.12,'#8f5832');
          (side<0?g:s).cyl(x,Y+2.96,dz,.28,.72,side<0?WARM:'#33363c');
        }
        lampAt(cx-1.86,Y+2.96,dz+.34,0xffcf7a,1);
        sign(cx, Y + 5.3, dz, 6, 1.1, 'hollow.sign.tea', 0);
      }
      // the Dome Market: pavement, twelve riveted ribs, dyed-glass ceiling, stalls round it, Marrie's grinding shop at the south end
      {
        const Y=marketY, R = dome.R, yb = Y+6, rise = R*.52, da = Math.PI*2/LAYOUT.ribs;
        const P = (a,e) => [dome.x+R*Math.cos(e)*Math.cos(a),yb+rise*Math.sin(e),dome.z+R*Math.cos(e)*Math.sin(a)];
        const brass = '#bf8241', patina = '#564031', panes = [];
        pave(new T.CircleGeometry(R+3,72),2*(R+3),2*(R+3),dome.z,TR.ridgeRise(dome.x,dome.z)+.075);
        // Brass and basalt inlay follows the twelve bays of the canopy.
        const inlay=(r,i)=>[dome.x+r*Math.sin(i*Math.PI/36),Y+.087,dome.z+r*Math.cos(i*Math.PI/36)];
        S.hollowSink.at(dome.x,dome.z);
        for(const [radius,width,color] of [[R+.8,.55,patina],[R+1.35,.14,brass],[R-.82,.18,brass],[6,.3,patina],[5.8,.14,brass]]){
          const inner=radius-width/2, outer=radius+width/2;
          for(let i=0;i<72;i++){
            S.hollowSink.quad(inlay(inner,i),inlay(outer,i),inlay(outer,i+1),inlay(inner,i+1),{hex:color});
          }
        }
        // Place an open arch on the street axis. Use the same joints for glass,
        // brass glazing bars and the coloured patches cast on the paving.
        for (let i=0; i<LAYOUT.ribs; i++){
          const a=(i+.5)*da, f=P(a,0), end=P(a+da,0);
          for(const [h,r,height,tint] of [[3,.42,6,patina],[.45,.82,.9,'#948475'],[1,.64,.18,brass],[5.6,.72,.24,brass],[5.92,.94,.34,patina]])
            s.cyl(f[0],Y+h,f[2],r,height,tint);
          const arch=t=>[f[0]+(end[0]-f[0])*t,Y+3.3+2.56*Math.sqrt(Math.max(0,4*t*(1-t))),f[2]+(end[2]-f[2])*t];
          for(let k=0;k<12;k++) s.rod(arch(k/12),arch((k+1)/12),.15,brass);
          const [lx,ly,lz]=arch(.5);
          // High pennants fastened to the uprights, clear of the aisles.
          const ux=Math.cos(a), uz=Math.sin(a);
          const flag=(offset,h,w,height,tint)=>s.box(tint,f[0]+ux*offset,Y+h,f[2]+uz*offset,w,height,.045,0,Math.PI/2-a,0);
          flag(.47,4.27,1.17,2.56,i%2?'#98372b':'#2b6763');
          for(const h of [3.14,5.39]) flag(.505,h,1.17,.08,brass);
          flag(.51,4.27,.12,1.18,brass);
          flag(.51,4.27,.74,.12,brass);
          s.rod([lx,ly,lz],[lx,Y+4.73,lz],.045,patina);
          g.cyl(lx,Y+4.28,lz,.34,.92,WARM);
          for(const h of [3.78,4.78]) s.cyl(lx,Y+h,lz,.46,.13,brass);
          for(let j=0;j<8;j++){
            const e=j*Math.PI/16, next=(j+1)*Math.PI/16;
            const q=[P(a,e),P(a+da,e),P(a+da,next),P(a,next)];
            s.rod(q[0],q[3],.27,brass);
            s.rod(q[0],q[1],j===0?.32:.11,patina);
            s.ball(brass,...q[0],.32);
            const c=new T.Color(FILTER[(i+2*Math.floor(j/2))%4]);
            panes.push({c,q});
          }
        }
        crownMarket(s,g,dome,yb+rise,WARM);
        const mk = () => {
          const gg = new T.BufferGeometry(), pos = new Float32Array(panes.length * 12), col = new Float32Array(panes.length * 12), idx = [];
          panes.forEach((p, n) => { p.q.forEach((v, k) => { pos.set(v, n * 12 + k * 3); col.set([p.c.r, p.c.g, p.c.b], n * 12 + k * 3); }); idx.push(n * 4, n * 4 + 1, n * 4 + 2, n * 4, n * 4 + 2, n * 4 + 3); });
          gg.setAttribute('position', new T.BufferAttribute(pos, 3)); gg.setAttribute('color', new T.BufferAttribute(col, 3)); gg.setIndex(idx); return gg;
        };
        const gg = mk(); gg.computeVertexNormals();
        const glassMat = new T.MeshPhongMaterial({vertexColors: true, specular: 0xffedcd, shininess: 38, transparent: true, opacity: 0.36, side: T.DoubleSide, depthWrite: false}); fogMats.push(glassMat);
        const glass = new T.Mesh(gg, glassMat); glass.castShadow = true; group.add(glass);
        S.spotGeo = mk(); S.panes = panes;
        S.spotMat = new T.MeshBasicMaterial({vertexColors: true, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2}); fogMats.push(S.spotMat);
        S.spots = new T.Mesh(S.spotGeo, S.spotMat); S.spots.frustumCulled = false; S.spots.renderOrder = 6; S.spots.visible = false; group.add(S.spots);
        sign(dome.x, yb + .14, dome.z - R*Math.cos(da/2) - .4, 7, 1.2, 'hollow.sign.market', Math.PI);
        // stalls round the dome: Codex's buildMarketStall draws each one (counter, awning, goods) and furniture.js owns its blocker.
        for (const [si, st] of RL.stalls.entries()){
          buildMarketStall(s, g, st, Y, S.hollowSink);
          blockRect(FURN.stalls[si]);
        }
        // the bell: README says only that there is one -- "鐘一敲，三百個攤位同時收秤" -- so it is a bell on a beam and nothing more,
        // put on the street side of the dome where the whole market can hear it. It swings for a few seconds on the stroke.
        {
          const bx = dome.x + 16, bz = dome.z - R - 2, by = Y;   // the ridge deck's own level, not the terrain under it: the town stands on a built ledge
          for (const px of [-1.5, 1.5]) s.cyl(bx + px, by + 1.9, bz, 0.12, 3.8, '#4a3a2a');
          s.box('#4a3a2a', bx, by + 3.7, bz, 3.6, 0.22, 0.26);
          const bq = [], sb = {}; for (const k of ['box', 'cyl', 'ball', 'cone']) sb[k] = (...a) => bq.push([k, a]);
          sb.cyl(0, -0.12, 0, 0.07, 0.24, '#8a7a4e'); sb.cone('#9a8a52', 0, -0.62, 0, 0.42, 0.86); sb.ball('#6a5a32', 0, -1.02, 0, 0.12);
          S.bell = new T.Group(); S.bell.position.set(bx, by + 3.56, bz);
          for (const [k, a] of bq) B[k](...a); B.flush(S.bell, mat, {chunk: 8});
          group.add(S.bell);
        }
        // Marrie's shop, under the south side of the dome: counter and shelves of blanks
        const mz = SPOT.grind.z;
        s.box('#6a5238', dome.x, Y + 0.55, mz - 2.4, 9, 1.1, 1.2); s.box('#4a3a2a', dome.x, Y + 1.12, mz - 2.4, 9.2, 0.08, 1.4); blockRect(FURN.grind);
        for (let i = 0; i < 4; i++){ s.box('#5a4a38', dome.x - 4 + i * 2.6, Y + 1.0, mz + 1.5, 2, 2, 0.4); s.ball('#9fd0e6', dome.x - 4 + i * 2.6, Y + 2.3, mz + 1.5, 0.35); }
        sign(dome.x, Y + 3.1, mz + 1.9, 5, 0.9, 'hollow.sign.grind', Math.PI);
      }
    }

    // ---- flush: emissive pieces with the basic material, everything else with the valley look ----
    for (const [k, a] of GLO) B[k](...a);
    B.flush(group, glowMat, {castShadow: false, receiveShadow: false, chunk: 64});
    for (const [k, a] of SOLH) B[k](...a);
    B.flush(group, mat, {chunk: 64});
    for (const [k, a] of SOL) B[k](...a);
    B.flush(group, mat, {chunk: 32});
    for(const a of houseBoxes) B.box(...a);
    B.flush(group,houseMat,{chunk:32});
    const panels=facade.flush();
    for(const mesh of panels.meshes) mesh.material.customProgramCacheKey=()=> '049-ridge-panels-v1';
    S.weighing = null; S.bellT = 0;   // weighing is set on the first update, from the clock: no bell on arrival, only on a real change
    S.buildStats = S.hollowSink.flush();
    S.ground = buildHollowGround({THREE: T, group, batcher: B, mat, fogMats, groundY, HL, pillars, spec: G.spec});   // the trodden paths, scree, moss, the sixty white discs (hollow-ground.js)

    // ---- the cliff freight line and the crossing, both read from the ridge rail ----
    // README (燈籍驛): "驛站有一座外露的滑輪吊籠，把濾片匣送下谷" -- Myujen's is the same machine on the town's own cliff.
    // The module says so itself: "The carrier is scenery, not a player lift", so the basket runs and nobody rides it.
    {
      const {head:cz,x:cx}=freightLine;
      const n0=group.children.length;
      S.ravine=buildRavine(ctx,terrainMesh.userData.apronY);
      S.lowlands=buildLowlands(T,terrainMesh,B,fogMats,ctx.noiseTex);
      S.freight=dock(T,group,B,terrainMesh.userData.apronY);
      B.flush(group,mat,{chunk:96});
      for (let i = n0; i < group.children.length; i++) group.children[i].traverse(o => { if (o.material) fogMats.push(o.material); });
      block(cx - 3.2, cx + 3.2, cz - 3.2, cz + 3.2);   // you cannot walk through the mast; the basket is still only scenery
    }
    // The high road shares the valley's visual span.
    {
      const n0=group.children.length;
      S.span=span(T,group,terrainMesh.userData.apronY,B);
      B.flush(group,mat,{chunk:96});
      for (let i = n0; i < group.children.length; i++) group.children[i].traverse(o => { if (o.material) fogMats.push(o.material); });
      S.spanLamps = S.span.getObjectByName('Bridge lanterns');
    }

    // ---- glow over the Hollow, seen from the ridge: "the only patch of pure white on the valley floor" ----
    {
      const {tex} = makeCanvasTex(T, 256, 256, (c, w, h) => {
        const gr = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
        gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(235,243,255,.55)'); gr.addColorStop(1, 'rgba(235,243,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
      });
      // a haze of white standing over the Hollow (a billboard, because the south cliff hides the floor itself from the rim)
      const m = new T.SpriteMaterial({map: tex, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, fog: false});
      S.disc = new T.Sprite(m); S.disc.scale.set(S.hollowDisc.w * 1.4, 170, 1);
      S.disc.position.set(S.hollowDisc.x, 70, S.hollowDisc.z); S.disc.visible = false; group.add(S.disc);
    }

    // ---- lights: a small pool of point lights handed to the lamps nearest the player, plus the player's own lantern ----
    S.pool = Array.from({length: 6}, () => { const l = new T.PointLight(0xffffff, 0, 30, 1.6); group.add(l); return l; });
    S.lantern = new T.PointLight(0xffb44a, 0, 60, 1.6); group.add(S.lantern);

    // ---- people ----
    S.npcs = makeNpcs(T, {G, mat: lam, fogMats, refresh});
    S.floor = {oren: 'hollow', vela: 'ridge', marrie: 'ridge', penny: 'ridge'};   // Oren stands on the valley floor, the other three on the deck
    S.npcY = (id,p) => S.floor[id] === 'hollow' ? null : level(p.x,p.z);                            // null = follow the terrain
    // Marrie's wheel and its stand stay in the shop: at direct noon she carries the pane to the dome, not the bench.
    {
      const g0 = S.route.marrie.long_dusk_first;
      S.npcs.marrie.bench.position.set(g0.x - 0.35, marketY, g0.z - 0.5); S.npcs.marrie.bench.rotation.y = g0.yaw; group.add(S.npcs.marrie.bench);
    }
    // No standing blocker on anyone's old station. Each moving NPC carries a small collision box.
    // the rect is pushed in once here and its numbers are rewritten every frame from where that person actually is (see update).
    // You stop at them instead of walking through them, and nothing is left behind where nobody stands.
    S.npcBlock = {};
    for (const id of Object.keys(S.npcs)){ const b = rect(0, 0, 0, 0); S.npcBlock[id] = b; blockers.push(b); }
    const ph0 = lookAt(G.spec, G.state.clock.tMin).phase;
    for (const [id, rig] of Object.entries(S.npcs)){
      const st = stationAt(S.route, id, ph0, 0);
      rig.pos = {x: st.x, z: st.z}; rig.st = st; rig.yaw = rig.home = st.yaw; rig.walking = false; rig.leg = null;
      rig.g.position.set(st.x, S.npcY(id,st) ?? groundY(st.x, st.z), st.z); group.add(rig.g);
    }
    group.userData.hollow3d = S;   // debug handle, as scenes/boss3d.js does: inspect the stations / rigs from the console
    // the dialogue buttons in the panel stay; walking up to someone (or E near them) opens the same dialogue
    G.on('lang:change', () => S && S.refresh.forEach(f => f()));
    G.on('key', e => {
      if (!S.ok || G.state.scene !== SCENE_ID || (e.key !== 'e' && e.key !== 'E') || e.ctrlKey || e.metaKey || G.state.ext.hollow.talking) return;
      const n = nearest(G.state.player); if (n && n.d < LAYOUT.trigger * 1.6) G.emit('dialogue:open', {npc: n.id});
    });
  }

  const nearest = pl => {
    let best = null;
    for (const [id, rig] of Object.entries(S.npcs)){ const d = Math.hypot(pl.metres - rig.pos.x, (pl.z ?? 0) - rig.pos.z); if (!best || d < best.d) best = {id, d}; }
    return best;
  };

  // realm = which fog rules apply: the valley floor keeps the shell's fog, the ridge does not
  function setRealm(place){
    const f = place === 'hollow';
    S.bridgeDeck.disabled=f;
    for(const rail of S.bridgeRails)rail.disabled=f;
    for (const m of S.fogMats) if (m.fog !== f){ m.fog = f; m.needsUpdate = true; }
    S.woods.visible = true;
    S.disc.visible = !f; S.spots.visible = false;
  }
  function teleport(place){
    const pl = S.G.state.player, cam = S.ctx.cam, {X0, X1, Z, dome} = S.RL, onStreet = S.place!=='hollow' && pl.metres >= X0 - 60 && pl.metres <= X1;
    // Coming up the cargo ramp you are already at the street's east end, so you keep your place (just inside the gate).
    // The Hollow shortcut arrives at the Dome Market,
    // which is what the panel's shortcut is for -- Vela, Marrie and Penny all stand within a hundred metres of it.
    // Fresh arrivals face north along the market axis.
    const ext = S.G.state.ext.hollow, dest = place === 'ridge'
      ? ext.opening ? {x: dome.x, z: southGate.arrival, h: -Math.PI / 2}
        : {x: onStreet ? Math.min(X1 - 20, Math.max(X0 + 20, pl.metres)) : dome.x + 30, z: (Z.street0 + Z.street1) / 2, h: 0}
      : {x: S.HL.xc, z: S.HL.hz0 - 4, h: Math.PI / 2};
    if(place==='ridge' && !ext.opening) dest.z=S.RL.avenueZ(dest.x);
    if(ext.opening) cam.look.pitch=.18;
    ext.opening = false;
    placePlayer(S.G, dest.x, dest.z); pl.moving = false;
    cam.heading = dest.h;   // also set here (not only in enter): the panel's ridge / back-to-hollow buttons teleport while the scene is already running
    S.yS = null; S.place = place; setRealm(place);
    for (const id of Object.keys(S.npcs)) S.armed[id] = false;   // arriving next to someone must not pop a dialogue
  }

  function enter(ctx){
    if (!S.ok) return;
    const {G, spec} = ctx, pl = G.state.player;
    S.base = {blockers: spec.blockers, platforms: spec.platforms};
    spec.blockers = [...(spec.blockers || []), ...S.blockers]; spec.platforms = [...(spec.platforms || []), ...S.platforms];
    const want = G.state.ext.hollow.place;   // features/hollow.js set it from the way in: the Hollow's gate, the ramp head, or a new game
    // "here" means the saved x/z already stand in that place, so a reload puts you back exactly where you were instead of teleporting.
    const here = want === 'hollow'
      ? pl.z != null && pl.z > -12 && pl.z < 350 && pl.metres > -750 && pl.metres < 340
      : onHighRoad(pl.metres,pl.z) || pl.z != null && pl.z >= S.RL.Z.rail && pl.z <= S.RL.Z.deckEnd && pl.metres >= S.RL.X0 - 10 && pl.metres <= S.RL.X1 + 10;
    S.place = null;
    if (here){ S.place = want; setRealm(want); S.yS = null; for (const id of Object.keys(S.npcs)) S.armed[id] = false; }
    else teleport(want);
    // A previous layout may have saved a valid street position inside a
    // newly built lot. Preserve every still-clear save, including courtyards.
    if(here && want==='ridge' && S.TR.blocked(pl.metres,pl.z,spec)){
      const x=Math.max(S.RL.X0+7,Math.min(S.RL.X1-12,pl.metres));
      const z=S.RL.avenueZ(x);
      if(!S.TR.blocked(x,z,spec)) placePlayer(G,x,z);
    }
  }
  function exit(ctx){
    if (!S.ok) return;
    ctx.cam.brink = 0;   // the lean belongs to this ridge: no other scene inherits it
    for (const k of ['blockers', 'platforms']){ if (S.base[k]) ctx.spec[k] = S.base[k]; else delete ctx.spec[k]; }
  }

  function update(ctx, dt){
    if (!S.ok) return;
    const {G, cam, spec} = ctx, pl = G.state.player, ext = G.state.ext.hollow;
    S.t += dt;
    S.wilds.update(S.t,ctx.camera);
    if (ext.place !== S.place) teleport(ext.place);
    const L = lookAt(G.spec, G.state.clock.tMin);
    S.lowlands.update(S.t,L.noon);
    const y = S.TR.surfaceY(pl.metres, pl.z, spec);
    S.yS = S.yS === null ? y : S.yS + (y - S.yS) * Math.min(1, dt * 14);
    cam.pos.set(pl.metres, S.yS, pl.z);
    // Only intact stretches of railing allow the camera to lean out.
    if(pl.z>=S.RL.Z.rail && Math.abs(pl.metres-crossing.east)>6){
      const atRail = S.RL.Z.rail + 2.4;
      cam.brink = S.place === 'ridge' && pl.z != null ? Math.max(0, Math.min(1, (atRail + 3 - pl.z) / 3)) : 0;
    } else cam.brink=0;

    S.ravine(S.t,cam.god?.x ?? pl.metres,cam.god?.z ?? pl.z,cam.god ? cam.god.h+160 : L.vis);
    S.ground.update(L, G.state.clock.tMin, pl.metres, pl.z);
    S.glowMat.color.setScalar(1 - 0.65 * L.noon);   // emissive things dim by day
    const col = {coloured: 0xffb44a, white: 0xeef3ff}[pl.lamp]; S.lantern.intensity = col ? 40 : 0; if (col) S.lantern.color.setHex(col);   // the player's own lantern
    S.lantern.position.set(pl.metres, S.yS + 1.4, pl.z);
    S.lightT += dt;
    if (S.lightT > 0.3){   // the nearest lamps get the real lights
      S.lightT = 0;
      const near = S.lamps.map(l => ({l, d: (l.x - pl.metres) ** 2 + (l.z - pl.z) ** 2})).sort((a, b) => a.d - b.d);
      S.pool.forEach((pt, i) => { const q = near[i] && near[i].l; if (q){ pt.position.set(q.x, q.y, q.z); pt.color.setHex(q.col); pt.userData.pow = q.pow; } else pt.userData.pow = 0; });
    }
    for (const pt of S.pool) pt.intensity = (pt.userData.pow || 0) * 22 * (1 - 0.85 * L.noon);

    // dome: the coloured floor spots are the dyed panes projected along the sun; they exist only while direct light does
    const k = smooth(0.05, 0.6, L.noon), e = L.elev * Math.PI / 180, a = L.az * Math.PI / 180, sv = [Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a)];
    S.spots.visible = k > 0.01 && sv[1] > 0.2;
    if (S.spots.visible){
      S.spotMat.opacity = 0.23 * k;
      const pos = S.spotGeo.attributes.position, fy = S.Y + 0.1;
      S.panes.forEach((p, n) => p.q.forEach((v, c) => { const t = (v[1] - fy) / sv[1]; pos.setXYZ(n * 4 + c, v[0] - sv[0] * t, fy, v[2] - sv[2] * t); }));
      pos.needsUpdate = true;
    }
    if (S.disc.visible){ const dark = 1 - clamp(L.lum / 0.2); S.disc.material.opacity = 1.0 * (1 - L.noon) * (0.3 + 0.7 * dark); }   // the Hollow's white glow, from the ridge
    S.portal.material.opacity = 0.3 + 0.1 * Math.sin(S.t * 2);
    if (S.freight) S.freight.update(dt);                                   // the basket goes down and comes back; nobody rides it
    if (S.spanLamps) S.spanLamps.material.color.setScalar(1 - 0.72 * L.noon);   // the crossing's lanterns answer the same light cycle as every other lamp here
    S.flaxT.value = S.t;   // the wave across the flax terraces (its direction and speed are in the shader above)
    // 開秤 / 收秤: README "市集只在正照的 35 分鐘內開秤，因為只有那時候驗得了貨色。鐘一敲，三百個攤位同時收秤。"
    // The window is exactly the direct-noon phase, read from the same rule the HUD and the light use; nothing here keeps its own clock.
    const weighing = phaseAt(G.spec, G.state.clock.tMin).phase === 'direct_noon';
    if (weighing !== S.weighing){
      const first = S.weighing === null;
      S.weighing = weighing;
      if (!first){ S.bellT = weighing ? 0 : 4.5; if (S.place === 'ridge') G.setMsg(weighing ? 'hollow.msg.weighOn' : 'hollow.msg.weighOff'); }
    }
    if (S.bellT > 0){ S.bellT = Math.max(0, S.bellT - dt); S.bell.rotation.z = Math.sin(S.bellT * 9) * 0.22 * (S.bellT / 4.5); }
    else S.bell.rotation.z = 0;

    if (S.carry){   // the carry walks west along the valley road at a real 1.1 m/s: from the rail, 480 m up, that reads as "很慢"
      const c = S.carry, span = c.x1 - c.x0;
      for (let i = 0; i < c.n; i++){
        const x = c.x0 + (S.t * 1.1 + i * c.gap) % span, z = S.TR.roadZ(x);
        c.pos[i * 3] = x; c.pos[i * 3 + 1] = S.TR.surfaceY(x, z, spec) + 1.3; c.pos[i * 3 + 2] = z;
      }
      S.carryPts.geometry.attributes.position.needsUpdate = true;
    }
    for (const m of S.steam){ const u = (S.t * 0.12 + m.userData.i / 7) % 1; m.position.set(m.userData.x + Math.sin(u * 5 + m.userData.i) * 0.8, S.Y + 8.5 + u * 9, m.userData.z); m.scale.setScalar(1 + u * 2.4); m.material.opacity = 0.32 * Math.sin(u * Math.PI); }

    // people: stand where this phase's daily_routine puts them, face the player when near, and open the dialogue when the player walks up
    const talk = ext.talking, pp = phaseAt(G.spec, G.state.clock.tMin), f = pp.min ? pp.intoMin / pp.min : 0;
    const heldBy = talk && G.state.ext.dialogue ? G.state.ext.dialogue.npc : null;   // whoever the open card belongs to
    const rate = Math.max(1, (G.state.clock.speed || 1) / 60);
    for (const [id, rig] of Object.entries(S.npcs)){
      const st = stationAt(S.route, id, L.phase, f, rig.late);
      // short and in sight: walk it. Anything longer, or out of sight, is taken between frames — at 60x a phase is ~35 real seconds.
      retarget(rig, st, S.furn, Math.hypot(pl.metres - st.x, pl.z - st.z));
      if (rig.leg && id === heldBy){ rig.walking = false; }   // you are talking to this one: she waits until the card closes, then walks on
      else if (rig.leg){
        rig.walkYaw = walkStep(rig, WALK.speed * rate * dt);
        rig.walking = !!rig.leg;
        // arriving next to the player must not open the card: walking up to someone is the player's move, not hers.
        if (!rig.leg) S.armed[id] = false;
      } else rig.walking = false;
      rig.home = st.yaw;
      const dx = pl.metres - rig.pos.x, dz = pl.z - rig.pos.z, d = Math.hypot(dx, dz);
      const want = rig.walking ? rig.walkYaw : d < 9 ? Math.atan2(dx, dz) : rig.home;
      rig.yaw += Math.atan2(Math.sin(want - rig.yaw), Math.cos(want - rig.yaw)) * Math.min(1, dt * 3);
      rig.g.rotation.y = rig.yaw;
      rig.g.position.set(rig.pos.x, S.npcY(id,rig.pos) ?? S.TR.surfaceY(rig.pos.x, rig.pos.z, spec), rig.pos.z);
      const nb = S.npcBlock[id], NR = 0.42;   // a person's width, not a crate's: close enough to talk, solid enough to stop you
      if (nb){
        const inside = pl.z != null && Math.abs(pl.metres - rig.pos.x) < NR && Math.abs((pl.z ?? 0) - rig.pos.z) < NR;
        // If someone walks onto you, their rect opens for that frame: they pass through you rather than seal you in place.
        if (inside){ nb.x0 = nb.x1 = nb.z0 = nb.z1 = 0; }
        else { nb.x0 = rig.pos.x - NR; nb.x1 = rig.pos.x + NR; nb.z0 = rig.pos.z - NR; nb.z1 = rig.pos.z + NR; }
      }
      rig.update(rig, S.t, d < 9, dt, id === 'marrie' && talk ? G.state.ext.quest.stage : null, {pose: st.pose, walking: rig.walking});
      if (rig.walking){ const sw = Math.sin(S.t * 5.5) * 0.5; rig.armL.rotation.x = sw; rig.armR.rotation.x = -sw; rig.armL.rotation.z = 0; rig.armR.rotation.z = 0; }
      if (d > LAYOUT.rearm) S.armed[id] = true;
      else if (S.armed[id] && d < LAYOUT.trigger && !talk && !rig.walking && G.state.scene === SCENE_ID){ S.armed[id] = false; G.emit('dialogue:open', {npc: id}); }
    }
  }

  return {id: SCENE_ID, build, enter, update, exit, freeWalk: ({G}) => !G.state.ext.hollow.talking};
}
