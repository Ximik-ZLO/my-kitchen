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
// R19.1: visible > nearby > speculative, FIFO inside each class.
 // A spare request slot is reserved for a newly visible image. Route changes
 // discard obsolete queued work without invalidating session-owned cached blobs.
export function createPhotoQueue({fetchBlob,makeURL=blob=>URL.createObjectURL(blob),revoke=url=>URL.revokeObjectURL(url),warm=()=>{},onError=()=>{},limit=4,maxSpeculative=6}){
 limit=Math.max(1,Math.floor(limit));
 const urls=new Map(),pending=new Map(),jobs=[];let active=0,epoch=0;
 function pump(){while(active<limit&&jobs.length){
  let index=0;for(let i=1;i<jobs.length;i++)if(jobs[i].priority<jobs[index].priority)index=i;
  const job=jobs[index];if(job.priority>0&&active>=Math.max(1,limit-1))break;
  jobs.splice(index,1);if(job.epoch!==epoch){job.resolve(null);continue;}active++;
  Promise.resolve().then(()=>fetchBlob(job.path)).then(blob=>{
   if(job.epoch!==epoch)return null;
   const url=makeURL(blob);urls.set(job.path,url);
   try{warm(url)}catch{}
   return url;
  }).catch(e=>{if(job.epoch===epoch){try{onError(e)}catch{}}return null;}).then(url=>{
   if(pending.get(job.path)===job)pending.delete(job.path);
   active--;job.resolve(job.epoch===epoch?url:null);pump();
  });
 }}
 function request(path,{speculative=false,priority=speculative?2:0}={}){
  if(!path)return Promise.resolve(null);
  if(urls.has(path))return Promise.resolve(urls.get(path));
  priority=priority===0?0:priority===1?1:2;
  if(pending.has(path)){const job=pending.get(path);if(priority<job.priority){job.priority=priority;pump();}return job.promise;}
  if(priority===2&&jobs.filter(j=>j.priority===2).length>=maxSpeculative)return Promise.resolve(null);
  let resolve;const promise=new Promise(r=>resolve=r),job={path,epoch,promise,resolve,priority};pending.set(path,job);jobs.push(job);pump();return promise;
 }
 function setQueuedPriority(path,priority){const job=pending.get(path);if(!job||!jobs.includes(job))return false;job.priority=priority===0?0:priority===1?1:2;pump();return true;}
 function cancelQueued(){for(const job of jobs.splice(0)){if(pending.get(job.path)===job)pending.delete(job.path);job.resolve(null);}}
 function clear(){epoch++;for(const url of urls.values())revoke(url);urls.clear();cancelQueued();pending.clear();}
 return {urls,request,setQueuedPriority,cancelQueued,clear};
}
// The first three illustrated steps can start downloading before the user presses Start.
export function nextStepPhotos(steps,index=0,count=3){
 return steps.slice(Math.max(0,index),Math.max(0,index)+count).filter(s=>s.hasPhoto!==false&&s.photo).map(s=>s.photo);
}
export function visibleNotice(value){
 const t=String(value||'');
 return /^(Сохранено в Supabase|Сохраняем(?: оценку| меню)?[….]*|Готовка и отметка партии сохранены в Supabase\.|Меню сохранено в Supabase\.|Загружен сохранённый прогресс\.|Получен прогресс с другого устройства\.|Прогресс сохранён\.?|Оценка сохранена\.?|Сохранено\.?|Синхронизировано\.?)$/i.test(t)?'':t.replaceAll('Supabase','сервис');
}
