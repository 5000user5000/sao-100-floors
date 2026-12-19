// AI 協助。限定本次包內的 Three 187 陽光投影，保留原套件檔案。
import * as T from 'three'
export function daylight(ctx){
  // PCF 的影子原本在方形投影邊界突然消失。近攝時淡出外圈。
  const chunk=T.ShaderChunk.shadowmap_pars_fragment
  const pattern='return mix( 1.0, shadow, shadowIntensity );'
  if(!chunk.includes(pattern))throw Error('陰影程式版本不符')
  T.ShaderChunk.shadowmap_pars_fragment=chunk.replace(pattern,`
    vec3 valleyEdge = abs( shadowCoord.xyz * 2. - 1. );
    float valleyFade = 1. - smoothstep( .54, .985, max( max( valleyEdge.x, valleyEdge.y ), valleyEdge.z ) );
    return mix( 1.0, shadow, valleyFade * shadowIntensity );`)
  const {scene,renderer}=ctx
  if(ctx.stage<2)return
  // 將冷暖天光同時投射到霧面及金屬。靜態一次預濾，不逐幀建立環境。
  if(!renderer.extensions.has('EXT_color_buffer_float')&&!renderer.extensions.has('EXT_color_buffer_half_float'))return
  const sky=new T.Scene(),g=new T.SphereGeometry(4,32,20)
  const a=g.getAttribute('position'),rgb=new T.BufferAttribute(new Float32Array(3*a.count),3)
  const ground=new T.Color(0x847659),blue=new T.Color(0x729fc5),horizon=new T.Color(0xdde3df),c=new T.Color()
  for(let i=0;i<a.count;i++){
    const up=a.getY(i)*.25
    c.copy(up<0?ground:blue).lerp(horizon,Math.pow(1-Math.abs(up),5))
    rgb.setXYZ(i,c.r,c.g,c.b)
  }
  g.setAttribute('color',rgb)
  const m=new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide,toneMapped:false})
  sky.add(new T.Mesh(g,m))
  const pm=new T.PMREMGenerator(renderer)
  const target=pm.fromScene(sky,0,.1,8,{size:128})
  scene.environment=target.texture
  scene.environmentIntensity=.36
  scene.userData.valleyEnvironment=target
  g.dispose();m.dispose();pm.dispose()
}
