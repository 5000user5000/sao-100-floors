// AI 協作，未人工審閱。只供 M11 離線空間與辨識測試。
import { habitatsBySpecies } from '../habitats.mjs'
import { form } from './form.mjs'
import {
  rabbit,
  sheep,
  hunter,
  lizard,
  crab,
  mammal,
  amphibian,
} from './land.mjs'
import { winged, bugs } from './air.mjs'
import { fish, shell, snake } from './water.mjs'
const families = {
  小獸骨架: mammal,
  四足獵獸骨架: mammal,
  四足草食骨架: mammal,
  重獸骨架: mammal,
  守護者骨架: mammal,
  蜥形骨架: amphibian,
  蟹形骨架: crab,
  魚形骨架: fish,
  軟體骨架: shell,
  蛇形骨架: snake,
  鳥翼骨架: winged,
  蝠翼骨架: winged,
  蜘蛛骨架: bugs,
  蛾蝶骨架: bugs,
  六足骨架: bugs,
}
const special = {
  '035': rabbit,
  '008': sheep,
  '040': hunter,
  '061': hunter,
  '001': lizard,
  '022': lizard,
  '049': crab,
}
export function model(s) {
  const f = form()
  const draw = special[s.id] ?? families[s.rig]
  if (!draw) throw Error('缺少代理 ' + s.id)
  const h = habitatsBySpecies.get(s.id)[0]
  return f.finish(s, draw(f, s.id, s), h.height)
}
