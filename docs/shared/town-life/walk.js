// Townspeople on the move: routes along streets, a walker who stops, glances at a stall, waves and steps aside for the player,
// and a crowd of background passers-by. Plain numbers in map metres (x east, y north), no DOM and no Three.js.

const lerp = (a, b, k) => a+(b-a)*k;
const wrap = a => Math.atan2(Math.sin(a),Math.cos(a));

// A route is a polyline `pts`; `loop` closes it, otherwise the walker turns round at the ends.
// `streets` is a list of {id, path:[[x,y],...]} (or an object with such a `streets` list).
export function routeFrom(streets, spec) {
  const byId = Object.fromEntries((Array.isArray(streets) ? streets : streets?.streets ?? []).map(s => [s.id,s]));
  const pts = [];
  for (const p of spec.points ?? []) pts.push(p);
  for (const id of spec.streets ?? []) {
    const street = byId[id];
    if (!street) throw Error('unknown street '+id);
    for (const p of street.path) if (!pts.length || Math.hypot(p[0]-pts.at(-1)[0],p[1]-pts.at(-1)[1]) > .01) pts.push(p);
  }
  const legs = [0];
  const edges = spec.loop ? [...pts,pts[0]] : pts;
  for (let i=1;i<edges.length;i++) legs.push(legs[i-1]+Math.hypot(edges[i][0]-edges[i-1][0],edges[i][1]-edges[i-1][1]));
  return {id:spec.id ?? spec.streets?.join('+') ?? 'route',pts:edges,legs,length:legs.at(-1),loop:Boolean(spec.loop),limit:0,weight:spec.weight,dense:Boolean(spec.dense)};
}

// How far to either side of the line the ground stays free, `most` metres at the most. Walkers and the crowd keep inside it.
export function fit(route, free, most = 2) {
  let ok = 0;
  for (let o=.2;o<=most+1e-9;o+=.2) {
    for (let s=0;s<=route.length;s+=.5) {
      const p = sample(route,s);
      if (!free(p.x-p.ty*o,p.y+p.tx*o) || !free(p.x+p.ty*o,p.y-p.tx*o)) return route.limit = Math.max(0,ok-.1);
    }
    ok = o;
  }
  return route.limit = Math.max(0,ok-.1);
}

// Where `s` metres along the route is, and which way the route runs there.
export function sample(route, s) {
  const {pts,legs,length} = route;
  s = Math.min(Math.max(s,0),length);
  let i = 1;
  while (i < legs.length-1 && legs[i] < s) i++;
  const [a,b] = [pts[i-1],pts[i]], span = legs[i]-legs[i-1] || 1, k = (s-legs[i-1])/span;
  return {x:lerp(a[0],b[0],k),y:lerp(a[1],b[1],k),tx:(b[0]-a[0])/span,ty:(b[1]-a[1])/span};
}

// Places along the route worth a glance: a stall, a cart, crates or nets within `reach` metres of it.
export function stopsFor(route, furniture, {kinds = ['cart','crates','nets','barrels'],reach = 5,gap = 9} = {}) {
  const found = [];
  for (const item of furniture) {
    if (!kinds.includes(item.kind)) continue;
    let best = null;
    for (let s=0;s<=route.length;s+=1) {
      const p = sample(route,s), d = Math.hypot(p.x-item.center[0],p.y-item.center[1]);
      if (d <= reach && (!best || d < best.d)) best = {d,s};
    }
    if (best) found.push({s:best.s,face:item.center,clip:'Idle',time:3.5});
  }
  found.sort((a,b) => a.s-b.s);
  const kept = [];
  for (const stop of found) if (!kept.length || stop.s-kept.at(-1).s >= gap) kept.push(stop);
  return kept;
}

// The share of the town that is out and about: most by day, a few in the evening, only the odd night owl after that.
export function crowdShare(hours) {
  if (hours >= 8 && hours < 17) return 1;
  if ((hours >= 6 && hours < 8) || (hours >= 17 && hours < 20)) return .6;
  if (hours >= 20 && hours < 22) return .3;
  return .1;
}

