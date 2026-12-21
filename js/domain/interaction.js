// R19: preserve the identities of the shared selection sets and visible cards.
export function replaceSelection(target, values){target.clear();for(const id of values)target.add(id);}
export function applySelection(snapshot, kind, id, on){
 const set=kind==='pin'?snapshot.pins:snapshot.favorites;
 if(on)set.add(id);else set.delete(id);
 if(kind==='favorite'&&!on)snapshot.pins.delete(id);
 return set.has(id);
}
export function confirmedSelection(snapshot,state){
 const ids=new Set(snapshot.recipes.map(r=>r.id));
 const favorites=(state.favorites||[]).filter(id=>ids.has(id));
 const pins=(state.preferences?.kitchen_v1?.pins||[]).filter(id=>favorites.includes(id));
 replaceSelection(snapshot.favorites,favorites);
 replaceSelection(snapshot.pins,pins);
}
// A session-owned, bounded and deduplicated image queue. Clearing invalidates
// outstanding requests, prevents late blob URLs leaking, and resolves queued jobs.
export function createPhotoQueue({fetchBlob,makeURL=blob=>URL.createObjectURL(blob),revoke=url=>URL.revokeObjectURL(url),warm=()=>{},onError=()=>{},limit=3,maxSpeculative=6}){
 const urls=new Map(),pending=new Map(),jobs=[];let active=0,epoch=0;
 function pump(){while(active<limit&&jobs.length){const job=jobs.shift();if(job.epoch!==epoch){job.resolve(null);continue;}active++;
  Promise.resolve().then(()=>fetchBlob(job.path)).then(blob=>{
   if(job.epoch!==epoch)return null;
   const url=makeURL(blob);urls.set(job.path,url);
   // Do not revoke displayed URLs during this session; the cap is applied to queued speculative loads.
   try{warm(url)}catch{}
   return url;
  }).catch(e=>{if(job.epoch===epoch)onError(e);return null}).then(url=>job.resolve(url)).finally(()=>{
   if(pending.get(job.path)===job)pending.delete(job.path);active--;pump();
  });
 }}
 function request(path,{speculative=false}={}){
  if(!path)return Promise.resolve(null);
  if(urls.has(path))return Promise.resolve(urls.get(path));
  if(pending.has(path)){const job=pending.get(path);if(!speculative&&jobs.includes(job)){jobs.splice(jobs.indexOf(job),1);jobs.unshift(job);}return job.promise;}
  if(speculative&&jobs.length>=maxSpeculative)return Promise.resolve(null);
  let resolve;const promise=new Promise(r=>resolve=r),job={path,epoch,promise,resolve};pending.set(path,job);if(speculative)jobs.push(job);else jobs.unshift(job);pump();return promise;
 }
 function clear(){epoch++;for(const url of urls.values())revoke(url);urls.clear();for(const job of jobs.splice(0))job.resolve(null);pending.clear();}
 return {urls,request,clear};
}
export function visibleNotice(value){
 const t=String(value||'');
 return /^(Сохранено в Supabase|Сохраняем(?: оценку| меню)?[….]*|Готовка и отметка партии сохранены в Supabase\.|Меню сохранено в Supabase\.|Загружен сохранённый прогресс\.|Получен прогресс с другого устройства\.|Прогресс сохранён\.?|Оценка сохранена\.?|Сохранено\.?|Синхронизировано\.?)$/i.test(t)?'':t.replaceAll('Supabase','сервис');
}
