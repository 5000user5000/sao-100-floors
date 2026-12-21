// AI 協作，原版已由層主審閱。原始晨市道路留給晨市，其餘使用地形實測路肩。
import {at,blend} from './align.mjs'
import {SLAB,BOARD,DUST,WALL,WOOD,IRON,ROCK} from './masonry.mjs'
const stoneRoutes=new Set([1,2,3,7,14,17,18,29,33,34,35,36,37,47,50])
const stoneBridges=new Set([2,3,14,18,33,34,35,36,47])
const hanging=new Set([7,8,29,48,49,51])
export function family(line){
  const id=Number(line.id.slice(1))
  return {stone:stoneBridges.has(id),city:stoneRoutes.has(id),cable:hanging.has(id),home:id===36,log:id===4,forest:id===8}
}
export function deck(ctx,line,geom,space,stats,rnd){
  const {id,sections:s}=line
  const {face,beam}=geom
  const {stone,city,home,log,forest,cable}=family(line)
  const wall=home?0xb9a384:0x948777,rail=home?0x608078:forest?0x78513a:log?0x60412d:0x76523c
  const iron=0x4b4c44,cap=home?0xe3b36b:0xb38756
  function paving(a,b,c,type){
    face(at(a,-a.w),at(a,a.w),at(b,b.w),at(b,-b.w),c,type,0,-a.w,a.d,2*a.w,b.d-a.d)
  }
  function guard(a,b,cross=false){
    // 兩端取樣，橋面兩側的實際欄杆與角色、鏡頭共用同一條線。
    const lift=(p,y)=>[p[0],p[1]+y,p[2]]
    space.obstacle(lift(a,-.19),lift(b,-.19),.135,home?1.51:1.39)
    if(stone){
      face(a,b,lift(b,.46),lift(a,.46),wall,WALL,1)
      beam(lift(a,.43),lift(b,.43),.24,home?0xe1c9a0:0xb1a28a,ROCK,1,.11)
    }else{
      beam(lift(a,.24),lift(b,.24),.095,rail,WOOD,1,.145)
    }
    beam(lift(a,1.034),lift(b,1.034),cable?.095:.158,rail,WOOD,0,.122)
    beam(lift(a,.686),lift(b,.686),.05,stone?rail:0xa48259,stone?WOOD:IRON,1)
    if(home||log||cross){
      const mid=a.map((q,i)=>(q+b[i])/2)
      for(const p of [a,b])beam(lift(p,.465),lift(mid,1),.067,rail,WOOD,1)
    }
  }
  function post(p){
    const lift=y=>[p[0],p[1]+y,p[2]]
    const thick=stone?.225:.179
    beam(lift(-.19),lift(1.17),thick,rail,WOOD,0)
    beam(lift(.89),lift(.964),thick+.038,iron,IRON,2)
    beam(lift(.02),lift(.188),thick+.04,iron,IRON,2)
    beam(lift(1.115),lift(1.194),thick+.058,cap,IRON,1)
    if(home)beam(lift(1.2),lift(1.32),.125,rail,IRON,2)
  }
  const running=[false,false]
  let endRail=false
  for(let i=0;i<s.length-1;i++){
    const a=s[i],b=s[i+1],len=b.d-a.d,high=a.bridge||b.bridge
    const type=high?(stone?SLAB:BOARD):city?SLAB:DUST
    const color=type===BOARD?(forest?0xb4865f:log?0x9c7858:0xad825d):type===SLAB?(home?0xdac4a5:0xb6a58e):0xb59a70
    stats.metres+=len
    if(a.join){
      // 此段改由路口鋪地提供網格與路肩，保留其他路段既有亂數順序和里程。
      if(type===DUST)for(let k=0;k<2;k++)if(rnd()<.36)rnd()
      continue
    }
    if(!high&&['L014','L045','L049'].includes(id)&&Math.abs(b.y-a.y)>.175*len&&len>.85){
      a.steps=Math.ceil(Math.abs(b.y-a.y)/.144)
      stats.steps+=a.steps
      for(let j=0;j<=a.steps;j++){
        const u=blend(a,b,Math.max(0,j-.5)/a.steps),v=blend(a,b,Math.min(a.steps,j+.5)/a.steps)
        const y=a.y+(b.y-a.y)*j/a.steps
        u.y=v.y=y
        paving(u,v,j%2?0xb3a38e:0xad9e86,SLAB)
        if(j<a.steps){
          const h=(b.y-a.y)/a.steps
          face(at(v,-v.w),at(v,v.w),at(v,v.w,h),at(v,-v.w,h),0x716552,WALL)
        }
      }
    }else paving(a,b,color,type)
    if(high){
      stats.bridge+=len
      face(at(a,a.w,-.53),at(a,-a.w,-.53),at(b,-b.w,-.53),at(b,b.w,-.53),stone?0x766b58:0x5b4132,stone?WALL:WOOD)
    }
    for(const side of [-1,1]){
      const j=side===1?1:0
      const u=side*a.w,v=side*b.w
      const p=at(a,u),q=at(b,v)
      const drop=p=>side===1?p.right:p.left
      const foot=p=>Math.max(.28,drop(p)+.4)
      const f=at(a,u,high?-.53:-foot(a)),g=at(b,v,high?-.53:-foot(b))
      face(p,q,g,f,high&&!stone?0x61412e:wall,high&&!stone?WOOD:WALL,0,a.d,0,len,high?.53:Math.max(foot(a),foot(b)),.62)
      if(high){
        beam(at(a,u,-.28),at(b,v,-.28),.24,stone?0xab9678:rail,stone?WALL:WOOD,1,.46,space.support)
        if(!stone)beam(at(a,u*.78,-.6),at(b,v*.78,-.6),.29,0x66452e,WOOD,1,.465,space.support)
      }else{
        // 由帶狀填方漸降至路旁，最外緣埋入實際地表。自然路肩寬隨種子變化。
        function edge(p){
          const d=(city?.54:.74)+Math.max(0,drop(p))*.67+.14*Math.sin(p.d*.47)
          const v=at(p,side*(p.w+d))
          v[1]=Math.min(p.y-.04,ctx.height(v[0],v[2])-.086)
          return v
        }
        const v0=edge(a),v1=edge(b)
        space.shoulder(p,q,v1);space.shoulder(p,v1,v0)
        face(p,q,v1,v0,city?0x89765d:0x908259,ROCK,0,a.d,0,len,.82,.73)
        if(type===DUST&&rnd()<.36){
          const k=blend(a,b,rnd()),l=at(k,side*(k.w-.2),-.013),r=at(k,side*(k.w-.31),.036,.18)
          beam(l,r,.108,0x948775,ROCK,2,.125)
        }
      }
      const left=at(a,u-side*.15),right=at(b,v-side*.15)
      const protect=high||Math.max(drop(a),drop(b))>.8
      // 只在兩臂真正相接時留通口。瀑口有小角度併橋，用共用端點收束。
      let open=space.occupied(left,id,.52)||space.occupied(right,id,.52)
      if(id==='L050'&&a.x>2108&&a.x<2131)
        open=side===1&&a.x>2119&&a.x<2125
      if(id==='L051'&&a.d<88)
        open=side===1?a.d<73:a.d<70

      if(protect&&!open){
        guard(left,right)
        if(!running[j])post(left)
        post(right)
        if(i===s.length-2)endRail=true
      }
      running[j]=protect&&!open
      if(id==='L050'&&side===1&&a.x>2117&&a.x<2119){
        // 南支的內緣在鋪面交會處與北支內緣收口。
        const turn=at(b,v-side*.15,.001,.63)
        guard(right,turn)
        post(turn)
      }
      if((high||city)&&!open&&Math.min(a.w,b.w)>2.58){
        beam(at(a,u-side*.15,.029),at(b,v-side*.15,.029),.29,high&&!stone?rail:0xc7b597,high&&!stone?WOOD:SLAB,1,.094)
      }
    }
    // 舊運材橋鋪兩道可更換的硬木拖槽，接頭以鑄鐵帶鎖住。
    if(high&&log){
      for(const u of [-1.41,1.41]){
        beam(at(a,u,.002),at(b,u,.002),.245,0x755131,WOOD,1,.034)
        if(i%3===0)beam(at(a,u-.148,.021),at(a,u+.148,.021),.074,iron,IRON,2,.018)
      }
    }
    // 住宅橋小型銅罩燈與結索，無額外動態光源。
    if(high&&home&&i%7===0){
      for(const sign of [-1,1]){
        const u=sign*(a.w-.15)
        beam(at(a,u,1.1),at(a,u,1.99),.12,rail,IRON,1)
        beam(at(a,u,1.89),at(a,u,2),.38,rail,IRON,1)
        beam(at(a,u,1.99),at(a,u,2.43),.27,0xffd88b,ROCK,1)
        for(const x of [-.134,.134])for(const z of [-.134,.134]){
          beam(at(a,u+x,2,z),at(a,u+x,2.44,z),.038,rail,IRON,2)
          beam(at(a,u+x,2.44,z),at(a,u,2.66),.042,cap,IRON,2)
        }
        beam(at(a,u,2.42),at(a,u,2.5),.435,rail,IRON,1)
        beam(at(a,u,2.49),at(a,u,2.67),.126,cap,IRON,1)
        space.obstacle(at(a,u,1.1),at(a,u,1.1),.175,1.59)
      }
    }
    if(high&&!stone){
      beam(at(a,-a.w-.32,-.81),at(a,a.w+.32,-.81),.22,rail,WOOD,1,.29,space.support)
    }
    if(high&&(i===0||!s[i-1].bridge||i===s.length-2||!s[i+2]?.bridge)){
      for(const p of [a,b])face(at(p,-p.w),at(p,p.w),at(p,p.w,-.54),at(p,-p.w,-.54),wall,WALL)
    }
  }
  if(endRail&&['L048','L050'].includes(id)){
    const p=s.at(-1)
    guard(at(p,-p.w+.15),at(p),true);guard(at(p),at(p,p.w-.15),true);post(at(p))
  }
}
