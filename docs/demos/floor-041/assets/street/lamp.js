import { navy, honey } from '../materials/palette.js'

export function streetLamp({cyl,ball,obj,cone}) {
  function lamp(x, y, z) {
    cyl(x, y + 0.12, z, 0.2, 0.24, navy)
    cyl(x, y + 1.6, z, 0.073, 3.1, navy)
    for (const h of [0.5, 0.64, 2.84, 3.03, 3.68]) cyl(x, y + h, z, 0.133, 0.072, honey)
    cyl(x, y + 3.35, z, 0.206, 0.56, 0xffde91)
    for (const s of [-1, 1]) for (const t of [-1, 1]) cyl(x + s * 0.151, y + 3.35, z + t * 0.151, 0.019, 0.61, navy)
    cyl(x, y + 3.025, z, 0.27, 0.08, navy)
    obj(cone, navy, x, y + 3.82, z, 0.376, 0.424, 0.376)
    ball(honey, x, y + 4.06, z, 0.077, 0.1, 0.077)
  }
  return lamp
}
