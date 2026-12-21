// AI 協作，原版已由層主審閱。沿用路標的本地字體。單張字圖、一次繪製、無外部請求。
import * as T from 'three'
import {fork,branch,step,base,roof,flights,elevation} from './profile.mjs'
import {slotEnd} from './contact.mjs'
import {arch,lantern} from './details.mjs'

function inscription(k){
  const texts=['引 水 渠','濾　池','檢修梯','集水庭','封　閘','水　門','東　橋','北　脊','第一堰','第二堰','第三堰','第 四 堰','寬水渠','下行回塔基']
  const tex=document.createElement('canvas')
  tex.width=512;tex.height=128*texts.length
  const c=tex.getContext('2d')
  c.fillStyle='#254441';c.fillRect(0,0,tex.width,tex.height)
  c.textAlign='center';c.textBaseline='middle'
  for(const [i,s] of texts.entries()){
    const y=128*i
    c.font='650 74px "Songti TC","PingFang TC",serif'
    c.strokeStyle='#bc9454'
    c.lineWidth=4;c.strokeRect(6,y+6,500,116)
    c.lineWidth=1;c.strokeRect(12,y+12,488,104)
    c.fillStyle='#efd9a2';c.fillText(s,256,y+68)
    for(const x of [37,475]){
      c.beginPath();c.moveTo(x-10,y+64);c.lineTo(x,y+44);c.lineTo(x+10,y+64);c.lineTo(x,y+84);c.closePath();c.fill()
    }
  }
  const map=new T.CanvasTexture(tex)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  const positions=[],uv=[],indices=[]
  function plaque(ax,id,y,z,w=3.4,stand=false){
    const {box,pos}=ax,h=w/4,n=positions.length/3
    if(stand){
      for(const side of [-1,1]){
        box('patina',side*w*.37,.89,z-.17,.13,y-.79,.16)
        box('brass',side*w*.37,1.13,z-.17,.155,.108,.18)
      }
      box('brass',0,y+h*.5+.05,z-.14,w+.19,.065,.28)
    }else for(let s of [-1,1]){
      box('brass',s*w*.4,y,z-.19,.055,id===4?.56:1.58,.062)
      box('brass',s*w*.4,y+(id===4?.42:1.44),z-.55,.055,.14,.78)
    }
    box('copper',0,y-h*.5-.055,z-.14,w+.11,h+.11,.23)
    for(let [x,r] of [[0,0],[1,0],[1,1],[0,1]]){
      positions.push(...pos((x-.5)*w,y+(r-.5)*h,z))
      uv.push(x,1-(id+1-r)/texts.length)
    }
    indices.push(n,n+1,n+2,n,n+2,n+3)
  }
  function finish(root){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices)
    const mat=new T.MeshBasicMaterial({map})
    const mesh=new T.Mesh(g,mat)
    mesh.name='銅框 · 引路牌'
    root.add(mesh)
    return {triangles:indices.length/3,dispose(){map.dispose();mat.dispose();g.dispose()}}
  }
  return {plaque,finish}
}

export function guide(k){
  const {plaque,finish}=inscription(k)
  k.set('basin')
  // 雙拱下垂牌、檢修梯入口。牌底離地皆高於角色跳躍高度。
  for(const [a,i] of [[fork,0],[branch,1]])plaque(k.local(a,36.8,base,Math.PI),i,9.12,.8)
  const a=-12*step
  const ax=k.local(a,36.35,base,Math.PI)
  for(let s of [-1,1]){
    ax.box('shadow',3.67*s,0,0,1.08,.87,1.29,'梯口立柱'+s)
    ax.box('slate',3.67*s,.87,0,.71,5.24,.92)
    ax.box('brass',3.67*s,6.11,0,1,.23,1.12)
    lantern(k,ax,3.67*s,2.76,.61)
  }
  arch(k,ax,3.26,6.34,3.59,.81,1.24)
  plaque(ax,2,9,.86)
  for(const [angle,id] of [[-8*step,5],[8*step,6],[16*step,7]]){
    plaque(k.local(angle,71,base,Math.PI),id,11.38,.76,4.3)
  }
  for(const f of flights)for(let i=1;i<=4;i++){
    const j=32*i-8,h=elevation(f,j),a=f.a-j*step
    k.set(f.id+Math.floor(j/16))
    plaque(k.local(a,f.r,h,Math.PI/2),i+7,6.54,.86,2.6)
  }
  k.set('crown')
  // 兩個下行口沿直視方向讀取左右欄牌。牌與立柱落在現有石欄內，保留螺旋淨寬。
  for(const f of flights)for(const side of [-1,1]){
    const radius=f.r+side*(f.w+.27)
    const a=f.a+(128-slotEnd)*step+2.18/radius
    const ax=k.local(a,radius,roof,(side>0?Math.PI:0)+side*.113)
    plaque(ax,side<0?(f.stairs?2:12):13,1.77,0,3.64,true)
  }
  plaque(k.local(0,28.45,roof),3,21.52,2.55,5.58)
  plaque(k.local(0,-32,roof),4,9.24,1.03,3.6)
  return finish
}
