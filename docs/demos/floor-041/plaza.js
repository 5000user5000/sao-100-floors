// Shop assets retain their model coordinates for the gallery. Move both
// frontages out along X only. The gate, mosaic, ferry and bridge stay fixed.
const setback = 7
export const cafeX = x => x - setback
export const marketX = x => x + setback
export const plazaHalfWidth = 7 + setback
export const groveX = 11
export const onQuay = (x, z) =>
  x > cafeX(-23.6) && z > -8.8 && z < 9.32 &&
  (x > -29.6 || z > -1.5) &&
  (x < 27.24 || (x < marketX(27.24) && z < 4.85))
