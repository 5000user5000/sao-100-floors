// Survey coordinates in coast-plan.svg, in metres. A local +Z faces the visitor.
// Reserve room for the approach as well as the building footprint.
const sites = [
  [167, 124, 9, -1.24, sanctuary, ['白貓聖所', 155, 129, -1.18, .16], 'sanctuary', 'Whitecat sanctuary'],
  [-10, 193, 6.4, 2.98, temple, ['白鯨神殿', -9, 183, 3.04, .22], 'temple', 'Whale temple'],
  [-155, -157, 5.6, -.15, mill, ['風車丘陵', -157, -144, -.15, .32], 'windmill', 'Hilltop windmill'],
  [-4, -179, 6.8, -.07, observatory, ['月光天文台', -5, -165, -.07, .38], 'observatory', 'Moon observatory'],
  [204, 49, 8, .12, monastery, ['懸崖修道院', 205, 58, .11, .26], 'monastery', 'Clifftop monastery'],
  [162, 33, 11.4, 0, theatre, ['海上劇場', 162, 24.5, Math.PI, -.28], 'theatre', 'Seaside theatre'],
]

export const landmarkStops = sites.map(site => site[5])
export const landmarkExhibits = sites.map(([, , , , , [name], id, en]) => ({name,id,en}))

export function landmarkLot(x, z, radius = 0) {
  for (const [cx, cz, r, , , [, sx, sz]] of sites) {
    if ((x-cx)**2 + (z-cz)**2 < (r+radius)**2 ||
        (x-sx)**2 + (z-sz)**2 < (2.5+radius)**2) return true
  }
  return false
}

// Keep street grades continuous around the marble podiums. Include a buffer
// for the terrain grid so that sloped triangles never show through the steps.
export function createLandmarkTerrain(baseElevation) {
  const lots = sites.map(([x,z,r]) => [x,z,r+1,baseElevation(x,z)])
  return (x,z) => {
    for (const [cx,cz,r,h] of lots) {
      const rr = (x-cx)**2 + (z-cz)**2
      if (rr <= r*r) return h
      if (rr >= (r+10)**2) continue
      const t = (Math.sqrt(rr)-r)/10
      return h + (baseElevation(x,z)-h)*t*t*(3-2*t)
    }
    return baseElevation(x,z)
  }
}

const stone = 0xd5b790, marble = 0xfff7e4, pearl = 0xfffcf2, sand = 0xedd4ac,
  bronze = 0xac6a34, gold = 0xf0b858, teal = 0x167788, lapis = 0x204968,
  iron = 0x173849, tile = 0xc95c3c, azure = 0x69dce3, tau = Math.PI * 2

export function buildLandmarks({ T, scene, elevation, batch, twilight, exhibit }) {
  const updates = [], lots = []
  for (const [i,site] of sites.entries()) {
    if (exhibit != null && exhibit !== i) continue
    const [cx,cz,r,bearing,build,[name]] = site
    const [x,z,a] = exhibit == null ? [cx,cz,bearing] : [0,0,0]
    const y = elevation(x,z), c = Math.cos(a), s = Math.sin(a)
    const p = (u,v,w) => [x+c*u+s*w,y+v,z-s*u+c*w]
    function box(col,u,v,w,width,h,depth,roll=0,yaw=0) {
      batch.box(col,...p(u,v,w),width,h,depth,0,a+yaw,roll)
    }
    function cyl(col,u,v,w,rad,h) {
      batch.cyl(...p(u,v,w),rad,h,col)
    }
    function ball(col,u,v,w,rx,ry,rz,roll=0,yaw=0) {
      batch.ball(col,...p(u,v,w),rx,ry,rz,0,a+yaw,roll)
    }
    function rod(col,r,start,end) {
      batch.rod(p(...start),p(...end),r,col)
    }
    function rim(col,u,v,w,rad,wire,vertical=false) {
      batch.rim(...p(u,v,w),rad,wire,col,vertical ? 0 : Math.PI/2,vertical ? a : 0)
    }
    function cone(col,u,v,w,rad,h) {
      batch.obj(batch.cone,col,...p(u,v,w),rad,h,rad,0,a)
    }
    const floor = build({T,scene,twilight,name,updates,p,a,box,cyl,ball,rod,rim,cone})
    lots.push({x,y,z,r,c,s,...floor})
  }
  function sample(x,z,collision) {
    for (const lot of lots) {
      const u=x-lot.x, w=z-lot.z
      if (Math.abs(u)>lot.r || Math.abs(w)>lot.r) continue
      const dx = lot.c*u-lot.s*w, dz = lot.s*u+lot.c*w
      if (collision) return !!lot.blocked?.(dx,dz)
      const h = lot.ground?.(dx,dz)
      if (h != null) return lot.y+h
    }
    return collision ? false : null
  }
  return {
    ground: (x,z) => sample(x,z,false),
    blocked: (x,z) => sample(x,z,true),
    animate(t) { for (const update of updates) update(t) },
  }
}

