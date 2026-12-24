// AI 協作，原版已由層主審閱。M10.4 明道。地下及塔內的行走面由後續模組負責。
import {align} from './roads/align.mjs'
import {space} from './roads/space.mjs'
import {yard} from './roads/masonry.mjs'
import {deck} from './roads/deck.mjs'
import {bridge} from './roads/bridge.mjs'
import {junctions} from './roads/junctions.mjs'

export function install(ctx){
  const lines=align(ctx),index=space(ctx,lines),geom=yard(ctx),rnd=ctx.rng(320404)
  const info={routes:lines.length,market:0,metres:0,bridge:0,piers:0,pylons:0,arches:0,maxPier:0,maxSpan:0,steps:0,spans:[],feet:[]}
  const joins=junctions(ctx,lines,index,geom)
  for(const line of lines){
    if(line.inherited){info.market+=line.D;continue}
    deck(ctx,line,geom,index,info,rnd)
    bridge(ctx,line,geom,index,info)
  }
  geom.mount()
  const {spans,feet,...metrics}=info
  function arrival(key){
    const id={pool:'L048',lip:'L050'}[key]
    if(!id)return null
    const p=lines.find(l=>l.id===id).sections.at(-2)
    return [p.x,p.y,p.z,'surface',id==='L048'?0:Math.PI]
  }
  return {nearest:index.nearest,arrival,floor:index.floor,blocked:index.blocked,
    update:geom.update,dispose:geom.dispose,spans,feet,
    stats:()=>({joins,...metrics,...index.counts,...geom.metrics()})}
}
