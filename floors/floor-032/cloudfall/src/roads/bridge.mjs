// AI 協作，原版已由層主審閱。按實際谷深配置券拱、木桁架、拴索和柱腳。
// 支承是場景模型，未進行工程承載分析。
import {at,blend,lerp} from './align.mjs'
import {family} from './deck.mjs'
import {WOOD,WALL,ROCK,IRON} from './masonry.mjs'
export function bridge(ctx,line,geom,space,stats){
  const {id,sections:s}=line,{stone,cable,log,forest,home}=family(line)
  const {face}=geom
  function beam(a,b,w,color,type,lod){
    geom.beam(a,b,w,color,type,lod,w,space.support)
  }
  const base=home?0xc2ac8f:0x8e8371,trim=home?0xe0c398:0xb7a489,timber=forest?0x825639:0x644733,metal=0x493e36
  const pylon=forest?0x875737:0x705341
  const ground=(p,u,v)=>{const [x,,z]=at(p,u,0,v);return ctx.height(x,z)-p.y}
  function pier(p){
    const deep=p.drop>23
    const e=deep?2.18:1.07,w=.74*p.w
    // 八角收水墩，底座的最外圈也要進入地形。
    const ring=[[1,-.8],[1,.8],[.74,1],[-.74,1],[-1,.8],[-1,-.8],[-.74,-1],[.74,-1]]
    const bed=Math.min(ground(p,0,0),...ring.map(([u,v])=>ground(p,u*w*1.34,v*e*1.34)))-.47
    const crown=stone?-.48:-1
    if(bed>=crown&&p.drop<.7)return
    stats.piers++
    stats.maxPier=Math.max(stats.maxPier,-bed)
    const ledge=Math.max(crown-4,bed)
    // 橋墩越深，帽石沿路方向越寬。陡坡水平收頂會從下坡端穿出橋板。
    // 將最上層的頂面及帽石斜切到橋板坡度，底部輪廓和裝飾束帶仍水平。
    const k=s.indexOf(p),pre=s[k-1]??p,post=s[k+1]??p
    const grade=deep&&stone?(post.y-pre.y)/(post.d-pre.d):0
    function course(lo,hi,r0,r1,color,kind=WALL){
      if(lo>=hi)return
      const strip=(h,r)=>ring.map(([u,v])=>{
        const d=v*e*r
        return at(p,u*w*r,h+(h>=crown-.64?grade*d:0),d)
      })
      const a=strip(lo,r0),b=strip(hi,r1)
      // 收水墩的帽石、束帶與錐形墩身共用繪圖斷面，保留既有圓柱核心。
      space.support(a,b)
      for(let j=0;j<a.length;j++){
        const k=(j+1)%a.length
        face(b[j],b[k],a[k],a[j],color,kind,0,0,0,undefined,undefined,.72)
      }
      // 收分凸出的帽石上下表面。
      for(const q of [a,b]){
        face(q[0],q[1],q[4],q[5],color,ROCK)
        face(q[1],q[2],q[3],q[4],color,ROCK)
        face(q[5],q[6],q[7],q[0],color,ROCK)
      }
    }
    course(bed,ledge,1.33,.96,base)
    course(ledge,crown,.94,.94,base)
    course(Math.max(bed,crown-.63),crown,1.13,1.27,trim)
    for(let h=crown-12;h>bed+1;h-=18){
      const r=1.07+.36*((crown-h)/(crown-bed))
      course(h-.64,h,r,r+.036,trim)
    }
    const foot=at(p,0,bed)
    if(ctx.test){
      const [x,y,z]=foot,ground=ctx.height(x,z)
      stats.feet.push({id:id+'-pier-'+stats.piers,x,y,z,ground,embedded:ground-y,route:id})
    }
    space.obstacle(foot,foot,Math.max(w,e)*1.26,crown-bed-.48,'feet')
    for(const side of [-1,1]){
      if(!stone)beam(at(p,side*w,-1.2),at(p,side*w,-.47),.81,timber,WOOD,0)
      if(deep){
        for(const v of [-1,1]){
          beam(at(p,side*w*1.27,bed,v*e*.67),at(p,side*w*.9,crown,v*e*.62),.57,base,WALL,0)
        }
      }
    }
  }
  function arch(a,b){
    const length=b.d-a.d
    const rise=Math.min(length*.46,Math.max(1.26,Math.min(a.drop,b.drop)*.76))
    const point=(t,u,h=0)=>at(blend(a,b,t),u,-.45-rise*(1-Math.sqrt(Math.max(0,4*t*(1-t))))-.55+h)
    const w=a.w*.8
    const n=length>20?18:12
    for(let j=0;j<n;j++){
      const t=.5-.5*Math.cos(Math.PI*j/n),r=.5-.5*Math.cos(Math.PI*(j+1)/n)
      const bottom=[point(t,-w),point(t,w),point(r,w),point(r,-w)]
      face(...bottom,base,WALL)
      // 拱腹上方為實心砌體。沿同一條對角線分隔，跨中淨空保持實際高度。
      for(const tri of [[0,1,2],[0,2,3]]){
        const lower=tri.map(k=>bottom[k])
        const upper=tri.map(k=>at(blend(a,b,k<2?t:r),k===1||k===2?w:-w,-.43))
        space.support(lower,upper)
      }
      for(const side of [-1,1]){
        const u=side*w
        const p=point(t,u),q=point(r,u)
        face(p,q,at(blend(a,b,r),u,-.43),at(blend(a,b,t),u,-.43),base,WALL)
        const m=u+side*.043
        const outer=[point(t,m),point(r,m),point(r,m,.55),point(t,m,.55)]
        face(...outer,j%2===0?trim:base,ROCK)
        space.support([p,q,point(r,u,.55),point(t,u,.55)],outer)
      }
    }
    stats.arches++
  }
  // 梁與吊索在彎坡上沿實際斷面走，直線弦會穿過折返處的橋板。
  function follow(a,b,t){
    const d=lerp(a.d,b.d,t)
    const i=s.findIndex(p=>p.d>=d-.00001)
    return i<=0?a:blend(s[i-1],s[i],(d-s[i-1].d)/(s[i].d-s[i-1].d))
  }
  function timberSpan(a,b){
    const n=Math.max(2,Math.ceil((b.d-a.d)/5.9))
    const drop=Math.min((b.d-a.d)*.096,3.25)
    for(const side of [-1,1]){
      const u=side*a.w*.78
      for(let j=0;j<n;j++){
        const p=follow(a,b,j/n),q=follow(a,b,(j+1)/n),m=follow(a,b,(j+.5)/n)
        beam(at(p,u,-.73-drop),at(q,u,-.73-drop),.38,timber,WOOD,0)
        beam(at(p,u,-.59),at(m,u,-.76-drop),.29,timber,WOOD,0)
        beam(at(q,u,-.59),at(m,u,-.76-drop),.29,timber,WOOD,0)
      }
      for(const [p,r] of [[a,b],[b,a]]){
        const h=Math.min(p.drop-.65,7.5)
        if(h>1.65)beam(at(p,u,-h),at(follow(p,r,.29),u,-.81),.49,timber,WOOD,0)
      }
    }
  }
  function cableSpan(a,b,last){
    const len=b.d-a.d
    const along=t=>follow(a,b,t)
    const top=p=>Math.min(15,Math.max(6.8,5+p.drop*.096))
    const tower=p=>{
      for(const side of [-1,1]){
        const u=side*(p.w-.09)
        beam(at(p,u,-1.23),at(p,u,top(p)+.52),.53,pylon,WOOD,0)
        for(const h of [.5,3.5,top(p)-.87,top(p)+.28])
          beam(at(p,u,h),at(p,u,h+.24),.635,metal,IRON,1)
        beam(at(p,u,top(p)-2.6),at(p,u*.39,top(p)-.27),.39,timber,WOOD,0)
        space.obstacle(at(p,u),at(p,u),.31,top(p)+.52)
      }
      beam(at(p,-p.w-.48,top(p)-.3),at(p,p.w+.48,top(p)-.3),.48,timber,WOOD,0)
      stats.pylons++
    }
    tower(a)
    if(last)tower(b)
    for(const side of [-1,1]){
      const u=side*(a.w-.09),n=Math.max(5,Math.ceil(len/4.3))
      const knot=t=>at(along(t),u,lerp(top(a),top(b),t)-4*t*(1-t)*(Math.min(top(a),top(b))-1.64))
      for(let j=0;j<n;j++){
        const t=j/n,r=(j+1)/n
        beam(knot(t),knot(r),.179,metal,IRON,0)
        if(j)beam(knot(t),at(along(t),u,-.73),.058,0x98754d,WOOD,1)
      }
    }
  }
  for(let i=0;i<s.length;){
    if(!s[i].bridge){i++;continue}
    let j=i+1
    while(j<s.length&&s[j].bridge)j++
    const group=s.slice(i,j),high=Math.max(...group.map(p=>p.drop))
    const suspend=cable&&high>35
    const spacing=suspend?72:stone?(high>30?38:15):log?37:18
    const next=[]
    // 穿越另一條道路時將支承移至路權外，保留橋下通行。
    const clear=p=>!space.occupied(at(p),id,5,1,p.drop+6)
    for(const p of group)if(clear(p)&&(!next.length||p.d-next.at(-1).d>=spacing))next.push(p)
    const last=group.findLast(clear)
    if(last&&last!==next.at(-1)){
      if(next.length>1&&last.d-next.at(-1).d<spacing*.5&&last.d-next.at(-2).d<spacing*1.24)next.pop()
      next.push(last)
    }
    for(const p of next)pier(p)
    if(id==='L051'&&next[0]?.d-s[i].d>6)timberSpan(s[i],next[0])
    for(let k=1;k<next.length;k++){
      const a=next[k-1],b=next[k]
      const len=b.d-a.d
      stats.maxSpan=Math.max(stats.maxSpan,len)
      if(stone)arch(a,b)
      else{
        timberSpan(a,b)
        if(suspend)cableSpan(a,b,k===next.length-1)
      }
    }
    stats.spans.push({route:id,start:+s[i].d.toFixed(2),end:+s[j-1].d.toFixed(2),piers:next.map(p=>+p.d.toFixed(2)),high:+high.toFixed(2)})
    i=j
  }
}
