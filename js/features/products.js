import {recipePage} from '../domain/catalog.js?v=2.1.0';
import {productLabel,productBasics,createProductSearch,createProductMatcher,productQuick,productRegistryFor,toggleProductSelection,toggleProductBase,productBasePresent} from '../domain/products.js?v=2.1.0';
import {detailEscape} from './detail-ui.js?v=2.1.0';
const prPaths={back:'M19 12H5m7-7-7 7 7 7',search:'M10 16a6 6 0 1 0 0-12 6 6 0 0 0 0 12Zm5-1 5 5',plus:'M12 5v14M5 12h14',x:'M6 6l12 12M6 18 18 6',down:'m6 9 6 6 6-6',right:'m9 18 6-6-6-6',check:'m5 12 4 4 10-10',pot:'M4 10h16v8a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3zM2 12h2m16 0h2M3 7h18m-11-3h4'};
const prIcon=n=>`<svg class="pr-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${prPaths[n]||prPaths.right}"/></svg>`;
export function renderProducts(root,{state,recipes,details,registry,owned,prefs,ingredients=[],onRecipe,onBack,onSettings}){
 const esc=detailEscape,section=document.createElement('section');section.id='productsView';root.replaceChildren(section);
 const catalog=productRegistryFor(recipes,details,ingredients),label=k=>catalog.names.get(k)||productLabel(k),quick=productQuick(recipes,details,catalog.names),groups=Object.entries(catalog.groups),cards=new Map(),find=createProductSearch(catalog),calculate=createProductMatcher(recipes,details,registry,owned,prefs);
 section.innerHTML=`<div class="pr-head"><button type="button" class="pr-back" id="prBack" aria-label="Назад">${prIcon('back')}</button><h1>Из продуктов</h1></div><div class="pr-search">${prIcon('search')}<input type="search" id="prSearch" aria-label="Найти продукт" placeholder="Что есть дома?" maxlength="100"><button type="button" id="prSearchClear" aria-label="Очистить поиск" hidden>${prIcon('x')}</button></div><div class="pr-picker" id="prPicker"></div><section class="pr-results" id="prResults"><h2>Что приготовить</h2><div class="pr-modes" id="prModes"></div><div class="pr-result-list" id="prResultList"></div><div class="catalog-pager" id="prPager" hidden></div><div id="prEmpty"></div><div id="prLimits"></div><div id="prBasics"></div><p class="pr-hint">Учитываются виды продуктов, не их количество.</p></section>`;
 const $=s=>section.querySelector(s),search=$('#prSearch');search.value=state.query;
 const htmlCache=new WeakMap();
 function updateHTML(selector,html){const node=$(selector);if(htmlCache.get(node)!==html){node.innerHTML=html;htmlCache.set(node,html);}}
 function keepFocus(action){
  const before=document.activeElement,button=before?.closest?.('button'),actionKey=button&&section.contains(button)?[button.id,...Object.entries(button.dataset).filter(([k])=>k.startsWith('pr')&&!['prBody','prPhoto'].includes(k)).flat()]:null;
  action();if(!actionKey||before.isConnected)return;
  const next=[...section.querySelectorAll('button')].find(b=>JSON.stringify([b.id,...Object.entries(b.dataset).filter(([k])=>k.startsWith('pr')&&!['prBody','prPhoto'].includes(k)).flat()])===JSON.stringify(actionKey));next?.focus({preventScroll:true});
 }
 const keyLabel=k=>esc(label(k));
 const visible=k=>!productBasics.includes(k)||!state.baseOn||state.skip.has(k)||state.selected.has(k);
 const chip=(k,base=false)=>{const on=base?productBasePresent(state,k):state.selected.has(k);return `<button type="button" class="pr-chip${on?' on':''}" data-pr-${base?'base':'chip'}="${esc(k)}" aria-pressed="${on}" aria-label="${esc((on?'Убрать ':'Добавить ')+label(k))}">${!base&&on?keyLabel(k)+prIcon('x'):prIcon(on?'check':'plus')+keyLabel(k)}</button>`};
 function picker(count){
  const searching=!!state.query.trim(),found=searching?find(state.query,visible):[],hiddenBasics=searching&&find(state.query,k=>productBasics.includes(k)&&!visible(k)).length>0;
  const groupButtons=searching?'':groups.map(([g,keys],i)=>{const expanded=state.group===g,visibleKeys=keys.filter(visible),last=i%2===1||i===groups.length-1,open=last?groups.slice(Math.max(0,i-i%2),i+1).find(([name])=>name===state.group):null;
   return `<button type="button" class="pr-group${expanded?' on':''}" data-pr-group="${i}" aria-expanded="${expanded}"><b>${esc(g)}</b><small>${visibleKeys.length} поз. · ${expanded?'Свернуть':'Открыть ›'}</small></button>${open?`<div class="pr-group-panel"><h3>${esc(open[0])}</h3><div class="pr-chips">${open[1].filter(visible).map(k=>chip(k)).join('')||'<span class="pr-hint">Все позиции относятся к базовым продуктам.</span>'}</div></div>`:''}`;
  }).join('');
  updateHTML('#prPicker',`<div class="pr-label"><h2>Выбранные продукты (${state.selected.size})</h2>${state.selected.size?'<button type="button" class="pr-link" id="prClear">Очистить</button>':''}</div><div class="pr-chips">${state.selected.size?[...state.selected].map(k=>chip(k)).join(''):'<span class="pr-hint">Отметьте продукты из списка.</span>'}</div>${state.selected.size?`<button type="button" class="pr-jump" id="prJump"><span>Результаты · ${count}</span>${prIcon('down')}</button>`:''}${searching?`<h2>Найдено: ${found.length}</h2><div class="pr-find">${found.map(k=>chip(k)).join('')||'<p class="pr-hint">Ничего не найдено.</p>'}</div>${hiddenBasics?'<button type="button" class="pr-link" id="prOpenBase">Базовые продукты ›</button>':''}`:`<h2>Быстрый выбор</h2><div class="pr-chips">${quick.filter(visible).slice(0,state.more?24:8).map(k=>chip(k)).join('')}</div><button type="button" class="pr-more" id="prMore">${state.more?'Свернуть':'Показать ещё'} ${prIcon(state.more?'check':'down')}</button><div class="pr-label"><h2>Все продукты</h2><span class="pr-count">${[...catalog.names.keys()].filter(visible).length} позиций</span></div><div class="pr-groups">${groupButtons}</div>`}`);
 }
 function resultCards(rows){
  const list=$('#prResultList'),wanted=new Set(rows.map(x=>x.r.id));
  for(const [id,b] of cards)if(!wanted.has(id)){b.remove();cards.delete(id);}
  for(const [index,x] of rows.entries()){
   const r=x.r;let b=cards.get(r.id);
   if(!b){b=document.createElement('button');b.type='button';b.className='pr-result';b.dataset.prResult=r.id;b.innerHTML='<img loading="lazy" alt=""><span class="pr-result-body"></span>';b.querySelector('img').src=r.image;b.dataset.prPhoto=r.image;cards.set(r.id,b);}
   // Retain already decoded blob images; only replace a photo element when its source changes.
   if(b.dataset.prPhoto!==r.image){const im=document.createElement('img');im.loading='lazy';im.alt='';im.src=r.image;b.querySelector('img').replaceWith(im);b.dataset.prPhoto=r.image;}
   const score=r.rating?' · ★ '+r.rating:'',meta=[r.time,(r.equipment||[]).join(', ')].filter(Boolean).join(' · ');
   const body=`<b>${esc(r.title)}</b><small>${esc(meta+score)}</small><span class="pr-status">${x.missing.length?'Есть '+x.hit.length+' из '+x.need.length:'Все обязательные продукты отмечены'}</span><span class="pr-progress"><i style="width:${100*x.hit.length/x.need.length}%"></i></span>${x.missing.length?`<span class="pr-missing">Не хватает: ${esc(x.missing.map(label).join(', '))}</span>`:''}${x.rare?'<span class="pr-missing">Учтено: есть нелюбимый продукт</span>':''}`;
   if(b.dataset.prBody!==body){b.querySelector('.pr-result-body').innerHTML=body;b.dataset.prBody=body;}
   b.onclick=()=>{state.scroll=window.scrollY;onRecipe(r.id);};
   if(list.children[index]!==b)list.insertBefore(b,list.children[index]||null);
  }
 }
 let calc=calculate(state),lastCalc=null,lastMode=null,lastPage=null;
 function drawPicker(){const rows=calc.modes[state.mode]||calc.modes.any;$('#prSearchClear').hidden=!state.query;picker(rows.length);}
 function drawResults(){
  if(lastCalc===calc&&lastMode===state.mode&&lastPage===state.page)return;
  lastCalc=calc;lastMode=state.mode;const rows=calc.modes[state.mode]||calc.modes.any;
  updateHTML('#prModes', [['all','Всё есть'],['near','Не хватает 1–2'],['any','Все варианты']].map(([m,l])=>`<button type="button" class="pr-mode${m===state.mode?' on':''}" data-pr-mode="${m}" aria-pressed="${m===state.mode}">${l}<small>${calc.modes[m].length}</small></button>`).join(''));
  const page=recipePage(rows,state.page);state.page=page.page;lastPage=page.page;resultCards(page.rows);
  $('#prPager').hidden=page.pages===1;updateHTML('#prPager',page.pages===1?'':`<button type="button" class="btn" data-pr-page="-1" aria-label="Предыдущая страница" ${page.page===0?'disabled':''}>←</button><small>${page.first}–${page.last} из ${page.total}</small><button type="button" class="btn" data-pr-page="1" aria-label="Следующая страница" ${page.page+1>=page.pages?'disabled':''}>→</button>`);
  updateHTML('#prEmpty',rows.length?'':`<div class="pr-empty">${prIcon('pot')}<h3>${state.selected.size?'Нет подходящих рецептов':'Выберите продукты'}</h3>${state.selected.size&&state.mode!=='any'?'<button type="button" class="pr-link" data-pr-mode="any">Все варианты ›</button>':''}</div>`);
  const {blockedEquipment,blockedPrefs}=calc;
  updateHTML('#prLimits',(blockedEquipment||blockedPrefs)?`<p class="pr-hint">${[blockedEquipment?'Не показано из-за техники: '+blockedEquipment:'',blockedPrefs?'Из-за семейных ограничений: '+blockedPrefs:''].filter(Boolean).join(' · ')}</p>${blockedEquipment?'<button type="button" class="pr-link" id="prSettings">Моя техника в настройках ›</button>':''}`:'');
 }
 function drawBasics(){updateHTML('#prBasics',`<button type="button" class="pr-base-link" id="prBaseLink" aria-expanded="${state.baseOpen}"><span>Базовые продукты</span>${prIcon('down')}</button>${state.baseOpen?`<div class="pr-base"><button type="button" class="pr-base-row" id="prBaseToggle" role="switch" aria-checked="${state.baseOn}"><span class="pr-switch${state.baseOn?' on':''}"></span><span><b>Базовые продукты есть дома</b></span></button>${state.baseOn?`<div class="pr-chips">${productBasics.map(k=>chip(k,true)).join('')}</div><p class="pr-hint">Нажмите на продукт, если его нет.</p>`:''}</div>`:''}`);}
 function draw(){keepFocus(()=>{calc=calculate(state);drawPicker();drawResults();drawBasics();});}
 search.oninput=()=>{state.query=search.value;drawPicker();};
 $('#prSearchClear').onclick=()=>{search.value=state.query='';drawPicker();search.focus({preventScroll:true});};
 // Search input and result cards are not rebuilt when the list of selected products changes.
 section.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b||!section.contains(b))return;
  if(b.id==='prBack'){onBack();return;}
  if(b.id==='prClear'){state.selected.clear();state.page=0;draw();return;}
  if(b.id==='prMore'){state.more=!state.more;keepFocus(drawPicker);return;}
  if(b.id==='prJump'){$('#prResults').scrollIntoView({block:'start'});return;}
  if(b.id==='prSettings'){state.scroll=window.scrollY;onSettings();return;}
  if(b.id==='prOpenBase'){state.baseOpen=true;drawBasics();$('#prBaseLink').scrollIntoView({block:'center'});return;}
  if(b.id==='prBaseLink'){state.baseOpen=!state.baseOpen;drawBasics();$('#prBaseLink').focus({preventScroll:true});return;}
  if(b.id==='prBaseToggle'){state.baseOn=!state.baseOn;state.page=0;draw();return;}
  if('prChip' in b.dataset){const k=b.dataset.prChip;if(!catalog.names.has(k))return;toggleProductSelection(state,k);state.page=0;draw();return;}
  if('prBase' in b.dataset){const k=b.dataset.prBase;if(!productBasics.includes(k))return;toggleProductBase(state,k);state.page=0;draw();return;}
  if('prGroup' in b.dataset){const g=groups[+b.dataset.prGroup]?.[0];if(g){state.group=state.group===g?'':g;keepFocus(drawPicker);}return;}
  if('prPage' in b.dataset&&['-1','1'].includes(b.dataset.prPage)){state.page=recipePage(calc.modes[state.mode]||calc.modes.any,(state.page||0)+Number(b.dataset.prPage)).page;draw();$('#prResults').scrollIntoView({block:'start'});return;}
  if('prMode' in b.dataset&&['all','near','any'].includes(b.dataset.prMode)){state.mode=b.dataset.prMode;state.page=0;draw();$('#prResults').scrollIntoView({block:'start'});}
 });
 draw();
}