const side = (tx, ty, dx, dy) => tx*dy-ty*dx;

export function createWalker(route, {speed = 1.1,start = 0,lane = .6,stops = [],rng = Math.random,rank = 0} = {}) {
  const w = {
    route,rank,x:0,y:0,yaw:0,clip:'Walk',rate:1,mode:'walk',s:start % (route.length || 1),dir:1,off:0,lane:Math.max(-route.limit,Math.min(route.limit,lane)),
    timer:0,pause:8+rng()*14,done:new Set(),stopped:0,present:true,fade:1
  };
  const place = () => {
    const p = sample(route,w.s), t = w.dir;
    const nx = -p.ty*t, ny = p.tx*t;
    w.x = p.x+nx*w.off; w.y = p.y+ny*w.off;
    w.heading = Math.atan2(p.tx*t,-p.ty*t); // the scene is (x, -y) and a model faces +z: yaw = atan2(dx,dz)
  };
  place();
  w.yaw = w.heading;

  // `player` is [x,y] in map metres or null; `free(x,y)` says whether a spot may be stood on.
  w.update = (dt, player, free = () => true) => {
    const limit = route.limit;
    let want = w.lane, near = false, blocking = false;
    if (player) {
      const dx = player[0]-w.x, dy = player[1]-w.y, d = Math.hypot(dx,dy), p = sample(route,w.s), t = w.dir;
      near = d < 6;
      if (d < 3.6) {
        // Steps to the side away from the player; waits if he is right in the way.
        const sgn = Math.sign(side(p.tx*t,p.ty*t,dx,dy)) || 1;
        want = Math.max(-limit,Math.min(limit,-sgn*(limit)*1));
        const ahead = dx*p.tx*t+dy*p.ty*t;
        blocking = d < 1.5 && ahead > -.2;
      }
    }
    w.off = lerp(w.off,want,Math.min(1,dt*2.5));
    w.timer = Math.max(0,w.timer-dt);
    if (w.mode === 'stop' && w.timer <= 0) { w.mode = 'walk'; w.clip = 'Walk'; }
    if (w.mode === 'walk' && blocking) { w.mode = 'yield'; w.clip = 'Idle'; }
    else if (w.mode === 'yield' && !blocking) { w.mode = 'walk'; w.clip = 'Walk'; }

    if (w.mode === 'walk') {
      w.pause -= dt;
      const next = w.s+w.dir*speed*dt;
      const stop = stops.find(st => !w.done.has(st) && (w.dir > 0 ? w.s <= st.s && next >= st.s : w.s >= st.s && next <= st.s));
      if (stop) {
        w.done.add(stop); w.mode = 'stop'; w.clip = stop.clip; w.timer = stop.time; w.look = stop.face;
        w.s = stop.s;
      } else if (w.pause <= 0) {
        w.pause = 14+rng()*18; w.mode = 'stop'; w.timer = 3+rng()*2;
        // He greets a player who is near, otherwise chats with whoever is at hand.
        w.clip = near && player ? 'Wave' : 'Talk'; w.look = near ? player : null;
      } else {
        w.s = next;
        if (w.s >= route.length || w.s <= 0) {
          w.done.clear();
          if (route.loop) w.s = (w.s+route.length) % route.length;
          else { w.dir = -w.dir; w.s = Math.min(Math.max(w.s,0),route.length); w.mode = 'stop'; w.clip = 'Idle'; w.timer = 2.5; w.look = null; }
        }
      }
      const before = [w.x,w.y]; place();
      if (!free(w.x,w.y)) { // something new is in the way (a tree, a mast): wait a moment, then turn back
        [w.x,w.y] = before; w.s = w.dir > 0 ? w.s-speed*dt : w.s+speed*dt;
        w.stopped += dt; w.mode = 'yield'; w.clip = 'Idle';
        if (w.stopped > 2) { w.dir = -w.dir; w.stopped = 0; w.done.clear(); w.mode = 'walk'; w.clip = 'Walk'; }
      } else w.stopped = 0;
    } else {
      const before = [w.x,w.y]; place(); [w.x,w.y] = before;
    }
    let aim = w.heading;
    if (w.mode === 'stop' && w.look) aim = Math.atan2(w.look[0]-w.x,-(w.look[1]-w.y));
    else if (w.mode !== 'walk') aim = w.yaw;
    const turn = wrap(aim-w.yaw);
    w.yaw = wrap(w.yaw+Math.sign(turn)*Math.min(Math.abs(turn),dt*4));
    w.rate = w.mode === 'walk' ? speed/1.2 : 1;
    return w;
  };
  return w;
}

