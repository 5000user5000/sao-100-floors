// AI 協作，原版已由層主審閱。索道局部座標 u 向東側、d 從主城往南鞍。單位為公尺。
export const lane=3.35, hanger=3.94, sill=.09
export const halls=[
  {id:'station',name:'主城站',offset:[15,5],dir:1},
  {id:'saddle',name:'南鞍驛站',offset:[11,8],dir:-1}
]

export function layout(ctx){
  const stops=halls.map(stop=>{
    const [x,y,z]=ctx.nodes.get(stop.id)
    return {...stop,x:x+stop.offset[0],y:y+.09,z:z+stop.offset[1]}
  })
  const [a,b]=stops
  const length=Math.hypot(b.x-a.x,b.z-a.z)
  const s=(b.x-a.x)/length,c=(b.z-a.z)/length
  const pos=(u,d)=>[a.x+c*u+s*d,a.z-s*u+c*d]
  const local=(x,z)=>[(x-a.x)*c-(z-a.z)*s,(z-a.z)*c+(x-a.x)*s]
  a.d=0;b.d=length
  // 避開深谷、L008 吊橋及 L044 叉路。在兩側山肩架設門型塔，中央淨跨 721 m。
  const points=[[0,a.y+sill,0],[72,47,.65],[179,82,1.1],[900,194,11],[length,b.y+sill,1.06]]
  const towers=points.slice(1,-1).map(([d,y],i)=>{
    const feet=[]
    const width=i===2?7.45:6.25,depth=i===2?4.3:3
    for(const side of [-1,1])for(const end of [-1,1]){
      const u=side*width,v=d+end*depth
      const [x,z]=pos(u,v)
      const samples=[]
      for(const du of [-1.1,0,1.1])for(const dv of [-1.1,0,1.1])samples.push(ctx.height(...pos(u+du,v+dv)))
      feet.push({u,v,x,z,bottom:Math.min(...samples)-.46,top:Math.max(...samples)+.87,ground:ctx.height(x,z)})
    }
    return {d,y,feet,width,depth}
  })
  function level(d){
    for(let i=1;i<points.length;i++){
      const [z,h,sag]=points[i]
      if(d>z)continue
      const [p,y]=points[i-1],t=(d-p)/(z-p)
      return y+(h-y)*t-4*t*(1-t)*sag
    }
    return b.y+sill
  }
  function arrival(id){
    const stop=stops.find(k=>k.id===id)
    if(!stop)return null
    const [x,z]=pos(0,stop.d-1.27*stop.dir)
    return [x,stop.y,z,'surface',Math.atan2(stop.dir*s,-stop.dir*c)]
  }
  function occupied(x,z,r=0,topY=Infinity){
    const [u,d]=local(x,z)
    // 全程保留車窗兩側，供日後植栽及街屋排除。
    if(d>-6-r&&d<-1+r&&u>-12-r&&u<0)return true
    if(Math.abs(u)>=10+r||d<= -11-r||d>=length+11+r)return false
    if(d<=7+r||d>=length-7-r||!Number.isFinite(topY))return true
    if(towers.some(t=>Math.abs(d-t.d)<t.depth+1.3+r))return true
    return topY+2.1+.6*r>level(d)
  }
  // 月台向機房延伸，向西接石階。兩側車槽皆封閉，不會在來車時困住行人。
  function floor(x,z,lastY,layer){
    if(layer!=='surface'||z<a.z-14||z>b.z+14||z>a.z+14&&z<b.z-14)return null
    const [u,d]=local(x,z)
    const stop=d<20?a:b,v=(d-stop.d)*stop.dir
    if(stop===b&&u>=-8.85&&u<=-6.25&&v>=-2.2&&v<=11.16)return stop.y-.075
    if(u>5.2||v< -8.3||v>3.2)return null
    if(u< -5.2){
      if(v< -4.8||v> -2.2||u<(stop===a?-11.23:-8.85))return null
      return stop.y-.075
    }
    if(v> -2.1&&Math.abs(u)>1.96)return null
    return stop.y
  }
  function blocked(x,y,z,r,layer,kind){
    if(layer!=='surface'||x<a.x-15||x>b.x+15||z<a.z-15||z>b.z+15)return false
    const [u,d]=local(x,z)
    if(Math.abs(u)>10+r)return false
    const camera=kind==='camera',lo=y-(camera?r:0),hi=y+(camera?r:1.73)
    for(const t of towers)if(Math.abs(d-t.d)<6+r&&lo<t.y+hanger+2){
      for(const f of t.feet)if(Math.abs(u-f.u)<1.1+r&&Math.abs(d-f.v)<1.1+r&&lo<f.top+.43)return true
      // 桁架從四個柱座往內收，兩側橫撐有實體，保留塔底中央通道。
      const taper=Math.max(0,Math.min(1,(y-t.feet[0].top)/(t.y+hanger-t.feet[0].top)))
      if(Math.abs(Math.abs(u)-(t.width-(t.width-5.85)*taper))<.54+r&&Math.abs(d-t.d)<t.depth-(t.depth-1.1)*taper+.5+r)return true
    }
    if(d>15&&d<length-15)return false
    const p=d<15?a:b,v=(d-p.d)*p.dir,w=Math.abs(u)
    if(hi<p.y-.52||lo>p.y+8.85)return false
    if(v< -9.1-r||v>4.05+r)return false
    if(lo>p.y+5.18&&w<5.99+r)return true
    if(v< -8.3-r||v>3.2+r||w>5.33+r)return false
    if(v< -5.04+r)return true
    if(w>4.87-r&&(v> -2.25-r||u>0))return true
    if(v> -2.08-r&&w>1.88-r){
      if(!camera)return true
      // 車窗外第三人稱視野允許穿過車槽，兩側欄杆與落腳面維持實體。
      if(lo<p.y+1.04&&w<2.06+r||lo<p.y+.04&&w<1.96+r)return true
    }
    if(v>2.98-r&&w<2.01+r&&lo<p.y+1.05)return true
    if(v< -3.99+r&&w<4.78+r&&w>2-r&&lo<p.y+1.05)return true
    return false
  }
  return {length,s,c,pos,local,points,towers,stops,level,arrival,occupied,floor,blocked}
}
