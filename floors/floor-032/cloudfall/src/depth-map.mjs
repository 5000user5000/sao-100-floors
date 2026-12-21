// AI 協作。輿圖採真實洞區三角面取樣。點位和路線來自完成安裝後的世界，與角色層獨立。
const underground=new Set(['dock','bed','hall','lake','ledge','slope','lab'])
const gates=new Set(['shaft','creek','north','water'])
const tower=new Set(['hub','foyer','tower'])
export function plane(ctx,id){
  if(ctx.stage>=8&&underground.has(id))return 'cave'
  if(ctx.stage>=9&&tower.has(id))return 'tower'
  return 'surface'
}
export function onSheet(ctx,id){
  if(ctx.stage<8)return true
  const depth=ctx.mapLayer==='cave'
  if(ctx.stage>=9&&(ctx.mapLayer==='tower'||tower.has(id)))return ctx.mapLayer==='tower'&&tower.has(id)
  if(gates.has(id))return true
  return depth===underground.has(id)
}
export function localPoints(ctx){
  const layer=ctx.mapLayer
  let top=ctx.atlas.nodes.slice(0,44)
  return layer==='cave'?top.filter(n=>onSheet(ctx,n.id.slice(6))):top
}
function cavernCanvas(caves){
  const canvas=document.createElement('canvas')
  const stride=6,span=3684
  canvas.width=canvas.height=span*2/stride
  const c=canvas.getContext('2d'),img=c.createImageData(canvas.width,canvas.height),p=img.data
  const n=canvas.width
  // x、z 為格心。洞區外不著色，不能用地表投影推定洞室。
  for(let j=0;j<n;j++){
    const z=(j+.5)*stride-span
    let west=null
    for(let i=0;i<n;i++){
      const x=(i+.5)*stride-span
      if(x*x+z*z>3450**2)continue
      const q=caves.sample?.(x,z)
      if(!q){west=null;continue}
      const k=(j*n+i)*4,h=q.y,w=Number.isFinite(q.water)
      const light=west?Math.max(.64,Math.min(1.45,1+(west.y-h)*.088)):1
      const tint=w?[41,122,150]:Number.isFinite(q.ceiling)?[69,104,105]:[131,132,99]
      const hue=Math.max(0,Math.min(1,(h+175)/180))
      const contour=Math.abs(h/20-Math.round(h/20))<.035&&west&&Math.abs(h-west.y)>.5?.82:1
      for(let k0=0;k0<3;k0++)p[k+k0]=tint[k0]*light*contour+hue*(k0===0?55:30)
      p[k+3]=255
      west=q
    }
  }
  c.putImageData(img,0,0)
  return canvas
}
export function depthChart(ctx,c,pt,factor){
  const caves=ctx.features.get('caves')
  if(!caves)return
  if(!ctx.underChart)ctx.underChart=cavernCanvas(caves)
  const sheet=caves.chart?.()||{},lines=sheet.lines||[],places=sheet.places||[]
  c.save()
  c.fillStyle='#0b202a'
  c.beginPath();c.arc(...pt(0,0),3450*factor,0,Math.PI*2);c.fill()
  c.drawImage(ctx.underChart,...pt(-3684,-3684),7368*factor,7368*factor)
  c.lineJoin=c.lineCap='round'
  for(const line of lines){
    c.beginPath()
    for(const [x,,z] of line.points)c.lineTo(...pt(x,z))
    const stream=line.kind==='stream'
    c.strokeStyle=stream?'#65cced':line.kind==='exit'?'#ffdd91':'#89cebb'
    c.lineWidth=stream?Math.max(3,5*factor):Math.max(2.5,2.8*factor)
    c.setLineDash(stream?[5,6]:line.kind==='exit'?[11,5]:[3,6])
    c.stroke()
  }
  c.setLineDash([])
  c.font='500 24px "PingFang TC",sans-serif';c.textAlign='center'
  const rects=[]
  for(const p of places){
    const [x,,z]=p.xyz,[u,v]=pt(x,z)
    if(u<-60||u>1300||v<-60||v>1300)continue
    const exit=p.kind==='exit',r=exit?11:6
    c.save();c.translate(u,v)
    c.fillStyle=exit?'#ffdd91':'#9bdec4'
    c.strokeStyle='#10272b';c.lineWidth=3
    c.beginPath()
    if(exit){c.moveTo(-r,r*.7);c.lineTo(0,-r);c.lineTo(r,r*.7);c.closePath()}
    else c.arc(0,0,r,0,Math.PI*2)
    c.fill();c.stroke();c.restore()
    if(factor<.48||!exit&&factor<.85)continue
    if(ctx.atlas.nodes.slice(0,44).some(n=>{
      const [a,,b]=n.xyz
      return Math.abs(a-x)*factor<162&&Math.abs(b-z)*factor<77
    }))continue
    const w=c.measureText(p.name).width/2
    if(u-w<4||u+w>1236||v<38||v>1198||rects.some(o=>Math.abs(o[0]-u)<o[2]+w+12&&Math.abs(o[1]-v)<33))continue
    c.lineWidth=6;c.strokeStyle='#0b2029'
    c.strokeText(p.name,u,v+34)
    c.fillStyle=exit?'#ffdd91':'#c1e0d6';c.fillText(p.name,u,v+34)
    rects.push([u,v,w])
  }
  c.restore()
}
