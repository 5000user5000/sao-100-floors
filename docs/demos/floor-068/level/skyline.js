// What can be seen but not reached: both cliffs, the rest of the town, the ribs of the closed sky · MIT · AI-assisted · @5000user5000
import { seeded, mix, tone, sin, cos, PI, TAU, hypot } from './shapes.js';

const max = Math.max;
const along = line => x => { let i = 1; while (i < line.length - 1 && line[i][0] < x) i++; const [ax, az] = line[i - 1], [bx, bz] = line[i]; return mix(az, bz, Math.min(1, max(0, (x - ax) / (bx - ax)))); };
const southRim = [[-210, -44], [-120, -34], [-70, -28], [-24, -26.6], [24, -26.6], [70, -28], [120, -34], [236, -42]];
const northRim = [[-210, -84], [-110, -88], [-32, -90], [32, -90], [110, -88], [230, -84]];
const southShore = along(southRim), northShore = along(northRim);
// How high the ground lies under houses nobody can enter.
export const eastBank = x => x < 58 ? -1.3 : -1.3 + (x - 58) * 0.23;
export const westBank = x => x > -74 ? -9 : -9 + (-x - 74) * 0.33;
const southBank = (x, z) => 5 + max(0, z - 78) * 0.385;
const northBank = (x, z) => -1.4 + max(0, Math.abs(x) - 82) * 0.17 + max(0, -z - 200) * 0.3 + (x < 0 ? max(0, -x - 44) * 0.12 : 0);

export function skyline(b) {
  b.in('far', cliffs);
  b.in('far', town);
}

function cliffs(b) {
  const c = 0xb4b6c2;
  b.cliff([[236, -42], [120, -34], [70, -28], [24, -26.6], [5.5, -26.6]], -66, x => x > 24 ? eastBank(x) : 0, 'cliff', { c, out: 5, seed: 3 });
  b.cliff([[-5.5, -26.6], [-24, -26.6], [-70, -28], [-120, -34], [-210, -44]], -66, x => x < -36 ? westBank(x) : 0, 'cliff', { c, out: 5, seed: 8 });
  b.cliff([[5.5, -26.6], [-5.5, -26.6]], -66, -1, 'cliff', { c, out: 3, seed: 5 });
  b.cliff(northRim, -66, x => Math.abs(x) < 34 ? 0 : northBank(x, -90), 'cliff', { c, out: 6, seed: 12 });
}

// Stacked houses on deep foundations. Far away they only need their edges, their roofs and a few lights.
function town(b) {
  const rnd = seeded(4242);
  const place = (x, z, y, face, near) => {
    const w = 6 + rnd() * 5, d = 6 + rnd() * 5, h = 7 + rnd() * 9;
    b.part('shell', { at: [x, y, z], w, d, h, rise: 3.5 + rnd() * 4.5, down: near ? 14 : 26, yaw: face + (rnd() - 0.5) * 0.3, seed: Math.floor(rnd() * 1e6), lit: b.litTown ?? 0.12, m: rnd() < 0.5 ? 'plaster' : 'brick', c: [0xb7b1ae, 0x9c9aa2, 0xa89f96, 0xc0b8ae][Math.floor(rnd() * 4)] });
    if (rnd() < 0.05) b.part('shell', { at: [x + 3, y, z - 3], w: 4, d: 4, h: h + 12, rise: 10, down: 20, yaw: face, seed: Math.floor(rnd() * 1e6), lit: 0.3, m: 'brick', c: 0xaeb0ba });
  };
  const ground = (x0, z0, x1, z1, high, shore) => b.part('land', { r: [x0, z0, x1, z1], high, shore, m: 'brick', c: 0x74737c, ash: 0.55 });
  ground(-210, 68, 236, 210, southBank);
  ground(35, -30, 236, 68, eastBank, southShore); ground(-210, -30, -35, 68, westBank, southShore);
  // The north bank is one piece; the cathedral stands on it.
  b.part('land', { r: [-210, -260, 230, -90], high: northBank, m: 'brick', c: 0x74737c, ash: 0.55, shore: null });
  for (const [x0, x1] of [[-210, -32], [32, 230]]) b.part('land', { r: [x0, -90, x1, -90], high: northBank, m: 'brick', c: 0x74737c, ash: 0.55, shore: northShore, step: 8 });
  // South bank, rising away from the chasm on both sides and behind the hamlet.
  for (let ring = 0; ring < 9; ring++) {
    const z = 84 + ring * 12;
    for (let x = -190; x <= 210; x += 10.5) place(x + rnd() * 4, z + rnd() * 4, southBank(x, z) - 0.6 + rnd() * 2, PI);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) for (let z = -22; z < 82; z += 10.5) {
    const x = s * ((s > 0 ? 108 : 80) + i * 12.5);
    if (z < (s > 0 ? southShore(x) : southShore(x)) + 6) continue;
    place(x + rnd() * 4, z + rnd() * 3, (s > 0 ? eastBank(x) : westBank(x)) - 0.4 + rnd() * 2, -s * PI / 2);
  }
  // North bank, on terraces beside the cathedral. Up here the windows are lit.
  b.litTown = 0.34;
  for (const s of [-1, 1]) for (let i = 0; i < 11; i++) for (let z = -100; z > -240; z -= 11) {
    const x = s * ((s > 0 ? 88 : 44) + i * 13);
    if (s < 0 && i === 0 && z > -106) continue;
    place(x + rnd() * 4, z + rnd() * 4, northBank(x, z) - 0.4 + rnd() * 2, 0);
  }
  for (let x = -80; x <= 84; x += 11) for (let i = 0; i < 4; i++) place(x + rnd() * 4, -212 - i * 13, northBank(x, -212 - i * 13) - 0.4 + rnd() * 1.5, 0);
  b.litTown = undefined;
}
