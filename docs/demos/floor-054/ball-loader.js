// MIT · ai_assisted: true · human_reviewed: true
// Only for audited static packages from simready-props. No external paths or CDN.
export async function loadProps(THREE, loader, scene, url) {
  const base = new URL(url, document.baseURI);
  if (base.origin !== location.origin) throw Error('Expected a local scene');
  async function get(u) {
    const res = await fetch(u,{mode:'same-origin',redirect:'error'});
    if (!res.ok) throw Error('HTTP '+res.status+' '+u.pathname);
    return res;
  }
  const data = await (await get(base)).json();
  if (data.generator !== 'simready-props/1' || data.units !== 'm' || data.up !== 'Y') throw Error('Unknown scene format');
  const root = new THREE.Group(), models = new Map(), boxes = new Map();
  const size = new THREE.Vector3();
  function dispose() {
    root.removeFromParent();
    const trash = new Set();
    for (const model of models.values()) model.traverse(o=>{
      if (!o.isMesh) return;
      trash.add(o.geometry);
      for (const m of [o.material].flat()) {
        trash.add(m);
        for (const value of Object.values(m)) if (value?.isTexture) trash.add(value);
      }
    });
    trash.forEach(r=>{r.dispose();r.source?.data?.close?.()});
    boxes.clear(); models.clear(); root.clear();
  }
  try {
    for (const a of Object.values(data.assets)) {
      if (!/^[a-zA-Z0-9_-]+$/.test(a.id) || a.file !== a.id+'.glb') throw Error('Invalid asset path');
      const raw = await (await get(new URL(a.file,base))).arrayBuffer();
      if (raw.byteLength!==a.bytes) throw Error('Truncated '+a.file);
      if (globalThis.crypto?.subtle) {
        const hash = new Uint8Array(await crypto.subtle.digest('SHA-256',raw));
        if (Array.from(hash,b=>b.toString(16).padStart(2,'0')).join('')!==a.sha256) throw Error('Checksum failed '+a.file);
      }
      const source = (await loader.parseAsync(raw,'')).scene;
      models.set(a.id,source);
      const box = new THREE.Box3().setFromObject(source,true);
      box.getSize(size);
      if (Math.abs(box.min.y)>.0001 || size.distanceTo(new THREE.Vector3(...a.dimensions))>.0001)
        throw Error('Incorrect base or size '+a.file);
    }
    for (const i of data.instances) {
      const object = models.get(i.asset).clone();
      object.position.set(...i.position);
      object.name = i.id; object.rotation.y = i.yaw;
      root.add(object);
      boxes.set(i.id,new THREE.Box3().setFromObject(object,true));
    }
    scene.add(root);
    return {data,root,boxes,dispose};
  } catch(e) { dispose(); throw e }
}

// Ground-plane collision. Use a short step (less than the smallest radius).
export function slide(body,dx,dz,discs,padding=.26) {
  body.x+=dx; body.z+=dz;
  for (const disc of discs) {
    const x=body.x-disc.x, z=body.z-disc.z, length=Math.hypot(x,z);
    const r=padding+disc.radius;
    if (length<r) {
      body.x=disc.x+(length ? x/length : 1)*r;
      body.z=disc.z+(length ? z/length : 0)*r;
    }
  }
}
