// Who is waiting where, what they are waiting beside, and what they have in their pockets · MIT · AI-assisted · @5000user5000
import { tone, seeded, sin, cos, PI, TAU } from './shapes.js';
import { yardAt } from './west.js';
import { ashAt, white } from './east.js';
import { broken } from './gear.js';
import { ossuary } from './under.js';
import { t } from '../words.js';

// A body looks along its own -z. This is the turn that makes it look at something.
const facing = ([x, , z], [u, v]) => Math.atan2(x - u, z - v);
const EAST = -PI / 2, WEST = PI / 2, SOUTH = PI, NORTH = 0;

export function lairs(b) {
  b.in('south', plaza); b.in('old', west); b.in('under', below); b.in('registry', books); b.in('names', bones);
  b.in('east', court); b.in('roofs', roofs); b.in('tower', tower); b.in('north', far); b.in('hall', feast); b.in('north', heights); b.in('works', clock);
  fires(b);
}
// Somebody who has been there so long that you walk round them.
const still = (b, name, pose, at, yaw, o = {}) => { b.body(name, pose, at, yaw, o); if (!o.soft) b.drum(at[0], at[1], at[2], o.r ?? 0.3, at[1] + (o.up ?? 1), { low: true }); };

// ── The south bank ──────────────────────────────────────────────────────────
function plaza(b) {
  // Four at the foot of the stairs. Walk past, and then there are three.
  for (const [name, pose, x, z, yaw] of [['smith', 'kneel', 3.6, 13.4, 0.1], ['ranger', 'fold', -6.7, 9.9, -0.12], ['merchant', 'clasp', 5.7, 9.3, 0.2], ['ranger', 'kneel', -5.4, 15.8, -0.1]]) still(b, name, pose, [x, 0, z], yaw);
  b.foe('kneeler', [-3.4, 0, 12.3], 0.05, { style: 'kneel', near: 4.8, id: 'first' });
  // The rest have taken the empty places in the rows.
  b.foe('kneeler', [3.3, 0, -8.7], 0.02, { style: 'kneel', near: 4.4 });
  b.foe('kneeler', [-14.4, 0, -0.5], -0.08, { style: 'kneel' });
  b.foe('kneeler', [11.3, 0, -0.5], 0.06, { style: 'kneel', near: 4.6 });
  b.foe('kneeler', [-15.1, 0, -16.3], -0.05, { style: 'kneel' });
  // The one who answered the bell of Rest. He is behind the newel of the great stair the next time you come down.
  b.foe('kneeler', [7.3, 0, 17.8], facing([7.3, 0, 17.8], [3, 16]), { style: 'lurk', near: 6.4, to: [5, 0, 16.6], needs: 'f068_bell_rest', blow: 'rake' });
  b.find('plaza_cage', [-22.9, 0.02, -24.6], { item: 'oil' });
  b.find('plaza_stall', [22.6, 0.02, -23.4], { plates: 4 });
}

