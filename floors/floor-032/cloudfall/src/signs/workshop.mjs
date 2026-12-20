// AI 協作，尚原版已由層主審閱。局部座標 +Z 指向來路，木牌的兩面依前進方向各自排字。
import * as T from 'three'
import {marks} from './marks.mjs'
const brass=0xe4ac59,iron=0x423932,rock=0x887d6a,cream=0xffdc97
const colours=new Map()
function rgb(color){
  if(!colours.has(color))colours.set(color,new T.Color(color).toArray())
  return colours.get(color)
}
export function workshop(ctx,points){
  const rand=ctx.rng(320491),{tex,white,chips,texture,label,used}=marks(rand)
  const material=new T.MeshStandardMaterial({map:tex,alphaTest:.17,vertexColors:true,flatShading:true,roughness:.82})
  const ember=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})
  const root=new T.Group(),parcels=new Map()
  root.name='藏風谷 · 山徑路標與歇腳處'
  // 近處鉚釘、燈罩格柵與座椅細節，遠處僅留剪影及燈火。
  function make(q){
    const {x,y,z,side,dx,dz,kind,color}=q
    const key=Math.floor(x/128)+Math.floor(z/128)*128
    if(!parcels.has(key))parcels.set(key,Array.from({length:3},()=>({v:[],c:[],uv:[],i:[]})))
    const buckets=parcels.get(key)
    const seat=kind==='seat',guide=kind==='guide',border=kind==='border',lamp=kind==='lamp'
    const wood=[0x815238,0x714032,0x6c492e,0x815a3f][Math.floor(rand()*4)]
    const plank=chips[Math.floor(rand()*chips.length)]
    const ux=seat?-dx*side:-dz,uz=seat?-dz*side:dx
    // 右手局部軸，+Z 是 -forward。座椅轉向道路。
    let lod=0,back=0
    function face(a,b,c,d,tint,uv=white,shade=1){
      if(uv===white){
        if(tint===wood)uv=texture[1]
        else if(tint===rock||seat||tint===0xbdab8f)uv=texture[0]
      }
      const {v,c:col,uv:st,i}=buckets[lod],start=v.length/3
      const [r,g,b1]=rgb(tint)
      for(const [u,h,w] of [a,b,c,d]){
        v.push(x+ux*u-uz*(w+back),y+h,z+uz*u+ux*(w+back))
        col.push(r*shade,g*shade,b1*shade)
      }
      st.push(uv[0],uv[1],uv[2],uv[1],uv[2],uv[3],uv[0],uv[3])
      i.push(start,start+1,start+2)
      if(d!==c)i.push(start,start+2,start+3)
    }
    // +Z 必須是 (-dx,-dz)，局部 X 軸為 (-dz,dx)。
    function block(cx,h,cz,w,H,t,tint,upper=1,angle=0){
      const co=Math.cos(angle),si=Math.sin(angle)
      const at=(u,v,j)=>[cx+u*co-v*si,h+j,cz+u*si+v*co]
      const strip=(scale,j)=>[[1,1],[-1,1],[-1,-1],[1,-1]].map(([u,v])=>at(w*.5*u*scale,t*.5*v*scale,j))
      const lo=strip(1,-H/2),hi=strip(upper,H/2)
      for(let i=0;i<4;i++){
        const j=(i+1)%4
        face(lo[j],lo[i],hi[i],hi[j],tint,white,.9+.1*rand())
      }
      face(...hi.slice().reverse(),tint);face(...lo,tint,white,.63)
    }
    function lathe(h,r,R,H,tint,n=8,u=0,v=0){
      const ring=(r,y)=>Array.from({length:n},(_,i)=>[u+Math.sin(2*Math.PI*i/n)*r,y,v+Math.cos(2*Math.PI*i/n)*r])
      const b=ring(r,h),a=ring(R,h+H),top=[u,h+H,v],base=[u,h,v]
      for(let i=0;i<n;i++){
        const j=(i+1)%n
        face(b[i],b[j],a[j],a[i],tint,white,.89+rand()*.11)
        if(R)face(a[i],a[j],top,top,tint)
        if(r>R&&h>.4)face(b[j],b[i],base,base,tint,white,.66)
      }
    }
    function lantern(h,s){
      lathe(h,.2*s,.23*s,.074,iron,6)
      lod=2;lathe(h+.069,.136*s,.174*s,.32*s,0xffce78,6)
      lod=0
      const crown=h+.069+.32*s
      lathe(crown,.268*s,.084*s,.15*s,0x466560,6)
      lathe(crown+.15*s,.096*s,.016,.13*s,brass,6)
      lod=1
      for(let i=0;i<6;i++){
        const a=i*Math.PI/3
        block(.159*s*Math.sin(a),h+.068+.16*s,.159*s*Math.cos(a),.023,.34*s,.023,iron)
      }
      lathe(crown-.033,.204*s,.218*s,.032,brass,6)
      lod=0
    }
    if(seat){
      const niche=rand()<.48
      q.niche=niche
      if(niche){
        // 半圓石龕中的弧形座面，日曬的外緣較淺。
        for(let i=-3;i<=3;i++){
          const a=i*.377,u=1.19*Math.sin(a),v=.64-1.19*Math.cos(a)
          const h=.96+.23*Math.cos(a)+(i===0?0:rand()*.05)
          for(let j=0;j<4;j++){
            const dh=(h+.3)/4
            block(u,(j+.5)*dh-.3,v,.49,dh-.008,.4,rock,.982,a)
          }
          block(u,h+.025,v,.5,.09,.46,0xb9a58a,.98,a)
          block(.8*Math.sin(a),.08,.64-.8*Math.cos(a),.34,.67,.47,0x736a5d,.94,a)
          block(.8*Math.sin(a),.434,.64-.8*Math.cos(a),.35,.087,.52,0xc1ad90,.97,a)
        }
        back=-.55;lantern(1.254,.7)
      }else{
        for(const i of [-1,1]){
          block(.78*i,.06,0,.27,.69,.6,rock,.86)
          block(.78*i,.59,-.27,.077,.87,.1,iron)
        }
        for(let i=-1;i<2;i++)block(0,.44,i*.19,2.14,.092,.176,wood)
        for(let i=0;i<2;i++)block(0,.73+i*.215,-.22,2.14,.198,.08,wood)
        lod=1
        for(const i of [-1,1])for(const h of [.73,.945])block(i*.78,h,-.17,.049,.049,.03,brass)
      }
      return
    }
    const H=lamp?1.53+rand()*1.2:guide?2.52:border?2.17:q.deck?2.14:1.34
    q.top=H+(lamp||guide?.73:.29)
    const foot=q.deck?.115:.31
    lathe(-foot,.292,.241,.31+foot,rock,8)
    lathe(.29,.252,.207,.095,0xbdab8f)
    block(0,(H+.31)/2,0,.244,H-.31,.236,wood,.84)
    block(0,H-.04,0,.29,.15,.288,iron)
    if(lamp||guide)lantern(H,guide?1:.8+rand()*.27)
    else lathe(H,.236,.04,.235,border?0x507a6e:color,8)
    lod=1
    for(const h of [.42,.58,H-.23])block(0,h,0,.262,.06,.259,brass)
    for(const s of [-1,1]){
      const panel=(u,h,t,W,A,c,uv)=>face([s*(u-W/2),h-A/2,t*s],[s*(u+W/2),h-A/2,t*s],[s*(u+W/2),h+A/2,t*s],[s*(u-W/2),h+A/2,t*s],c,uv)
      if(lamp){panel(0,.5,.121,.207,.098,color);continue}
      const name=border?((s>0?q.after:q.before)?'安全圈':'野外'):s>0?q.next:q.previous
      const tint=border?(name==='野外'?0x9c472b:0x2e776a):color
      const amount=border?((name==='野外'?'離開':'進入')+(q.before||q.after)):String(s>0?q.forward:q.reverse)+'m'
      const W=guide?2.17:border?1.62:1.19,A=guide?.655:border?.512:.44,h=H-A*.5-.238
      lod=0
      if(s===1){
        block(0,h,0,W,A,.265,wood)
        block(0,h+A/2+.014,0,W+.065,.055,.307,0xb68556,.98)
        block(0,h-A/2,0,W+.03,.043,.295,iron)
      }
      panel(0,h,.138,W-.02,A-.023,0xffffff,plank)
      panel(0,h+A*.423,.142,W-.01,.045,tint)
      panel(-W*.368,h,.143,W*.141,A*.77,tint)
      // 兩道凸脊為同向山紋，牌面朝向來客，箭頭表示沿當前支路繼續前行。
      for(const i of [-1,1]){
        const u=-W*.368+i*W*.045
        const x0=u-i*W*.047,x1=u+i*W*.047
        for(const v of [h-.012,h+.091]){
          const p=(u,h)=>[s*u,h,s*.149]
          const pts=[p(x0,v),p(x1,v-.09),p(x1,v-.04),p(x0,v+.05)]
          if(i<0)pts.reverse()
          face(...pts,cream)
        }
      }
      function script(key,u,v,w,a){
        const {aspect,uv}=label(key)
        panel(u,v,.149,Math.min(w,a*aspect),a,0xffffff,uv)
      }
      if(guide){
        const route=['北路','東橋','下層'].includes(q.route)?q.route+(s>0?'登塔':'回城'):q.route
        const w=route.length===2?.71:1.08
        if(s===1){
          block(0,h-.526,0,w,.291,.26,color,.96)
          for(const i of [-1,1])block(i*w*.342,h-.363,0,.041,.133,.161,brass)
        }
        script(route,0,h-.525,w-.1,.211)
      }
      script(name,W*.066,h+A*.113,W*.682,A*.451)
      if(!border){
        const size=A*.267,step=.56*size
        Array.from(amount).forEach((digit,i)=>script(digit,W*.066+step*(i-(amount.length-1)/2),h-A*.238,step,size))
      }else script(amount,W*.066,h-A*.245,W*.661,A*.245)
      lod=1
      for(const i of [-1,1])for(const j of [-1,1])block(i*(W*.5-.054),h+j*A*.288,.15*s,.048,.048,.035,brass)
    }
  }
  for(const p of points)make(p)
  let triangles=0
  for(const group of parcels.values())group.forEach(({v,c,uv,i},k)=>{
    if(!i.length)return
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(v,3))
    g.setAttribute('color',new T.Float32BufferAttribute(c,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(i)
    g.computeBoundingSphere()
    triangles+=i.length/3
    const mesh=new T.Mesh(g,k===2?ember:material)
    mesh.castShadow=k===0;mesh.receiveShadow=k!==2
    mesh.userData.range=k===1?64:235
    root.add(mesh)
  })
  ctx.scene.add(root)
  let visible=0
  function update({eye}){
    visible=0
    for(const m of root.children){
      const {center,radius}=m.geometry.boundingSphere
      m.visible=eye.distanceToSquared(center)<(radius+m.userData.range)**2
      if(m.visible)visible++
    }
  }
  function dispose(){
    ctx.scene.remove(root)
    for(const m of root.children)m.geometry.dispose()
    material.dispose();ember.dispose();tex.dispose()
  }
  return {update,dispose,stats:()=>({triangles,visible,labels:used()})}
}