// A single coloured mesh per site for the cut stone and sailcloth shapes
// that do not share the town's box / column / sphere instancing buffers.
function facets({T,scene,p,a,name}) {
  const xyz=[], rgb=[], color = new T.Color()
  function tri(col,A,B,C) {
    color.setHex(col)
    xyz.push(...A,...B,...C)
    for (let i=0;i<3;i++) rgb.push(color.r,color.g,color.b)
  }
  function quad(col,A,B,C,D) {
    tri(col,A,B,C)
    tri(col,C,D,A)
  }
  function finish(x=0,y=0,z=0) {
    const g = new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    g.computeVertexNormals()
    const mesh = new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
    mesh.castShadow=mesh.receiveShadow=true
    mesh.name=name
    mesh.position.set(...p(x,y,z))
    mesh.rotation.order='YXZ'
    mesh.rotation.y=a
    scene.add(mesh)
    return mesh
  }
  return {tri,quad,finish}
}

// Shared Ionic order. Gold astragals, painted necking and projecting capitals.
function column({box,cyl,ball},x,y,z,h,r) {
  box(sand,x,y+.15*r,z,2.9*r,.3*r,2.9*r)
  cyl(stone,x,y+.45*r,z,1.34*r,.32*r)
  cyl(marble,x,y+h/2,z,r,h-.9*r)
  for (const v of [.72*r,h-1.2*r]) cyl(gold,x,y+v,z,1.05*r,.15*r)
  cyl(teal,x,y+h-.84*r,z,1.1*r,.5*r)
  for (const side of [-1,1]) ball(sand,x+side*r,y+h-.51*r,z,.48*r,.48*r,1.15*r)
  box(marble,x,y+h-.21*r,z,3.1*r,.42*r,3.1*r)
}

function motes({T,scene,a,p,updates,twilight},size,height) {
  const positions = new Float32Array(3*48)
  for (let i=0;i<48;i++) {
    const r = size * Math.sqrt((i+.5)/48)
    positions.set([Math.sin(2.4*i)*r, .45+height*((i*.411)%1), Math.cos(2.4*i)*r],3*i)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(positions,3))
  const material=new T.ShaderMaterial({
    uniforms:{time:{value:0}, dusk:twilight},
    vertexShader:`
      uniform float time;
      varying float flicker;
      void main(){
        vec3 pos = position;
        float phase = time * .72 + pos.y*3. + pos.z;
        flicker = .6+.4*sin(phase*2.);
        pos.xy += vec2(sin(phase),cos(phase*1.3))*.34;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
        gl_PointSize=clamp(190.*flicker/gl_Position.w,2.,28.);
      }`,
    fragmentShader:`
      varying float flicker;
      uniform float dusk;
      void main(){
        float r = length(gl_PointCoord-.5);
        float k = pow(max(0.,1.-r*2.),3.);
        gl_FragColor = vec4(1.,.88,.48,k*flicker*(2.+dusk));
      }`,
    transparent:true, depthWrite:false, blending:T.AdditiveBlending,
  })
  const sparks=new T.Points(g,material)
  sparks.position.set(...p(0,0,0))
  sparks.rotation.y=a
  scene.add(sparks)
  updates.push(t => { material.uniforms.time.value=t })
}

