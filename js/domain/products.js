import {productGroups} from './products-registry.js?v=2.1.0';
import {normalize} from './catalog.js?v=2.1.0';
export const productAliases={'яйцо':'Яйца','яйца куриные':'Яйца','лук репчатый':'Лук','лук для фарша':'Лук','лук для подливы':'Лук','картофель для пюре':'Картофель','салат айсберг':'Айсберг','сыр твердый':'Твёрдый сыр','кабачки':'Кабачок','длиннозерный рис':'Рис длиннозёрный','круглозерный рис':'Рис круглозёрный','пассата (протертые помидоры)':'Протёртые томаты','протертые помидоры (пассата)':'Протёртые томаты','свежие помидоры':'Помидоры','сухие макаронные гнезда':'Макароны гнёзда','горячая вода':'Вода','теплая вода':'Вода','холодная вода':'Вода','вода для подливы':'Вода','вода для соуса':'Вода','перец':'Перец (вид не указан)','сахар (по необходимости)':'Сахар'};
// Keep established canonical keys (including the range dash), but accept
// harmless typography variants without equating different product varieties.
const productSpelling=n=>normalize(n).replace(/[–—−‑]/g,'-').replace(/\s+/g,' ').replace(/\s*-\s*/g,'-').replace(/\s+%/g,'%');
const canonicalSpellings=new Map(Object.values(productGroups).flat().map(x=>[productSpelling(x),normalize(x)]));
const canonicalAliases=new Map(Object.entries(productAliases).map(([a,b])=>[productSpelling(a),productSpelling(b)]));
export const productKey=n=>{const key=productSpelling(n),target=canonicalAliases.get(key)||key;return canonicalSpellings.get(target)||target;};
export const productNames=new Map(Object.values(productGroups).flat().map(x=>[productKey(x),x]));
export const productLabel=k=>productNames.get(k)||k;
export const productBasics=['Вода','Соль','Растительное масло','Чёрный перец','Лавровый лист','Сладкая паприка','Сушёные травы','Итальянские травы'].map(productKey);
const basicSet=new Set(productBasics);
const productSearchAliases={'картошка':'картофель','курица':'курин','грибы':'шампиньоны','сгущенка':'сгущ','чесночок':'чеснок','пассата':'протертые томаты','помидор':'помидор','томат':'помидор','мясо':'мяс','вермишель мелкая':'вермишель-паутинка'};
const reverseAliases=new Map();
for(const [a,b] of Object.entries(productAliases)){const k=productKey(b);if(!reverseAliases.has(k))reverseAliases.set(k,[]);reverseAliases.get(k).push(productSpelling(a));}
const searchSynonyms=Object.entries(productSearchAliases).map(([a,b])=>[productSpelling(a),productSpelling(b)]);
function productSearchWords(k,aliases=[]){const word=productSpelling(k);return {word,aliases:[...new Set([...(reverseAliases.get(k)||[]),...aliases.map(productSpelling),...searchSynonyms.filter(([,b])=>word.includes(b)).map(([a])=>a)])].filter(Boolean)};}
const wordStarts=(text,q)=>text.split(/[^\p{L}\p{N}%]+/u).some(w=>w.startsWith(q));
function productSearchRank(entry,q){
 if(!q)return 0;const {word,aliases}=entry;
 if(word===q)return 0;if(word.startsWith(q))return 1;
 if(aliases.some(a=>a===q))return 2;if(aliases.some(a=>a.startsWith(q)))return 3;
 if(wordStarts(word,q)||aliases.some(a=>wordStarts(a,q)))return 4;
 if(word.includes(q))return 5;if(aliases.some(a=>a.includes(q)))return 6;return Infinity;
}
export function productMatches(k,q,aliases=[]){return Number.isFinite(productSearchRank(productSearchWords(k,aliases),productSpelling(q)));}
export function createProductSearch(catalog){
 const rows=[...catalog.names.keys()].map(k=>({k,...productSearchWords(k,catalog.aliases.get(k)||[])}));
 let lastQuery=null,lastRows=[];
 return (q,visible=()=>true)=>{
  q=productSpelling(q);
  if(q!==lastQuery){
   lastQuery=q;const ranked=rows.map(x=>({k:x.k,rank:productSearchRank(x,q)})).filter(x=>Number.isFinite(x.rank));
   // Prefer exact names, aliases and token prefixes. Substring fallback only
   // when no more precise result exists, even if a base product is hidden.
   const precise=ranked.some(x=>x.rank<=4);
   lastRows=ranked.filter(x=>!precise||x.rank<=4).sort((a,b)=>a.rank-b.rank||catalog.names.get(a.k).localeCompare(catalog.names.get(b.k),'ru')).map(x=>x.k);
  }
  return lastRows.filter(visible);
 };
}
const publishedProductRecipe=r=>r&&typeof r.id==='string'&&r.published!==false&&!r.is_draft&&!r.deleted_at;
function productUniqueRecipes(recipes){const seen=new Set();return recipes.filter(r=>publishedProductRecipe(r)&&!seen.has(r.id)&&seen.add(r.id));}
// Extend the static picker from published recipe names and the authenticated ingredient
// registry. Server aliases are for discovery only, never automatic substitutions.
export function productRegistryFor(recipes,details,ingredients=[]){
 const names=new Map(productNames),groups=Object.fromEntries(Object.entries(productGroups).map(([g,items])=>[g,items.map(productKey)])),aliases=new Map(),extras=[],byId=new Map(ingredients.map(i=>[i.id,i]));
 function add(name,source=null){if(typeof name!=='string'||!name.trim())return;const key=productKey(name);if(!names.has(key)){names.set(key,name.trim());extras.push(key);}
  const words=[name,source?.name,...(Array.isArray(source?.aliases)?source.aliases:[])].filter(x=>typeof x==='string'&&x.trim());
  aliases.set(key,[...new Set([...(aliases.get(key)||[]),...words])]);
 }
 for(const i of ingredients)add(i.name,i);
 for(const r of productUniqueRecipes(recipes))for(const i of details[r.id]?.ingredients||[])if(i)add(i.name,byId.get(i.ingredientId));
 if(extras.length)groups['Из рецептов']=extras.sort((a,b)=>names.get(a).localeCompare(names.get(b),'ru'));
 return {names,groups,aliases};
}
// Translate the actual R12 family rules. A dislike remains a lower-priority
// suggestion; exclusion by either family member blocks it, including optional ingredients.
export function productFamilyRules(rows,ingredients){
 const names=new Map(ingredients.map(i=>[i.id,i.name]));
 return rows.filter(x=>['oleg','wife'].includes(x.person)&&['exclude','dislike','like','rare','context'].includes(x.preference)&&typeof x.ingredient_id==='string').map(x=>({ingredientId:x.ingredient_id,product:names.get(x.ingredient_id)||'',who:x.person,mode:x.preference==='dislike'?'rare':x.preference}));
}
// A quantity mode is not an optionality flag. Structured as_needed items
// (e.g. ice for the egg recipe) still count unless explicitly optional.
export function productOptional(i){
 if(!i)return false;
 if(i.optional===true||i.amountMode==='optional')return true;
 if(i.optional===false&&i.optionalSpecified!==false)return false;
 const explicit=/по желанию|необязательн/i.test([i.name,i.note].join(' '));
 if(explicit)return true;
 if(i.amountMode)return /\(по необходимости\)/i.test(i.name||'')||(i.amountMode!=='as_needed'&&/по желанию/i.test(i.unit||''));
 return /по желанию|по необходимости|необязательн/i.test([i.name,i.unit,i.note].join(' '));
}
export function productRequirements(d){return [...new Set((d?.ingredients||[]).filter(i=>i&&typeof i.name==='string'&&i.name.trim()&&!productOptional(i)).map(i=>productKey(i.name)))];}
// Preference groups affect restrictions, not availability: never assume one variant replaces another.
export function preferenceMatchesProduct(pref,key){const p=productKey(pref);if(p===key)return true;const families={'сливки':['сливки 10%','сливки 10–15%'],'сметана':['сметана 15%'],'рис':['рис длиннозерный','рис круглозерный','рис (сухой)'],'капуста':['белокочанная капуста'],'макароны':['макароны гнезда','спагетти','вермишель','вермишель-паутинка','лапша'],'курица':['куриное филе','куриный фарш','куриное бедро','куриная голень','куриные крылья'],'лук':['зеленый лук'],'сыр':['твердый сыр','плавленый сыр','плавленый сливочный сыр'],'паприка':['сладкая паприка'],'перец':['черный перец','болгарский перец','перец (вид не указан)']};return (Object.hasOwn(families,p)?families[p]:[]).some(n=>productKey(n)===key)|| (p==='перец (вид не указан)'&&['черный перец','болгарский перец'].includes(key));}
export function productPreferenceRules(d,prefs){const items=(d?.ingredients||[]).filter(i=>i&&typeof i.name==='string');return prefs.filter(p=>items.some(i=>!!p.ingredientId&&p.ingredientId===i.ingredientId||!!p.product&&preferenceMatchesProduct(p.product,productKey(i.name))));}
function productOwnedNames(registry,owned){
 const names=new Set();for(const e of registry)if(owned.has(e.id))for(const n of [e.name,...(e.aliases||[])])if(n)names.add(productSpelling(n));return names;
}
const productHasEquipment=(r,names)=>Array.isArray(r.equipment)&&r.equipment.every(n=>names.has(productSpelling(n)));
export function productEquipmentOK(r,registry,owned){return productHasEquipment(r,productOwnedNames(registry,owned));}
export function createProductState(){return {selected:new Set(),query:'',mode:'any',group:'',more:false,baseOn:true,baseOpen:false,skip:new Set(),scroll:0,page:0};}
export function toggleProductSelection(state,k){
 if(state.selected.has(k)){state.selected.delete(k);if(state.baseOn&&basicSet.has(k))state.skip.add(k);}
 else{state.selected.add(k);if(basicSet.has(k))state.skip.delete(k);}
}
export function toggleProductBase(state,k){
 if(!basicSet.has(k)||!state.baseOn)return;
 if(state.skip.has(k)&&!state.selected.has(k))state.skip.delete(k);
 else{state.skip.add(k);state.selected.delete(k);}
}
export const productBasePresent=(state,k)=>state.selected.has(k)||(state.baseOn&&!state.skip.has(k));
const productCompare=(a,b)=>a.missing.length-b.missing.length||Number(a.rare)-Number(b.rare)||Number(b.liked)-Number(a.liked)||b.hit.length/b.need.length-a.hit.length/a.need.length||a.r.title.localeCompare(b.r.title,'ru')||a.r.id.localeCompare(b.r.id);
// The static snapshot is compiled once. Only recipes linked to selected
// required ingredients are assessed; search text and UI mode never recompile.
export function createProductMatcher(recipes,details,registry,owned,prefs=[]){
 const names=productOwnedNames(registry,owned),index=new Map();
 for(const r of productUniqueRecipes(recipes)){
  const d=details[r.id];if(!d)continue;const need=productRequirements(d);if(!need.length)continue;
  const rules=productPreferenceRules(d,prefs),entry={r,need,eq:!productHasEquipment(r,names),excluded:rules.some(x=>x.mode==='exclude'),context:rules.some(x=>x.mode==='context'),rare:rules.some(x=>x.mode==='rare'),liked:rules.some(x=>x.mode==='like')};
  for(const k of need){if(!index.has(k))index.set(k,[]);index.get(k).push(entry);}
 }
 let lastKey=null,lastResult=null;
 return state=>{
  const selected=new Set([...state.selected].map(productKey)),skipped=new Set([...state.skip].map(productKey)),key=JSON.stringify([state.baseOn,[...selected].sort(),state.baseOn?[...skipped].sort():[]]);
  if(key===lastKey)return lastResult;
  const have=new Set([...selected,...(state.baseOn?productBasics.filter(k=>!skipped.has(k)):[])]),matches=new Set(),all=[];
  for(const k of selected)for(const e of index.get(k)||[])matches.add(e);
  for(const e of matches){const hit=[],missing=[];for(const k of e.need)(have.has(k)?hit:missing).push(k);all.push({...e,hit,missing});}
  const eligible=all.filter(x=>!x.eq&&!x.excluded&&!x.context).sort(productCompare);
  const modes={any:eligible,all:[],near:[]};let blockedEquipment=0,blockedPrefs=0;
  for(const x of eligible){if(x.missing.length===0)modes.all.push(x);else if(x.missing.length<=2)modes.near.push(x);}
  for(const x of all){if(x.excluded||x.context)blockedPrefs++;else if(x.eq)blockedEquipment++;}
  lastKey=key;return lastResult={all,eligible,modes,blockedEquipment,blockedPrefs};
 };
}
export function productResults(recipes,details,state,registry,owned,prefs=[]){const {eligible,all}=createProductMatcher(recipes,details,registry,owned,prefs)(state);return {eligible,all};}
export const productMode=(list,mode)=>list.filter(x=>mode==='all'?x.missing.length===0:mode==='near'?x.missing.length>=1&&x.missing.length<=2:true);
export function productQuick(recipes,details,names=productNames){const freq=new Map();for(const r of productUniqueRecipes(recipes))for(const k of productRequirements(details[r.id]))if(!basicSet.has(k))freq.set(k,(freq.get(k)||0)+1);return [...names.keys()].filter(k=>!basicSet.has(k)).sort((a,b)=>(freq.get(b)||0)-(freq.get(a)||0)||names.get(a).localeCompare(names.get(b),'ru'));}
