// AI 協作。沿用 #407 角色骨架和原衣料，離索前完整還原本幀關節。
// 兩條等長步態每 72 cm 輪流換腳，手、腳的相位都與踏木實際位置對齊。
import {Vector3,Quaternion} from 'three'
const vec=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const quat=()=>new Quaternion()
const cache=new WeakMap()
const cap=n=>Math.min(1,Math.max(0,n))
const smooth=n=>{const v=cap(n);return v*v*(3-2*v)}
const wp=o=>o.getWorldPosition(vec())
function attach(actor){
 const nodes={}
 actor.rig.group.traverse(o=>{if(o.isBone)nodes[o.name]=o})
 const bones=['Spine','Chest','Head','HandL','HandR','ThighL','ThighR','FootL','FootR','CalfL','CalfR','ArmL','ArmR','ForearmL','ForearmR'].map(k=>[nodes[k],quat()])
 const data={nodes,bones,saved:false}
 cache.set(actor,data)
 return data
}
export function releasePose(actor){
 const data=cache.get(actor)
 if(!data?.saved)return
 for(const [bone,q] of data.bones)bone.quaternion.copy(q)
 data.saved=false
}
function rotate(joint,q){
 const parent=joint.parent.getWorldQuaternion(quat())
 joint.quaternion.premultiply(parent.clone().invert().multiply(q).multiply(parent))
}
function solve(root,mid,end,goal,pole,restore){
 const a=wp(root),b=wp(mid),c=wp(end)
 const u=a.distanceTo(b),v=b.distanceTo(c),axis=goal.clone().sub(a)
 const d=Math.max(Math.abs(u-v)+.003,Math.min(u+v-.0008,axis.length()))
 axis.normalize()
 pole.addScaledVector(axis,-axis.dot(pole)).normalize()
 const h=(u*u+d*d-v*v)/(2*d)
 const bend=axis.clone().multiplyScalar(h).addScaledVector(pole,Math.sqrt(Math.max(0,u*u-h*h)))
 const orientation=restore&&end.getWorldQuaternion(quat())
 rotate(root,quat().setFromUnitVectors(b.sub(a).normalize(),bend.clone().normalize()))
 rotate(mid,quat().setFromUnitVectors(wp(end).sub(wp(mid)).normalize(),axis.multiplyScalar(d).sub(bend).normalize()))
 if(restore)end.quaternion.copy(mid.getWorldQuaternion(quat()).invert().multiply(orientation))
}
function gait(s,i){
 const first=.18+.36*i
 const left=first+Math.floor((s-first)/.72)*.72
 const t=smooth((s-left-.163)/.394)
 return {u:left+.72*t,lift:Math.sin(t*Math.PI)}
}
export function poseOnLine(actor,time,p,trip){
 releasePose(actor)
 const {line,s,angle,grip}=trip,group=actor.rig.group
 const turn=1-smooth((line.angle(s,2.75)+.35)/.39)
 const yaw=line.yaw+turn*Math.PI
 actor.pose(time,p,()=>p.y)
 group.rotation.y=Math.PI-yaw
 if(trip.progress<trip.d)return
 const power=smooth(Math.min(s,line.length-s)/.94)
 if(power<=0)return
 const data=cache.get(actor)||attach(actor)
 const b=data.nodes
 for(const [bone,q] of data.bones)q.copy(bone.quaternion)
 data.saved=true
 const side=vec(-line.uz,0,line.ux).multiplyScalar(turn>.5?-1:1)
 const forward=vec(Math.sin(yaw),0,-Math.cos(yaw))
 const axis=vec(-Math.cos(yaw),0,-Math.sin(yaw))
 const step=Math.cos((s-.18)*Math.PI/.36)
 // 腿前伸後仍需給膝蓋留空間。上身前傾，慢行也保持相同的支撐腳。
 group.position.y-=power*(.094+.14*grip+.019*step)
 group.position.addScaledVector(forward,-.118*grip)
 rotate(b.Spine,quat().setFromAxisAngle(axis,power*(.15+.33*grip)))
 rotate(b.Head,quat().setFromAxisAngle(axis,-power*(.08+.24*grip)))
 for(let i=0;i<=1;i++){
   const lr=i?'R':'L',sign=i?1:-1
   const foot=b['Foot'+lr],leg=gait(s,i)
   const heel=vec(...line.at(leg.u)).addScaledVector(side,sign*(.127+.049*grip))
   heel.addScaledVector(forward,-.106-.166*leg.lift*grip)
   heel.y+=.115+leg.lift*(.139-.05*grip)
   const knee=forward.clone().addScaledVector(side,sign*(.31+grip*.66))
   solve(b['Thigh'+lr],b['Calf'+lr],foot,wp(foot).lerp(heel,power),knee,true)
   const hand=b['Hand'+lr],arm=gait(s+(turn>.5?-1:1)*1.23,1-i)
   const reach=vec(...line.at(arm.u)).addScaledVector(side,.343*sign)
   reach.y+=.046
   reach.addScaledVector(forward,-.048-.08*arm.lift)
   const goal=wp(hand).lerp(reach,.25+.75*grip)
   const elbow=vec(0,-1,0).addScaledVector(side,sign*.47).addScaledVector(forward,-.41)
   solve(b['Arm'+lr],b['Forearm'+lr],hand,wp(hand).lerp(goal,power),elbow,false)
 }
 group.updateMatrixWorld(true)
}
