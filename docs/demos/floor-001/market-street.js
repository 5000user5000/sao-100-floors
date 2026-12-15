import * as THREE from 'three';
import { masonry, roundHead, tinted } from './architecture.js';

// Frontages are measured along the street. Opposite lots deliberately have
// different rooflines, setbacks, door positions and shop colours.
const plots = [
  { name:'Bell House', x:-22.7, z:-17.3, w:9.5, floors:3, roof:'gable', paint:0xc8ded8, trim:0x3d6264, door:1 },
  { name:'Golden Sheaf', x:-22, z:-6.6, w:9.2, floors:2, roof:'pair', paint:0xffe4b3, trim:0xa55b30, door:-1, awning:'red' },
  { name:'Blue Hart', x:-22.5, z:4.6, w:10, floors:3, roof:'dormers', paint:0xfff2d7, trim:0x385572, door:0, model:'env_tudor_tavern_blue.glb' },
  { name:'Rose Court', x:-22.1, z:15.9, w:9.4, floors:2, roof:'gable', paint:0xffd5bb, trim:0x783e48, door:0, balcony:true },
  { name:'The Draper', x:22.3, z:-12.5, w:9, floors:2, roof:'gable', paint:0xffedcc, trim:0x704448, door:-1, model:'env_tudor_shop_red.glb' },
  { name:'Starling Inn', x:22.8, z:-2, w:10.4, floors:3, roof:'dormers', paint:0xfce3c7, trim:0x304f60, door:0, balcony:true },
  { name:'Copper Finch', x:22, z:8.4, w:8.6, floors:2, roof:'gable', paint:0xd6e2ce, trim:0x346257, door:1, awning:'blue' },
  { name:'Weavers Hall', x:22.6, z:18.1, w:8.7, floors:3, roof:'pair', paint:0xe2d7ca, trim:0x734333, door:-1 }
];

// Shared leaded glass. Derive pane coordinates from the baked house, so
// adjacent rooms can glow independently with the existing time-of-day control.
function makeCasementGlass(glass) {
  glass.color.setHex(0x293945);
  glass.clearcoat = .3;
  glass.roughness = .32;
  glass.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 housePosition;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nhousePosition = (modelMatrix * vec4(position, 1.)).xyz;');
    shader.fragmentShader = 'varying vec3 housePosition;\n' + shader.fragmentShader.replace(
      '#include <emissivemap_fragment>', `
        vec2 pane = vec2(housePosition.x + housePosition.z, housePosition.y);
        vec2 room = floor(vec2(housePosition.z * .06, (housePosition.y - .64) / 2.88));
        float seed = fract(sin(dot(room, vec2(32.21, 11.5))) * 863.12);
        float lit = mix(.045, .95, smoothstep(.26, .85, seed));
        float drape = .83 + .12 * cos(pane.x * 23.) + .05 * sin(pane.x * 43.);
        vec2 grid = vec2(pane.x * 5. + pane.y * 3.25, pane.x * 5. - pane.y * 3.25);
        vec2 lead = abs(fract(grid) - .5) / max(fwidth(grid), vec2(.001));
        float light = mix(.36, 1., smoothstep(.0, .68, min(lead.x, lead.y)));
        light = mix(light, 1., smoothstep(.15, .58, fwidth(grid.x)));
        totalEmissiveRadiance *= lit * drape * light;
        diffuseColor.rgb *= light * drape;
        roughnessFactor = mix(.8, roughnessFactor, light);
      `);
  };
  return glass;
}

function shopName(name, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#' + paint.toString(16).padStart(6,'0');
  ctx.fillRect(0,0,512,112);
  ctx.fillStyle = 'rgba(20,14,12,.34)';
  for(let i=0;i<112;i+=4) ctx.fillRect(0,i,512,1);
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#e3bd79';
  ctx.strokeRect(9,9,494,94);
  ctx.strokeRect(15,15,482,82);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 48px Georgia, serif';
  ctx.fillStyle = '#ffe7b3';
  ctx.fillText(name.toUpperCase(),256,59,422);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return new THREE.MeshStandardMaterial({map:tex, roughness:.78});
}

