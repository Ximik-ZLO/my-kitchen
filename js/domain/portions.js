import {sameRevision} from './revision.js?v=2.1.1';
// Quantities, never temperature, cooking time, size of an individual piece,
// or microwave water per separate vessel. Current recipes reviewed by revision.
const portionRevision='2026-12-06 21:18:56.199664+00';
const portionRules={
 'bulgur-champignons-multicooker':['300 г','20 мл','1 ч. л.','500 мл','550 мл','4 порции'],
 'cabbage-potato-sausage-stew':['200 мл'],
 'caesar':['3 ломтика','чайной ложкой масла','3 ст. л.','1 ч. л.'],
 'chicken-cheese-pasta':['750 г','100 г','2 зубчика','15 мл','200 мл','100 мл','180 г','360 г','4 порции'],
 'chicken-meatballs-sour-cream':['120 г','75 г','650 г','1 яйцо','12 равных частей','150 г','15 мл','200 г','20 г','300 мл','12 сырых тефтелей','12 тефтелей','1 кг','40 г','200 мл','4 порции'],
 'chicken-mince-pasta-nests':['450 мл'],
 'chicken-mushroom-cream':[],
 'chicken-noodle-soup':['400 г','100 г','2 л','15 мл','1 лавровый лист','6 г','80 г','10 г'],
 'chicken-potato-stew':['20 мл','600 г','120 г','150 г','1,2 кг','1 ч. л.','½ ч. л.','300 мл'],
 'chicken-tomato-gravy':[],
 'eggs-airfryer':['4 яйца'],
 'honey-mustard-chicken-potatoes':['10 мл','20 мл'],
 'kotlety':[],
 'millet-milk-porridge':['160 г','800 мл','300 мл'],
 'rice-milk-porridge':['160 г','800 мл','300 мл'],
 'oreshki':['230–250 г'],
 'pasta-minced-passata':['100 мл','½ ч. л.'],
 'shuba-microwave':['150–180 г'],
 'zucchini-rice':['100 мл','250 мл','50–70 мл']
};
const portionNum=x=>(x!==0&&Math.abs(x)<0.0001?x:Number(x.toFixed(4)));
export const portionFormat=x=>{const n=portionNum(x);return n!==0&&Math.abs(n)<1e-20?n.toExponential().replace('.',','):n.toLocaleString('ru-RU',{useGrouping:false,maximumFractionDigits:20});};
export function portionLimits(d){const n=d.portions,known=['adult_portion','piece'].includes(d.yieldUnit)||(!d.yieldUnit&&Number.isFinite(n)&&n>0);return known&&Number.isInteger(n)&&n>0&&n<=1000?{base:n,min:1,max:Math.max(n,Math.min(1000,n*2)),step:1,unit:d.yieldUnit==='piece'?'piece':'adult_portion'}:{base:1,min:.5,max:2,step:.5,unit:'volume'};}
export function validPortionTarget(d,target){const l=portionLimits(d);return Number.isFinite(target)&&target>=l.min&&target<=l.max&&Number.isInteger((target-l.min)/l.step);}
export function normalizePortion(d,target){return validPortionTarget(d,target)?target:portionLimits(d).base;}
export function portionLabel(d,target){const l=portionLimits(d);return portionFormat(target)+(l.unit==='piece'?' шт.':l.unit==='volume'?'×':' порц.');}
// Scale only explicit totals or legacy bare parenthetical weight; never per-piece weights.
function scaleUnit(u,f){const pattern=new RegExp(String.raw`(\(\s*(?:(?:всего|общий вес|примерно)\s+)?|(?:^|[;]\s*)(?:всего|общий вес)\s+|~\s*)(${quantitySource})(\s*(?:кг|г|мл|л))(?=\s*(?:[);]|$))`,'gu');return u.replace(pattern,(all,prefix,q,unit)=>scaleNumbers(q,f)===q?all:prefix+scaleNumbers(q,f)+unit);}