function sanctuary(site) {
  const {box,cyl,ball,rim,rod,cone}=site
  const {tri,finish}=facets(site)
  const pillars=[]
  for (let i=0;i<4;i++) box(i%2 ? marble : sand,0,i*.17+.07,0,8.5-.54*i,.22,14.8-.54*i)
  const floor=.69
  box(teal,0,floor,0,3.6,.02,12.85)
  box(sand,0,floor+.01,0,3.25,.022,12.81)
  for (let i=-3;i<6;i++) {
    box(marble,0,floor+.025,i,1,.012,1,0,Math.PI/4)
    box(gold,0,floor+.032,i,.42,.01,.42,0,Math.PI/4)
  }
  for (const side of [-1,1]) {
    for (let i=-2;i<=2;i++) pillars.push([side*2.94,i*2.9])
    pillars.push([side*1.03,-5.8],[side*1.62,5.8])
    // Ceremonial braziers mark the landing, leaving the centre aisle clear.
    const x=side*2.55
    cyl(stone,x,1.36,6.35,.17,1.4)
    cyl(gold,x,2,6.35,.32,.15)
    ball(0xffdf8a,x,2.35,6.35,.18,.36,.18)
    cone(0xffdf8a,x,2.67,6.35,.15,.5)
    pillars.push([x,6.35])
  }
  for (const [x,z] of pillars) {
    if (z<6) column(site,x,floor,z,5.3,.35)
  }

  // Open cella with a beamed ceiling, painted frieze and tiled gable.
  for (const side of [-1,1]) {
    box(sand,side*2.94,6.1,0,.98,.34,12.62)
    box(teal,side*3.37,6.44,0,.1,.37,12.52)
    box(gold,side*3.44,6.68,0,.12,.12,12.9)
    for (let i=-7;i<=7;i++) box(gold,side*3.44,6.44,i*.83,.1,.22,.22,0,0)
    const z=side*6.26
    box(marble,0,6.19,z,7.24,.4,.38)
    box(gold,0,6.48,z,7.34,.16,.46)
    tri(teal,[-3.79,6.54,z],[3.79,6.54,z],[0,8.23,z])
    rim(gold,0,7.19,z+side*.07,.53,.048,true)
    ball(marble,0,7.14,z+side*.07,.21,.16,.09)
    for (const j of [-1,0,1]) ball(gold,j*.22,7.35-.075*Math.abs(j),z+side*.08,.091,.12,.07)
    for (const j of [-1,1]) rod(gold,.064,[j*.72,6.77,z+side*.06],[j*2.33,6.77,z+side*.06])
    box(lapis,side*1.92,7.445,0,4.36,.26,13.1,-side*.416)
    for(let i=-10;i<=10;i++) rod(teal,.085,[0,8.425,i*.642],[side*3.93,6.69,i*.642])
    for (const j of [-1,1]) rod(gold,.099,[0,8.43,j*6.55],[side*3.93,6.69,j*6.55])
    cone(gold,0,8.84,side*6.28,.245,1.15)
  }
  rod(gold,.13,[0,8.4,-6.58],[0,8.4,6.58])
  for (const z of [-5.8,-2.9,0,2.9,5.8]) box(stone,0,6.23,z,6.5,.49,.3)
  box(sand,0,6.655,0,6.78,.24,12.5)

  // The island's guardian is carved from pearl marble, with a curled tail.
  cyl(stone,0,.87,-2.2,1.63,.4)
  cyl(teal,0,1.12,-2.2,1.51,.21)
  cyl(gold,0,1.24,-2.2,1.42,.07)
  ball(pearl,0,2.31,-2.23,.95,1.2,.85)
  ball(pearl,0,3.89,-2,1.2,1,.98)
  rim(gold,0,3.78,-3.14,1.78,.084,true)
  for(let i=0;i<13;i++) {
    const a=i*Math.PI/12
    ball(0xffdf8a,1.77*Math.cos(a),3.78+1.77*Math.sin(a),-3.14,.1,.1,.1)
  }
  for (const s of [-1,1]) {
    ball(pearl,s*.48,1.57,-1.59,.36,.34,.57)
    const tip=[s*1.05,5.38,-2.04], A=[s*1.11,4.13,-1.88], B=[s*.31,4.46,-1.55], C=[s*.75,4.29,-2.5]
    tri(pearl,A,B,tip)
    tri(pearl,B,C,tip)
    tri(pearl,C,A,tip)
    tri(0xe8a38a,[s*1,4.41,-1.86],[s*.59,4.51,-1.62],[s*.97,5.13,-1.91])
    ball(lapis,s*.48,3.94,-1.102,.185,.23,.086)
    ball(azure,s*.48,3.9,-1.065,.127,.154,.078)
    ball(pearl,s*.445,4.025,-1.01,.053,.057,.035)
    for (const j of [-1,1]) rod(gold,.025,[s*.55,3.73,-1.14],[s*1.27,3.7+j*.16,-1.28])
  }
  ball(bronze,0,3.65,-1.035,.144,.104,.069)
  cyl(teal,0,3.09,-2.17,.92,.17)
  ball(gold,0,2.98,-1.2,.244,.244,.19)
  for (let i=0;i<=13;i++) {
    const a=i*.29
    ball(pearl,1+.56*Math.sin(a),2.11-.58*Math.cos(a),-2.3,.225,.225,.225)
  }
  finish()
  motes(site,3.6,5.1)
  return {
    blocked: (u,w) => u*u+(w+2.2)**2 < 1.88**2 || pillars.some(([x,z])=>(u-x)**2+(w-z)**2<.61**2),
    ground: (u,w) => {
      const d=Math.min(4.25-Math.abs(u),7.4-Math.abs(w))
      if (d>=0) return .18+.17*Math.min(3,Math.floor(d/.27))
    },
  }
}
function temple(site) {
  const {cyl,box,rim,rod,ball,cone}=site
  const {tri,quad,finish}=facets(site)
  const pillars=[]
  for (let i=0;i<4;i++) cyl(i%2?marble:sand,0,.07+i*.175,0,5.97-i*.38,.22)
  for (let i=0;i<10;i++) {
    const a=tau*(i+.5)/10, x=4.22*Math.sin(a), z=4.22*Math.cos(a)
    pillars.push([x,z])
    column(site,x,.7,z,5.05,.31)
    cone(teal,x,6.48,z,.36,.73)
    ball(0xffdf8a,x,6.94,z,.12,.16,.12)
    const b=a+tau/20
    for (const [col,y,h,w] of [[sand,5.86,.32,.93],[teal,6.11,.2,.82],[gold,6.26,.1,.94]]) {
      box(col,4.01*Math.sin(b),y,4.01*Math.cos(b),2.92,h,w,0,b)
    }
    for (const s of [-1,1]) {
      const j0=b+s*tau/20
      rod(gold,.035,[4.22*Math.sin(j0),5.82,4.22*Math.cos(j0)],[3.35*Math.sin(b),5.08,3.35*Math.cos(b)])
      const j=a+s*.15
      rod(azure,.058,[1.58*Math.sin(j),1.34,1.58*Math.cos(j)],[.46*Math.sin(a),3,.46*Math.cos(a)])
    }
  }
  for (const [col,r,y,h] of [[teal,2.24,.75,.14],[sand,2.02,.98,.39],[gold,2,1.21,.1],[azure,1.94,1.26,.08]]) cyl(col,0,y,0,r,h)
  ball(azure,0,2.02,0,.66,1.29,.66)
  rim(gold,0,2.81,0,.82,.055)
  // A breaching whale rises above the open roof. Loft the spine to taper
  // continuously into the tail stock, and paint the belly a cooler shade.
  const spine=[[-2.34,3.98,.14],[-1.9,3.58,.27],[-1.2,3.68,.53],[-.61,4.1,.79],
    [-.22,4.94,.97],[.42,5.69,1.08],[1.29,6.16,1.05],[2.08,6.27,.79],[2.51,6.28,.4],[2.68,6.27,.07]]
  let prev
  for (let i=0;i<spine.length;i++) {
    const [x,y,r]=spine[i], [x0,y0]=spine[Math.max(0,i-1)], [x1,y1]=spine[Math.min(spine.length-1,i+1)]
    const a=Math.atan2(y1-y0,x1-x0), loop=[]
    for (let j=0;j<=16;j++) {
      const b=j*tau/16, h=Math.cos(b)*r
      loop.push([x-Math.sin(a)*h,y+Math.cos(a)*h,r*Math.sin(b)])
      if (j && prev) quad(j>5&&j<=11?0xc4e6e8:pearl,prev[j-1],prev[j],loop[j],loop[j-1])
    }
    prev=loop
  }
  for (const s of [-1,1]) {
    const fin=[-.49,4.05,s*2.18]
    tri(pearl,[.13,5.43,s*.83],[-.27,4.6,s*.64],fin)
    tri(sand,[.13,5.43,s*.83],[.21,4.88,s*.49],fin)
    tri(pearl,[-2.8,4.49,0],[-2.14,3.77,0],[-2.65,4.78,s*1.33])
    tri(0xc4e6e8,[-2.35,4.1,s*.18],[-2.14,3.77,0],[-2.65,4.78,s*1.33])
    ball(lapis,1.71,6.12,s*.94,.12,.12,.091)
    ball(gold,1.74,6.15,s*.99,.061,.061,.061)
    for (let i=0;i<8;i++) ball(azure,1+i*.125,7.24+i*.41-i*i*.05,s*i*.16,.084,.146,.095)
  }
  finish()
  motes(site,4,7)
  return {
    blocked:(u,w)=>u*u+w*w<2.25**2 || pillars.some(([x,z])=>(u-x)**2+(w-z)**2<.58**2),
    ground:(u,w)=>{
      const d=5.90-Math.hypot(u,w)
      if (d>=0) return .18+.175*Math.min(3,Math.floor(d/.38))
    },
  }
}

