// ai_assisted: true · human_reviewed: false
// Shape the joined buffers once, before skinning. The colour alpha of the
// body identifies moving cloth. The comb and hair share one draw call.
const smooth = (lo, hi, x) => {
  const t = Math.max(0, Math.min(1, (x - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
};

// Spread the load of the brooch across the fabric under both wings. The
// original central tack alone lets the moving cape swallow the outer wing.
export function fastenCape(geometry, frame, nodes) {
  const {position:p, skinIndex:joints, skinWeight:weights, color} = geometry.attributes;
  const e = frame.elements, chest = nodes.findIndex(n=>n.name==='Chest');
  const cape = nodes.map(n=>n.name.startsWith('Cape'));
  if (chest < 0) return;
  const ids = [0,0,0,0], w = [0,0,0,0];
  for (let i=0; i<p.count; i++) {
    const y = e[13]+e[0]*p.getY(i);
    if (y < 1.17 || y > 1.42) continue;
    const x = e[12]+e[0]*p.getX(i), z = e[14]+e[0]*p.getZ(i);
    if (x < .04 || z < .005) continue;
    const dist = Math.hypot(x-.118,y-1.305,z-.098);
    if (dist >= .137) continue;
    // The raised bezel and feathers have a small stand-off over the wool.
    if (geometry.attributes._matter.getY(i) > .55 && z>.043 && x>.06) {
      const relief = (1-smooth(.066,.095,dist))*smooth(.043,.065,z);
      p.setXYZ(i,p.getX(i)+.006*relief/e[0],p.getY(i),p.getZ(i)+.014*relief/e[0]);
    }
    let slot = 0, moving = false;
    for (let k=0; k<4; k++) {
      ids[k] = joints.getComponent(i,k);
      w[k] = weights.getComponent(i,k);
      if (cape[ids[k]] && w[k]>0) moving = true;
      if (ids[k]===chest || (ids[slot]!==chest && w[k]<w[slot])) slot = k;
    }
    if (!moving) continue;
    const share = smooth(.050,.137,dist);
    ids[slot] = chest;
    let rest = 1;
    for (let k=0; k<4; k++) if (k!==slot) {
      w[k] = Math.round(255*w[k]*share)/255;
      rest -= w[k];
    }
    w[slot] = Math.max(0,rest);
    joints.setXYZW(i,...ids);
    weights.setXYZW(i,...w);
    color.setW(i,color.getW(i)*(.62+.38*share));
  }
}

export function tailor(geometry, frame, hair) {
  const {position: p, normal: n, color, _matter: matter} = geometry.attributes;
  // This rig packs all three axes at the same scale, without rotation.
  const {elements: e} = frame, scale = e[0];
  const turn = -.21, c = Math.cos(turn), s = Math.sin(turn);
  for (let i = 0; i < p.count; i++) {
    const y = e[13] + scale * p.getY(i);
    if (!hair && y < 1.4 && (y >= .91 || color.getW(i) <= .5)) continue;
    const x = e[12] + scale * p.getX(i), z = e[14] + scale * p.getZ(i);
    let X = x, Y = y, Z = z;
    if (hair) {
      if (matter.getY(i) > .25) {
        // Bring the entire silver setting around the temple as one piece.
        X = c*x + s*z; Z = -s*x + c*z;
        const nx = n.getX(i), nz = n.getZ(i);
        n.setXYZ(i,c*nx+s*nz,n.getY(i),-s*nx+c*nz);
      } else if (y > 1.51 && z > .035) {
        // Show the brow under an oblique fringe. Retain the low centre
        // point and ease the outer ends back into the cheek locks.
        const w = smooth(.035,.085,z) * smooth(1.51,1.53,y) * (1-smooth(1.54,1.61,y));
        const part = smooth(.006,.043,Math.abs(x+.004));
        const tips = .5 + .5*Math.cos(408*x+28*y);
        Y += w * (.004 + .008*part + .0015*Math.sin(212*x) + .003*tips);
        X -= w * (.004 + .006*smooth(.012,.045,x));
        Z -= w * .004;
      } else if (y < 1.49 && z < -.025) {
        // A fuller fall, with staggered points instead of a single straight edge.
        const fall = (1-smooth(1.10,1.49,y)) * (1-smooth(-.09,-.025,z));
        const phase = 87*x + 4*y + 1.15*Math.sin(26*x+3*y);
        X += fall * (.095*x + .008*Math.sin(11*y+18*x));
        Y += fall * (.012*Math.sin(phase) - .008);
        Z -= fall * (.006 + .005*Math.cos(phase));
        const dz = fall * .005*Math.sin(phase)*(87+29.9*Math.cos(26*x+3*y));
        const nx = n.getX(i)-n.getZ(i)*dz, ny = n.getY(i), nz = n.getZ(i);
        const len = Math.sqrt(nx*nx+ny*ny+nz*nz) || 1;
        n.setXYZ(i,nx/len,ny/len,nz/len);
      } else continue;
    } else if (y > 1.4) {
      if (matter.getZ(i) < .5 || z < .018) continue;
      // Taper the chin and refine the bridge without moving the mouth UVs.
      const jaw = smooth(1.4,1.432,y) * (1-smooth(1.433,1.493,y)) * smooth(.018,.054,z);
      X *= 1 - .09*jaw;
      Y -= .003*jaw;
      Z += .0026*(1-smooth(.002,.014,Math.abs(x))) * smooth(1.465,1.478,y) * (1-smooth(1.48,1.51,y));
    } else {
      // Pleat both layers and their stitched borders together. Creases
      // radiate from the belt and deepen towards the hem.
      const hem = 1-smooth(.31,.91,y);
      const angle = Math.atan2(x,-z);
      const wave = 12*angle + .55*Math.sin(y*9+angle*3);
      const fold = hem*(.009*Math.cos(wave) + .003*Math.sin(wave*2));
      const r = Math.max(.08, Math.hypot(x,z));
      X += x*(fold/r + hem*.048);
      Z += z*fold/r;
      Y += hem*.004*Math.cos(wave);
      const slope = hem*(-.108*Math.sin(wave) + .072*Math.cos(wave*2))/r;
      const nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i);
      const tilt = slope*(x*nx+z*nz)/(r*r);
      const a = nx+z*tilt, b = nz-x*tilt, length = Math.hypot(a,ny,b) || 1;
      n.setXYZ(i,a/length,ny/length,b/length);
    }
    p.setXYZ(i,(X-e[12])/scale,(Y-e[13])/scale,(Z-e[14])/scale);
  }
}
