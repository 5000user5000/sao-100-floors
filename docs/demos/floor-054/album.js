// MIT · ai_assisted: true · human_reviewed: false
// The inn's album is deliberately separate from the tower save. Whole PNGs
// are stored only on request. Never rotate out an older picture silently.
const limit=12;
function transact(operation,photo){
  return new Promise((resolve,reject)=>{
    const open=indexedDB.open('laurel-054-album',1);
    open.onupgradeneeded=()=>open.result.createObjectStore('prints',{autoIncrement:true,keyPath:'id'});
    open.onerror=()=>reject(open.error);
    open.onsuccess=()=>{
      const db=open.result;
      try{
        const tx=db.transaction('prints',operation==='list'?'readonly':'readwrite');
        const shelf=tx.objectStore('prints');
        let result;
        tx.oncomplete=()=>resolve(result);
        tx.onabort=()=>reject(tx.error);
        if(operation==='add'){
          const count=shelf.count();
          count.onsuccess=()=>{
            result=count.result<limit;
            if(result)shelf.add(photo);
          };
        }else if(operation==='remove')shelf.delete(photo.id);
        else{
          const list=shelf.getAll();
          list.onsuccess=()=>{result=list.result.reverse()};
        }
      }finally{db.close()}
    };
  });
}

export function createAlbum(practice){
  let prints=[],serial=0,modal;
  async function store(op,photo){
    if(!practice)return transact(op,photo);
    if(op==='list')return prints.slice();
    if(op==='remove'){prints=prints.filter(x=>x.id!==photo.id);return}
    if(prints.length>=limit)return false;
    prints.unshift({...photo,id:++serial});
    return true;
  }
  async function keep(blob,title){
    if(!blob?.size)throw Error('Empty print');
    const ok=await store('add',{title,blob,at:Date.now()});
    const en=document.documentElement.lang==='en';
    return !ok?(en?'Album full · download instead':'相簿已滿，請下載'):
      practice?(en?'Kept for practice only':'僅本次練習保留'):(en?'Kept at the inn':'已收入旅店相簿');
  }
  function show(L,done){
    if(modal)return;
    const box=modal=document.createElement('dialog');
    box.id='inn-album';
    box.setAttribute('aria-label',L('旅店相簿','Inn album'));
    const button=(id,label)=>'<button data-print="'+id+'">'+label+'</button>';
    box.innerHTML='<header><div><small>054　 /　 AFTERGLOW INN</small><h2>'+L('旅店相簿','Guest album')+'</h2></div>'+
      button('exit',L('闔上　Esc','Close　Esc'))+'</header><figure><img hidden alt=""><figcaption aria-live="polite">…</figcaption></figure>'+
      '<footer>'+button('prev','← '+L('前一張','Previous'))+button('next',L('下一張','Next')+' →')+
      button('save',L('下載照片','Download PNG'))+button('delete',L('移除','Remove'))+button('confirm',L('確定移除這張？','Confirm removal?'))+'</footer>';
    const img=box.querySelector('img'),caption=box.querySelector('figcaption');
    const b=id=>box.querySelector('[data-print="'+id+'"]');
    let entries=[],index=0,url=null,confirm=false,pending=false;
    function release(){
      if(url)URL.revokeObjectURL(url);
      url=null;img.hidden=true;img.removeAttribute('src');
    }
    function present(message){
      if(!box.open)return;
      release();confirm=false;
      const item=entries[index];
      b('prev').disabled=b('next').disabled=entries.length<2;
      b('delete').disabled=b('save').disabled=!item;
      b('confirm').hidden=true;
      if(!item){
        caption.textContent=message||L('相簿還空著。去主街、湖邊、白尾崖或舞會按 V 合照，再選「收入旅店相簿」。',
          'Press V in town, at the lake, at the bluff or at the ball. Choose “Keep in album”.');
        return;
      }
      url=URL.createObjectURL(item.blob);
      img.src=url;img.alt=item.title;img.hidden=false;
      caption.textContent=(index+1)+' / '+entries.length+'　'+item.title+
        '　'+new Date(item.at).toLocaleDateString(document.documentElement.lang);
    }
    box.onkeydown=e=>{if(e.repeat&&['Enter','NumpadEnter','Space'].includes(e.code))e.preventDefault()};
    box.onclose=()=>{release();box.remove();modal=null;done()};
    box.onclick=async e=>{
      const key=e.target.dataset.print;
      if(key==='exit')return box.close();
      if(!entries.length||pending||!key||e.detail>1)return;
      const item=entries[index];
      if(key==='save'){
        const link=document.createElement('a');
        link.download='Laurel-054-'+item.at+'.png';link.href=url;link.click();
      }else if(key==='delete'){
        confirm=!confirm;
        b('confirm').hidden=!confirm;
      }else if(key==='confirm'&&confirm){
        b('exit').focus();
        pending=true;
        try{
          await store('remove',item);
          entries.splice(index,1);index=Math.max(0,Math.min(index,entries.length-1));present();
        }catch{caption.textContent=L('無法移除。請重新開啟相簿。','Cannot remove. Reopen the album.')}
        finally{pending=false}
      }else{
        index=(index+(key==='prev'?-1:1)+entries.length)%entries.length;
        present();
      }
    };
    document.body.append(box);box.showModal();present('…');
    store('list').then(items=>{entries=items;present()})
      .catch(()=>present(L('無法讀取相簿，請檢查瀏覽器儲存設定。','Check browser storage to read your photos.')));
  }
  return {show,keep,get busy(){return !!modal},dispose(){modal?.close();prints=[]}};
}
