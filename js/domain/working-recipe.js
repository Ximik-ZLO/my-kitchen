import {scaleRecipeDetail,validPortionTarget,portionLimits} from './portions.js?v=2.1.2';
import {sameRevision} from './revision.js?v=2.1.2';
import {productFamilyRules,productPreferenceRules} from './products.js?v=2.1.2';
const copy=x=>JSON.parse(JSON.stringify(x));
const record=x=>x&&typeof x==='object'&&!Array.isArray(x);
const str=(x,n=1200)=>typeof x==='string'&&x.length<=n;
const name=x=>str(x,160)&&x.trim().length>0;
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(x);
const safeId=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const stable=x=>Array.isArray(x)?x.map(stable):record(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
export const sameVariant=(a,b)=>JSON.stringify(stable(a??null))===JSON.stringify(stable(b??null));
export function validVariant(v,id,revision,target){
 if(!record(v)||v.version!==2||v.kind!=='exact_variant'||v.reviewed!==true||v.reviewMethod!=='recipe_text_review'||!uuid(v.id)||v.recipeId!==id||!safeId(id)||!sameRevision(v.recipeVersion,revision)||v.target!==target||!safeId(v.originalId)||!safeId(v.replacementId)||v.originalId===v.replacementId||!name(v.original)||!name(v.replacement)||!str(v.summary)||!v.summary.trim())return false;
 const d=v.detail;
 if(!record(d)||!sameRevision(d.recipeVersion,revision)||!validPortionTarget(d,target)||portionLimits(d).base!==target||!str(d.title,300)||!str(d.description,4000)||!str(d.notes,6000)||!Array.isArray(d.ingredients)||!d.ingredients.length||d.ingredients.length>100||!Array.isArray(d.steps)||!d.steps.length||d.steps.length>100)return false;
 if(!d.ingredients.every(i=>record(i)&&name(i.name)&&safeId(i.ingredientId)&&str(i.unit,160)&&str(i.note,1000)&&(i.qty===null||typeof i.qty==='number'&&Number.isFinite(i.qty)&&i.qty>=0||typeof i.qty==='string'&&/^\d+(?:[.,]\d+)?[–-]\d+(?:[.,]\d+)?$/.test(i.qty))))return false;
 if(d.ingredients.some(i=>i.ingredientId===v.originalId)||!d.ingredients.some(i=>i.ingredientId===v.replacementId))return false;
 if(!d.steps.every(s=>record(s)&&str(s.title,300)&&str(s.text,6000)&&s.text.trim()&&str(s.tip,3000)&&str(s.doneness,3000)&&(s.temperature===null||Number.isFinite(s.temperature))&&Array.isArray(s.timers)&&s.timers.length<=20&&s.timers.every(t=>record(t)&&str(t.title,200)&&Number.isInteger(t.seconds)&&t.seconds>=1&&t.seconds<=86400&&(t.max===null||Number.isInteger(t.max)&&t.max>=t.seconds&&t.max<=86400))&&str(s.photo,1000)&&typeof s.hasPhoto==='boolean'&&!s.actions&&!s.ingredientRefs))return false;
 return new TextEncoder().encode(JSON.stringify(v)).length<=48000;
}
export function buildWorkingRecipe(id,original,target,selected=[]){
 if(!original||!Array.isArray(original.ingredients)||!Array.isArray(original.steps)||!validPortionTarget(original,target))return {ok:false,reason:'invalid_recipe_or_portions'};
 if(!Array.isArray(selected)||selected.length>1)return {ok:false,reason:'unverified_combination'};
 if(!selected.length)return {ok:true,recipe:scaleRecipeDetail(id,copy(original),target)};
 const v=selected[0];
 if(target!==portionLimits(original).base||!validVariant(v,id,original.recipeVersion,target)||!original.ingredients.some(i=>i.ingredientId===v.originalId))return {ok:false,reason:'unverified_rule'};
 // Do not combine independently reviewed variants; full recipe is the source of truth.
 return {ok:true,recipe:copy(v.detail),variant:copy(v)};
}
export function executableVariants(recipe,detail,target,data){
 const rows=data?.substitutions,registry=data?.ingredients,prefs=data?.preferences;
 if(!Array.isArray(rows)||!Array.isArray(registry)||!Array.isArray(prefs))return [];
 const rules=productFamilyRules(prefs,registry),ids=new Set(registry.map(i=>i.id)),seen=new Set(),result=[];
 for(const row of rows){
  const v=row?.rule;
  if(row?.reviewed!==true||row.recipe_id!==recipe.id||row.id!==v?.id||row.original_id!==v?.originalId||row.replacement_id!==v?.replacementId||!ids.has(v.originalId)||!ids.has(v.replacementId)||seen.has(v.id))continue;
  const built=buildWorkingRecipe(recipe.id,detail,target,[v]);
  if(!built.ok||productPreferenceRules(built.recipe,rules).some(p=>['exclude','context'].includes(p.mode)))continue;
  seen.add(v.id);result.push(built.variant);
 }
 return result;
}
export function savedWorkingRecipe(row,original){
 if(!row)return null;
 const v=row.progress?.variant,target=row.progress?.portionTarget??(original?portionLimits(original).base:null);
 if(v)return validVariant(v,row.recipe_id,row.recipe_version,target)?copy(v.detail):null;
 return original&&sameRevision(row.recipe_version,original.recipeVersion)&&validPortionTarget(original,target)?scaleRecipeDetail(row.recipe_id,original,target):null;
}
