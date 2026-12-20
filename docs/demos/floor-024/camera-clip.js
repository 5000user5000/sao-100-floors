// Keeps the third-person camera out of walls and out of the monsters' bodies.
// `cast(origin, direction, far)` is the distance to the nearest wall or Infinity; `bodies` are monsters with `capsules`.
const gap = .25, side = .3, least = .25, around = [[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,1,0],[0,-1,0]];

function spheres(bodies, margin) {
  const out = [];
  for (const body of bodies ?? []) {
    for (const {a,b,radius} of body.capsules ?? []) {
      out.push([a,radius+margin]);
      if (b && (b[0] !== a[0] || b[1] !== a[1] || b[2] !== a[2])) out.push([b,radius+margin],[[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],radius+margin]);
    }
  }
  return out;
}

// Where the ray first enters a body, or Infinity. A ray that starts inside one is left alone.
export function bodyDistance(origin, dir, far, bodies, margin = .3) {
  let best = Infinity;
  for (const [c,r] of spheres(bodies,margin)) {
    const x = c[0]-origin.x, y = c[1]-origin.y, z = c[2]-origin.z, along = x*dir.x+y*dir.y+z*dir.z;
    const off = x*x+y*y+z*z-along*along, inside = x*x+y*y+z*z < r*r;
    if (inside || along < 0 || off > r*r) continue;
    const t = along-Math.sqrt(r*r-off);
    if (t < best && t <= far) best = t;
  }
  return best;
}

// `offset` is the wanted camera offset from `target`; the result is the clear one, written to `out`.
export function fitCamera(target, offset, cast, bodies, out = {x:0,y:0,z:0}) {
  const length = offset.length ? offset.length() : Math.hypot(offset.x,offset.y,offset.z);
  const dir = {x:offset.x/length,y:offset.y/length,z:offset.z/length};
  const wall = Math.min(cast(target,dir,length),bodyDistance(target,dir,length,bodies));
  const reach = Math.max(Math.min(least,wall-.05),Math.min(length,wall-gap));
  out.x = target.x+dir.x*reach; out.y = target.y+dir.y*reach; out.z = target.z+dir.z*reach;
  // A camera that grazes a wall or a roof still cuts it with the near plane, so it is pushed off.
  for (let pass = 0; pass < 2; pass++) {
    for (const d of around) {
      const h = cast(out,{x:d[0],y:d[1],z:d[2]},side);
      if (h < side) { out.x -= d[0]*(side-h); out.y -= d[1]*(side-h); out.z -= d[2]*(side-h); }
    }
  }
  const x = out.x-target.x, y = out.y-target.y, z = out.z-target.z, away = Math.hypot(x,y,z);
  if (away > least) {
    const back = {x:x/away,y:y/away,z:z/away}, h = Math.min(cast(target,back,away),bodyDistance(target,back,away,bodies));
    if (h < away) { const k = Math.max(least,h-.1)/away; out.x = target.x+x*k; out.y = target.y+y*k; out.z = target.z+z*k; }
  }
  return out;
}
