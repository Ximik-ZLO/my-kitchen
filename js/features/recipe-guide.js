import {supplementRecipeSubstitutions} from '../domain/substitution-guide-seed.js';
import {recipeStorageLinked,recipeStorageAdvice,recipeStoragePeriod,recipeSubstitutionAdvice,guideSourceURL} from '../domain/recipe-guide.js';
import {detailEscape,detailSheet} from './detail-ui.js';
const guideEsc=detailEscape;
const guideEmptyStorage='<p>Срок хранения не установлен.</p>';
export function guideStorageHTML(advice){
 if(!advice||!guideSourceURL(advice.sourceURL))return guideEmptyStorage;
 const a=advice,field=(label,value)=>`<div class="guide-field"><span>${guideEsc(label)}</span><b>${guideEsc(value)}</b></div>`;
 const cool=a.coolMinutes===60?'В течение 1 часа':'Не позднее '+a.coolMinutes+' мин';
 return `<div class="guide-card"><small>В холодильнике после приготовления</small><strong class="guide-period">До ${guideEsc(recipeStoragePeriod(a.hours))}</strong>${field('Температура','Не выше +'+a.fridgeC+' °C')}${field('Убрать в холодильник',cool)}</div><p>Разложите готовое блюдо по небольшим ёмкостям и быстро охладите. При температуре воздуха выше +32 °C уберите скоропортящуюся еду в холод в течение часа.</p>${a.reheatC!==null?`<div class="guide-card">${field('Разогрев внутри блюда','Не ниже '+a.reheatC+' °C')}<p>Разогревайте только нужную порцию один раз.</p></div>`:''}${a.rice?`<div class="guide-card"><b>Если хранить дольше суток</b><p>Если решите заморозить рис, сделайте это в течение ${a.freezeMinutes} мин после готовки при −18 °C или ниже. Размораживайте в холодильнике, разогрейте один раз и съешьте сразу.</p></div>`:a.freezerMonths!==null?`<div class="guide-card">${field('Морозилка, ≤ −18 °C','До '+a.freezerMonths+' мес.')}<p>При непрерывной заморозке это ориентир качества, а не срок безопасности. Размораживайте в холодильнике.</p></div>`:a.scope==='cooked_cold'?'<p>Варёные вкрутую яйца не рекомендуется замораживать.</p>':''}<p class="guide-warning">Срок применим только при соблюдении условий охлаждения и температуры. Если маркировка строже, действует меньший срок. Если условия нарушены или неизвестны, не считайте блюдо безопасным; не определяйте безопасность по запаху.</p>`;
}
export function guideSubstitutionHTML(options){
 if(!options.length)return '<p>Для этого блюда пока нет подходящих вариантов замены.</p>';
 return `<div class="guide-list">${options.map(x=>`<article class="guide-card"><div class="guide-change"><span>${guideEsc(x.original)}</span><span aria-hidden="true">↓</span><b>${guideEsc(x.replacement)}</b></div><div class="guide-field"><span>Пропорция (исх. : замена)</span><b>${guideEsc(x.from)} : ${guideEsc(x.to)}</b></div><small>В тех же единицах измерения${x.occurrences>1?' · все позиции ингредиента':''}</small>${x.quantities?.filter(q=>q.original!=='Не указано').map(q=>`<div class="guide-field"><span>${guideEsc(q.original)}</span><b>→ ${guideEsc(q.replacement)}</b></div>`).join('')||''}<p>${guideEsc(x.context)}</p><p>${guideEsc(x.instructions)}</p>${x.exclusions.length?`<ul class="guide-conditions">${x.exclusions.map(e=>'<li>'+guideEsc(e)+'</li>').join('')}</ul>`:''}</article>`).join('')}</div><p class="guide-warning">Замена справочная: рецепт, количество и шаги готовки автоматически не изменяются. Соблюдайте индивидуальные ограничения и проверяйте маркировку продуктов.</p>`;
}
// Each open gets a fresh bounded request. Ignore late replies after close,
// navigation, session changes or replacement of the sheet.
export function openRecipeGuide(root,{kind,recipe,detail,onGuide,signal}){
 const storage=kind==='storage',title=storage?'Хранение':'Замена продуктов';
 const dlg=detailSheet(root,title,'<p role="status">Загрузка…</p>');dlg.classList.add('recipe-guide-sheet');
 const out=dlg.querySelector('#modalContent'),valid=()=>dlg.isConnected&&dlg.open&&!signal?.aborted;
 if(storage&&!recipeStorageLinked(detail)){out.innerHTML=guideEmptyStorage;return dlg;}
 if(typeof onGuide!=='function'){out.innerHTML=storage?guideEmptyStorage:guideSubstitutionHTML([]);return dlg;}
 let requestId=0;
 async function load(){
  const id=++requestId;out.innerHTML='<p role="status">Загрузка…</p>';
  try{
   const remote=await onGuide(kind);if(!valid()||id!==requestId)return;const data=storage?remote:supplementRecipeSubstitutions(recipe,detail,remote);
   out.innerHTML=storage?guideStorageHTML(recipeStorageAdvice(detail,data.rule)):guideSubstitutionHTML(recipeSubstitutionAdvice(recipe,detail,data.substitutions||[],data.ingredients||[],data.preferences||[]));
  }catch(e){if(!valid()||id!==requestId)return;
   if(e?.code==='conflict'){out.innerHTML='<p role="alert">Рецепт обновился. Обновите страницу и откройте его снова.</p>';return;}
   out.innerHTML='<p role="alert">Не удалось загрузить данные. Попробуйте ещё раз.</p><button class="btn" type="button" data-guide-retry>Повторить</button>';
   out.querySelector('[data-guide-retry]').onclick=load;
  }
 }
 void load();return dlg;
}
