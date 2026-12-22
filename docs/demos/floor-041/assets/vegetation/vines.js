import {BufferGeometry,Float32BufferAttribute,IcosahedronGeometry,OctahedronGeometry} from '../../three.module.min.js'

// Each cluster is one instance. Share the irregular foliage, alternating
// berries and flower spikes across all rows without instancing every bud.
const sphere = new IcosahedronGeometry(1,0).attributes.position
const spike = new OctahedronGeometry(1,0).attributes.position
function clump(draw,stone=sphere) {
  const xyz=[]
  function bud(x,y,z,w,h=w,d=w,lean=0) {
    for(let j=0;j<stone.count;j++) {
      xyz.push(x+w*stone.getX(j)+lean*stone.getY(j),y+h*stone.getY(j),z+d*stone.getZ(j))
    }
  }
  draw(bud)
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(xyz,3))
  g.computeVertexNormals()
  g.userData.smoothFinish=true
  return g
}
const {sin,cos,PI}=Math
const grapes=[0,1].map(side=>clump(bud=>{
  for(let row=0;row<4;row++) {
    const n=[5,6,4,1][row], r=[.078,.087,.056,0][row]
    for(let i=0;i<n;i++) {
      if((i+row)%2!==side)continue
      const a=i*2*PI/n+row*.91
      bud(r*cos(a)+.016*row,-row*.092,r*sin(a),.063,.07,.063)
    }
  }
}))
const canopy=clump(bud=>{
  for(let i=0;i<8;i++) {
    bud(.16*cos(i*2.3),.075*sin(i*4),i*.165-.56,.305,.255,.263,.065*sin(i))
  }
})
const blades=clump(bud=>{
  for(let i=0;i<19;i++) {
    const a=i*2.4
    bud(.22*cos(a),.16,.48*sin(a),.067,.235+.082*cos(4*a),.116,.163*cos(a))
  }
},spike)
const heads=[0,1].map(k=>clump(bud=>{
  for(let i=k;i<15;i+=2) {
    const a=i*2.4
    bud(.34*cos(a),.365+.083*sin(a*5),.51*sin(a),.043,.137,.053,.045*cos(a))
  }
},spike))
for(const g of grapes) g.userData.workshop=6
for(const g of [canopy,blades,...heads]) g.userData.workshop=10
export function vineyard({obj,rod,leaf}) {
  function bunch(x,y,z,a) {
    rod([x,y+.15,z],[x,y,z],.012,0x6e782d)
    for(let i=0;i<2;i++)obj(grapes[i],i?0x905797:0x563369,x,y,z,1,1,1,0,a)
    for(const s of [-1,1]) leaf(s>0?0x829934:0x49732e,x+s*.071*cos(a),y+.114,
      z-s*.071*sin(a),.098,.022,.073,0,a,-s*.38)
  }
  function vine(x,y,z,a,k) {
    obj(canopy,0x557f38,x,y+1.09,z,1,1,1,0,a)
    obj(canopy,k%3?0x86a339:0x9abf42,x+.08,y+1.26,z,1,1,1,0,a+PI)
    const side=k%2?-1:1
    bunch(x+.32*side*cos(a),y+.927,z-.32*side*sin(a),a)
  }
  function lavender(x,y,z,a,k) {
    obj(blades,0x5d824c,x,y,z,1,1,1,0,a)
    for(let i=0;i<2;i++)obj(heads[i],i?0xd5aff9:k?0x8e68c5:0x7563bf,x,y,z,1,1,1,0,a)
  }
  return {bunch,vine,lavender}
}
