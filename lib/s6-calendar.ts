import data from '@/data/s6.json';
export function dateKey(date:Date){return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(date)}
export function eventsOn(date:string){return data.calendar.events.filter(e=>e.start<=date&&date<=e.end)}
export function regularSlots(date:string){
 if(date<data.calendar.start||date>data.calendar.end)return [];
 const events=eventsOn(date);
 if(events.some(e=>e.regular==='none'||e.regular==='uncertain'))return [];
 const day=new Date(date+'T12:00:00Z').getUTCDay();
 return data.slots.filter(s=>s.dayIndex===day&&(!events.some(e=>e.regular==='afternoon')||s.end<='14:00'));
}
export function plannedSlots(from:string,to:string,subject:string){
 const result=[] as {date:string;slot:(typeof data.slots)[number]}[];
 const end=to>data.calendar.end?data.calendar.end:to;
 for(let t=Date.parse(from+'T00:00:00Z');t<=Date.parse(end+'T00:00:00Z');t+=86400000){
  const date=new Date(t).toISOString().slice(0,10);
  for(const slot of regularSlots(date))if(slot.subject===subject)result.push({date,slot});
 }
 return result;
}
