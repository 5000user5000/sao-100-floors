import { navy, honey } from '../materials/palette.js'
import { turned } from '../profiles.js'

// Cast foot, flared drip edge and spun cap. The pier lamps share the head.
const foot = turned([[.212,0],[.212,.067],[.189,.085],[.176,.1],[.153,.38],
  [.135,.45],[.117,.49],[.1,.56],[.081,.64],[.072,.67]],16)
const basin = turned([[.075,2.85],[.11,2.94],[.16,2.98],[.255,3.005],
  [.27,3.024],[.27,3.053],[.24,3.067],[0,3.067]],20)
const roof = turned([[0,3.61],[.36,3.61],[.378,3.627],[.361,3.65],
  [.288,3.677],[.213,3.73],[.137,3.817],[.079,3.925],[.068,3.985]],28)
const finial = turned([[.072,3.95],[.085,3.98],[.051,4.011],[.064,4.049],
  [.061,4.083],[.04,4.117],[0,4.16]],16)
const glass = turned([[.167,3.05],[.2,3.15],[.221,3.48],[.212,3.622]],24)

export function streetLamp({cyl,obj}) {
  function lamp(x, y, z, onPile = false) {
    if(obj.detail) return obj.detail.post(x,y,z)
    const cast = (g,c) => obj(g,c,x,y,z,1,1,1)
    if (!onPile) cast(foot,navy)
    const start = onPile ? 1.03 : .63
    cyl(x,y+(start+2.92)/2,z,.073,2.92-start,navy)
    for (const h of onPile ? [1.12,1.26] : [.48,.64]) cyl(x,y+h,z,.13,.043,honey)
    cyl(x,y+2.852,z,.108,.052,honey)
    cast(basin,navy)
    cast(glass,0xffde91)
    for (const s of [-1,1]) for (const t of [-1,1])
      cyl(x+s*.157,y+3.34,z+t*.157,.018,.58,navy)
    cyl(x,y+3.069,z,.242,.024,honey)
    cyl(x,y+3.605,z,.342,.021,honey)
    cast(roof,navy)
    cast(finial,honey)
  }
  return lamp
}
