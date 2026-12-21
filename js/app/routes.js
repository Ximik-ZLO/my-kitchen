// Technical candidate only: canonical hash paths; auth callbacks handled before routing in R03.
const roots = new Set(['home','recipes','menu','favorites','settings','products','editor','tips']);
const detail = new Set(['recipe','cooking']);
export function parseRoute(hash='') {
  if (typeof hash !== 'string' || hash.length > 512) return {name:'not-found'};
  if (hash === '' || hash === '#' || hash === '#/') return {name:'home'};
  if (!hash.startsWith('#/')) return {name:'not-found'};
  const [path,query='']=hash.slice(2).split('?');
  const parts=path.split('/');
  const params=new URLSearchParams(query);
  const allowed={};
  if(parts[0]==='recipes'){if(params.get('search')==='1')allowed.search=true;if(params.get('filter')==='1')allowed.filter=true;if(params.get('max')==='30')allowed.max=30;}
  if(parts[0]==='menu'){const date=params.get('date')||'';if(/^\d{4}-\d{2}-\d{2}$/.test(date)){const d=new Date(date+'T00:00:00Z');if(Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===date)allowed.date=date;}if(params.get('overview')==='1')allowed.overview=true;}
  if(parts.length===1 && roots.has(parts[0])) return {name:parts[0],...(Object.keys(allowed).length?{params:allowed}:{})};
  if(parts[0]==='recipe'){const date=params.get('menu')||'',batch=params.get('batch')||'',meal=params.get('meal')||'';if(/^\d{4}-\d{2}-\d{2}$/.test(date)){const d=new Date(date+'T00:00:00Z');if(Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===date)allowed.menu=date;}if(/^\d{4}-\d{2}-\d{2}-[AB]$/.test(batch))allowed.batch=batch;if(['breakfast','lunch','dinner'].includes(meal))allowed.meal=meal;}
  if(parts.length===2 && detail.has(parts[0])) {
    try {const id=decodeURIComponent(parts[1]); if(/^[a-zA-Z0-9_-]{1,128}$/.test(id)) return {name:parts[0],id,...(Object.keys(allowed).length?{params:allowed}:{})};} catch { /* invalid route */ }
  }
  return {name:'not-found'};
}
