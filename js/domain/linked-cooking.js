import {sameRevision} from './revision.js?v=2.1.0';
// R16.2: a linked session belongs to one exact server batch, never just a recipe.
import {menuWeekStart} from './menu.js?v=2.1.0';
import {cookingUuid} from './live-cooking.js?v=2.1.0';
export function linkedBatch(raw,context,recipe,detail,today){
 if(context?.kind!=='batch'||raw?.menuWritable!==true||!cookingUuid(context.batchId)||!recipe||!detail)return null;
 const b=raw.cooking_batches?.find(x=>x.id===context.batchId);
 if(!b||b.recipe_id!==recipe.id||b.cook_on!==today||b.actual_cook_at||Number(b.portions)!==4||!['main','side'].includes(b.slot))return null;
 if(!raw.meal_plans?.some(p=>p.week_start===menuWeekStart(b.cook_on)&&p.status==='published'))return null;
 if(!sameRevision(b.recipe_snapshot?.recipe_version,detail.recipeVersion)||detail.yieldUnit!=='adult_portion'||Number(detail.portions)!==4||!detail.steps?.length)return null;
 return b;
}
export function sameCookingTarget(active,recipeId,batchId=null){
 return !!active&&active.recipe_id===recipeId&&(active.batch_id??null)===batchId;
}
export function recoverLinkedStart(row,op,version){
 return !!row&&row.id===op.session&&row.batch_id===op.id&&row.recipe_id===op.expected.recipe_id&&sameRevision(row.recipe_version,version)&&['cooking','rating'].includes(row.phase);
}
export function linkedCompletionConfirmed(batch,sessionId){
 return !!batch?.actual_cook_at&&batch.storage_details?.r15_mark?.source==='auto'&&batch.storage_details.r15_mark.session_id===sessionId;
}
