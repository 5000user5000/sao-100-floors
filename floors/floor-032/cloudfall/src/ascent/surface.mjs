// M10.10 固定攀索，AI 協助，原版已由層主審閱。
// 共用小幅貼圖，橫向為截面周長，縱向為纖維方向。背面也能讀到布標。
import * as T from 'three'
export const WOOD=0,HEMP=1,BRASS=2,LINEN=3
export function surface(random){
  const w=512,h=256,pixels=new Uint8Array(w*h*4),metal=new Uint8Array(w*h*4)
  const tau=Math.PI*2
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=(x%128)/128,v=y/h,i=(x+y*w)*4
    const d=random()-.5
    let r=1,g=1,b=1,k=1,rough=.86,glint=0
    if(x<128){
      const q=u+.013*Math.sin(tau*(v+u))+.007*Math.cos(tau*(2*v+u))
      const grain=Math.sin(11*tau*q)+.73*Math.sin(27*tau*q)+.36*Math.sin(51*tau*q)
      k=.82+.047*grain+.13*d-.16*Math.max(0,Math.cos(tau*(19*q+.05*Math.sin(tau*v))))**7
      b=.96;rough=.77+.12*grain
    }else if(x<256){
      const lay=tau*(5*u+6*v)
      k=.85+.095*Math.sin(lay)-.24*Math.max(0,Math.cos(lay))**4+.056*Math.sin(6*lay)+d*.08
    }else if(x<384){
      k=.90+.08*Math.sin(tau*(u*2+v))+.11*d
      rough=.45+d*.24;glint=.53
    }else{
      const chevron=.71-.41*Math.abs((u*4)%2-1)
      const edge=Math.abs(v-.5)>.408
      const mark=v>chevron-.17&&v<chevron
      r=mark?1:.88;g=mark?.88:edge?.59:.36;b=mark?.61:edge?.24:.15
      k=.9+.12*d+.04*Math.sin(57*tau*u)*Math.cos(53*tau*v)
    }
    k=Math.min(1,k)
    pixels[i]=255*r*k;pixels[i+1]=255*g*k;pixels[i+2]=255*b*k;pixels[i+3]=255
    metal[i]=255;metal[i+1]=Math.min(255,255*rough);metal[i+2]=255*glint;metal[i+3]=255
  }
  function texture(bytes){
    const map=new T.DataTexture(bytes,w,h)
    map.wrapT=T.RepeatWrapping
    map.generateMipmaps=true;map.minFilter=T.LinearMipMapLinearFilter;map.magFilter=T.LinearFilter
    map.anisotropy=4
    map.needsUpdate=true
    return map
  }
  const map=texture(pixels),orm=texture(metal)
  map.colorSpace=T.SRGBColorSpace
  const material=new T.MeshStandardMaterial({map,vertexColors:true,metalness:1,roughnessMap:orm,metalnessMap:orm})
  return {material,dispose(){map.dispose();orm.dispose();material.dispose()}}
}
