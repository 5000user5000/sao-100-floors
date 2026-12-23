// AI 協助，獨立試走輿圖。位置和方向直接取自啟用的實體建築與門前空間。
export function streetMap(ctx){
  const entries=new Map(),blocks=[],streets=[],sections=[]
  ctx.publicHalls=entries
  ctx.mapPoint=k=>entries.get(k)?.xyz??(k==='lake'?ctx.features.get('caves')?.arrival?.(k)?.slice(0,3):null)??ctx.nodes.get(k)??ctx.features.get('finish')?.paths.get(k)?.points.at(-1)
  function gather(){
    for(const [name,key] of [['藏風谷・公共廳','city'],['村落・公共廳','villages']]){
      const f=ctx.features.get(key)
      if(!f)continue
      const ids=[]
      for(const b of f.buildings||[]){
        const {x,z,w,d,dz,dx}=b
        if(!Number.isFinite(x+z+w+d+dx+dz)||b.layer==='cave'||b.place==='lab')continue
        blocks.push({x,z,dz,dx,w,d,open:b.open})
      }
      for(const s of f.lanes||[]){
        if(!Number.isFinite(s.x+s.z+s.u+s.v+s.len+s.width)||s.layer==='cave'||s.place==='lab')continue
        streets.push([s.x,s.z,s.x+s.u*s.len,s.z+s.v*s.len,s.width*2])
      }
      for(const b of f.entries||[]){
        if(!b.open||!b.name||b.place==='lab'||b.layer==='cave'||!b.porch?.every(Number.isFinite)||!Number.isFinite(b.yaw))continue
        const id=key+'/'+b.id
        const point={id:'world:'+id,b,xyz:b.porch,name:b.name,parent:key==='city'?'market':b.place}
        if(!point.parent)point.parent=['woods','farm','fish','mine','camp','saddle','look'].sort((p,q)=>{
          const dist=v=>Math.hypot(b.x-ctx.nodes.get(v)[0],b.z-ctx.nodes.get(v)[2])
          return dist(p)-dist(q)
        })[0]
        entries.set(id,point);ids.push(id)
      }
      if(ids.length)sections.push([name,ids])
    }
  }
  function draw(c,pt,factor){
    if(factor<.42)return
    const size=c.canvas.width
    c.save()
    c.lineCap=c.lineJoin='round'
    for(const [x,z,X,Z,w] of streets){
      const [a,b]=pt(x,z),[u,v]=pt(X,Z)
      if(Math.min(a,u)>size+24||Math.max(a,u)<-24||Math.min(b,v)>size+24||Math.max(b,v)<-24)continue
      c.beginPath();c.moveTo(a,b);c.lineTo(u,v)
      c.strokeStyle='#2035348f';c.lineWidth=Math.max(2.6,w*factor+1.3);c.stroke()
      c.strokeStyle='#d8c8a6';c.lineWidth=Math.max(1.3,w*factor);c.stroke()
    }
    for(const b of blocks){
      const [x,z]=pt(b.x,b.z)
      if(x< -110||z< -110||x>size+110||z>size+110)continue
      c.save();c.translate(x,z);c.transform(b.dz,-b.dx,b.dx,b.dz,0,0)
      const w=b.w*factor,d=b.d*factor
      c.beginPath();c.rect(-w*.5,-d*.5,w,d)
      c.fillStyle=b.open?'#ffd688':'#695748';c.fill()
      c.strokeStyle=b.open?'#412b20':'#f9e8c59e';c.lineWidth=b.open?2.2:1.1;c.stroke()
      if(b.open&&factor>1){
        c.beginPath();c.moveTo(-factor*1.1,d*.5);c.lineTo(factor*1.1,d*.5)
        c.strokeStyle='#fcfbce';c.lineWidth=Math.max(3,factor);c.stroke()
      }
      c.restore()
    }
    c.restore()
  }
  function nearby(p){
    for(const {b} of entries.values()){
      const x=p.x-b.x,z=p.z-b.z
      if(Math.abs(x*b.dz-z*b.dx)<b.w/2&&Math.abs(x*b.dx+z*b.dz)<b.d/2+2.3&&Math.abs(p.y-b.y)<4.4)return b.name
    }
  }
  return {gather,draw,sections,nearby}
}
