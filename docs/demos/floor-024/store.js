// Everything this floor keeps in the browser goes through here. A store only has to offer getItem and setItem.
// Reading and writing throw when the browser refuses, and each caller then plays on without a record.
export const keys = {hero:'floor-024:hero',map:'floor-024:map',flags:'floor-024:flags',settings:'floor-024:settings'};

export const openLocalStore = async () => {
  try {
    const storage = globalThis.localStorage;
    storage.getItem(keys.map);
    return storage;
  } catch {
    const memory = new Map();
    return {memoryOnly:true,getItem:key => memory.get(key) ?? null,setItem:(key,value) => { memory.set(key,String(value)); }};
  }
};
