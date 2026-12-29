// ai_assisted: true · human_reviewed: false
// Local retriangulation of the quantized swordswoman. Never average a seam,
// invent a skin weight or delete the last triangle on an open edge.
const LIMIT = 8;
const sq = x => x*x;

export function simplifySurface({p, normal, color, matter, uv, joints, weights, index, scale, offsetY, hair}) {
  const count = p.length/4;
  const incident = new Uint32Array(count*LIMIT), degree = new Uint8Array(count);
  const blocked = new Uint8Array(count), into = new Int32Array(count);
  const ring = new Uint32Array(LIMIT), next = new Uint32Array(LIMIT);
  const mm = scale*1000/32767, face = (1.39-offsetY)*1000/mm;
  let size = index.length;

  // A closed, connected fan is required, including at GLB chunk boundaries.
  function fan(v, n) {
    for (let i=0;i<n;i++) {
      const at = incident[v*LIMIT+i], k = at%3;
      ring[i] = index[k===2 ? at-2 : at+1];
      next[i] = index[k===0 ? at+2 : at-1];
      const a = ring[i]*4, b=v*4;
      if (sq(normal[a]-normal[b])+sq(normal[a+1]-normal[b+1])+sq(normal[a+2]-normal[b+2])>sq(5600)) return false;
      if ((color[a+3]>32767)!==(color[b+3]>32767) || (uv[a/2]===0)!==(uv[b/2]===0)) return false;
    }
    for (let i=1;i<n;i++) {
      let j=i;
      while (j<n && ring[j]!==next[i-1]) j++;
      if (j===n || next[i-1]===ring[0]) return false;
      for (let k=0;k<i;k++) if (ring[j]===ring[k]) return false;
      const a=ring[i], b=next[i];
      ring[i]=ring[j]; next[i]=next[j];
      ring[j]=a; next[j]=b;
    }
    return next[n-1]===ring[0];
  }

  // In addition to distance from the new diagonal, bound changes in normal,
  // pigment, material channels, local embroidery UVs and deformation.
  function matches(v,a,b,t) {
    const s=1-t;
    for (let k=0;k<4;k++) {
      const x=a+k, y=b+k, z=v+k;
      if (joints[x]!==joints[z] || joints[y]!==joints[z] ||
          Math.abs(weights[x]-weights[y])>16 || Math.abs(weights[x]*s+weights[y]*t-weights[z])>1 ||
          Math.abs(matter[x]*s+matter[y]*t-matter[z])>3 ||
          Math.abs(color[x]*s+color[y]*t-color[z])>720) return false;
      if (k<3 && Math.abs(normal[x]*s+normal[y]*t-normal[z])>500) return false;
      if (k<2 && Math.abs(uv[a/2+k]*s+uv[b/2+k]*t-uv[v/2+k])>3) return false;
    }
    return true;
  }

  // The projection onto the local tangent plane must keep every surviving
  // triangle facing the same way. Sharp folds never qualify as flat patches.
  function oriented(v,a,i,n) {
    for (let j=1;j<n-1;j++) {
      const b=ring[(i+j)%n]*4, c=ring[(i+j+1)%n]*4;
      const x=p[b]-p[a], y=p[b+1]-p[a+1], z=p[b+2]-p[a+2];
      const u=p[c]-p[a], w=p[c+1]-p[a+1], h=p[c+2]-p[a+2];
      const nx=y*h-z*w, ny=z*u-x*h, nz=x*w-y*u;
      const dot=nx*normal[v]+ny*normal[v+1]+nz*normal[v+2];
      if (dot<=0 || dot*dot < (nx*nx+ny*ny+nz*nz)*sq(31000)) return false;
    }
    return true;
  }
  for (let pass=0;pass<3;pass++) {
    degree.fill(0); blocked.fill(0); into.fill(-1);
    for (let i=0;i<size;i++) {
      const v=index[i], n=degree[v];
      if (n<LIMIT) incident[v*LIMIT+n]=i;
      if (n<=LIMIT) degree[v]++;
    }
    let removed=0;
    for (let id=0;id<count;id++) {
      const v=id*4, n=degree[id];
      if (n<4 || n>LIMIT || blocked[id] || (!hair && p[v+1]>face) ||
          matter[v+1]>63 || !fan(id,n)) continue;
      let best=-1, error=sq(.075/mm);
      for (let i=0;i<n;i++) {
        const a=ring[i]*4, b=ring[(i+(n>>1))%n]*4;
        const x=p[b]-p[a], y=p[b+1]-p[a+1], z=p[b+2]-p[a+2];
        const d=x*x+y*y+z*z;
        if (!d || d>sq(10/mm)) continue;
        const dx=p[v]-p[a], dy=p[v+1]-p[a+1], dz=p[v+2]-p[a+2];
        const t=(dx*x+dy*y+dz*z)/d;
        if (t<.25 || t>.75) continue;
        const miss=sq(dx-x*t)+sq(dy-y*t)+sq(dz-z*t);
        if (miss>=error || !matches(v,a,b,t) || !oriented(v,a,i,n)) continue;
        best=i; error=miss;
      }
      if (best<0) continue;
      into[id]=ring[best];
      for (let i=0;i<n;i++) blocked[ring[i]]=1;
      removed++;
    }
    if (!removed) break;
    let out=0;
    for (let i=0;i<size;i+=3) {
      let a=index[i],b=index[i+1],c=index[i+2];
      if (into[a]>=0) a=into[a];
      if (into[b]>=0) b=into[b];
      if (into[c]>=0) c=into[c];
      if (a===b || b===c || a===c) continue;
      index[out++]=a; index[out++]=b; index[out++]=c;
    }
    size=out;
  }
  // Compact all attributes in the same order. The input is owned by this job.
  into.fill(-1);
  for (let i=0;i<size;i++) into[index[i]]=0;
  let kept=0;
  for (let i=0;i<count;i++) if (into[i]===0) into[i]=kept++;
  for (let i=0;i<size;i++) index[i]=into[index[i]];
  const result={index:index.slice(0,size)};
  for (const [key,values] of Object.entries({p,normal,color,matter,uv,joints,weights})) {
    const stride=values.length/count, compact=new values.constructor(kept*stride);
    let k=0;
    for (let i=0;i<count;i++) if (into[i]>=0) {
      for (let j=0;j<stride;j++) compact[k++]=values[i*stride+j];
    }
    result[key]=compact;
  }
  return result;
}
