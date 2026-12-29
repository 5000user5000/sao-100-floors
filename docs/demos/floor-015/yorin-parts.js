// ai_assisted: true · human_reviewed: false
// Only this rig uses these packed layouts. Keep both the loader fallback
// and the original surface if a browser cannot start a module worker.
const layout = {
  p:['position',Int16Array,4], normal:['normal',Int16Array,4],
  color:['color',Uint16Array,4], matter:['_matter',Uint8Array,4],
  uv:['uv',Uint16Array,2], joints:['skinIndex',Uint8Array,4],
  weights:['skinWeight',Uint8Array,4]
};

function packed(g) {
  const count = g.attributes.position.count;
  if (!g.index || !(g.index.array instanceof Uint32Array)) return;
  const input = {index:g.index.array};
  for (const [key,[name,Type,stride]] of Object.entries(layout)) {
    const attr = g.attributes[name];
    const array = attr?.array;
    if (!(array instanceof Type) || array.length!==count*stride || attr.offset) return;
    input[key]=array;
  }
  return input;
}

function apply(g, data) {
  const count=data.p.length/4;
  for (const [key,[name]] of Object.entries(layout)) {
    const attr=g.attributes[name];
    const source=attr.isInterleavedBufferAttribute ? attr.data : attr;
    source.array=data[key];
    source.count=count;
  }
  g.index.array=data.index;
  g.index.count=data.index.length;
}

// Process pieces concurrently with subsequent downloads. Copy at most one
// source per worker so a failed worker never detaches the full-detail fallback.
export function createSurfaceQueue() {
  const lanes = [];
  let cursor=0, stopped=false;
  const limit = (globalThis.navigator?.hardwareConcurrency || 2) >= 6 ? 2 : 1;
  function stop() {
    stopped=true;
    for (const lane of lanes) {
      lane.worker.terminate();
      lane.finish?.();
    }
  }
  function run(lane, g, frame, hair) {
    if (stopped) return;
    const input=packed(g);
    if (!input) return;
    return new Promise(resolve => {
      lane.finish = () => {
        clearTimeout(timer);
        lane.finish=null;
        resolve();
      };
      const timer=setTimeout(stop,8000);
      lane.worker.onmessage = ({data}) => {
        if (!stopped) apply(g,data);
        lane.finish?.();
      };
      try {
        lane.worker.postMessage({...input,scale:frame.elements[0],offsetY:frame.elements[13],hair});
      } catch { stop(); }
    });
  }
  return {
    add(g,frame,hair) {
      if (stopped || typeof Worker==='undefined') return;
      if (lanes.length<limit) {
        try {
          const worker=new Worker(new URL('./yorin-worker.js',import.meta.url),{type:'module'});
          worker.onerror=stop;
          worker.onmessageerror=stop;
          lanes.push({worker,ready:Promise.resolve()});
        } catch { stop(); return; }
      }
      const lane=lanes[cursor++ % lanes.length];
      lane.ready=lane.ready.then(()=>run(lane,g,frame,hair));
      return lane.ready;
    },
    stop
  };
}
