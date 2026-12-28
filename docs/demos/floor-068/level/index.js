// The whole of Dolvarren, assembled once · MIT · AI-assisted · @5000user5000
import { createPlan } from './plan.js';
import { south } from './south.js';
import { east } from './east.js';
import { west } from './west.js';
import { under } from './under.js';
import { hall } from './hall.js';
import { nave } from './nave.js';
import { works } from './works.js';
import { north } from './north.js';
import { skyline } from './skyline.js';
import { heavens, dial } from './heavens.js';
import { gear } from './gear.js';
import { lairs } from './lairs.js';

// Where the lamp they call the moon hangs, and how large it is.
export const moon = { at: [0, 70, -150], r: 13 };

export function draw(quarters = [south, east, west, under, north, hall, nave, works, skyline, heavens, gear, lairs]) {
  const plan = createPlan();
  for (const quarter of quarters) quarter(plan);
  return Object.assign(plan.out, { moon: moon.at, bounds: [[-78, -52.5, -192], [106.5, 57, 72]] });
}
export const city = draw();
export { dial };