function buildHouse(m, plot, glass) {
  const { w, floors, door, roof, balcony, awning } = plot;
  const { add, box, beam, solid, finish } = masonry();
  const stone = tinted(m.limestoneMat, 0xd5d9de), iron = m.wroughtIronMat, gold = m.brassMat;
  stone.userData.tileSize = 4.3;
  const surround = tinted(m.tudorMat, 0xe6ded0);
  const plaster = tinted(m.tudorMat, plot.paint);
  const wood = tinted(m.oakWoodMat, 0x89bfd0);
  const shutter = tinted(m.tudorMat, plot.trim);
  const tile = tinted(m.terracottaMat, floors===2 ? 0xf6e2c8 : 0x67bfff);
  tile.userData.ridge = true;
  const leaves = new THREE.MeshStandardMaterial({ color: 0x45632a, roughness: .86 });
  const flowers = new THREE.MeshStandardMaterial({ color: balcony ? 0xd24d58 : 0xf1ad53, roughness: .7 });
  function windowBox(x,y,z) {
    box(wood,x,y,z,1.52,.21,.34);
    for (const dx of [-.57,.57]) box(iron,x+dx,y,z,.065,.23,.38);
    for (let k=0;k<24;k++) {
      const px = x + (k-11.5)*.058;
      const h = y + .15 + Math.sin(k*2.37+x)*.058 + Math.cos(k*.74+z)*.052;
      const leaf = new THREE.IcosahedronGeometry(.11);
      leaf.scale(.85,1.45,1);
      add(leaves,leaf,px,h,z+.13,k*2.71);
      if (k%3) add(flowers,new THREE.IcosahedronGeometry(.051),px,h+.08,z+.21);
    }
  }
  const ground=3.7, level=2.88, top=ground+floors*level;
  const bay=w/3, front=4.35;
  box(stone,0,ground/2,0,w,ground,8);
  box(stone,0,.27,0,w+.32,.54,8.32);
  box(plaster,0,(ground+top)/2,0,w+.38,top-ground,front*2);
  for (let i=0;i<=floors;i++) {
    const y=ground+i*level;
    box(wood,0,y,0,w+.6,.26,8.97);
    box(wood,0,y-.2,0,w+.48,.09,8.82);
  }
  for(let i=0;i<=3;i++) {
    const x=(i-1.5)*bay;
    for(const s of [-1,1]) box(wood,x,(ground+top)/2,s*front,.21,top-ground,.26);
    for(let j=0;j<7;j++) box(stone,x,.27+j*.49,4,.43+(j%2)*.15,.47,.34);
  }
  for (const s of [-1,1]) {
    for (const z of [-4.26,-1.42,1.42,4.26]) box(wood,s*(w/2+.2),(ground+top)/2,z,.16,top-ground,.2);
    for(let j=0;j<floors;j++) {
      for (const z of [-2.84,0,2.84]) {
        const y=ground+1.46+j*level;
        box(wood,s*(w/2+.22),y,z,.16,1.67,1.27);
        box(glass,s*(w/2+.31),y,z,.04,1.44,1.06);
        box(wood,s*(w/2+.35),y,z,.08,1.46,.07);
        box(wood,s*(w/2+.35),y+.23,z,.08,.07,1.14);
      }
    }
  }

  function casement(x,y,z,width,height,open) {
    box(wood,x,y,z,width+.24,height+.22,.21);
    box(glass,x,y,z+.115,width,height,.045);
    for(const dx of [-.25,0,.25]) box(wood,x+width*dx,y,z+.165,dx===0 ? .085 : .036,height,.07);
    for(const dy of [-.21,.2]) box(wood,x,y+height*dy,z+.16,width,.052,.08);
    box(stone,x,y-height/2-.11,z+.08,width+.4,.15,.42);
    box(wood,x,y+height/2+.13,z+.05,width+.36,.12,.34);
    if(open) for(const s of [-1,1]) {
      const sx=x+s*(width/2+.33);
      box(shutter,sx,y,z,.4,height+.08,.14);
      for(const dy of [-.4,.4]) box(iron,sx,y+dy*height,z+.08,.39,.06,.045);
    }
  }

  for(let i=-1;i<=1;i++) {
    const x=bay*i;
    // Carved arches: individual voussoirs, glazed fanlights and oak doors.
    const entry=i===door, radius=entry ? .75 : .95;
    solid(wood,roundHead(radius+.11,1.89),x,.21,4.1,.22);
    solid(entry?shutter:glass,roundHead(radius,1.89),x,.21,4.22,.06);
    for(let j=0;j<13;j++) {
      const a=(j+.5)*Math.PI/13;
      box(surround,x+(radius+.18)*Math.cos(a),2.1+(radius+.18)*Math.sin(a),4.17,
        j===6 ? .4 : .28,(radius+.18)*.224,.35,a);
    }
    for(const s of [-1,1]) box(surround,x+s*(radius+.18),1.15,4.14,.28,1.92,.33);
    box(wood,x,2.1,4.28,radius*2,.1,.14);
    if(entry) {
      box(stone,x,.13,4.41,2.26,.24,.92);
      for(let j=-3;j<=3;j++) box(wood,x+j*.2,1.17,4.26,.016,1.8,.02);
      for(const y of [.55,1.84]) box(iron,x,y,4.29,1.44,.075,.05);
      add(gold,new THREE.TorusGeometry(.09,.023,6,16),x+.45,1.16,4.33);
      for(const s of [-1,1]) {
        const lx=x+s*1.19;
        box(iron,lx,2.61,4.35,.065,.065,.64);
        add(iron,new THREE.ConeGeometry(.24,.24,6),lx,2.5,4.62);
        add(m.warmLanternMat,new THREE.CylinderGeometry(.15,.11,.38,6),lx,2.19,4.62);
        box(iron,lx,1.98,4.62,.28,.06,.28);
      }
    } else {
      box(surround,x,.53,4.23,2.18,.58,.34);
      if(!balcony) windowBox(x,.76,4.53);
      for(let j=-2;j<=2;j++) {
        const height=1.3+Math.sqrt(radius*radius-(.33*j)**2);
        box(wood,x+.33*j,.8+height/2,4.27,.055,height,.08);
      }
      box(wood,x,1.43,4.28,1.95,.05,.07);
    }
    for(let j=0;j<floors;j++) {
      const y=ground+j*level;
      casement(x,y+1.49,front+.03,i===0?1.56:1.2,1.53,j===0 || roof==='pair');
      if (i!==0 && j===(balcony ? 1 : 0)) windowBox(x,y+.45,front+.31);
      for(const s of [-1,1]) {
        const edge=x+s*(bay/2-.06);
        beam(wood,edge,y+.95,edge-s*.75,y+.1,front+.025,.145,.15);
        beam(wood,edge,y+level-.9,edge-s*.78,y+level-.08,front+.025,.145,.15);
      }
    }
  }
  for(let i=-5;i<=5;i++) box(wood,i*w/10,3.45,4.26,.17,.29,.78);
  const sx = door*bay;
  box(wood,sx,3.17,4.55,2.57,.57,.11);
  add(shopName(plot.name,plot.trim),new THREE.PlaneGeometry(2.48,.51),sx,3.17,4.61);
  for(const dx of [-1.02,1.02]) box(iron,sx+dx,3.51,4.54,.045,.22,.06);

  if (balcony) {
    const width=w*.76;
    box(wood,0,4.04,4.95,width,.19,1.31);
    for(const y of [4.26,5.01]) box(wood,0,y,5.56,width,.11,.14);
    for(let i=-12;i<=12;i++) box(iron,i*width/24,4.61,5.56,.049,.85,.055);
    for(const s of [-1,1]) {
      box(wood,s*width/2,5.01,4.97,.12,.11,1.3);
      box(wood,s*width/2,4.61,5.56,.15,1.11,.15);
      add(gold,new THREE.SphereGeometry(.12,8,6),s*width/2,5.22,5.56);
      windowBox(s*width*.28,4.89,5.72);
      box(wood,s*width*.38,3.6,4.82,.21,.21,1.61,0,0,-.51);
    }
  }
  if (awning) {
    const cloth=awning==='blue'?m.awningAzureMat:m.awningCrimsonMat;
    const x=-door*bay*.5, width=bay*1.86;
    const sheet=new THREE.PlaneGeometry(width,2,32,8);
    const p=sheet.attributes.position;
    for(let i=0;i<p.count;i++) {
      const t=(1-p.getY(i))/2;
      p.setXYZ(i,p.getX(i),-.68*t-.1*Math.sin(t*Math.PI),1.91*t);
    }
    sheet.computeVertexNormals();
    cloth.side=THREE.DoubleSide;
    add(cloth,sheet,x,3.25,4.08);
    add(cloth,new THREE.PlaneGeometry(width,.24),x,2.45,5.99);
    box(wood,x,2.56,5.95,width+.14,.08,.08);
    for(const s of [-1,1]) box(iron,x+s*width*.47,2.25,5,.06,.06,2,0,0,-.3);
  }

  // Ridge direction, pitch and number of gables change independently.
  function gable(x,y,z,half,rise,depth,turn=0) {
    const shape=new THREE.Shape();
    shape.moveTo(-half,0); shape.lineTo(half,0); shape.lineTo(0,rise); shape.closePath();
    solid(plaster,shape,x,y,z,depth,turn);
    const angle=Math.atan2(rise,half), length=Math.hypot(half,rise)+.47;
    for(const side of [-1,1]) {
      const dx=side*(half/2+.09);
      box(tile,x+dx*Math.cos(turn),y+rise/2+.08,z-dx*Math.sin(turn),
        length,.19,depth+.8,-side*angle,turn);
      if (!turn) {
        box(wood,x+dx,y+rise/2,z+depth/2+.39,length,.26,.18,-side*angle);
        beam(wood,x+side*half*.82,y+.08,x,y+rise*.69,z+depth/2+.05,.17,.17);
      }
    }
    box(wood,x,y+rise+.19,z,.22,.23,depth+1,0,turn);
    if(!turn) {
      const face=z+depth/2;
      box(wood,x,y+rise*.48,face,.17,rise,.18);
      box(wood,x,y+rise*.47,face,half*1.1,.15,.19);
      if (rise > 1.5) casement(x,y+rise*.25,face+.13,Math.min(1.15,half*.55),rise*.29,false);
    }
  }
  if (roof==='dormers') {
    gable(0,top,0,front,4.3,w+.34,Math.PI/2);
    for(const i of [-1,0,1]) {
      box(plaster,i*bay,top+.78,3.38,1.8,1.49,1.88);
      gable(i*bay,top+1.5,3.38,.9,1.05,1.88);
      casement(i*bay,top+.76,4.33,.86,.91,false);
    }
  } else if (roof==='pair') {
    for(const s of [-1,1]) gable(s*w/4,top,0,w/4+.1,3.24,front*2);
  } else gable(0,top,0,w/2+.19,4.53,front*2);
  const cx=(door===1?-1:1)*w*.32;
  box(stone,cx,top+2.18,-1.76,.78,4.42,.84);
  for(const y of [4,4.38]) box(stone,cx,top+y,-1.76,.99,.17,1.02);
  for(const s of [-1,1]) add(tile,new THREE.CylinderGeometry(.14,.17,.48,10),cx+s*.2,top+4.68,-1.76);
  return finish(plot.name);
}

