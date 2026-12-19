// AI-assisted original floor implementation for @Angus20030.
import RAPIER from '@dimforge/rapier3d-compat';
import { CELL, SIZE, ZONES } from './floor.config.js';

export interface Cell {
  col: number;
  row: number;
  x: number;
  z: number;
  left: number;
  right: number;
  zone: number;
  symbol: string;
  edge: [boolean, boolean, boolean, boolean];
}

// Rows run north to south; columns run west to east. Blank air is ".", G is
// the shortcut route, B the sealed arena, R a slope. Digits denote elevations.
export const TOPOLOGY = Array.from({ length: SIZE }, (_, row) => (
  Array.from({ length: SIZE }, (_, col) => {
    const zone = ZONES.find(z => col >= z.from && col <= z.to);
    if (!zone) return '.';
    const offset = row - 16;
    if ((row === 13 && col >= 6 && col <= 19) ||
        ((col === 6 || col === 19) && offset >= -3 && offset < 0)) return 'G';
    if (Math.abs(offset) > zone.width) return '.';
    if (zone.type === 'arena') return 'B';
    if (zone.y !== zone.end) return 'R';
    return String(Math.round(zone.y / 2));
  }).join('')
));

function edgeHeight(zoneIndex: number, col: number): number {
  const z = ZONES[zoneIndex];
  const t = (col - z.from) / (z.to - z.from + 1);
  if (z.type === 'shaft') {
    return t <= .5 ? 11 - 12 * t : 5 + 18 * (t - .5);
  }
  return z.y + (z.end - z.y) * t;
}

export const CELLS: Cell[] = [];
const cellsByPosition = new Map<number, Cell>();
for (let row = 0; row < SIZE; row++) {
  for (let col = 0; col < SIZE; col++) {
    const symbol = TOPOLOGY[row][col];
    if (symbol === '.') continue;
    const zone = ZONES.findIndex(z => col >= z.from && col <= z.to);
    const cell: Cell = {
      row, col, x: (col + .5) * CELL, z: (row - 16) * CELL,
      left: edgeHeight(zone, col), right: edgeHeight(zone, col + 1), zone, symbol,
      edge: [
        TOPOLOGY[row - 1]?.[col] === '.', TOPOLOGY[row + 1]?.[col] === '.',
        TOPOLOGY[row][col - 1] === '.', TOPOLOGY[row][col + 1] === '.',
      ],
    };
    CELLS.push(cell);
    cellsByPosition.set(row * SIZE + col, cell);
  }
}

export function surfaceAt(x: number, z: number) {
  const col = Math.floor(x / CELL);
  const row = Math.floor((z + CELL / 2) / CELL) + 16;
  if (col < 0 || col >= SIZE || row < 0 || row >= SIZE) return null;
  const c = cellsByPosition.get(row * SIZE + col);
  if (!c) return null;
  return c.left + (c.right - c.left) * (x / CELL - col);
}

export function createPhysics() {
  const world = new RAPIER.World({ x: 0, y: -20, z: 0 });
  const points: number[] = [];
  const indices: number[] = [];
  const rail = (x: number, y: number, z: number, sx: number, sz: number, angle = 0) => {
    const half = angle / 2;
    return world.createCollider(RAPIER.ColliderDesc.cuboid(sx, .67, sz)
      .setTranslation(x, y, z).setRotation({ x: 0, y: 0, z: Math.sin(half), w: Math.cos(half) }));
  };
  for (const c of CELLS) {
    const loX = c.x - CELL / 2;
    const hiX = c.x + CELL / 2;
    const loZ = c.z - CELL / 2;
    const hiZ = c.z + CELL / 2;
    const first = points.length / 3;
    points.push(loX, c.left, loZ, loX, c.left, hiZ, hiX, c.right, hiZ, hiX, c.right, loZ);
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
    const midY = (c.left + c.right) / 2 + .66;
    const angle = Math.atan2(c.right - c.left, CELL);
    if (c.edge[0]) rail(c.x, midY, loZ, CELL / 2, .17, angle);
    if (c.edge[1]) rail(c.x, midY, hiZ, CELL / 2, .17, angle);
    if (c.edge[2]) rail(loX, c.left + .66, c.z, .17, CELL / 2);
    if (c.edge[3]) rail(hiX, c.right + .66, c.z, .17, CELL / 2);
  }
  const ground = world.createCollider(RAPIER.ColliderDesc.trimesh(
    new Float32Array(points), new Uint32Array(indices), RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES));
  const barricade = (x: number, y: number, z: number, width: number) =>
    world.createCollider(RAPIER.ColliderDesc.cuboid(.3, 2.7, width).setTranslation(x, y + 2.7, z));
  const colliderAt = (x: number, y: number, z: number, dx: number, dy: number, dz: number) =>
    world.createCollider(RAPIER.ColliderDesc.cuboid(dx / 2, dy / 2, dz / 2).setTranslation(x, y, z));
  return { world, ground, barricade, colliderAt };
}
