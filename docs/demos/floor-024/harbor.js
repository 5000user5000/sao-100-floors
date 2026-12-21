const spacing = 4; // length of the rail model

// Rails, lamp heads and piles for the open sides of a road and its platforms.
export function railings(land, road) {
  const rails = [], lamps = [], piles = [];
  const joined = p => land.sides.some(({a}) => Math.hypot(a[0]-p[0],a[1]-p[1]) < .3);
  for (const {deck,a,b,ux,uy,length,back,barrier} of land.sides) {
    if ((deck.road ?? deck) !== road || barrier || length < .4) continue;
    const count = Math.ceil(length/spacing), step = length/count, turn = Math.atan2(uy,ux);
    // Posts stand just outside the boards.
    const post = i => [a[0]+ux*i*step+uy*.05,a[1]+uy*i*step-ux*.05];
    for (let i=0;i<count;i++) {
      rails.push([...post(i),turn,step/spacing]);
      if ((back ? count-i : i)%4 === 0) lamps.push(post(i));
    }
    // The model has a post at its start only. Close an open end with one turned round, a little thinner.
    if (!joined(b)) rails.push([...post(count),turn+Math.PI,step/spacing,.97]);
    if (deck.surface === 'boards') for (let i=0;i<=count;i+=2) piles.push(post(i));
  }
  return {rails,lamps,piles};
}

export async function loadHarbor(scene, land) {
  const T = await import('three');
  const { getSmartGltfLoader } = await import('../floor-001/glb-rig-loader.js');
  const { seeThrough } = await import('./see-through.js');
  const kit = (await getSmartGltfLoader().loadAsync('./harbor.glb')).scene;
  function put(name,x,y,z,parent=scene,turn=0) {
    const mesh = kit.getObjectByName(name).clone();
    mesh.position.set(x,y,z);
    mesh.rotation.y = turn;
    parent.add(mesh);
    return mesh;
  }
  const thin = {};
  for (const name of ['Rail','Lamp','Beacon']) thin[name] = seeThrough(kit.getObjectByName(name).material.clone());
  const at = new T.Object3D();
  function matrixOf([x,y,z,s=1,turn=0,thin=1]) {
    at.position.set(x,y,z);
    at.rotation.y = turn;
    at.scale.set(s,thin,thin);
    at.updateMatrix();
    return at.matrix.clone();
  }
  function batch(name,points) {
    const source = kit.getObjectByName(name);
    const mesh = new T.InstancedMesh(source.geometry,thin[name] ?? source.material,points.length);
    points.forEach((p,i) => mesh.setMatrixAt(i,matrixOf(p)));
    scene.add(mesh);
  }
  // Rails, lamps and piles of every road share one mesh each and only the ones near the player are filled in, so a long road costs
  // three draws and never the whole floor's triangles. Thin posts: no shadow of their own.
  const windows = {Rail:[],Lamp:[],Beacon:[]};
  const reach = {laptop:160,phone:90};
  const stock = (name,points) => windows[name].push(...points.map(p => ({x:p[0],z:p[2],m:matrixOf(p)})));
  for (const road of land.roads.filter(r => r.surface !== 'pier')) {
    const {rails,lamps,piles} = railings(land,road);
    stock('Rail',rails.map(([x,y,turn,s,thin])=>[x,.8,-y,s,turn,thin]));
    stock('Lamp',lamps.map(([x,y])=>[x,1.94,-y]));
    stock('Beacon',piles.map(([x,y])=>[x,-3.83,-y]));
  }
  stock('Beacon',[[-424,.8,-5.5],[-424,.8,5.5]]);
  stock('Lamp',[[-424,5.49,-5.5],[-424,5.49,5.5],[-430.9,3.25,-2.75]]);
  const shown = Object.entries(windows).map(([name,list]) => {
    const source = kit.getObjectByName(name);
    const mesh = new T.InstancedMesh(source.geometry,thin[name] ?? source.material,Math.max(1,list.length));
    mesh.count = 0;
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.userData.flat = true;
    mesh.name = 'harbor:'+name;
    scene.add(mesh);
    return {list,mesh};
  });
  let around = null, wide = null;
  function fill(x,z,quality) {
    if (around && wide === quality && Math.hypot(x-around[0],z-around[1]) < 4) return;
    around = [x,z]; wide = quality;
    const r2 = reach[quality === 'laptop' ? 'laptop' : 'phone']**2;
    for (const {list,mesh} of shown) {
      let n = 0;
      for (const p of list) if ((p.x-x)**2+(p.z-z)**2 < r2) mesh.setMatrixAt(n++,p.m);
      mesh.count = n;
      mesh.visible = n > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  const mine = name => land.props.filter(p => p.kind === name).map(p => [p.center[0],p.level ?? .8,-p.center[1],1,p.rot*Math.PI/180]);
  batch('Casks',[[-435,.8,-6.8],[-433.7,.8,-6.8],...mine('Casks')]);
  batch('FishRack',[[-433.85,.8,-6.65],...mine('FishRack')]);
  batch('Shore',mine('Shore'));
  put('Hangers',-429.12,3,-3.32);
  for (const {a,b,ux,uy} of land.sides.filter(s => s.barrier)) put('Gate',(a[0]+b[0])/2,.8,-(a[1]+b[1])/2,scene,Math.atan2(uy,ux)-Math.PI/2);
  for (const {text,center:[x,y],height,rot,size:[width,tall]} of land.signs) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = Math.round(512*tall/width);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#e1c896';
    ctx.fillRect(0,0,512,canvas.height);
    ctx.fillStyle = '#2b2018';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    text.forEach((line,i)=>{
      ctx.font = `bold ${Math.min(72,460/line.length)}px sans-serif`;
      ctx.fillText(line,256,canvas.height*(i+.5)/text.length);
    });
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    const board = new T.Mesh(new T.PlaneGeometry(width,tall),new T.MeshStandardMaterial({map,roughness:.9}));
    board.position.set(x,height,-y);
    board.rotation.y = rot*Math.PI/180;
    scene.add(board);
  }
  const glass = thin.Lamp;
  glass.emissive.set(0xffbc61);
  return {
    frame: board=>put('Frame',0,-2.95,0,board),
    canopy: ferry=>put('Awning',0,0,0,ferry),
    place:fill,
    update(eve) {
      glass.emissiveIntensity = eve ? 2.8 : .08;
    }
  };
}
