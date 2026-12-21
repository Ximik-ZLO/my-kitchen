import {sameRevision} from './revision.js?v=2.1.1';
// R16: use exact server snapshots, never reconstruct expected rows from UI.
import {menuWeekStart,menuUses} from './menu.js?v=2.1.1';
const menuWriteUuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const menuWriteFail=()=>{throw Error('Некорректный или устаревший снимок меню. Обновите данные.')};
export function menuRpcArgs(raw,op){
 if(raw?.menuWritable!==true||!op||!menuWriteUuid.test(op.id||'')&&op.kind!=='publish')return menuWriteFail();
 const batch=raw.cooking_batches?.find(x=>x.id===op.id);
 const item=raw.meal_plan_items?.find(x=>x.id===op.id);
 const week=d=>raw.meal_plans?.find(x=>x.week_start===d&&x.status==='published');
 if(op.kind==='mark'){
  if(!batch||typeof op.mark!=='boolean'||!op.expected)return menuWriteFail();
  return ['kitchen_mark_batch',{p_id:op.id,p_expected:op.expected,p_mark:op.mark}];
 }
 if(op.kind==='begin'){
  if(!batch||!op.expected||!menuWriteUuid.test(op.session||'')||op.progress?.phase!=='cooking'||op.progress.step!==0)return menuWriteFail();
  return ['kitchen_begin_batch',{p_id:op.id,p_expected:op.expected,p_session:op.session,p_progress:op.progress}];
 }
 if(op.kind==='replaceBatch'){
  if(!batch||!op.expected||!op.versions||!op.recipe||!Number.isFinite(Date.parse(op.version)))return menuWriteFail();
  return ['kitchen_replace_batch',{p_id:op.id,p_expected:op.expected,p_versions:op.versions,p_recipe:op.recipe,p_recipe_version:op.version}];
 }
 if(op.kind==='replaceBreakfast'){
  if(!item||item.meal!=='breakfast'||item.batch_id||!op.expected||!Number.isFinite(Date.parse(op.weekVersion))||!op.recipe||!Number.isFinite(Date.parse(op.version)))return menuWriteFail();
  return ['kitchen_replace_breakfast',{p_id:op.id,p_expected:op.expected,p_expected_week:op.weekVersion,p_recipe:op.recipe,p_version:op.version}];
 }
 if(op.kind==='publish'){
  const p=op.payload;
  if(!p||typeof p.p_week!=='string'||menuWeekStart(p.p_week)!==p.p_week||!Array.isArray(p.p_batches)||!Array.isArray(p.p_items)||!Array.isArray(p.p_purchases)||p.p_purchases.length!==2||!p.p_notes||week(p.p_week))return menuWriteFail();
  return ['kitchen_publish_week',{p_week:p.p_week,p_expected:p.p_expected??null,p_batches:p.p_batches,p_items:p.p_items,p_purchases:p.p_purchases,p_notes:p.p_notes}];
 }
 return menuWriteFail();
}
export function replacementContext(raw,id){
 const b=raw.cooking_batches.find(x=>x.id===id);
 if(!b||!['A','B'].includes(b.recipe_snapshot?.logical_slot))return null;
 const linked=raw.meal_plan_items.filter(x=>x.batch_id===id);
 const weeks=new Set([menuWeekStart(b.cook_on),...linked.map(x=>x.week_start)]);
 const versions=Object.fromEntries(raw.meal_plans.filter(x=>x.status==='published'&&weeks.has(x.week_start)).map(x=>[x.week_start,x.updated_at]));
 if(!linked.length||Object.keys(versions).length!==weeks.size||Object.values(versions).some(x=>!Number.isFinite(Date.parse(x))))return null;
 const expected=menuUses(b.cook_on,b.recipe_snapshot?.logical_slot);
 return {expected:structuredClone(b),versions,uses:expected.map(u=>({...u,published:linked.some(m=>m.meal_on===u.date&&m.meal===u.meal)}))};
}
export function menuWarnings(batch,date=null,meal=null){
 if(!batch?.actual_cook_at)return [];
 const r=batch.storage_details?.r15_actual_window;
 const msgs={meal_before_completion:'Приём пищи запланирован до фактического завершения готовки.',storage_limit_exceeded:'Плановый интервал превышает подтверждённый предел хранения.',unknown:'Недостаточно данных для проверки срока хранения.'};
 if(!r||!Array.isArray(r.meals)||!r.meals.length||!sameRevision(r.actual_at,batch.actual_cook_at))return [msgs.unknown];
 const uses=r.meals.filter(x=>(date===null||x.meal_on===date)&&(meal===null||x.meal===meal));
 if(!uses.length)return [msgs.unknown];
 return [...new Set(uses.map(x=>x.status==='within_time_limit'?null:msgs[x.status]||msgs.unknown).filter(Boolean))];
}
