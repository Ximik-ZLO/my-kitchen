import {scaleIngredient} from './portions.js?v=2.1.0';
import {recipeQuantity} from './library.js?v=2.1.0';
import {sameRevision} from './revision.js?v=2.1.0';
import {productFamilyRules,productPreferenceRules} from './products.js?v=2.1.0';
// Recipe-specific advice only. No fallback by title, no automatic changes
// to the recipe, pantry, timers, menu, or persisted preferences.
const guideText=(x,max=1000)=>typeof x==='string'&&x.trim().length>0&&x.length<=max;
const guideInteger=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
const guideRecord=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const guideSources=new Set([
 'https://www.canada.ca/en/health-canada/services/general-food-safety-tips/safe-food-storage.html',
 'https://www.canada.ca/en/health-canada/services/general-food-safety-tips/food-safety-tips-leftovers.html',
 'https://www.foodsafety.gov/food-safety-charts/cold-food-storage-charts',
 'https://www.gov.uk/government/publications/home-food-fact-checker/home-food-fact-checker#rice'
]);
export function guideSourceURL(value){try{const u=new URL(value);return !u.username&&!u.password&&guideSources.has(u.href)?u.href:null;}catch{return null;}}
function guideDate(value){if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const t=Date.parse(value+'T00:00:00Z');return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===value;}
// Conservative limits already approved for these specific rule IDs. A new
// rule profile requires a review rather than silently accepting a larger limit.
const guideProfiles={
 boiled_eggs:{scope:'cooked_cold',hours:168,cool:120,freeze:0},
 cooked_egg_veg:{scope:'cooked',hours:72,cool:120,freeze:2},
 cooked_generic:{scope:'cooked',hours:48,cool:120,freeze:0},
 cooked_meat:{scope:'cooked',hours:72,cool:120,freeze:2},
 cooked_poultry:{scope:'cooked',hours:72,cool:120,freeze:2},
 cooked_rice:{scope:'cooked',hours:24,cool:60,freeze:0,rice:true},
 gravy:{scope:'cooked',hours:72,cool:120,freeze:4},
 soup:{scope:'cooked',hours:48,cool:120,freeze:4},
 stew:{scope:'cooked',hours:72,cool:120,freeze:2}
};
export function recipeStorageLinked(detail){return detail?.storageReady===true&&typeof detail.storageRuleId==='string'&&Object.hasOwn(guideProfiles,detail.storageRuleId);}
export function recipeStorageAdvice(detail,row){
 if(!recipeStorageLinked(detail)||!guideRecord(row)||row.id!==detail.storageRuleId)return null;
 const p=guideProfiles[row.id],d=row.data,url=guideSourceURL(row.source_url),hours=row.max_refrigerated_hours;
 if(!guideRecord(d)||d.version!==1||d.scope!==p.scope||!guideInteger(hours,1,p.hours)||d.plan_hours!==hours||!guideInteger(d.source_upper_hours,hours,10000)||!guideInteger(d.fridge_max_c,0,4)||!guideInteger(d.cool_within_minutes,1,p.cool)||d.require_actual_conditions_for_safety!==true||d.package_shorter_limit_wins!==true||!url||!guideText(row.source_name,80)||!guideDate(row.checked_on))return null;
 const hot=d.scope==='cooked';if(hot&&(!guideInteger(d.reheat_min_c,74,100)||d.portion_reheat_once!==true))return null;
 if(p.rice&&(d.thaw_method!=='refrigerator'||d.freeze_promptly_if_later!==true||!guideInteger(d.freeze_within_minutes,1,60)||d.eat_immediately_after_reheating!==true||d.freezer_max_c!==-18))return null;
 const freezerMonths=hot&&d.freeze_quality_only===true&&d.freezer_max_c===-18&&guideInteger(d.freeze_quality_months,1,p.freeze)?d.freeze_quality_months:null;
 return {hours,fridgeC:d.fridge_max_c,coolMinutes:d.cool_within_minutes,reheatC:hot?d.reheat_min_c:null,freezerMonths,rice:p.rice===true,freezeMinutes:p.rice?d.freeze_within_minutes:null,sourceName:row.source_name,sourceURL:url,checkedOn:row.checked_on,scope:d.scope};
}
export function recipeStoragePeriod(hours){return hours%24===0?hours/24+' сут.':hours+' ч';}
// Contract v1 in the existing JSONB field. Reviewed records are exact-recipe,
// exact-revision, explicit ratio/conditions; general aliases are never substitutes.
export function recipeSubstitutionAdvice(recipe,detail,rows,ingredients,preferences){
 if(!Array.isArray(rows)||!Array.isArray(ingredients)||!Array.isArray(preferences))return [];
 const byId=new Map(ingredients.filter(i=>i&&guideText(i.id,128)&&guideText(i.name,160)).map(i=>[i.id,i])),prefs=productFamilyRules(preferences.filter(guideRecord),ingredients.filter(guideRecord)),items=detail?.ingredients||[],options=new Map(),conflicts=new Set();
 for(const x of rows){
  if(!guideRecord(x)||x.reviewed!==true||x.recipe_id!==recipe?.id||![1,2].includes(x.level)||x.original_id===x.replacement_id||!guideText(x.source_note,500))continue;
  const r=x.rule,from=byId.get(x.original_id),to=byId.get(x.replacement_id),occurrences=items.filter(i=>i.ingredientId===x.original_id);
  if(!guideRecord(r)||r.version!==1||!sameRevision(r.recipe_revision,detail.recipeVersion)||!from||!to||!occurrences.length||r.applies_to!=='all_occurrences'||!guideText(r.context,400)||!guideText(r.instructions,1200)||!Array.isArray(r.exclusions)||r.exclusions.length>12||!r.exclusions.every(t=>guideText(t,300)))continue;
  const ratio=r.ratio;
  if(!guideRecord(ratio)||!Number.isFinite(ratio.from)||!Number.isFinite(ratio.to)||ratio.from<=0||ratio.to<=0||ratio.from>1000||ratio.to>1000||ratio.unit!=='same'||x.level===1&&ratio.from!==ratio.to)continue;
  // Check the whole hypothetical composition. The original is replaced
  // in every occurrence only for validation; no recipe object is mutated.
  const hypothetical=items.map(i=>i.ingredientId===from.id?{...i,name:to.name,ingredientId:to.id}:i);
  if(productPreferenceRules({ingredients:hypothetical},prefs).some(p=>['exclude','context'].includes(p.mode)))continue;
  const key=from.id+'\0'+to.id,option={original:from.name,replacement:to.name,level:x.level,from:ratio.from,to:ratio.to,context:r.context,instructions:r.instructions,exclusions:r.exclusions.slice(),source:x.source_note,occurrences:occurrences.length, quantities:occurrences.map(i=>({original:recipeQuantity(i).text,replacement:recipeQuantity(scaleIngredient(i,ratio.to/ratio.from)).text}))};
  if(conflicts.has(key))continue;if(options.has(key)&&JSON.stringify(options.get(key))!==JSON.stringify(option)){options.delete(key);conflicts.add(key);}else options.set(key,option);
 }
 return [...options.values()].sort((a,b)=>a.level-b.level||a.original.localeCompare(b.original,'ru')||a.replacement.localeCompare(b.replacement,'ru'));
}
