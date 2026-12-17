// AI 協作。M10.9 正式塔內碰撞之前，按 skyline.mjs 地層角段保留三門和軸心通道。
export function shellBlocked(x,z,r){
  if(x*x+z*z>110**2)return false
  const d=Math.hypot(x,z)
  if(d+r<22.8)return false
  const a=Math.atan2(x,z)
  const half=Math.asin(r/d)
  const sector=Math.PI/8
  if(d-r<32.1){
    return Math.abs(a-Math.round(a/(2*sector))*2*sector)+half>.22
  }
  if(d+r<60.5)return false
  const k=Math.floor(a/sector)
  const offset=Math.abs(a-(k+.5)*sector)
  const major=k%2===0
  // 16 支塔肋及大肋末端的 8 個接水槽。
  if(d-r<(major?98.5:87.5)&&offset<.079+half)return true
  if(major&&d-r<109.1&&d+r>94.8&&offset<.047+half)return true
  const gate=Math.round(a/(4*sector))
  const angle=Math.abs(a-gate*4*sector)
  if(d-r<=70.2)return gate===0||angle+half>.066
  return d-r<91.7&&gate!==0&&angle<.16+half&&angle+half>.066
}