// ── The lanes, the yard ─────────────────────────────────────────────────────
function west(b) {
  // Breaking up the little shrine. You hear him from the plaza.
  b.foe('quarryman', [-39, 0, 2.7], facing([-39, 0, 2.7], [-40.5, 3.4]), { work: ['raise', 'chop', 2.3], near: 8 });
  // Where the street turns.
  b.foe('reaper', [-42.2, -3, 20], facing([-42.2, 0, 20], [-39.4, 20.8]), { style: 'lurk', near: 2.9, to: [-40.4, -3, 20.6] });
  // Over the lamp under the rooms that cross the street.
  b.foe('hanged', [-49.95, -3, 22.2], EAST, { style: 'hang', roof: 0.6 });
  b.foe('quarryman', [-56.4, -3, 21.6], WEST, { work: ['raise', 'chop', 2.7], near: 8 });
  b.find('lanes_end', [-59.2, -2.98, 20.4], { item: 'thread' });
  // They came down to the well to ask it for water, and it answered.
  for (const [name, pose, x, z] of [['merchant', 'kneel', -57.7, 4.2], ['smith', 'clasp', -56.8, 7.2], ['ranger', 'fold', -56.4, 1.6], ['smith', 'weep', -53.4, 8.3]]) still(b, name, pose, [x, -6, z], facing([x, 0, z], [-54, 4.5]));
  b.foe('kneeler', [-52.9, -6, 0.7], facing([-52.9, 0, 0.7], [-54, 4.5]), { style: 'kneel', near: 5.4 });
  b.foe('reaper', [-61.6, -6, 0.4], EAST, { near: 9, pose: 'lean' });
  b.find('well_cart', [-45.9, -5.98, 0.3], { item: 'bronze' });
  // The door you have just walked past.
  b.foe('knifeman', [-63.1, -8, 25.8], WEST, { style: 'door', door: 'ambushDoor', id: 'behind', box: [-68, 28.6, -64, 34], back: true });
  b.foe('knifeman', [-62.7, -8, 27.4], WEST, { style: 'door', door: 'ambushDoor', with: 'behind', wait: 0.7 });
  b.find('lane_sill', [-67.3, -7.98, 33.2], { plates: 5 });

  // The line outside the granary. It has not moved since the first winter.
  const queue = [['smith', 'gaze'], ['ranger', 'lean'], ['merchant', 'gaze'], ['smith', 'clasp'], ['ranger', 'gaze'], ['merchant', 'sag'], ['smith', 'lean'], ['ranger', 'weep'], ['merchant', 'gaze']];
  queue.forEach(([name, pose], i) => { const x = -45.4 - i * 1.32, z = 40.3 + sin(i * 0.8) * 0.5; still(b, name, pose, [x, yardAt(x, z) - 0.05, z], EAST + sin(i * 2.3) * 0.2, { size: 0.95 + (i % 3) * 0.04, up: 1.5 }); });
  // At the head of it there is room for one more, about four years old.
  const dog = (x, z, o) => b.foe('hound', [x, yardAt(x, z), z], o?.yaw ?? 0, { style: 'ash', clears: 'f068_yard_cleared', ...o });
  dog(-54.2, 43.6, { near: 8.5 }); dog(-61.4, 47.2); dog(-48.8, 48.4, { near: 9 });
  b.foe('ringer', [-56.8, yardAt(-56.8, 55.4), 55.4], NORTH, { near: 13, clears: 'f068_yard_cleared' });
  b.find('yard_bins', [-57.4, yardAt(-57.4, 57.6) + 0.02, 57.6], { item: 'bronze' });
  b.find('yard_reward', [-55.6, yardAt(-55.6, 47) + 0.02, 47], { item: 'warmstone', n: 2, needs: 'f068_yard_cleared' });
  // The granary, floor by floor. Nothing waits beside the last sack.
  b.foe('quarryman', [-39.4, -7.96, 52.4], SOUTH, { work: ['raise', 'chop', 2.1], near: 7 });
  b.foe('kneeler', [-38.7, -3.3, 48.2], facing([-38.7, 0, 48.2], [-36.4, 46.4]), { style: 'lurk', near: 2.8, to: [-37.6, -3.3, 46.6], blow: 'rake' });
  b.foe('archer', [-40.3, 6, 37.4], SOUTH, { near: 13 });
  b.find('granary_loft', [-40.6, -3.28, 57.8], { item: 'oil' });
  b.find('granary_top', [-36, 6.02, 36], { plates: 6 });
}

