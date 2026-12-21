// Calendar dates, not wall-clock instants; no implicit timezone conversions.
const DAY=86400000;
export const CYCLE_ANCHOR='2026-10-10';
function dayNumber(date){
  if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new TypeError('Expected ISO date');
  const ms=Date.parse(date+'T00:00:00Z');
  if(!Number.isFinite(ms)||new Date(ms).toISOString().slice(0,10)!==date) throw new RangeError('Invalid calendar date');
  return ms/DAY;
}
export function isCookingDay(date){return ((dayNumber(date)-dayNumber(CYCLE_ANCHOR))%2+2)%2===0;}
