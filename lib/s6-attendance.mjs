// Pure shared S6 attendance logic. All counts refer to individual scheduled periods.
export const statuses=['present','absent','duty','cancelled'];
export function istDate(now=new Date()){
 const p=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
 const get=k=>p.find(x=>x.type===k)?.value;
 return get('year')+'-'+get('month')+'-'+get('day');
}
export function trackingSlots(data,date){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date<data.calendar.start||date>data.calendar.end)return [];
 const stamp=new Date(date+'T12:00:00Z');
 if(!Number.isFinite(stamp.getTime())||stamp.toISOString().slice(0,10)!==date)return [];
 const events=data.calendar.events.filter(e=>e.start<=date&&date<=e.end);
 if(events.some(e=>e.regular==='none'))return [];
 // Event days remain available for actual manual records; no automatic attendance.
 return data.slots.filter(s=>s.dayIndex===stamp.getUTCDay()&&data.courses.some(c=>c.id===s.subject));
}
// Keep legacy lab records readable without rewriting or deleting database rows.
export function attendanceSubject(subject){return subject==='MLLAB'?'ML':subject}
export function subjectFor(slot){return attendanceSubject(slot.subject)}
export function catalog(data){return data.courses.map(c=>({id:c.id,name:c.name}))}
export function validateEntry(data,body,today=istDate()){
 if(!body||typeof body.date!=='string'||body.date>today||typeof body.slotId!=='string'||!['unrecorded',...statuses].includes(body.status))return null;
 const slot=trackingSlots(data,body.date).find(s=>s.id===body.slotId);
 if(!slot)return null;
 const actualSubject=attendanceSubject(body.actualSubject||subjectFor(slot));
 if(!catalog(data).some(c=>c.id===actualSubject))return null;
 return {date:body.date,slotId:slot.id,status:body.status,actualSubject};
}
export function summarize(data,entries){
 return catalog(data).map(c=>{
  const rows=entries.filter(e=>attendanceSubject(e.actualSubject)===c.id);
  const present=rows.filter(e=>e.status==='present').length;
  const duty=rows.filter(e=>e.status==='duty').length;
  const absent=rows.filter(e=>e.status==='absent').length;
  const cancelled=rows.filter(e=>e.status==='cancelled').length;
  const held=present+duty+absent,attended=present+duty;
  return {...c,present,duty,absent,cancelled,held,attended,percentage:held?100*attended/held:null};
 });
}
export function futurePeriods(data,subject,from,to){
 const slots=[];
 for(let t=Date.parse(from+'T00:00:00Z'),end=Date.parse(to+'T00:00:00Z');t<=end;t+=86400000){
  const date=new Date(t).toISOString().slice(0,10);
  const events=data.calendar.events.filter(e=>e.start<=date&&date<=e.end);
  if(events.some(e=>e.regular==='uncertain'))continue;
  for(const slot of trackingSlots(data,date))if(subjectFor(slot)===attendanceSubject(subject)&&(!events.some(e=>e.regular==='afternoon')||slot.end<='14:00'))slots.push({date,slotId:slot.id});
 }
 return slots;
}
export function forecast(attended,held,remaining,miss,target){
 if(![attended,held,remaining,miss].every(Number.isInteger)||attended<0||held<attended||remaining<0||miss<0||miss>remaining||!Number.isFinite(target)||target<=0||target>100)return null;
 const total=held+remaining;
 const projected=total?100*(attended+remaining-miss)/total:null;
 const maximum=total?100*(attended+remaining)/total:null;
 const allowed=total?Math.floor(attended+remaining-target*total/100+1e-9):null;
 return {projected,maximum,allowed:allowed===null?null:allowed<0?null:Math.min(remaining,allowed)};
}