// ── Water ───────────────────────────────────────────────────────────────────
function below(b) {
  const y = -18;
  // Face down, along the wall. Three of the six are still listening.
  for (const [x, z, a] of [[-46.4, 11.5, 1.2], [-38.4, 9.2, -1.7], [-28.4, 11.4, 1.9]]) still(b, x < -40 ? 'smith' : 'ranger', 'drag', [x, y, z], a, { soft: true });
  b.foe('crawler', [-51, y, 9.4], 1.3, { style: 'soak' }); b.foe('crawler', [-42.4, y, 11.4], -1.5, { style: 'soak' }); b.foe('crawler', [-33.6, y, 9.4], 1.8, { style: 'soak' });
  b.find('conduit_foot', [-55.2, y + 0.02, 2.9], { plates: 5 });

  // The chapel. They are facing the pulpit, and the pulpit is empty.
  for (const [name, pose, x, z] of [['ranger', 'kneel', -3.2, -8.6], ['smith', 'clasp', 3.4, -7.8], ['merchant', 'fold', -5.3, -5.7], ['ranger', 'kneel', 5.5, -4.9], ['smith', 'kneel', -3.4, 4.2], ['merchant', 'clasp', 3.3, 4.6], ['ranger', 'weep', 5.8, 6.1], ['smith', 'fold', -5.6, 7.4], ['merchant', 'kneel', -2.9, 9.2]]) still(b, name, pose, [x, y, z], (x > 0 ? 1 : -1) * 0.12);
  b.foe('kneeler', [3.3, y, -12.6], 0.1, { style: 'kneel', near: 4.6 }); b.foe('kneeler', [3.2, y, 8], 0.05, { style: 'kneel', near: 4.8 });
  // Four iron crowns hang over the aisles. Two of them are not empty, and the water knows which.
  for (const [x, z] of [[-12.75, 10.5], [-12.75, -14.25], [12.75, 10.5], [12.75, -14.25]]) {
    b.chain([x, -3.4, z], [x, -10.6, z], 0, 0.26); b.turn([x, -11.3, z], [[1.18, 0], [1.24, 0.08], [1.18, 0.16], [1.06, 0.08]], 'metal', { c: 0x4b4642, sides: 20 });
    for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + 0.4; b.rope([x + sin(a) * 1.12, -11.2, z + cos(a) * 1.12], [x, -10.5, z], 0, 0.022, 'metal', { n: 1, c: 0x4b4642 }); }
  }
  b.foe('hanged', [-12.75, y, 10.5], WEST, { style: 'hang', roof: -11.2 }); b.foe('hanged', [-12.75, y, -14.25], EAST, { style: 'hang', roof: -11.2 });
  // The first of the wardens, still at his post.
  b.foe('halberdier', [-21.2, y, -10.2], SOUTH, { near: 9, heard: 2.2, pose: 'attend' });
  b.find('chapel_tombs', [22.6, y + 0.02, 24.8], { item: 'bronze' });
  b.find('chapel_dais', [5.6, -17.78, -22.9], { item: 'thread' });
}

// ── Paper ───────────────────────────────────────────────────────────────────
function books(b) {
  const y = -26, up = -20.4;
  // The clerks. Reading the last line had taken all of them at once.
  for (const [name, x, z, yaw] of [['merchant', -49.6, -13.1, WEST], ['smith', -52, -6.1, EAST], ['ranger', -44.4, -7.2, EAST], ['smith', -44.4, -12.2, EAST]]) b.body(name, 'slump', [x, y + 0.02, z], yaw);
  b.foe('kneeler', [-42, y + 0.02, -12.3], WEST, { as: { name: t('抄名冊的人', 'A Clerk of the Registry'), hp: 84, plates: [2, 3] }, model: 'merchant', style: 'seat', pose: 'slump', near: 2.6, to: [-40.7, y, -12.2] });
  // Between the cases.
  b.foe('knifeman', [-57.5, y, -17.1], facing([-57.5, 0, -17.1], [-58.6, -13]), { style: 'lurk', near: 3, to: [-58.4, y, -15.4], as: { name: t('書架間的人', 'The One among the Shelves') } });
  b.foe('archer', [-47, up, -21.9], SOUTH, { near: 17 });
  // A strongbox nobody has chained.
  b.foe('mimic', [-37, y, -1.7], WEST, { style: 'chest', find: 'strongbox' });
  b.find('strongbox', [-37, y, -1.7], { plates: 6, trap: true, up: 0.95, ask: t('打開鐵箱', 'Open the strongbox') });
  b.prop('chest', [-60.4, up, -0.9], PI / 2, 1, { solid: [1.1, 0.9, 0.8], id: 'locked' }); b.find('locked', [-60.4, up + 0.02, -0.9], { lock: true, tier: 2, yaw: -PI / 2, item: 'bronze', n: 2, plates: 10, up: 0.95, ask: t('撥弄鎖孔', 'Work at the lock') });
  b.find('registry_gallery', [-35.8, up + 0.02, 0.1], { item: 'oil' });
}

