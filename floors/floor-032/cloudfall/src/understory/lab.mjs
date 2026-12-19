// AI 協作，尚原版已由層主審閱。與地表共用木牌、山紋、雙面字樣及里程格式。
import * as T from 'three'
import {workshop as signWorkshop} from '../signs/workshop.mjs'

// 與 signs/route 同樣沿實際水平折線量距。地底新增動線無道路檔，取自 caves。
function measure(points) {
  let D=0
  const spans=[]
  for(let i=1;i<points.length;i++){
    const [x,,z]=points[i-1],[X,,Z]=points[i],len=Math.hypot(X-x,Z-z)
    if(!len)continue
    spans.push({x,z,dx:(X-x)/len,dz:(Z-z)/len,d:D})
    D+=len
  }
  function at(d) {
    const {x,z,dx,dz,d:start}=spans.findLast(p=>p.d<=d)
    return {x:x+dx*(d-start),z:z+dz*(d-start),dx,dz}
  }
  return {D,at}
}

export function labMarkers(ctx,scene,space){
  const caves=ctx.features.get('caves'),zone=ctx.features.get('signs').zone
  const [X,,Z]=ctx.nodes.get('lab')
  const names=Object.fromEntries(ctx.atlas.nodes.map(n=>[n.id.slice(6),n.name]))
  for(const place of caves.chart().places)names[place.id]=place.name
  const camp=zone(X,Z,'cave'),borders=[],guides=[],bypass=[]
  const routes=[
    ['L042','ledge','lab','岩棚便道',-1],
    ['L043','lab','quay','沉階湖',1],
    ['dike','bed','lab','鹽堤',1],
    ['drip','mist','lab','回風長窟',-1],
    ['L027','quay','ledge','湖岸路',1]
  ]
  for(const [id,start,end,route,preferred] of routes){
    const {D,at}=measure(caves.waypoints(id))
    const area=d=>{const p=at(d);return zone(p.x,p.z,'cave')}
    const fromCamp=start==='lab'
    function place(kind,d,before=null,after=null){
      const border=kind==='border'
      // 鹽堤另一側與 L027 相交。牌身放西側，里程仍在營內東側。
      const side=id==='dike'&&border?-1:preferred
      const {x:a,z:b,dx,dz}=at(d)
      const width=ctx.roads.find(r=>r.id===id)?.width??7
      const offset=(width*.5+(border?.94:1.23))*side
      const x0=a-dz*offset,z0=b+dx*offset
      let shift=0
      // 放射路線的柱腳落在圓周。南緣斜切路沿用地表標準，
      // 以中心線精確里程為準，在該斷面的路肩立碑，不能順弧偏移。
      if(border&&id!=='L027'){
        let low=-1,high=1
        for(let i=0;i<22;i++){
          const t=(low+high)*.5
          if(zone(x0+t*dx,z0+t*dz,'cave')===before)low=t
          else high=t
        }
        shift=(low+high)*.5
      }
      const x=x0+dx*shift,z=z0+dz*shift,y=caves.sample(x,z).y
      const q={id,kind,x,y,z,dx,dz,side,d,D,route,color:0x327567,deck:false,
        radius:border?.93:1.19,top:border?2.46:3.25,layer:'cave',
        center:[a,caves.sample(a,b).y,b],offset,shift}
      if(border){
        Object.assign(q,{before,after})
        if(id==='L027')bypass.push(q)
        else borders.push(q)
      }else{
        Object.assign(q,{previous:names[start],next:names[end],forward:Math.round(D-d),reverse:Math.round(d)})
        guides.push(q)
      }
      // 牌腳、主柱、板面各自取實際方向與高度，僅在 cave 層碰撞。
      const angle=Math.atan2(dx,-dz)
      space({x,y:y-.31,z},.584,.584,.70,angle)
      space({x,y:y+.35,z},.288,.288,q.top-.35,angle)
      space({x,y:y+1.38,z},border?1.685:2.235,.334,border?.60:.95,angle)
      if(!border)space({x,y:y+1.28,z},1.08,.28,.33,angle)
    }
    let before=area(0)
    for(let k=1;k<=Math.ceil(D);k++){
      const after=area(Math.min(k,D))
      if(before===after)continue
      let lo=k-1,hi=Math.min(k,D)
      for(let n=0;n<22;n++){
        const mid=(lo+hi)*.5
        if(area(mid)===before)lo=mid
        else hi=mid
      }
      place('border',(lo+hi)*.5,before,after)
      before=after
    }
    if(id!=='L027')place('guide',fromCamp?14:D-14)
  }
  const group=new T.Group()
  group.name=camp+' · 界碑與里程'
  scene.add(group)
  let signs
  function update(frame,active){
    const dist=(frame.focus.x-X)**2+(frame.focus.z-Z)**2
    group.visible=active&&dist<180**2
    if(!group.visible){
      if(signs&&(!active||dist>225**2)){signs.dispose();signs=null}
      return
    }
    if(!signs){
      signs=signWorkshop({scene:group,rng:ctx.rng},[...borders,...guides,...bypass])
      // 以同一木紋圖集反射提字，無新增光源，也不影響地表的共用材質。
      group.traverse(m=>{
        if(!m.material?.map)return
        m.material.onBeforeCompile=shader=>{
          shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
            #include <emissivemap_fragment>
            totalEmissiveRadiance+=diffuseColor.rgb*vec3(.52,.49,.43);
          `)
        }
      })
    }
    signs.update(frame)
  }
  return {borders,guides,bypass,update,dispose:()=>{signs?.dispose();group.removeFromParent()}}
}
