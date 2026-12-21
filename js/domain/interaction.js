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
export function createPhotoQueue({fetchBlob,makeURL=blob=>URL.createObjectURL(blob),revoke=url=>URL.revokeObjectURL(url),warm=()=>{},onError=()=>{},onSettled=()=>{},limit=4,maxSpeculative=6,maxEntries=128,maxBytes=24*1024*1024}){
 limit=Math.max(1,Math.floor(limit));
 const urls=new Map(),sizes=new Map(),pending=new Map(),jobs=[];let bytes=0;let active=0,epoch=0;
 function pump(){while(active<limit&&jobs.length){
  let index=0;for(let i=1;i<jobs.length;i++)if(jobs[i].priority<jobs[index].priority)index=i;
  const job=jobs[index];if(job.priority>0&&active>=Math.max(1,limit-1)&&limit>1)break;
  jobs.splice(index,1);if(job.epoch!==epoch){job.resolve(null);continue;}active++;
  Promise.resolve().then(()=>job.epoch===epoch?fetchBlob(job.path):null).then(blob=>{
   if(job.epoch!==epoch)return null;
   const url=makeURL(blob);urls.set(job.path,url);const size=Number.isFinite(blob?.size)?blob.size:0;sizes.set(job.path,size);bytes+=size;
   if(job.priority>0)try{warm(url)}catch{}
   return url;
  }).catch(e=>{if(job.epoch===epoch){try{onError(e)}catch{}}return null;}).then(url=>{
   if(pending.get(job.path)===job)pending.delete(job.path);
   active--;job.resolve(job.epoch===epoch?url:null);if(job.epoch===epoch)try{onSettled()}catch{}pump();
  });
 }}
 function cached(path){if(!urls.has(path))return null;const url=urls.get(path);urls.delete(path);urls.set(path,url);return url;}
 function request(path,{speculative=false,priority=speculative?2:0}={}){
  if(!path)return Promise.resolve(null);
  if(urls.has(path))return Promise.resolve(cached(path));
  priority=priority===0?0:priority===1?1:2;
  if(pending.has(path)){const job=pending.get(path);if(priority<job.priority){job.priority=priority;pump();}return job.promise;}
  if(priority===2&&jobs.filter(j=>j.priority===2).length>=maxSpeculative)return Promise.resolve(null);
  let resolve;const promise=new Promise(r=>resolve=r),job={path,epoch,promise,resolve,priority};pending.set(path,job);jobs.push(job);pump();return promise;
 }
 function setQueuedPriority(path,priority){const job=pending.get(path);if(!job||!jobs.includes(job))return false;job.priority=priority===0?0:priority===1?1:2;pump();return true;}
 function cancelQueued(){for(const job of jobs.splice(0)){if(pending.get(job.path)===job)pending.delete(job.path);job.resolve(null);}}
 // Only prune URLs not used by current DOM. Live images must remain valid.
 function prune(protectedURLs=new Set()){for(const [path,url] of urls){if(urls.size<=maxEntries&&bytes<=maxBytes)break;if(protectedURLs.has(url))continue;urls.delete(path);bytes-=sizes.get(path)||0;sizes.delete(path);revoke(url);}}
 function stats(){return {entries:urls.size,bytes,active,queued:jobs.length};}
 function clear(){epoch++;for(const url of urls.values())revoke(url);urls.clear();sizes.clear();bytes=0;cancelQueued();pending.clear();}
 return {urls,cached,request,setQueuedPriority,cancelQueued,prune,stats,clear};
}
// The first three illustrated steps can start downloading before the user presses Start.
export function nextStepPhotos(steps,index=0,count=3){
 return steps.slice(Math.max(0,index),Math.max(0,index)+count).filter(s=>s.hasPhoto!==false&&s.photo).map(s=>s.photo);
}
export function visibleNotice(value){
 const t=String(value||'');
 return /^(Сохранено в Supabase|Сохраняем(?: оценку| меню)?[….]*|Готовка и отметка партии сохранены в Supabase\.|Меню сохранено в Supabase\.|Загружен сохранённый прогресс\.|Получен прогресс с другого устройства\.|Прогресс сохранён\.?|Оценка сохранена\.?|Сохранено\.?|Синхронизировано\.?)$/i.test(t)?'':t.replaceAll('Supabase','сервис');
}

// iOS may still zoom when tapping non-interactive whitespace inside a scroll
// surface. Only cancel a second stationary background touch, not pinch,
// scroll, or repeated taps on controls.
export function installBackgroundDoubleTapGuard(doc){
 let start=null,last=null;
 const interactive=t=>!!t?.closest?.('button,a,input,select,textarea,summary,label,[role="button"],[role="link"],[role="checkbox"],[role="switch"],[contenteditable]:not([contenteditable="false"])');
 const reset=()=>{start=null;last=null;};
 const near=(a,b,n)=>Math.hypot(a.x-b.x,a.y-b.y)<=n;
 const point=t=>({x:t.clientX,y:t.clientY});
 doc.addEventListener('touchstart',e=>{if(e.touches.length!==1||interactive(e.target)){reset();return}start={...point(e.touches[0]),at:e.timeStamp};},{passive:true,capture:true});
 doc.addEventListener('touchmove',e=>{if(e.touches.length!==1||!start||!near(start,point(e.touches[0]),12))reset();},{passive:true,capture:true});
 doc.addEventListener('touchcancel',reset,{passive:true,capture:true});
 doc.addEventListener('touchend',e=>{if(!start||e.touches.length||e.changedTouches.length!==1||interactive(e.target)){reset();return}const p={...point(e.changedTouches[0]),at:e.timeStamp};if(!near(start,p,12)||p.at-start.at>250){reset();return}start=null;if(last&&p.at-last.at>=0&&p.at-last.at<330&&near(last,p,28)){if(e.cancelable)e.preventDefault();last=null;}else last=p;},{passive:false,capture:true});
}