export function buildMarketStreet(m,scene,colliders,loadModel) {
  const glass = makeCasementGlass(m.windowGlassMat);
  for(const plot of plots) {
    const { x,z,w,model }=plot;
    const house=buildHouse(m,plot,glass);
    house.position.set(x,0,z);
    house.rotation.y=-Math.sign(x)*Math.PI/2;
    scene.add(house);
    const footprint = {x,z,halfX:4.25,halfZ:w/2};
    colliders.push(footprint);
    // Only one of each sculpted landmark. A failed request leaves its own lot intact.
    if(model) loadModel(model,{targetWidth:w,sinkY:.01,preset:'stone'}).then(res=>{
      if(!res) return;
      res.group.position.copy(house.position);
      res.group.position.y=.105;
      res.group.rotation.copy(house.rotation);
      footprint.halfX=res.depth/2;
      scene.remove(house);
      scene.add(res.group);
    });
  }

  // Return walls carry the southern gatehouse into the town. The outer walk
  // closes the sightline to the flat terrain at the end of each alley.
  const {box,finish}=masonry();
  const wall=tinted(m.limestoneMat,0xc4cbd6);
  wall.userData.tileSize=5;
  for(const s of [-1,1]) {
    // Festoon tie rods reach from the upper storeys to the four cable joints.
    for(const z of [-14,-4,9.5,17]) {
      box(m.wroughtIronMat,s*17.9,7.6,z,2.95,.065,.065);
      box(m.wroughtIronMat,s*17.9,7.25,z,2.95,.065,.065,-s*.25);
    }
    for(const [x,z,w,d] of [[30,1,1,51],[20.5,26,20,1.5]]) {
      box(wall,s*x,3.25,z,w,6.5,d);
      box(wall,s*x,6.58,z,w+.35,.32,d+.35);
      box(wall,s*x,5.97,z,w+.2,.23,d+.2);
      for(let i=0;i<Math.max(w,d);i+=2) {
        box(wall,s*(w>d?x-w/2+i+.5:x),7.02,w>d?z:z-d/2+i+.5,1.03,.7,1);
        if (i%6===0) box(wall,s*(w>d?x-w/2+i+.5:x),3,w>d?z:z-d/2+i+.5,1.55,6,1.94);
      }
      colliders.push({x:s*x,z,halfX:w/2,halfZ:d/2});
    }
    box(wall,s*22.6,.04,1,13.5,.13,45);
    for(let i=-11;i<=10;i++) box(m.limestoneMat,s*15.86,.105,2*i+1,.35,.185,1.97);
  }
  scene.add(finish('Curtain walls and footways'));
}
