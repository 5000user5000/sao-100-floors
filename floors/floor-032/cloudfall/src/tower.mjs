// 第 032 層 • 雲堰。AI 協作，原版已由層主審閱。獨立於戰鬥和跨層存檔。
import * as T from 'three'
import {stone} from './tower/stone.mjs'
import {survey} from './tower/profile.mjs'
import {cameraIndex} from './tower/camera.mjs'
import {contact} from './tower/contact.mjs'
import {buildFlights} from './tower/flights.mjs'
import {basin} from './tower/basin.mjs'
import {guide} from './tower/guide.mjs'
import {crown} from './tower/crown.mjs'

export function install(ctx){
  const root=new T.Group()
  root.name='雲堰 · 引水渠、檢修梯及集水庭'
  const k=stone(root,ctx.rng(320914))
  basin(k)
  buildFlights(k)
  crown(k)
  const texts=guide(k)
  const {tiles,triangles,update,dispose}=k.bake()
  const plaques=texts(root)
  const camera=cameraIndex(root,ctx.features.get('skyline')?.root)
  ctx.scene.add(root)
  const created=tiles.size
  return {
    ...contact(camera),...survey(ctx),update,
    ...(ctx.test?{root,feet:k.feet}:{}),
    stats:()=>({loaded:[...tiles.keys()],created,disposed:created-tiles.size,triangles:triangles+plaques.triangles,
      cameraTriangles:camera.count,routes:264,steps:14*128,clearHeight:24,courtDiameter:52,exitOpen:false}),
    dispose(){ctx.scene.remove(root);camera.dispose();plaques.dispose();dispose()}
  }
}