// The background passers-by: nobody blocks them and they block nobody. `routes` are weighted by their length.
export function createCrowd(routes, count, {rng = Math.random,kinds = 4,share = crowdShare} = {}) {
  const total = routes.reduce((n,r) => n+(r.weight ?? r.length),0);
  const members = [];
  for (let i=0;i<count;i++) {
    let pick = rng()*total, route = routes[0];
    for (const r of routes) { pick -= r.weight ?? r.length; if (pick <= 0) { route = r; break; } }
    members.push({
      route,s:rng()*route.length,dir:rng() < .5 ? 1 : -1,speed:.95+rng()*.55,off:(rng()*2-1)*route.limit,
      kind:i % kinds,rank:(i+.5)/count,fade:1,phase:rng(),tint:rng(),x:0,y:0,yaw:0
    });
  }
  const place = m => {
    const p = sample(m.route,m.s), t = m.dir;
    m.x = p.x-p.ty*t*m.off; m.y = p.y+p.tx*t*m.off;
    m.yaw = Math.atan2(p.tx*t,-p.ty*t);
  };
  members.forEach(place);
  const spots = [];
  for (const r of routes) for (let s=0;s<=r.length;s+=r.dense ? 2 : 5) { const p = sample(r,s); spots.push({route:r,s,x:p.x,y:p.y}); }
  return {
    members,
    // A walker far from the player is put on a route near him, so the crowd is where it is seen.
    recycle(m, px, py, near, far, heading = null) {
      const ring = spots.filter(c => { const d = Math.hypot(c.x-px,c.y-py); return d > near && d < far; });
      const ahead = heading ? ring.filter(c => ((c.x-px)*heading.x+(c.y-py)*heading.y)/Math.hypot(c.x-px,c.y-py) > .6) : ring;
      // Few spots in view (a canal, a wall) would pile the crowd up; then every route around him is used.
      const here = ahead.length >= 12 ? ahead : ring;
      if (!here.length) return false;
      // Of a few random spots the emptiest one is taken, so people do not queue up on one stretch.
      let c = null, least = Infinity;
      for (let k=0;k<6;k++) {
        const t = here[Math.floor(rng()*here.length)];
        const crowded = members.reduce((n,o) => n+(o !== m && Math.hypot(o.x-t.x,o.y-t.y) < 7 ? 1 : 0),0);
        if (crowded < least) { least = crowded; c = t; }
      }
      if (least >= 3) return false;
      m.route = c.route; m.s = Math.min(Math.max(c.s+(rng()-.5)*6,0),c.route.length); m.dir = rng() < .5 ? 1 : -1; m.off = (rng()*2-1)*c.route.limit;
      place(m);
      return true;
    },
    update(dt, hours) {
      const out = share(hours);
      for (const m of members) {
        m.s += m.dir*m.speed*dt;
        if (m.s >= m.route.length || m.s <= 0) {
          if (m.route.loop) m.s = (m.s+m.route.length) % m.route.length;
          else { m.dir = -m.dir; m.s = Math.min(Math.max(m.s,0),m.route.length); }
        }
        place(m);
        m.fade = lerp(m.fade,m.rank <= out ? 1 : 0,Math.min(1,dt*1.5));
      }
    }
  };
}
