// AI 協作。山徑採真實地面與重力方向。按弧長取樣，重合的進出段只留一條索。
// 取寬 92 cm 的三角面高程包絡，兩側踏木不穿岩。索面不替代地面或解除坡限。
const clip=(a,m,M)=>Math.max(m,Math.min(M,a))
const id=p=>[p[0],p[2]].map(t=>Math.round(t*1000)).join(',')
export function planRidges(ctx,routes){
  const {height}=ctx,registry=new Map(),tracks=[]
  for(const route of routes)for(const climb of route.climbs){
    const p=route.points[climb.from],q=route.points[climb.to]
    if(climb.to!==climb.from+1)throw Error('攀段需有兩個端點')
    const [a,b]=p[1]<=q[1]?[p,q]:[q,p]
    const key=id(a)+'/'+id(b)
    let track=registry.get(key)
    if(!track){
      const x=a[0],z=a[2],span=Math.hypot(b[0]-x,b[2]-z)
      const ux=(b[0]-x)/span,uz=(b[2]-z)/span,yaw=Math.atan2(ux,-uz)
      const n=Math.ceil(span/.048),stride=span/n
      const top=new Float64Array(n+1),h=new Float64Array(n+1),s=new Float64Array(n+1)
      for(let i=0;i<=n;i++){
        const ax=x+ux*stride*i,az=z+uz*stride*i
        let high=-Infinity
        for(let m=-4;m<=4;m++)high=Math.max(high,height(ax-uz*.115*m,az+ux*.115*m))
        top[i]=high
      }
      for(let i=0;i<=n;i++){
        // 微微離壁。鄰接兩側也納入，避免向前曲面在轉折處割進踏面。
        let high=top[i],w=0,sum=0
        for(let k=-5;k<=5;k++){
          const v=top[clip(i+k,0,n)]
          const weight=6-Math.abs(k)
          sum+=weight*v;w+=weight
          high=Math.max(high,v-.04*Math.abs(k))
        }
        h[i]=Math.max(high,sum/w)+.069
        if(i)s[i]=s[i-1]+Math.hypot(stride,h[i]-h[i-1])
      }
      const length=s[n]
      function at(d,side=0){
        const target=clip(d,0,length)
        let lo=0,hi=n
        while(hi-lo>1){const i=(lo+hi)>>1;if(s[i]>target)hi=i;else lo=i}
        const f=(target-s[lo])/(s[hi]-s[lo]),u=(lo+f)*stride
        return [x+ux*u-uz*side,h[lo]+f*(h[hi]-h[lo]),z+uz*u+ux*side]
      }
      function angle(d,r=.66){
        const p=at(d-r),q=at(d+r)
        return Math.atan2(q[1]-p[1],Math.hypot(q[0]-p[0],q[2]-p[2]))
      }
      track={id:'C'+String(tracks.length+1).padStart(3,'0'),peaks:[],a,b,ux,uz,yaw,length,at,angle}
      tracks.push(track)
      registry.set(key,track)
    }
    climb.track=track.id
    climb.reverse=track.a[1]!==p[1]
    if(!track.peaks.includes(route.id))track.peaks.push(route.id)
  }
  return tracks
}

// 反坡的下半段和上半段朝相反方向，固定正後方會隔著踏木看旅人。
// 依軌跡兩旁實測地形選擇整段同側的起始視角。進入後仍可自行轉動，不跟著小折角來回甩鏡。
export function shoulder(height,line){
  const {at,length,ux,uz,yaw}=line
  let bend=false
  const samples=[]
  for(let s=0;s<length;s+=.55){
    const [x,y,z]=at(s),a=line.angle(s),out=.225*Math.sin(a)
    if(a<-.48)bend=true
    samples.push([x-ux*out,y+.9,z-uz*out,a])
  }
  if(!bend)return 0
  let answer=0,best=Infinity
  for(const radians of [1.15,1.4,1.57,1.76])for(const side of [1,-1]){
    const angle=side*radians
    const dx=Math.sin(yaw+angle),dz=-Math.cos(yaw+angle)
    let reverse=0,mean=0,peak=0
    for(const [x,y,z,a] of samples){
      let slope=0
      for(let t=.45;t<3.51;t+=.35)for(const w of [-.23,.23]){
        slope=Math.max(slope,Math.atan2(height(x-dx*t-dz*w,z-dz*t+dx*w)-y,t))
      }
      peak=Math.max(peak,slope)
      if(a<-.48)reverse=Math.max(reverse,slope)
      mean+=slope/samples.length
    }
    const cost=reverse+mean*1.2+peak*.43+Math.abs(radians-1.47)*.21
    if(cost<best){best=cost;answer=angle}
  }
  return answer
}
