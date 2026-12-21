import {executableVariants} from '../domain/working-recipe.js?v=2.1.2';
import {portionLimits} from '../domain/portions.js?v=2.1.2';
import {recipeQuantity} from '../domain/library.js?v=2.1.2';
import {recipeStorageLinked,recipeStorageAdvice,recipeStoragePeriod,guideSourceURL} from '../domain/recipe-guide.js?v=2.1.2';
import {detailEscape,detailSheet} from './detail-ui.js?v=2.1.2';
const guideEsc=detailEscape;
const guideEmptyStorage='<p>Срок хранения не установлен.</p>';
export function guideStorageHTML(advice){
 if(!advice||!guideSourceURL(advice.sourceURL))return guideEmptyStorage;
 const a=advice,field=(label,value)=>`<div class="guide-field"><span>${guideEsc(label)}</span><b>${guideEsc(value)}</b></div>`;
 const cool=a.coolMinutes===60?'В течение 1 часа':'Не позднее '+a.coolMinutes+' мин';
 return `<div class="guide-card"><small>В холодильнике после приготовления</small><strong class="guide-period">До ${guideEsc(recipeStoragePeriod(a.hours))}</strong>${field('Температура','Не выше +'+a.fridgeC+' °C')}${field('Убрать в холодильник',cool)}</div><p>Разложите готовое блюдо по небольшим ёмкостям и быстро охладите. При температуре воздуха выше +32 °C уберите скоропортящуюся еду в холод в течение часа.</p>${a.reheatC!==null?`<div class="guide-card">${field('Разогрев внутри блюда','Не ниже '+a.reheatC+' °C')}<p>Разогревайте только нужную порцию один раз.</p></div>`:''}${a.rice?`<div class="guide-card"><b>Если хранить дольше суток</b><p>Если решите заморозить рис, сделайте это в течение ${a.freezeMinutes} мин после готовки при −18 °C или ниже. Размораживайте в холодильнике, разогрейте один раз и съешьте сразу.</p></div>`:a.freezerMonths!==null?`<div class="guide-card">${field('Морозилка, ≤ −18 °C','До '+a.freezerMonths+' мес.')}<p>При непрерывной заморозке это ориентир качества, а не срок безопасности. Размораживайте в холодильнике.</p></div>`:a.scope==='cooked_cold'?'<p>Варёные вкрутую яйца не рекомендуется замораживать.</p>':''}<p class="guide-warning">Срок применим только при соблюдении условий охлаждения и температуры. Если маркировка строже, действует меньший срок. Если условия нарушены или неизвестны, не считайте блюдо безопасным; не определяйте безопасность по запаху.</p>`;
}
// Each open gets a fresh bounded request. Ignore late replies after close,
// navigation, session changes or replacement of the sheet.
export function openRecipeGuide(root,{kind,recipe,detail,onGuide,signal,target,onSelect}){
 const storage=kind==='storage',title=storage?'Хранение':'Замена продуктов';
 const dlg=detailSheet(root,title,'<p role="status">Загрузка…</p>');dlg.classList.add('recipe-guide-sheet');
 const out=dlg.querySelector('#modalContent'),valid=()=>dlg.isConnected&&dlg.open&&!signal?.aborted;
 if(storage&&!recipeStorageLinked(detail)){out.innerHTML=guideEmptyStorage;return dlg;}
 if(typeof onGuide!=='function'){out.innerHTML=storage?guideEmptyStorage:'<p>Выбор замены недоступен.</p>';return dlg;}
 let requestId=0;
 async function load(){
  const id=++requestId;out.innerHTML='<p role="status">Загрузка…</p>';
  try{
   const remote=await onGuide(kind);if(!valid()||id!==requestId)return;if(storage){out.innerHTML=guideStorageHTML(recipeStorageAdvice(detail,remote.rule));return}
   const options=executableVariants(recipe,detail,target,remote);
   if(!options.length){out.innerHTML=target!==portionLimits(detail).base?'<p>Готовые варианты пока рассчитаны на исходное количество. Верните исходное количество порций и откройте замену снова.</p>':'<p>Для этого блюда сейчас нет доступных исполняемых замен с учётом ограничений. Исходный рецепт не изменён.</p>';return}
   out.innerHTML='<p>Выберите вариант. Состав, количество и шаги изменятся вместе.</p><div class="guide-list">'+options.map((v,i)=>'<article class="guide-card"><div class="guide-change"><span>'+guideEsc(v.original)+'</span><span aria-hidden="true">↓</span><b>'+guideEsc(v.replacement)+'</b></div>'+v.detail.ingredients.filter(x=>x.ingredientId===v.replacementId).map(x=>'<div class="guide-field"><span>'+guideEsc(x.name)+'</span><b>'+guideEsc(recipeQuantity(x).text)+'</b></div>').join('')+'<p>'+guideEsc(v.summary)+'</p><button class="btn primary" data-apply-variant="'+i+'">Применить замену</button></article>').join('')+'</div><p class="guide-warning">Варианты проверены по составу и тексту рецепта, без пробной готовки. Доступна одна замена за раз; проверяйте свои ограничения и маркировку.</p>';
   out.querySelectorAll('[data-apply-variant]').forEach(b=>b.onclick=()=>{if(!valid())return;const selected=options[Number(b.dataset.applyVariant)];dlg.close();onSelect?.(selected)});

  }catch(e){if(!valid()||id!==requestId)return;
   if(e?.code==='conflict'){out.innerHTML='<p role="alert">Рецепт обновился. Обновите страницу и откройте его снова.</p>';return;}
   out.innerHTML='<p role="alert">Не удалось загрузить данные. Попробуйте ещё раз.</p><button class="btn" type="button" data-guide-retry>Повторить</button>';
   out.querySelector('[data-guide-retry]').onclick=load;
  }
 }
 void load();return dlg;
}