const fractions={'½':.5,'¼':.25,'¾':.75,'⅓':1/3,'⅔':2/3,'⅛':1/8,'⅜':3/8,'⅝':5/8,'⅞':7/8};
const numberSource=String.raw`(?:\d+\s+\d+\s*/\s*\d+|\d+\s*/\s*\d+|\d+\s*[½¼¾⅓⅔⅛⅜⅝⅞]|[½¼¾⅓⅔⅛⅜⅝⅞]|\d+(?:[,.]\d+)?)`;
function readQuantity(x){const v=x.trim();if(v.includes('/')){const m=v.match(/^(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)$/);return m&&Number(m[3])>0?Number(m[1]||0)+Number(m[2])/Number(m[3]):NaN;}const last=v.slice(-1);return Object.hasOwn(fractions,last)?Number(v.slice(0,-1).trim()||0)+fractions[last]:Number(v.replace(',','.'));}
function scaleNumbers(s,f){const matches=[...s.matchAll(new RegExp(numberSource,'gu'))];const values=matches.map(m=>readQuantity(m[0])*f);if(values.some(n=>!Number.isFinite(n)||n<=0)||(quantityPattern.test(s.trim())&&values.length===2&&values[0]>values[1]))return s;let i=0;return s.replace(new RegExp(numberSource,'gu'),()=>portionFormat(values[i++]));}
const quantitySource=numberSource+'(?:\\s*[–—-]\\s*'+numberSource+')?';
const quantityPattern=new RegExp('^'+quantitySource+'$','u');
const ruleOf=i=>i.scaleRule??i.scale_rule;
const numericNote=i=>typeof i.note==='string'&&/[0-9½¼¾⅓⅔⅛⅜⅝⅞]/u.test(i.note);
const specialIngredient=i=>{const r=ruleOf(i);return numericNote(i)||((!!r&&!['linear','review_required','taste'].includes(r))||['to_taste','as_needed'].includes(i.amountMode)||r==='taste')&&!(i.qty===0||i.qty===''||i.qty==null);};
export function scaleIngredient(i,f){if(f===1)return {...i};const rule=ruleOf(i);if(['fixed','taste'].includes(rule)||['to_taste','as_needed'].includes(i.amountMode))return {...i};if((rule&&!['linear','review_required'].includes(rule))||numericNote(i))return {...i,scaleWarning:true};let q=i.qty;if(typeof q==='number'&&Number.isFinite(q)&&q>0)q=portionNum(q*f);else if(typeof q==='string'&&quantityPattern.test(q.trim()))q=scaleNumbers(q,f);return {...i,qty:q,scaleWarning:rule==='review_required'||(typeof i.qty==='string'&&quantityPattern.test(i.qty.trim())&&q===i.qty)||undefined,unit:typeof i.unit==='string'?scaleUnit(i.unit,f):i.unit};}
const forms=[['яйцо','яйца','яиц'],['зубчик','зубчика','зубчиков'],['ломтик','ломтика','ломтиков'],['порция','порции','порций'],['тефтеля','тефтели','тефтелей']];
function scalePhrase(x,f){if(x==='чайной ложкой масла')return portionFormat(f)+' ч. л. масла';const m=x.match(new RegExp('^('+numberSource+') (.+)$','u'));if(m&&Number.isFinite(readQuantity(m[1])*f)){const group=forms.find(g=>g.includes(m[2]));if(group){const n=portionNum(readQuantity(m[1])*f),k=Math.abs(n)%100,j=k%10;return portionFormat(n)+' '+group[!Number.isInteger(n)?1:k>=11&&k<=14?2:j===1?0:j>=2&&j<=4?1:2];}}return scaleNumbers(x,f);}
function replacePhrases(s,phrases,f,applied){if(typeof s!=='string')return s;const escape=x=>x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');if(!phrases.length)return s;
 // Single pass: quantities generated by one replacement must never be rescaled.
 const alternatives=phrases.slice().sort((a,b)=>b.length-a.length).map(escape).join('|');
 return s.replace(new RegExp('(?<![\\p{L}\\p{N}.,/–—-])(?<![/–—-]\\s+)(?<!\\d\\s+(?=\\d+\\s*/))(?:'+alternatives+')(?![\\p{L}\\p{N}]|[.,]\\d|[–—/-]\\s*(?:\\d|[½¼¾⅓⅔⅛⅜⅝⅞]))','gu'),x=>{const value=scalePhrase(x,f);if(value!==x)applied?.add(x);return value;});}