// ── Names ───────────────────────────────────────────────────────────────────
function bones(b) {
  const y = -34, low = -33.5;
  // From the shelves on either side of the long passage.
  b.foe('bones', [-32.2, low, 22.1], SOUTH, { style: 'niche', near: 3, to: [-32.2, y, 24.3], id: 'shelf' });
  b.foe('bones', [-23, low, 27.3], NORTH, { style: 'niche', near: 3, to: [-23, y, 25.2], id: 'shelf2' });
  b.foe('bones', [-18.6, low, 22.1], SOUTH, { style: 'niche', to: [-18.6, y, 24.4], with: 'shelf2', wait: 1.1 });
  b.find('names_cross', [-27.6, y + 0.02, 21.7], { item: 'warmstone' });
  // In the round room they have given up on shelves.
  const o = ossuary, heap = a => [o.x + sin(a) * 8.6, o.y + 0.5, o.z + cos(a) * 8.6], out = a => [o.x + sin(a) * 6.4, o.y, o.z + cos(a) * 6.4];
  b.foe('bones', heap(3.4), PI, { style: 'niche', near: 4, to: out(3.4), id: 'pile' }); b.foe('bones', heap(5.9), 0.6, { style: 'niche', near: 3.8, to: out(5.9) });
  // Everything in you wants this to be a fire.
  b.foe('falsefire', [0.6, o.y, 29.4], facing([0.6, 0, 29.4], [o.x, o.z]), { style: 'fire', id: 'false' });
  b.find('ossuary', [-11.9, o.y + 0.02, 18.6], { plates: 8 });
  // Someone has to dig.
  b.foe('digger', [10.6, -40, 42.8], WEST, { style: 'vigil', near: 6.6, work: true });
  b.find('digger_corner', [19.6, -39.98, 48.6], { item: 'warmstone', n: 2 });
}

// ── The children's side ─────────────────────────────────────────────────────
function court(b) {
  const y = 5, floor = 5.05, up = 8.6, loft = 11.9;
  // Behind the tree they used to climb.
  b.foe('reaper', [53.75, 5.3, 9.9], facing([53.75, 0, 9.9], [54.6, 6]), { style: 'lurk', near: 3.3, to: [55, y, 8.2] });
  // Three on the benches under the arcade, watching the swing. The middle one is not made of ash all the way through.
  b.body('merchant', 'sit', [67.12, y, 3.3], WEST); b.body('smith', 'slump', [67.12, y, 16.6], WEST);
  b.foe('kneeler', [67.12, y, 9.5], WEST, { style: 'seat', near: 2.7, to: [65.5, y, 9.5] });
  b.find('court_blocks', [45.2, y + 0.02, 24.6], { item: 'warmstone' });
  // Indoors.
  b.foe('reaper', [52.6, loft, -13.6], WEST, { near: 7, pose: 'clasp' });
  b.find('loft_trunks', [46.4, loft + 0.02, -10.6], { item: 'oil' });
  b.foe('weeper', [51.3, up, -10.5], WEST, { style: 'weep', near: 2.7 });
  b.find('schoolroom', [64.8, up + 0.02, -6.6], { item: 'thread' });
  // Everyone has always known.
  b.foe('kneeler', [56.1, floor, -6.2], NORTH, { style: 'bed', near: 1.9, to: [56.1, floor, -8.4], flagged: 'f068_told', as: { name: t('床底下的人', 'The One under the Bed') } });
}
function roofs(b) {
  const on = (x, z, o = 0) => [x, ashAt(x, z) + o, z];
  b.foe('hound', on(86, 9.6), 0, { style: 'ash', near: 9 }); b.foe('hound', on(87, -8.8), 0, { style: 'ash', near: 9 });
  b.foe('ringer', on(85, 16.2), NORTH, { near: 13 });
  b.foe('reaper', on(86.4, 1.4), facing([86.4, 0, 1.4], [84, 5]), { style: 'lurk', near: 3.2, to: on(85.4, 3.4) });
  b.foe('archer', [81.6, 14.9, -16.3], SOUTH, { near: 26 }); b.foe('archer', [94, 16.5, -12.6], SOUTH, { near: 26 });
  b.foe('quarryman', [61.6, 15, -25.2], facing([61.6, 0, -25.2], [46, -36]), { near: 7.5, pose: 'lean' });
  b.find('ridge_far', on(98.6, 23.8, 0.02), { plates: 7 }); b.find('ridge_second', [92.4, 16.12, 19.4], { item: 'bronze' }); b.find('ridge_fourth', [94, 16.52, -15.2], { item: 'thread' });
}
function tower(b) {
  // On the stair, always a third of a turn ahead of what you can see.
  const a0 = TAU * 2 / 16 + 0.42, a1 = a0 + 2 * TAU - 0.9, step = (k, r = 6.4) => { const a = a0 + (a1 - a0) * k; return [white.x + sin(a) * r, 15 + 27 * k, white.z + cos(a) * r]; };
  const lie = (kind, k, o = {}) => { const at = step(k, 5.75), down = step(k - 0.06); b.foe(kind, at, facing(at, [down[0], down[2]]), { style: 'lurk', near: 2.9, to: step(k - 0.03), ...o }); };
  lie('reaper', 0.36); lie('knifeman', 0.72, { as: { name: t('梯上的人', 'The One on the Stair') } });
  b.foe('belfry', [46, 42, -43.3], SOUTH, { style: 'vigil', near: 10.8, pose: 'coil' });
  // The one who answered the bell of Birth has come to the foot of the tower to meet you.
  b.foe('kneeler', [26.1, 0, -19.6], facing([26.1, 0, -19.6], [30, -22]), { style: 'lurk', near: 3.4, to: [27.6, 0, -21], needs: 'f068_bell_birth', blow: 'rake' });
  b.find('tower_lane', [35.8, 0.02, -19.6], { item: 'oil' });
}

