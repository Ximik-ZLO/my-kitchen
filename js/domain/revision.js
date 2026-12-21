// R17.2: PostgreSQL timestamptz has microsecond precision; Date.parse truncates it.
export function revisionKey(value){
 if(typeof value!=='string')return null;
 const m=/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}:\d{2})(?:\.(\d{1,6}))?(Z|[+-]\d{2}(?::?\d{2})?)$/i.exec(value);
 if(!m)return null;
 let zone=m[4].toUpperCase();if(/^[+-]\d{2}$/.test(zone))zone+=':00';else if(/^[+-]\d{4}$/.test(zone))zone=zone.slice(0,3)+':'+zone.slice(3);
 const day=Date.parse(m[1]+'T00:00:00Z');
 if(!Number.isFinite(day)||new Date(day).toISOString().slice(0,10)!==m[1]||Number(m[2].slice(0,2))>23||Number(m[2].slice(3,5))>59||Number(m[2].slice(6))>59)return null;
 const ms=Date.parse(m[1]+'T'+m[2]+zone);
 return Number.isFinite(ms)?BigInt(ms)*1000n+BigInt((m[3]??'').padEnd(6,'0')):null;
}
export function sameRevision(a,b){const key=revisionKey(a);return key!==null&&key===revisionKey(b);}
