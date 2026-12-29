// MIT · ai_assisted: true · human_reviewed: true
// Only the local fishing ledger lives here. The shared tower save and
// opaque legacy saves are never replaced. No open handles between casts.
export function creelTransaction(key,edit){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('laurel-054-fishing',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('creels');
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>{
      const db=request.result;
      try{
        const tx=db.transaction('creels','readwrite'),store=tx.objectStore('creels');
        let next,error;
        tx.onabort=()=>reject(error||tx.error||Error('Creel transaction aborted'));
        tx.oncomplete=()=>resolve(next);
        const current=store.get(key);
        current.onsuccess=()=>{
          try{
            // A localStorage cache can be stale across tabs even when a
            // navigator.locks request succeeds. Import it only on first use.
            const initial=current.result===undefined?localStorage.getItem(key):current.result;
            next=edit(initial);
            if(next.write)store.put(next.write,key);
          }catch(e){error=e;tx.abort()}
        };
      }catch(e){reject(e)}
      finally{db.close()}
    };
  });
}