// ── The far bank ────────────────────────────────────────────────────────────
function far(b) {
  // Eleven of the twelve have ash round their feet.
  b.foe('statue', [3.75, 1.05, -79], WEST, { style: 'stand', among: 'statue:9', near: 4.9, to: [2, 0, -79], flagged: 'f068_bell_rest' });
  // Where the rail is broken.
  for (const s of [-1, 1]) { const z = (broken[s][0] + broken[s][1]) / 2; b.foe('clinger', [s * 4.62, 0, z], s * PI / 2, { style: 'ledge', near: 2.7, to: [s * 3.1, 0.02, z], needs: ['f068_bell_birth', 'f068_bell_rest'] }); }
  b.find('bridge_tower', [-3.7, 0.02, -88.8], { plates: 6 });
  b.foe('halberdier', [27.4, 0, -99.4], EAST, { near: 8, heard: 2.2 }); b.foe('halberdier', [-26.4, 0, -98.4], WEST, { near: 8, heard: 2.2 });
  b.find('court_west', [-29.8, 0.02, -99.6], { item: 'bronze' });
}
function feast(b) {
  // You take the cup, and the guest beside it takes your wrist.
  b.foe('diner', [54.86, 0.02, -102.36], NORTH, { style: 'seat', seat: '0:4:1', near: -1, find: 'goblet', to: [54.86, 0.02, -100.7], id: 'host' });
  b.foe('diner', [59.14, 0.02, -104.84], SOUTH, { style: 'seat', seat: '0:6:-1', near: -1, with: 'host', wait: 1.6, to: [59.14, 0.02, -106.5] });
  b.find('goblet', [55.6, 0.86, -103.05], { item: 'bronze', trap: true, up: 0.16, ask: t('拿起唯一一只真的杯子', 'Take the one cup that is real') });
  // Seven suits of armour, and one that stands like a suit of armour.
  b.foe('armour', [39.4, 0.24, -112.4], WEST, { style: 'creep', among: 'armour:5', box: [33.8, -121.6, 40.8, -104.4], to: [38, 0.02, -112.4], leash: 60 });
  b.foe('archer', [43.1, 6.6, -114.4], EAST, { near: 20, heard: 2 });
  b.foe('halberdier', [40.4, 0, -127.6], NORTH, { near: 8, heard: 2.4, pose: 'attend' });
  // He has been out on the balcony all this time, looking in.
  b.foe('warden', [32.3, 6.6, -108], EAST, { style: 'glass', box: [34.2, -111.2, 40.4, -105], level: 6.6, wait: 0.7, pane: 'bigPane', glass: [33.4, 7.3, -108], to: [36.7, 6.6, -108] });
  b.find('pantry', [70.2, 0.02, -132], { item: 'oil', n: 2 }); b.find('cloakroom', [34.6, 0.02, -103], { item: 'warmstone' });
}
function heights(b) {
  const y = 15.2;
  b.foe('archer', [20.4, y, -146.5], SOUTH, { near: 27, heard: 3 });
  // A row of carved beasts along the leads, and brackets for all of them.
  for (const [i, z] of [-126.4, -134.4, -142.4, -150.4, -158.4].entries()) {
    b.box([22.1, y + 1.7, z], [1.5, 0.9, 1.3], 'ashlar', { c: tone.lime, taper: 1.25 }); b.box([22.1, y + 2.6, z], [1.7, 0.22, 1.5], 'ashlar', { c: tone.bone, bevel: 0.05 });
    if (i !== 3) b.body('golem', 'coil', [22.1, y + 2.82, z], WEST, { size: 0.72, stone: true });
  }
  b.foe('gargoyle', [22.1, y + 2.82, -150.4], WEST, { style: 'perch', near: 3.6, level: y, leash: 40 });
  b.foe('archer', [14.75, 31.2, -178.6], SOUTH, { near: 24, heard: 3 });
  b.find('leads_end', [20.3, y + 0.02, -170.8], { item: 'bronze' }); b.find('gutter_end', [14.75, 31.22, -120.4], { plates: 9 });
  b.find('terrace', [45.4, 13.22, -132.6], { item: 'warmstone' });
  // The last of the watch who still knows what time it is.
  b.in('hand', () => { b.foe('captain', [0, 90.05, -101], NORTH, { style: 'vigil', near: 10.5, pose: 'attend' }); b.find('hub', [0, 90.07, -64], { item: 'bronze' }); });
}
function clock(b) {
  b.foe('halberdier', [-6.8, 37.4, -129.1], EAST, { near: 7, heard: 2.4 }); b.foe('halberdier', [7, 43.8, -128.6], SOUTH, { near: 6, heard: 2.2 });
  b.find('works_bench', [-7.4, 31.22, -129.4], { item: 'oil' });
}

