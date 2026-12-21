// Bounded rendering, not a cap on real cooking sessions.
export const SESSION_PAGE_SIZE=3;
export function sessionPage(entries,page=0){
 const total=Math.max(1,Math.ceil(entries.length/SESSION_PAGE_SIZE));
 const index=Math.min(total-1,Math.max(0,Number.isInteger(page)?page:0));
 return {index,total,entries:entries.slice(index*SESSION_PAGE_SIZE,(index+1)*SESSION_PAGE_SIZE)};
}
export function timerAlertText(titles){
 const unique=[...new Set(titles)],visible=unique.slice(0,SESSION_PAGE_SIZE),extra=unique.length-visible.length;
 return visible.length?'Таймер завершён: '+visible.join(' · ')+(extra?' · ещё '+extra:''):'';
}
export function closedRecipeIds(previous,next){
 const live=new Set(next.map(a=>a.id));
 return [...new Set(previous.filter(a=>!live.has(a.id)).map(a=>a.recipe_id))];
}