// Future recipes may carry reviewed numeric phrases inside existing JSON data.
// Only food quantities, not arbitrary instructions, time, power or temperature.
export function validPortionPhrases(x){if(x?.version!==1||x.reviewed!==true||!Array.isArray(x.phrases)||x.phrases.length>100)return null;const allowed=new RegExp('^('+quantitySource+')\\s+(?:кг|г|мл|л|шт\\.|ч\\. л\\.|ст\\. л\\.|яйцо|яйца|яиц|зубчик|зубчика|зубчиков|ломтик|ломтика|ломтиков|порция|порции|порций|тефтеля|тефтели|тефтелей)$','u');return x.phrases.every(v=>typeof v==='string'&&v.length<=60&&allowed.test(v)&&[...v.matchAll(new RegExp(numberSource,'gu'))].every(m=>Number.isFinite(readQuantity(m[0]))))?[...new Set(x.phrases)]:null;}
// v2 rules identify a single field and exact occurrence; duplicate text is rejected.
function scopedInstructions(d,f){const cfg=d.portionScaling;if(cfg?.version!==2||cfg.reviewed!==true||!Array.isArray(cfg.rules)||!cfg.rules.length||cfg.rules.length>100)return null;const steps=d.steps.map(s=>({...s}));let description=d.description;const groups=new Map();for(const r of cfg.rules){if(!r||!Number.isInteger(r.step)||!['text','tip','doneness','description'].includes(r.field)||!validPortionPhrases({version:1,reviewed:true,phrases:[r.phrase]}))return null;const desc=r.field==='description';if(desc?r.step!==-1:r.step<0||r.step>=steps.length)return null;const original=desc?d.description:d.steps[r.step][r.field];if(typeof original!=='string')return null;const key=r.step+':'+r.field;const g=groups.get(key)||{r,original,phrases:[]};if(g.phrases.includes(r.phrase)||original.split(r.phrase).length!==2||replacePhrases(original,[r.phrase],f)===original)return null;g.phrases.push(r.phrase);groups.set(key,g);}for(const {r,original,phrases} of groups.values()){const value=replacePhrases(original,phrases,f);if(r.field==='description')description=value;else steps[r.step][r.field]=value;}return {steps,description};}
export function scaleRecipeDetail(id,d,target){const l=portionLimits(d),n=normalizePortion(d,target),f=n/l.base;if(f===1)return l.unit==='volume'?{...d,portionText:portionLabel(d,n),portionUnit:l.unit,portionBase:l.base,portionTarget:n}:d;
 const rules=Object.hasOwn(portionRules,id)&&sameRevision(d.recipeVersion,portionRevision)?portionRules[id]:validPortionPhrases(d.portionScaling);
 // Without ingredient-linked instruction rules, do not rewrite ambiguous quantities.
 const blocked=d.ingredients.some(specialIngredient);
 const scoped=blocked?null:scopedInstructions(d,f);
 const applied=new Set();
 const legacyRules=blocked||d.portionScaling?.version===2?null:rules;
 const steps=scoped?.steps??d.steps.map(s=>legacyRules?{...s,text:replacePhrases(s.text,legacyRules,f,applied),tip:replacePhrases(s.tip,legacyRules,f,applied),doneness:replacePhrases(s.doneness,legacyRules,f,applied)}:{...s});
 const description=scoped?scoped.description:legacyRules?replacePhrases(d.description,legacyRules,f,applied):d.description;
 return {...d,description,portions:l.unit==='volume'?d.portions:n,portionTarget:n,portionBase:l.base,portionUnit:l.unit,portionText:portionLabel(d,n),ingredients:d.ingredients.map(i=>scaleIngredient(i,f)),steps,scaledInstructions:(d.portionScaling?.coverageReviewed===true||d.scalingReviewed===true)&& (!!scoped||(Array.isArray(legacyRules)&&legacyRules.length>0&&legacyRules.every(r=>applied.has(r)))),scaleFactor:f};
}
