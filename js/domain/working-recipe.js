// Pure, fail-closed foundation. No legacy advisory rule is executable.
import {scaleRecipeDetail,validPortionTarget} from './portions.js';
import {sameRevision} from './revision.js';
export function buildWorkingRecipe(id,original,target,selected=[]){
 if(!original||!Array.isArray(original.ingredients)||!Array.isArray(original.steps)||!validPortionTarget(original,target))return {ok:false,reason:'invalid_recipe_or_portions'};
 if(!Array.isArray(selected)||selected.length>1)return {ok:false,reason:'unverified_combination'};
 const copy=JSON.parse(JSON.stringify(original));
 if(!selected.length)return {ok:true,recipe:scaleRecipeDetail(id,copy,target)};
 const r=selected[0];
 // Initial contract supports only exact, reviewed, full recipe variants at a single portion target.
 if(!r||r.version!==2||r.reviewed!==true||r.recipeId!==id||!sameRevision(r.recipeVersion,original.recipeVersion)||r.target!==target||r.kind!=='exact_variant'||r.safetyReviewed!==true||r.culinaryReviewed!==true)return {ok:false,reason:'unverified_rule'};
 // Activation is deliberately deferred until trusted rule retrieval and validation exist.
 return {ok:false,reason:'activation_not_enabled'};
}
