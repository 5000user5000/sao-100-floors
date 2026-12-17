// AI 協作，尚原版已由層主審閱。刻字、山紋及風化木紋於本機繪製，全部招牌共用一張圖。
import * as T from 'three'
export function marks(rand){
  const page=document.createElement('canvas')
  page.width=page.height=2048
  const g=page.getContext('2d')
  const white=[.004,.994,.004,.994]
  g.fillStyle='white'
  g.fillRect(0,0,2048,2048)
  const chips=[]
  // 多片木料，各自有逆紋及偏心木節。
  for(let k=0;k<6;k++){
    g.save();g.translate(16+k*336,4)
    const hue=['#704325','#59321d','#6b4533','#673923','#523526','#5f351e'][k]
    g.fillStyle=hue;g.fillRect(0,0,328,108)
    const x0=rand()*229+40,y0=rand()*86+15
    g.beginPath();g.rect(0,0,328,108);g.clip()
    for(let y=-12;y<=120;y+=.65){
      g.lineWidth=.4+rand()*1.2
      g.strokeStyle=rand()<.5?'rgba(251,176,106,.18)':'rgba(30,13,5,.25)'
      g.beginPath()
      for(let x=0;x<=328;x+=2){
        const d=Math.hypot((x-x0)*.29,(y-y0)*.66)
        const v=y+Math.sin(.04*x+y*.011)*1.6+Math.cos(x*.007+y*.04)*2+(y-y0)*Math.exp(-d*d*.004)*.97+rand()*.7
        g.lineTo(x,v)
      }
      g.stroke()
    }
    g.restore()
    chips.push([(20+k*336)/2048,1-107/2048,(340+k*336)/2048,1-9/2048])
  }
  // 灰階石紋與縱向木理供石座、柱腳、弧牆與長椅著色。
  const texture=[]
  for(let i=0;i<2;i++){
    const left=8+i*288,top=1720
    const field=g.createImageData(256,256)
    for(let y=0;y<256;y++)for(let x=0;x<256;x++){
      const u=x+Math.sin(y*.053+x*.023)*1.6+Math.cos(y*.151)
      const grain=i?Math.sin(u*.76)*19+Math.cos(u*1.48)*14+Math.sin(u*.1)*23:
        14*Math.cos(y*.084+Math.sin(x*.06))+15*Math.sin(y*.032+x*.061+Math.cos(y*.1))
      const v=210+grain+rand()*46
      field.data.set([v,v,v,255],4*(x+256*y))
    }
    g.putImageData(field,left,top)
    texture.push([(left+3)/2048,1-(top+253)/2048,(left+253)/2048,1-(top+3)/2048])
  }
  const labels=new Map()
  function label(key){
    if(labels.has(key))return labels.get(key)
    // 每個地名只畫一次，米數逐字組版。四邊留木紋出血供 mip 貼圖縮小。
    const i=labels.size
    if(i>=96)throw Error('山徑牌面圖集已滿')
    const x=(i%6)*340+4,y=Math.floor(i/6)*94+140
    g.save()
    g.translate(x,y)
    g.clearRect(0,0,334,92)
    g.textAlign='center';g.textBaseline='middle'
    g.font='bold 65px "Songti TC","PingFang TC","Noto Serif CJK TC",serif'
    g.lineJoin='round'
    const w=Math.ceil(Math.min(312,g.measureText(key).width))
    g.strokeStyle='#241209';g.lineWidth=5
    g.strokeText(key,167,48,312)
    g.fillStyle='#bf8857';g.fillText(key,167,48,312)
    g.fillStyle='#ffefc6';g.fillText(key,167,45,312)
    g.restore()
    const item={aspect:(w+12)/74,uv:[(x+161-w/2)/2048,1-(y+83)/2048,(x+173+w/2)/2048,1-(y+9)/2048]}
    labels.set(key,item)
    return item
  }
  const tex=new T.CanvasTexture(page)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  return {tex,white,chips,texture,label,used:()=>labels.size}
}
