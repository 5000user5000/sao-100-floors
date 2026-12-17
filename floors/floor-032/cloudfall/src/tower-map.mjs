// AI 協作。塔心的塔基與集水庭共用 XZ。俯視只取實際走道一圈，左邊標出整段上升的高度。
// 選取地標只換圖，不能把角色移到其他層。投影座標與地表圖分開。
import {courtRadius} from './tower/contact.mjs'

const r=4.55,cx=660,cz=641,span=77.5
const trace=(c,x,z,d)=>{c.beginPath();c.arc(x,z,d,0,2*Math.PI)}
const plot=([x,y,z])=>[cx+r*x,cz+r*z]
const turn=y=>Math.max(0,Math.min(3,Math.floor(y/span)))
export function towerMap(ctx,c,chosen){
  const tower=ctx.features.get('tower'),p=ctx.player,ink=ctx.ink
  const active=ctx.layer==='tower',intro=ctx.towerCurrent&&active
  const k=turn(intro?p.y:ctx.mapPoint(chosen)[1])
  const floor=k*span,roof=(k+1)*span
  const high=ink.known('tower')&&k===3, foyer=ink.known('foyer')&&k===3, low=ink.known('hub')&&!k
  const show=ink.full||active||ink.known('hub')||ink.known('foyer')||ink.known('tower')
  const gum='#ffe6ae',sea='#92dfd4',inkBlue='#0f2934',mist='#b4cdd2',white='#f1f5e8'
  const label=(s,x,y,size=33,col=white,align='center')=>{
    c.font='500 '+size+'px "PingFang TC",sans-serif'
    c.textAlign=align;c.lineWidth=10;c.strokeStyle=inkBlue;c.strokeText(s,x,y)
    c.fillStyle=col;c.fillText(s,x,y)
  }
  c.save();c.fillStyle=inkBlue;c.fillRect(0,0,1240,1240);c.lineJoin=c.lineCap='round'
  c.canvas.pickPoints=[]
  if(!show){label('走進迷宮塔，記下第一步',620,650);c.restore();return}
  const disc=(x,y,r,color)=>{trace(c,x,y,r);c.fillStyle=color;c.fill()}
  const line=(pts,width,color,dash=[])=>{
    c.beginPath();for(const pt of pts)c.lineTo(...pt)
    c.strokeStyle=color;c.lineWidth=width;c.setLineDash(dash);c.stroke();c.setLineDash([])
  }
  label('第 '+['一','二','三','四'][k]+' 圈　'+floor+' – '+roof+' m',cx,216,40,gum)
  const mark=(h)=>1005-h*741/310
  line([[71,mark(310)],[71,mark(0)]],8,'#466269')
  line([[71,mark(roof)],[71,mark(floor)]],12,gum)
  for(let i=0;i<=4;i++){
    const y=mark(i*span),bright=i===k||i===k+1
    disc(71,y,11,bright?gum:'#739098');label(i*span+'',95,y+10,30,bright?gum:mist,'left')
  }
  if(active){
    const y=mark(p.y)
    line([[17,y-9],[39,y],[17,y+9]],9,sea)
  }
  disc(cx,cz,69*r,'#1a3d48')
  for(let i=0;i<48;i++){
    const a=i*Math.PI/24,polar=d=>[cx+d*Math.sin(a),cz-d*Math.cos(a)]
    line([polar(292),polar(i%4?304:317)],i%4?2:5,'#96b6bda6')
  }
  const route=(pts,w,col,dash=[])=>{
    line(pts.map(plot),w+7,'#10232a');line(pts.map(plot),w,col,dash)
  }
  const edge=i=>tower.waypoints('L'+String(i).padStart(3,'0'))
  if(low){
    for(const i of [5,16,25,52,183])route(edge(i),22,'#e0b77b')
    for(const q of tower.chart().lines)if(q.id!=='lock')route(q.points,10,'#d4e1ce',[11,8])
  }
  if(foyer||high)for(const i of [181,312])route(edge(i),22,'#e0b77b')
  if(high){
    route(edge(182),22,'#e0b77b')
    disc(cx,cz,courtRadius*r,'#337075')
    trace(c,cx,cz,courtRadius*r);c.lineWidth=5;c.strokeStyle=sea;c.stroke()
    route(tower.chart().lines.find(t=>t.id==='lock').points,11,'#dd9e95',[9,7])
  }else if(foyer){
    // 只畫南橋到庭界的一段，庭內留白。
    route([edge(182)[0],[0,roof,courtRadius]],22,'#e0b77b')
    const y=cz+courtRadius*r
    line([[cx-15,y+13],[cx,y-4],[cx+15,y+13]],8,gum)
  }
  for(const [start,color] of [[53,gum],[184,sea]]){
    const pts=Array.from({length:32},(_,i)=>edge(start+k*32+i)).flat()
    route(pts,18,color)
    for(const i of [5,13,21,29]){
      const q=edge(start+k*32+i),[x,z]=plot(q[0]),[u,v]=plot(q.at(-1))
      c.save();c.translate((u+x)*.5,(v+z)*.5);c.rotate(Math.atan2(v-z,u-x))
      line([[-8,-9],[5,0],[-8,9]],7,inkBlue);c.restore()
    }
  }
  const place=(id,name,dx,dy)=>{
    if(!ink.known(id))return
    const [x,y]=plot(ctx.mapPoint(id))
    if(id===chosen){
      trace(c,x,y,25);c.strokeStyle=gum;c.lineWidth=4;c.stroke()
    }
    disc(x,y,15,inkBlue);disc(x,y,10,gum)
    label(name,x+dx,y+dy,36)
    c.canvas.pickPoints.push([id,x,y])
  }
  if(low){
    place('east','東門',22,-33);place('water','水門',0,-33);place('north','北門',96,43)
    place('hub','塔基',0,-40)
    label('濾池',-80+cx,cz+154,28,mist)
  }else if(high){
    place('tower','集水庭',0,-37)
    label('封閘',cx,cz-159,28,'#ffc7b6')
  }else if(foyer){
    label('沿橋入庭',cx,cz+9,36,gum)
  }else label('沿箭頭上行',cx,cz+9,33,mist)
  if(foyer)place('foyer','前庭',0,97)
  if(active&&turn(p.y)===k){
    c.save();c.translate(...plot([p.x,p.y,p.z]));c.rotate(p.yaw)
    c.beginPath();c.moveTo(0,-29);c.lineTo(-19,18);c.lineTo(0,11);c.lineTo(19,18);c.closePath()
    c.fillStyle='#8affdc';c.fill();c.strokeStyle='#143242';c.lineWidth=5;c.stroke();c.restore()
  }
  for(const [x,name,color] of [[347,'寬水渠',gum],[708,'檢修梯',sea]]){
    line([[x,1054],[x+72,1054]],14,color);label(name,x+97,1066,34,color,'left')
  }
  label(active?'所在高度　'+Math.round(p.y)+' m':'每圈上升 77.5 m',cx,1172,35,mist)
  c.restore()
}
export function towerPick(dom,e){
  const b=dom.getBoundingClientRect(),px=(e.clientX-b.left)*1240/b.width,py=(e.clientY-b.top)*1240/b.height
  return dom.pickPoints?.find(([,x,y])=>Math.hypot(px-x,py-y)<84)?.[0]
}