// An inset rounded opening. Place in the tangent frame of a drum or flat wall.
function opening({box,ball},x,y,z,r,h,a=0,col=lapis) {
  const s=Math.sin(a), c=Math.cos(a)
  for(const [color,w,offset] of [[sand,r+.15,0],[col,r,.05]]) {
    box(color,x+s*offset,y+h/2,z+c*offset,2*w,h,.17,0,a)
    ball(color,x+s*offset,y+h,z+c*offset,w,w,.096,0,a)
  }
  box(gold,x+s*.15,y+(h+r)/2,z+c*.15,.055,h+r,.05,0,a)
  box(bronze,x+s*.15,y+h,z+c*.15,2*r,.075,.05,0,a)
  box(marble,x,y-.04,z,r*2+.44,.18,.42,0,a)
}

function mill(site) {
  const {cyl,cone,rod,ball,updates}=site
  const {tri,quad,finish}=facets(site)
  // Tapered plaster tower with an ochre skirt and a barrel tile roof.
  for (let i=0;i<28;i++) cyl(marble,0,.12+i*.36,0,3.13-.033*i,.39)
  cyl(stone,0,.39,0,3.24,.85)
  cyl(sand,0,.92,0,3.19,.23)
  for (let i=0;i<8;i++) {
    const a=tau*i/8
    if (i%2===0) opening(site,3.16*Math.sin(a),.18,3.16*Math.cos(a),i===0 ? .84 : .41,1.76,a,i===0?teal:lapis)
    else opening(site,2.55*Math.sin(a),4.66,2.55*Math.cos(a),.35,.96,a)
    opening(site,2.28*Math.sin(a),8.38,2.28*Math.cos(a),.29,.62,a)
    rod(bronze,.11,[2.19*Math.sin(a),9.48,2.19*Math.cos(a)],[2.72*Math.sin(a),10.04,2.72*Math.cos(a)])
  }
  cyl(bronze,0,10.07,0,2.81,.24)
  cone(tile,0,11.34,0,2.95,2.61)
  cone(gold,0,12.74,0,.32,.81)
  rod(iron,.24,[0,8.04,1.57],[0,8.04,3.98])
  ball(bronze,0,8.04,4.09,.52,.52,.4)
  ball(gold,0,8.04,4.4,.25,.25,.19)
  // Fabric, spars and guy lines rotate together around one axle.
  const step=tau/10
  for (let i=0;i<10;i++) {
    const point=(r,da,z=0)=>[Math.sin(step*i+da)*r,Math.cos(step*i+da)*r,z]
    quad(bronze,point(.2,-.18),point(.2,.18),point(5.99,.008),point(5.99,-.008))
    tri(pearl,point(.84,.025),point(5.76,.009),point(5.55,.46,.27))
    quad(teal,point(5.46,.009,.01),point(5.76,.009,.01),point(5.55,.46,.28),point(5.26,.454,.28))
    quad(iron,point(5.96,0),point(5.92,0),point(5.92,step),point(5.96,step))
    quad(gold,point(3,-.013),point(3,.013),point(5.55,step+.002),point(5.55,step-.003))
  }
  const rotor=finish(0,8.04,3.82)
  updates.push(t=>{rotor.rotation.z=t*.27})
  return {blocked:(u,w)=>u*u+w*w<3.51**2}
}
function observatory(site) {
  const {cyl,rim,rod,ball}=site
  cyl(stone,0,.41,0,5.36,.91)
  cyl(marble,0,3,0,5,4.37)
  cyl(lapis,0,5.36,0,5.37,.46)
  cyl(gold,0,5.64,0,5.41,.13)
  cyl(sand,0,6.99,0,4.66,2.74)
  const sin=Math.sin, cos=Math.cos
  for(let i=0;i<16;i++) {
    const a=tau*i/16, b=a+tau/32
    column(site,5.18*sin(b),.74,5.18*cos(b),4.41,.21)
    opening(site,5.02*sin(a),i===0 ? .18 : 1.45,5.02*cos(a),.55,i===0?3.6:2.28,a,i===0?teal:lapis)
    opening(site,4.6*sin(b),6.01,4.6*cos(b),.39,1.39,b,iron)
    for(let j=0;j<5;j++) {
      const v=tau*j/20, w=tau*(j+1)/20
      const rib=t=>[4.85*cos(t)*sin(a),8.42+4.12*sin(t),4.85*cos(t)*cos(a)]
      rod(gold,.064,rib(v),rib(w))
    }
  }
  cyl(bronze,0,8.42,0,5,.31)
  ball(teal,0,8.42,0,4.85,4.12,4.85)
  // Telescope in a brass collar. The front lens points over the rooftops.
  const axis=d=>[d*.5,8.44+d*.55,d*.67]
  for (const [col,d,e,r] of [[iron,3,5.93,1.05],[gold,4.5,5.15,1.26],[bronze,5.9,8.33,.85],
    [gold,6,6.31,.96],[gold,8,8.47,1.03],[lapis,8.42,8.6,.94],[azure,8.59,8.63,.78]]) rod(col,r,axis(d),axis(e))
  cyl(iron,0,12.67,0,.18,1.57)
  ball(0xffdf8a,0,14,0,.51,.51,.51)
  rim(gold,0,14,0,1.18,.083,true)
  rim(gold,0,14,0,1.54,.095)
  rod(gold,.074,[-1.12,12.86,0],[1.12,15.14,0])
  ball(gold,1.12,15.14,0,.18,.18,.18)
  return {blocked:(u,w)=>u*u+w*w<5.72**2}
}
function monastery(site) {
  const {box,cyl,cone,ball,rod}=site
  // Nave and apse are set back, leaving the eastern coastal path open.
  box(marble,-2,2.32,-.52,6.76,4.78,8.6)
  box(stone,-2,.28,-.52,7,.65,8.78)
  box(sand,-2,4.69,-.52,7,.34,8.89)
  box(teal,-2,4.92,-.52,7.14,.15,9)
  cyl(marble,-2,5.95,-1.55,2.73,2.12)
  cyl(gold,-2,7.07,-1.55,2.86,.17)
  ball(teal,-2,7.08,-1.55,2.93,2.6,2.93)
  cone(gold,-2,9.89,-1.55,.28,.9)
  for (let i=0;i<10;i++) {
    const a=tau*i/10
    opening(site,-2+2.68*Math.sin(a),5.3,-1.55+2.68*Math.cos(a),.28,.93,a)
  }
  for (const s of [-1,1]) {
    for (let j=-3;j<=2;j+=2) opening(site,-2+3.38*s,1.12,j,.43,1.91,s*Math.PI/2)
    opening(site,-2+s*2,1.12,3.79,.41,1.91)
    opening(site,-2+s*1.12,1.12,-4.82,.41,1.91,Math.PI)
  }
  opening(site,-2,.16,3.8,.95,2.43,0,teal)
  // Three bronze bells in the open campanile beside the nave.
  box(sand,2.54,2.53,1.79,2.85,5.16,3.32)
  box(marble,2.54,5.18,1.79,3.32,.38,3.56)
  opening(site,2.55,.19,3.45,.62,1.96)
  function belfry(x,y,w,r) {
    for (const s of [-1,1]) for (const t of [-1,1]) column(site,x+w*s,y,1.79+w*t,2,.18)
    box(marble,x,y+2.05,1.79,2*w+.77,.24,2*w+.77)
    rod(iron,.075,[x-w,y+1.73,1.79],[x+w,y+1.73,1.79])
    ball(bronze,x,y+1.19,1.79,r*.81,.61,r*.81)
    cone(gold,x,y+1.31,1.79,r,1.1)
    cyl(bronze,x,y+.78,1.79,r*1.03,.11)
    ball(gold,x,y+.57,1.79,r*.29,.27,r*.29)
  }
  belfry(2.54,5.37,1.14,.81)
  belfry(2.54,7.51,.79,.55)
  belfry(2.54,9.65,.58,.4)
  ball(teal,2.54,11.79,1.79,1.1,1.01,1.1)
  cone(gold,2.54,13.1,1.79,.14,.84)
  for (let i=0;i<18;i++) {
    const x=-5+i*.44, y=4.45-.63*Math.sin(i*.47)**2
    ball(0x638142,x,y,3.98,.58,.39,.43)
    ball(i%2?0xce437a:0xf584a3,x,y-.25,4.2,.37,.27,.36)
  }
  return {blocked:(x,z)=> Math.abs(x+2)<3.75 && Math.abs(z+.52)<4.8 ||
    Math.abs(x-2.54)<1.76 && Math.abs(z-1.79)<2.02}
}
function theatre(site) {
  const {tri,quad,finish}=facets(site)
  const {cyl,rim,box,ball,cone}=site
  // An open, sea-facing cavea. Three stair aisles give half-height steps
  // between benches. All three are part of the same walkable mesh.
  cyl(marble,0,.03,0,4.5,.18)
  rim(teal,0,.12,0,3.84,.04)
  rim(gold,0,.12,0,2.65,.048)
  for(let i=0;i<12;i++) {
    const a=tau*i/12
    box(i%2?gold:teal,1.48*Math.sin(a),.12,1.48*Math.cos(a),.34,.024,1.88,0,a)
  }
  const n=36
  const stair=i=>[8,9,17,18,26,27].includes(i)
  function vertex(i,r,y) {
    const a=Math.PI*i/n
    return [r*Math.cos(a),y,-r*Math.sin(a)]
  }
  function step(i,r,R,y,Y,top,face) {
    const A=vertex(i,r,Y), B=vertex(i+1,r,Y)
    quad(top,A,B,vertex(i+1,R,Y),vertex(i,R,Y))
    quad(face,A,B,vertex(i+1,r,y),vertex(i,r,y))
    for (const j of [i,i+1]) quad(face,vertex(j,r,y),vertex(j,r,Y),vertex(j,R,Y),vertex(j,R,y))
  }
  for(let i=0;i<n;i++) {
    for (let j=0;j<8;j++) {
      const r=4.26+j*.75, y=.12+j*.35
      if (stair(i)) {
        step(i,r,r+.375,y,y+.175,sand,stone)
        step(i,r+.375,r+.75,y+.175,y+.35,sand,stone)
      } else {
        step(i,r,r+.75,i===0||i===n-1?-.15:y,y+.35,(i+j)%3?marble:sand,stone)
      }
    }
    step(i,10.26,10.8,-.11,3.51,sand,stone)
    quad(sand,vertex(i,10.8,-.11),vertex(i,10.8,3.51),vertex(i+1,10.8,3.51),vertex(i+1,10.8,-.11))
    if (i%4===0 && i>0) {
      const [x,,z]=vertex(i,10.53,0)
      column(site,x,3.51,z,2.41,.23)
      cone(teal,x,6.28,z,.48,.79)
      ball(0xffdf8a,x,6.79,z,.13,.18,.13)
    }
  }
  // The hill road sees the back of the cavea first. Each blind arch
  // follows the drum, with its own keystone and a recessed painted panel.
  for (let j=0;j<12;j++) {
    const angle=(j+.5)*Math.PI/12, yaw=Math.PI/2+angle
    const at=(u,h,r)=>[r*Math.cos(angle)-u*Math.sin(angle),h,-r*Math.sin(angle)-u*Math.cos(angle)]
    const band=(col,u,h,r,w,b,d)=>box(col,...at(u,h,r),w,b,d,0,yaw)
    const arch=(t,r,d)=>at(Math.cos(t)*r,1.72+Math.sin(t)*r,d)
    const paint=j%3 ? lapis : teal
    band(paint,0,.99,10.77,1.88,1.48,.094)
    for(let k=0;k<12;k++) {
      const t=k*Math.PI/12,b=t+Math.PI/12
      tri(paint,arch(t,.96,10.823),arch(b,.96,10.823),at(0,1.72,10.823))
      quad(k%2?marble:sand,arch(t,.94,10.945),arch(b,.94,10.945),
        arch(b,1.15,10.945),arch(t,1.15,10.945))
      quad(stone,arch(t,.94,10.945),arch(b,.94,10.945),arch(b,.94,10.79),arch(t,.94,10.79))
    }
    for(const side of [-1,1]) {
      band(marble,side*1.04,1,10.84,.22,1.54,.22)
      band(gold,side*1.04,1.69,10.87,.34,.12,.25)
    }
    band(gold,0,2.765,10.91,.23,.34,.145)
    band(marble,0,.31,10.81,2.79,.19,.21)
    band(marble,0,3.43,10.81,2.9,.16,.24)
    band(teal,0,3.24,10.81,2.85,.18,.14)
    band(gold,0,3.09,10.81,2.85,.046,.16)
    // Alternate a golden sunburst with a lyre in relief.
    if(j%2) {
      for(const side of [-1,1]) {
        site.rod(gold,.053,at(side*.17,1.09,10.88),at(side*.44,1.4,10.88))
        site.rod(gold,.053,at(side*.44,1.4,10.88),at(side*.34,2.02,10.88))
        ball(gold,...at(side*.34,2.02,10.88),.084,.084,.084)
      }
      for(let k=-2;k<=2;k++)band(sand,k*.107,1.54,10.88,.022,.72,.024)
      band(gold,0,1.88,10.88,.85,.06,.07)
      band(gold,0,1.15,10.88,.55,.14,.08)
    } else {
      ball(gold,...at(0,1.56,10.871),.255,.255,.074,0,yaw)
      for(let k=0;k<12;k++) {
        const t=k*tau/12, r=k%2?.48:.65
        site.rod(k%2?sand:gold,.036,at(.32*Math.cos(t),1.56+.32*Math.sin(t),10.873),
          at(r*Math.cos(t),1.56+r*Math.sin(t),10.873))
      }
    }
  }
  finish()
  return {
    blocked:(x,z)=>{
      const r=Math.hypot(x,z)
      return r>10.03 && r<11.09 && z<=.26 ||
        r>5.05 && r<10.26 && Math.abs(z)<.22
    },
    ground:(x,z)=>{
      const r=Math.hypot(x,z)
      if (z>0 || r<4.26) return r<4.5 ? .12 : null
      if (r>10.26) return null
      const i=Math.floor(Math.atan2(-z,x)*n/Math.PI)
      const h=stair(i) ? .175 : .35
      return .12+h*(1+Math.floor((r-4.26)*.35/(.75*h)))
    },
  }
}
