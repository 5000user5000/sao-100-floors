// AI 協作。自由鏡頭與晨市共用鍵位；只讓角色更新腳底與存檔。
import * as T from 'three'
import {createMarketInput} from '../../../../docs/demos/floor-032/controls.js'
const clamp=T.MathUtils.clamp, PI=Math.PI
export function flight(ctx,ui){
  ctx.viewLayer='surface'
  const {camera,canvas,cam,player}=ctx
  const freePrevious=new T.Vector3()
  const free=createMarketInput(()=>null),game=()=>ctx.features.get('play')
  let ridgePitch=-.8
  let boom=cam.distance,drag=null,first=false,moveSpeed=28,survey=false
  const keys=()=>ctx.mode==='walk'?game().keys:free
  function stop(){
    drag=null
    free.clear();free.up=false
    game()?.keys.clear()
  }
  function fly(){
    stop()
    if(ctx.mode==='walk')game()?.save()
    ctx.mode='fly'
    game()?.setVisible(false)
    ctx.force=true
  }
  function shot(from,to,record=ctx.test,layer='surface'){
    if([...from,...to].some(v=>!Number.isFinite(v)))throw Error('鏡頭座標無效')
    fly()
    ctx.viewLayer=layer
    survey=record&&ctx.test
    camera.position.fromArray(from)
    freePrevious.copy(camera.position)
    const [dx,dy,dz]=to.map((n,i)=>n-from[i])
    cam.yaw=Math.atan2(dx,-dz)
    cam.pitch=Math.atan2(-dy,Math.hypot(dx,dz))
    orient()
    return true
  }
  function overview(){ctx.viewpoint=null;const k=Math.max(1,1.18/camera.aspect);return shot([0,4600*k,5700*k],[0,-10,1010/k],false)}
  function visit(id){
    ctx.viewpoint=id;const p=ctx.mapPoint(id)
    if(!p)return false
    const [x,y,z]=p
    for(const [name,layer] of [['tower','tower'],['caves','cave']]){
      const v=ctx.features.get(name)?.view?.(id)
      if(v?.eye&&v.aim)return shot(v.eye,v.aim,false,layer)
    }
    const hall=ctx.publicHalls.get(id)?.b
    if(hall)return shot([x+hall.dx*7,y+2.85,z+hall.dz*7],[hall.x,hall.y+2.3,hall.z],false)
    const d=id==='tower'?500:205
    const ey=Math.max(y,ctx.height(x+d,z+d)||0,ctx.height(x,z))
    return shot([x+d,ey+Math.min(260,d*.68),z+d],[x,y,z],false)
  }
  function orient(){
    camera.rotation.set(-cam.pitch,-cam.yaw,0,'YXZ')
    const near=ctx.mode==='fly'&&ctx.viewLayer==='surface'?clamp((camera.position.y-(ctx.height(camera.position.x,camera.position.z)||0))*.001,.12,5):.075
    if(Math.abs(near-camera.near)>.01||ctx.force){
      camera.near=near
      camera.fov=ctx.mode==='walk'?(first?72:60):51
      camera.updateProjectionMatrix()
    }
    camera.updateMatrixWorld()
  }
  function walk(){
    stop();ctx.mode='walk'
    ctx.viewLayer=ctx.layer
    game().reset();cam.yaw=player.yaw
    cam.pitch=.205;boom=cam.distance;ctx.force=true
    game().setVisible(!first)
  }
  function jumpTo(x,y,z,layer='surface',yaw=0){
    if(!game())return false
    if(!game().teleport(x,y,z,layer,yaw))return false
    walk();return true
  }
  function warp(key){
    const route=ctx.features.get('finish')?.paths.get(key)
    if(route){
      const [a,b=a]=route.points
      return jumpTo(...a,'surface',Math.atan2(b[0]-a[0],a[2]-b[2]))
    }
    const hall=ctx.publicHalls.get(key)?.b
    if(hall)return jumpTo(...hall.porch,'surface',hall.yaw)
    const p=ctx.nodes.get(key)
    if(!p)return false
    if(!game())return visit(key)
    const below=['dock','bed','hall','slope','lake','ledge','lab','shaft']
    for(const module of [...ctx.features.values()].reverse()){
      const target=module.arrival?.(key)
      if(target&&jumpTo(...target))return true
    }
    const [x,y,z]=p
    return jumpTo(x,y,key==='gate'?z-1.85:z,ctx.stage>=8&&below.includes(key)?'cave':'surface',key==='view'?.92:0)
  }
  function resume(){
    if(!game())return overview()
    game().resume();walk()
  }
  function toggle(){
    if(ctx.mode==='fly'){
      if(game())walk()
      else overview()
    }else{
      if(ctx.layer!=='surface'){
        const {position}=camera
        const aim=camera.getWorldDirection(new T.Vector3()).add(position)
        shot(position.toArray(),aim.toArray(),false,ctx.layer)
        return
      }
      const x=player.x-Math.sin(cam.yaw)*40,z=player.z+Math.cos(cam.yaw)*40
      shot([x,Math.max(player.y,ctx.height(x,z)||0)+24,z],[player.x,player.y,player.z],false)
    }
  }
  function suspend(){
    stop()
    if(ctx.mode==='walk')game()?.save()
  }
  ctx.stop=stop;ctx.toggle=toggle
  addEventListener('blur',suspend)
  addEventListener('pagehide',suspend)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()})
  addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||e.isComposing)return
    if(ctx.frozen){
      if(!e.repeat&&['Escape','KeyM','KeyF'].includes(e.code)){e.preventDefault();ui.close()}
      return
    }
    const pressed=keys().press(e)
    if(!pressed&&(!['KeyC','Digit0'].includes(e.code)||e.repeat||e.defaultPrevented))return
    const action=pressed?.action
    if(action==='jump'&&ctx.mode==='walk')game().jump()
    if(action==='map')ui.showMap()
    if(action==='menu')ui.help()
    if(action==='hud')ui.hide()
    if(action==='view')toggle()
    if(action==='go-gate'){if(game()){warp('gate');ctx.notice('回到轉移門')}else visit('gate')}
    if(action==='interact'){
      if(ctx.mode==='fly')free.up=true
      else for(const f of ctx.features.values())if(f.interact?.())break
    }
    if(e.code==='Digit0')overview()
    if(e.code==='KeyC'&&ctx.mode==='walk'){first=!first;ctx.force=true}
  })
  addEventListener('keyup',e=>{
    free.release(e)
    if(e.code==='KeyE')free.up=false
    if(game()?.keys.release(e)&&ctx.mode==='walk')game().save()
  })
  canvas.oncontextmenu=e=>e.preventDefault()
  canvas.addEventListener('pointerdown',e=>{
    if(ctx.frozen)return
    canvas.focus();canvas.setPointerCapture(e.pointerId)
    ctx.viewpoint=null;drag=[e.pointerId,e.clientX,e.clientY]
  })
  canvas.addEventListener('pointermove',e=>{
    if(!drag||drag[0]!==e.pointerId)return
    cam.yaw+=(e.clientX-drag[1])*.0036
    cam.pitch=clamp(cam.pitch+(e.clientY-drag[2])*.0036,-1.38,1.55)
    ctx.viewpoint=null;drag=[e.pointerId,e.clientX,e.clientY]
  })
  canvas.addEventListener('lostpointercapture',()=>drag=null)
  canvas.addEventListener('wheel',e=>{
    e.preventDefault()
    if(ctx.frozen)return
    if(ctx.mode==='walk'){cam.distance=clamp(cam.distance+e.deltaY*.004,1.55,8);return}
    survey=false
    const h=ctx.viewLayer==='surface'?ctx.height(camera.position.x,camera.position.z)??0:camera.position.y
    const delta=clamp(e.deltaY*(e.deltaMode?16:1),-120,120)
    camera.translateZ(delta*.0019*Math.max(12,camera.position.y-(h||0)))
  },{passive:false})
  function update(dt,t){
    const held=keys().held
    cam.yaw+=(held('lookRight')-held('lookLeft'))*dt*2
    const flyMode=ctx.mode==='fly'
    if(held('lookDown')||held('lookUp'))cam.pitch=clamp(cam.pitch+(held('lookDown')-held('lookUp'))*dt,flyMode?-1.52:-.8,flyMode?1.569:1.21)
    const dx=Math.sin(cam.yaw),dz=Math.cos(cam.yaw)
    if(flyMode){
      const p=camera.position
      const forward=held('forward')-held('backward'),right=held('right')-held('left')
      moveSpeed=(ctx.viewLayer==='surface'?clamp((p.y-(ctx.height(p.x,p.z)||0))*.65,9,490):9)*(held('sprint')?4:1)
      if(forward||right||free.up||held("walk")){ctx.viewpoint=null;survey=false}
      const d=moveSpeed*dt/Math.max(1,Math.hypot(forward,right))
      p.x+=d*(forward*dx+right*dz)
      p.z+=d*(-forward*dz+right*dx)
      p.y+=d*((free.up?1:0)-held('walk'))
      if(!ctx.force){
        p.x=clamp(p.x,-9300,9300);p.z=clamp(p.z,-9300,9300)
        p.y=clamp(p.y,-330,15500)
      }
      // 角色與相機分離。保護空中勘查視錐的近裁切角。測試入口可明確擺放洞內紀錄相機。
      if(!survey&&ctx.viewLayer==='surface'&&Math.hypot(p.x,p.z)<ctx.worldEdge+1){
        const water=ctx.features.get('water')?.sample?.(p.x,p.z)
        let floor=water?.level??-330
        for(const a of [-.25,0,.25])for(const b of [-.25,0,.25]){
          const y=ctx.height(p.x+a,p.z+b)
          if(Number.isFinite(y))floor=Math.max(floor,y)
        }
        p.y=Math.max(p.y,floor+1.45)
      }
      if(!survey&&ctx.viewLayer!=='surface'&&!p.equals(freePrevious)){
        // 勘查不改角色高度。沿鏡頭路徑細分檢查，防止滾輪直接跳過薄牆。
        const dx=p.x-freePrevious.x,dy=p.y-freePrevious.y,dz=p.z-freePrevious.z
        const n=Math.ceil(Math.hypot(dx,dy,dz)/.12)
        for(let i=1;i<=n;i++){
          const u=i/n,x=freePrevious.x+dx*u,y=freePrevious.y+dy*u,z=freePrevious.z+dz*u
          if(!game().cameraClear(x,y,z,.16,ctx.viewLayer,y-1.5)){
            p.copy(freePrevious);break
          }
        }
      }
      freePrevious.copy(p)
      orient()
      return
    }
    const g=game()
    cam.pitch=clamp(cam.pitch,-.8,1.21)
    player.yaw=cam.yaw
    g.move(dt,t)
    const h=player.y+g.jumpHeight()+(first?1.62:1.26)
    const manual=cam.pitch
    if(!first&&ctx.features.get('finish')?.active){
      // 反向折坡會把相機擠進背後的坡。先沿視線量測岩壁，從較高視角延續跟拍。
      let angle=manual
      for(let r=.32;r<=Math.min(cam.distance,2.5);r+=.15){
        for(const lateral of [-.21,0,.21]){
          const x=player.x-dx*r+lateral*dz,z=player.z+dz*r+lateral*dx
          angle=Math.max(angle,Math.atan2(ctx.height(x,z)+.36-h,r))
        }
      }
      ridgePitch=Math.min(1.21,Math.max(angle,ridgePitch-dt*1.65))
      cam.pitch=ridgePitch
    }else ridgePitch=-.8
    let slope=Math.tan(cam.pitch)
    function clearance(a,limit){
      const x=Math.sin(a),z=Math.cos(a),n=Math.ceil(limit/.095)
      for(let i=1;i<=n;i++){
        const r=i*limit/n
        if(!g.cameraClear(player.x-x*r,h+slope*r,player.z+z*r,.15))return (i-1)*limit/n
      }
      return limit
    }
    let available=first?0:clearance(cam.yaw,cam.distance)
    // 收索後第一個急轉彎，固定柱可能仍在角色正後方。保留碰撞，抬起鏡頭越過柱頂。
    const ridge=ctx.features.get('finish')
    if(!first&&available<1.12&&(ridge?.active||ridge?.near())){
      while(available<1.12&&cam.pitch<1.32){
        cam.pitch=Math.min(1.32,cam.pitch+.085)
        slope=Math.tan(cam.pitch)
        available=clearance(cam.yaw,cam.distance)
      }
    }
    for(const a of [.055,.13,.26,.42]){
      const pad=a*cam.distance*1.85
      if(available<pad+.15)break
      for(const side of [-1,1])available=Math.min(available,clearance(cam.yaw+side*a,available-pad)+pad)
    }
    boom=ctx.force||available<boom?available:boom+(available-boom)*(1-Math.exp(-dt*9))
    g.setVisible(boom>.75)
    camera.position.set(player.x-dx*boom,h+boom*slope,player.z+dz*boom)
    orient()
    cam.pitch=manual
  }
  return {shot,overview,warp,jumpTo,visit,update,resume}
}