// ── Places to rest ──────────────────────────────────────────────────────────
// A ring of stones, what is left of the last fire, and a small bell on an iron crook. Look for the bell.
function hearth(b, [x, y, z], seed, bell = true) {
  const rnd = seeded(seed);
  for (let i = 0; i < 11; i++) { const a = i * TAU / 11 + rnd() * 0.2, r = 0.72 + rnd() * 0.08; b.box([x + sin(a) * r, y - 0.02, z + cos(a) * r], [0.26 + rnd() * 0.1, 0.17 + rnd() * 0.08, 0.2 + rnd() * 0.06], 'ashlar', { yaw: a + rnd() * 0.5, c: tone.ash, bevel: 0.06 }); }
  b.heap(x, y - 0.03, z, 0.66, 0.2, 0.66, 'ash', { inside: true, c: 0x8c8688 });
  for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + rnd(); b.box([x + sin(a) * 0.2, y + 0.1, z + cos(a) * 0.2], [0.11, 0.62, 0.1], 'timber', { yaw: a, tilt: 0.95 + rnd() * 0.3, c: 0x2a2320, bevel: 0.03 }); }
  const [u, v] = [x + 0.98, z - 0.34]; b.turn([u, y, v], [[0.17, 0], [0.12, 0.06], [0.032, 0.12], [0.026, 1.5]], 'metal', { c: 0x4a4440, sides: 8 }); b.rope([u, y + 1.48, v], [u - 0.62, y + 1.5, v + 0.2], -0.16, 0.024, 'metal', { n: 7, c: 0x4a4440 });
  if (bell) b.turn([u - 0.62, y + 1.24, v + 0.2], [[0.12, 0], [0.085, 0.05], [0.07, 0.13], [0.045, 0.18], [0, 0.2]], 'metal', { c: tone.brass, sides: 14 });
}
function fires(b) {
  // Build at the interaction/flame site. The respawn spot stands beside it.
  const list = [['tower', 'fireTower'], ['under', 'fireChapel'], ['works', 'fireWorks'],
    ['high', 'fireMoon'], ['nave', 'fireWatch'], ['north', 'fireCourt'], ['south', 'fireHearth']];
  list.forEach(([tag, site], i) => b.in(tag, () => hearth(b, b.out.sites[site], 81 + i)));
  b.in('names', () => hearth(b, [0.6, ossuary.y, 29.4], 96, false));
}

