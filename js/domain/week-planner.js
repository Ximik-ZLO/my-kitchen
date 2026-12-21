import {readBookTrash} from './book-trash.js?v=2.1.0';
import {sameRevision} from './revision.js?v=2.1.0';
// R16.3 — conservative client-side draft. PostgreSQL remains authoritative.
import {menuDate,menuWeekStart,menuWeekDays,menuUses} from './menu.js?v=2.1.0';
import {isCookingDay} from './calendar.js?v=2.1.0';
const plannerArr=v=>Array.isArray(v)?v:[];
const plannerClock=v=>typeof v==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const plannerMins=v=>Number(v.slice(0,2))*60+Number(v.slice(3));
const plannerElapsed=(d,u,h)=>(Date.parse(u.date+'T00:00:00Z')-Date.parse(d+'T00:00:00Z'))/3600000+(plannerMins(h[u.meal])-plannerMins(h.cook))/60;
const plannerSame=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const plannerUuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const plannerFail=reason=>({ok:false,reason});
export function draftWeek(raw,week,{today,events=[],initialDayConfirmed=false,makeId=()=>crypto.randomUUID(),maxNodes=50000}={}){
 try{if(menuWeekStart(week)!==week||menuDate(today)!==today||week<today)return plannerFail('Выберите будущую субботу или сегодняшнюю субботу.');}catch{return plannerFail('Некорректная дата недели.')}
 const published=plannerArr(raw.meal_plans).filter(p=>p.status==='published').sort((a,b)=>a.week_start.localeCompare(b.week_start));
 const old=plannerArr(raw.meal_plans).find(p=>p.week_start===week);
 if(old&&(old.status!=='draft'||!Number.isFinite(Date.parse(old.updated_at))||plannerArr(raw.meal_plan_items).some(i=>i.week_start===week)))return plannerFail('Неделя уже опубликована или черновик не пуст.');
 if(published.length&&menuDate(published.at(-1).week_start,7)!==week)return plannerFail('Следующая неделя должна продолжать последнюю опубликованную неделю.');
 const days=menuWeekDays(week),end=days.at(-1),initial=!published.length;
 if(plannerArr(raw.cooking_batches).some(b=>b.cook_on>=week&&b.cook_on<=end))return plannerFail('В этой неделе уже есть партии.');
 const prefs=raw.state?.preferences,h=prefs?.kitchen_v1?.hours,policy=prefs?.menu_policy;
 if(!h||!['cook','lunch','dinner'].every(k=>plannerClock(h[k])))return plannerFail('Подтвердите часы приготовления, обеда и ужина в настройках.');
 if(!Array.isArray(policy?.equipment)||!Array.isArray(policy?.excluded_food_groups)||!Array.isArray(raw.ingredients)||!Array.isArray(raw.ingredient_preferences)||!Array.isArray(raw.food_storage_rules)||!Array.isArray(raw.recipe_pairings))return plannerFail('Не получены проверенные справочники состава, предпочтений, техники, пар или хранения.');
 const ingredients=new Set(raw.ingredients.map(i=>i.id));
 const excluded=new Set(raw.ingredient_preferences.filter(p=>p.preference==='exclude'||p.preference==='context'||p.preference==='rare'||p.preference==='dislike').map(p=>p.ingredient_id));
 const blockedGroups=new Set(policy.excluded_food_groups);
 const rules=new Map(raw.food_storage_rules.map(r=>[r.id,r.max_refrigerated_hours]));
 const trash=readBookTrash(raw.state?.preferences);if(trash===null)return plannerFail('Не удалось проверить корзину книги.');const hidden=new Set(trash.map(x=>x.id));
 const allowed=new Map();
 for(const r of plannerArr(raw.recipes)){
  const d=r.data,v=d?.review?.r15,y=d?.yield;
  if(!r.id||hidden.has(r.id)||r.published!==true||r.is_draft!==false||r.deleted_at!==null||!Number.isFinite(Date.parse(r.updated_at))||d?.review?.menu_ready!==true||d.review.scaling_ready!==true||v?.composition_reviewed!==true||y?.reviewed!==true||y.unit!=='adult_portion'||![2,4].includes(y.amount))continue;
  if(!Array.isArray(d.ingredients)||!d.ingredients.length||!Array.isArray(d.equipment)||!d.equipment.every(e=>typeof e==='string'&&policy.equipment.includes(e))||!Array.isArray(v.food_groups)||!v.food_groups.length||v.food_groups.some(g=>typeof g!=='string'||!g||['unknown','unreviewed'].includes(g)||blockedGroups.has(g)))continue;
  const ids=[...new Set(d.ingredients.map(i=>i?.ingredient_id))].sort();
  if(ids.some(id=>typeof id!=='string'||!ingredients.has(id)||excluded.has(id))||!plannerSame(ids,v.ingredient_ids))continue;
  let limit=null;
  if(y.amount===4){const n=v.storage_limit_hours,rule=rules.get(r.storage_rule_id);if(d.review.storage_ready!==true||!Number.isInteger(n)||n<=0||n>999||!Number.isFinite(rule)||rule<=0)continue;limit=Math.min(n,rule);if(v.food_groups.includes('rice')||ids.includes('rice'))limit=Math.min(limit,24);}
  allowed.set(r.id,{...r,amount:y.amount,limit});
 }
 const recipes=[...allowed.values()];
 if(!recipes.length)return plannerFail('Нет рецептов с подтверждённым составом, выходом и хранением.');
 const history=new Set(plannerArr(events).filter(e=>e.completed_at&&e.recipe_id).map(e=>e.recipe_id));
 // Explicit favorite is a familiarity signal only when there is no actual history.
 const familiar=history.size?history:new Set(plannerArr(raw.state?.favorites));
 const scores=new Map(plannerArr(raw.recipe_feedback).map(r=>[r.recipe_id,Number(r.rating)||0]));
 const sort=(a,b)=>(scores.get(b.id)||0)-(scores.get(a.id)||0)||a.id.localeCompare(b.id);
 const adjacent=new Set(plannerArr(raw.cooking_batches).filter(b=>b.slot==='main'&&b.cook_on>=menuDate(week,-7)&&b.cook_on<week).map(b=>b.recipe_id));
 const pairs=new Map();
 for(const p of raw.recipe_pairings){if(!pairs.has(p.main_recipe_id))pairs.set(p.main_recipe_id,new Set());pairs.get(p.main_recipe_id).add(p.side_recipe_id);}
 const fits=(r,d,slot)=>menuUses(d,slot).every(u=>{const x=plannerElapsed(d,u,h);return x>=0&&x<=r.limit});
 const occupied=new Map(days.map(d=>[d,new Set()]));
 const taken=new Set(),items=[],batches=[],slots=[];
 const put=(d,meal,r,batch_id=null,component='main',first=false)=>{const o=occupied.get(d);if(!o||o.has(r.id)||items.some(i=>i.meal_on===d&&i.meal===meal&&i.component===component))return false;o.add(r.id);items.push({meal_on:d,meal,component,recipe_id:r.id,batch_id,recipe_version:r.updated_at,...(first?{initial_day_confirmed:true}:{})});return true};
 const restore=n=>{while(items.length>n){const i=items.pop();occupied.get(i.meal_on).delete(i.recipe_id)}};
 // Carry over only actual published origin batches; do not fabricate previous-week meals.
 const carried=plannerArr(raw.cooking_batches).filter(b=>b.cook_on<week&&b.cook_on>=menuDate(week,-2));
 for(const b of carried){
  const slot=b.recipe_snapshot?.logical_slot;
  if(!['A','B'].includes(slot))return plannerFail('У предыдущей партии отсутствует подтверждённый слот.');
  const uses=menuUses(b.cook_on,slot).filter(u=>u.date>=week&&u.date<=end);
  if(!uses.length)continue;
  const r=allowed.get(b.recipe_id);
  const planned=Date.parse(b.cook_on+'T'+h.cook+':00+03:00'),actual=Date.parse(b.actual_cook_at||b.planned_cook_at);
  if(!r||r.amount!==4||(b.slot==='main'?!['main','standalone'].includes(r.kind):r.kind!=='side')||r.limit!==b.recipe_snapshot?.limit_hours||!sameRevision(r.updated_at,b.recipe_snapshot?.recipe_version)||!plannerUuid.test(b.id)||!published.some(p=>p.week_start===menuWeekStart(b.cook_on))||Number(b.portions)!==4||!['main','side'].includes(b.slot)||!isCookingDay(b.cook_on)||Date.parse(b.planned_cook_at)!==planned||!Number.isFinite(actual)||menuUses(b.cook_on,slot).some(u=>{const x=(Date.parse(u.date+'T'+h[u.meal]+':00+03:00')-actual)/3600000;return x<0||x>r.limit}))return plannerFail('Резерв предыдущей недели не соответствует текущим условиям.');
  for(const u of uses)if(!put(u.date,u.meal,r,b.id,b.slot))return plannerFail('Конфликт резервов предыдущей недели.');
 }
 for(const i of items){
  const companion=items.find(x=>x.meal_on===i.meal_on&&x.meal===i.meal&&x.component!==i.component);
  const r=allowed.get(i.recipe_id);
  if(i.component==='side'){
   const a=carried.find(b=>b.id===companion?.batch_id),b=carried.find(b=>b.id===i.batch_id);
   if(!a||!b||a.cook_on!==b.cook_on||a.recipe_snapshot.logical_slot!==b.recipe_snapshot.logical_slot||!pairs.get(companion.recipe_id)?.has(i.recipe_id))return plannerFail('Сочетание в резерве больше не подтверждено.');
  }else if(r.kind==='main'&&!companion)return plannerFail('В резерве отсутствует обязательный гарнир.');
 }
 for(const d of days)if(isCookingDay(d))for(const slot of ['A','B'])slots.push({d,slot,uses:menuUses(d,slot).filter(u=>u.date<=end)});
 const mainSlots=new Set(items.filter(i=>i.component==='main').map(i=>i.meal_on+'/'+i.meal));
 for(const s of slots)for(const u of s.uses){const k=u.date+'/'+u.meal;if(mainSlots.has(k))return plannerFail('Пересечение партий.');mainSlots.add(k)}
 const missing=days.flatMap(d=>['lunch','dinner'].filter(m=>!mainSlots.has(d+'/'+m)).map(meal=>({d,meal})));
 if(missing.length&&(!initial||missing.some(x=>x.d!==week)))return plannerFail('Старт недели требует подтверждённых остатков предыдущих партий. Выберите подходящую первую субботу.');
 if(missing.length&&!initialDayConfirmed)return plannerFail('Для первого дня подтвердите отдельный свежий приём пищи на 2 порции.');
 const mains=recipes.filter(r=>r.amount===4&&['main','standalone'].includes(r.kind)&&!adjacent.has(r.id)).sort(sort);
 const sides=recipes.filter(r=>r.amount===4&&r.kind==='side').sort(sort);
 const breakfast=recipes.filter(r=>r.amount===2&&r.kind==='breakfast').sort(sort);
 const fresh=recipes.filter(r=>r.amount===2&&r.kind==='standalone').sort(sort);
 const wanted=Math.round(slots.length*.7);
 let nodes=0,solution=null;
 function complete(i){
  if(++nodes>maxNodes)return false;
  const extras=[...missing.map(x=>({...x,choices:fresh,first:true})),...days.map(d=>({d,meal:'breakfast',choices:breakfast,first:false}))];
  if(i===extras.length)return true;
  const x=extras[i];
  // Prefer a different breakfast from yesterday and balance usage within the
  // week; retain rating/ID ordering as the tie-breaker. Backtracking still
  // considers all eligible recipes, including the sole available breakfast.
  const breakfastUses=r=>items.filter(j=>j.meal==='breakfast'&&j.recipe_id===r.id).length;
  const previous=items.find(j=>j.meal==='breakfast'&&j.meal_on===menuDate(x.d,-1))?.recipe_id;
  const choices=x.meal==='breakfast'?[...x.choices].sort((a,b)=>Number(a.id===previous)-Number(b.id===previous)||breakfastUses(a)-breakfastUses(b)||sort(a,b)):x.choices;
  for(const r of choices){const n=items.length;if(put(x.d,x.meal,r,null,'main',x.first)&&complete(i+1))return true;restore(n);}return false;
 }
 function search(i,known,target){
  if(++nodes>maxNodes||known>target||known+slots.length-i<target)return false;
  const available=mains.filter(r=>!taken.has(r.id)),remaining=slots.length-i;
  const knownLeft=available.filter(r=>familiar.has(r.id)).length;
  if(target-known>knownLeft||remaining-(target-known)>available.length-knownLeft)return false;
  if(i===slots.length){const n=items.length;if(complete(0))return true;restore(n);return false;}
  const s=slots[i];
  for(const r of mains){
   if(nodes>maxNodes)return false;
   if(taken.has(r.id)||familiar.has(r.id)&&known===target||!familiar.has(r.id)&&target-known===slots.length-i||!fits(r,s.d,s.slot))continue;
   const companions=r.kind==='main'?sides.filter(x=>pairs.get(r.id)?.has(x.id)&&fits(x,s.d,s.slot)):[null];
   for(const side of companions){
    const n=items.length,nb=batches.length;
    const add=(x,component)=>{const id=makeId();if(!plannerUuid.test(id)||batches.some(b=>b.id===id)||plannerArr(raw.cooking_batches).some(b=>b.id===id))return false;batches.push({id,recipe_id:x.id,cook_on:s.d,slot:component,logical_slot:s.slot,recipe_version:x.updated_at});return s.uses.every(u=>put(u.date,u.meal,x,id,component));};
    taken.add(r.id);if(add(r,'main')&&(!side||add(side,'side'))&&search(i+1,known+Number(familiar.has(r.id)),target))return true;
    taken.delete(r.id);restore(n);batches.length=nb;
   }
  }
  return false;
 }
 // 70/30 is a target, not permission to relax dietary or storage constraints.
 const possibleKnown=mains.filter(r=>familiar.has(r.id)).length;
 const targets=Array.from({length:slots.length+1},(_,i)=>i).filter(n=>n<=possibleKnown&&slots.length-n<=mains.length-possibleKnown).sort((a,b)=>Math.abs(a-wanted)-Math.abs(b-wanted)||b-a);
 for(const target of targets){if(search(0,0,target)){solution=target;break;}if(nodes>maxNodes)break;}
 if(solution===null)return plannerFail(nodes>maxNodes?'Достигнут лимит поиска; сократите набор или уточните данные.':'Недостаточно совместимых рецептов для полной недели без повторов и нарушений хранения.');
 return {ok:true,week,known:solution,total:slots.length,target:wanted,initialDayConfirmed:missing.length>0,
  p_expected:old?.updated_at??null,p_batches:batches,p_items:items.sort((a,b)=>a.meal_on.localeCompare(b.meal_on)||['breakfast','lunch','dinner'].indexOf(a.meal)-['breakfast','lunch','dinner'].indexOf(b.meal)||a.component.localeCompare(b.component)),
  warnings:solution===wanted?[]:['Ориентир 70/30 недостижим с текущим набором; показано ближайшее допустимое соотношение.'],
  purchaseStatus:'unverified'};
}
