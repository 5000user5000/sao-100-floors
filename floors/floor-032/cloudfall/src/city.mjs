// AI 協作，原版已由層主審閱。M10.5 主城六峰。
import {planCity} from './city/plan.mjs'
import {buildQuarter} from './city/quarter.mjs'
export function install(ctx){
  const {buildings,lanes}=planCity(ctx)
  return buildQuarter(ctx,buildings,lanes,true)
}
