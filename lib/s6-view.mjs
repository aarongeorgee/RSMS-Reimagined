import {attendanceSubject,catalog,subjectFor,summarize,trackingSlots,futurePeriods,forecast} from './s6-attendance.mjs';
export function attendanceKey(date,slotId){return date+'|'+slotId}
export function academicEvents(data){return data.calendar.events.map((e,i)=>({...e,id:'S6-EVENT-'+i,startDate:e.start,endDate:e.end,noClasses:e.regular==='none'||e.regular==='uncertain'}))}
export function scheduleView(data,entries,date,planned=false){
 const events=academicEvents(data).filter(e=>e.startDate<=date&&e.endDate>=date);
 const slots=trackingSlots(data,date).filter(s=>!planned||futurePeriods(data,subjectFor(s),date,date).some(p=>p.slotId===s.id));
 const items=slots.map(s=>{const row=entries.find(e=>e.date===date&&e.slotId===s.id),code=attendanceSubject(row?.actualSubject||subjectFor(s));return {...s,extraId:null,day:s.day,id:s.id,startTime:s.start,endTime:s.end,scheduledSubjectCode:subjectFor(s),scheduledSubject:s.label,actualSubjectCode:code,actualSubject:catalog(data).find(c=>c.id===code)?.name||s.label,trackAttendance:true,overrideStatus:row?.status==='cancelled'?'cancelled':null,overrideReason:'',attendanceEntryId:row?date+'|'+s.id:null,attendanceStatus:row?.status||null,overrideId:null}});
 return {date,events,noClasses:items.length===0,items,suppressedItems:[]};
}
export function summaryView(data,entries){
 const subjects=summarize(data,entries).map(s=>{const pct=s.percentage??0;const safe=t=>s.held?Math.max(0,Math.floor(s.attended/t-s.held+1e-9)):0;const needed=t=>s.held&&pct<t*100?Math.ceil((t*s.held-s.attended)/(1-t)-1e-9):0;return {...s,code:s.id,shortName:s.id,officialCourseCode:data.courses.find(c=>c.id===s.id)?.code||'ML practical',total:s.held,percentage:pct,internalEligible:s.held>0&&pct>=80,eseEligible:s.held>0&&pct>=75,safeLeaves80:safe(.8),safeLeaves75:safe(.75),neededFor80:needed(.8),neededFor75:needed(.75)}});
 const attended=subjects.reduce((n,s)=>n+s.attended,0),total=subjects.reduce((n,s)=>n+s.total,0);
 const alerts=subjects.filter(s=>s.total&&s.percentage<80).map(s=>({severity:s.percentage<75?'critical':'warning',message:s.name+' is below your '+(s.percentage<75?'75%':'80%')+' attendance target.'}));
 return {subjects,attended,total,overallPercentage:total?Number((100*attended/total).toFixed(1)):null,alerts};
}
export function historyView(data,entries){return entries.map(e=>{const slot=data.slots.find(s=>s.id===e.slotId);return {...e,id:e.date+'|'+e.slotId,startTime:slot?.start,scheduledSubjectCode:slot?subjectFor(slot):'',scheduledSubject:slot?.label||'',actualSubjectCode:attendanceSubject(e.actualSubject),actualSubject:catalog(data).find(c=>c.id===attendanceSubject(e.actualSubject))?.name||e.actualSubject,shortName:attendanceSubject(e.actualSubject)}}).sort((a,b)=>b.date.localeCompare(a.date)||a.slotId.localeCompare(b.slotId))}
// Forecasts are read-only. Started and recorded periods are never counted twice.
// The default time preserves the previous tomorrow-only behavior for callers without a clock.
function validDate(date){
 return typeof date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Date.parse(date+'T12:00:00Z'))&&new Date(date+'T12:00:00Z').toISOString().slice(0,10)===date;
}
function validTime(time){return typeof time==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(time)}
function recordedKeys(entries){return new Set(entries.map(e=>attendanceKey(e.date,e.slotId)))}
function futureAvailable(data,entries,code,today,through,time){
 if(!validDate(today)||!validDate(through)||!validTime(time)||(through<today&&!(today>data.calendar.end&&through===data.calendar.end))||through>data.calendar.end||through<data.calendar.start)throw Error('Choose a valid forecast date within the S6 teaching term.');
 const recorded=recordedKeys(entries);
 const slots=new Map(data.slots.map(s=>[s.id,s]));
 return futurePeriods(data,code,today<data.calendar.start?data.calendar.start:today,through)
  .filter(p=>!recorded.has(attendanceKey(p.date,p.slotId))&&(p.date>today||slots.get(p.slotId).start>time))
  .map(p=>({...p,id:p.slotId,startTime:slots.get(p.slotId).start}));
}
export function planningScheduleView(data,entries,date,today,time='23:59'){
 const schedule=scheduleView(data,entries,date,true);
 const items=validDate(date)&&validDate(today)&&validTime(time)&&date>=today
  ?schedule.items.filter(s=>!s.attendanceEntryId&&(date>today||s.startTime>time)):[];
 return {...schedule,items,noClasses:items.length===0};
}
export function attendanceCoverage(data,entries,today,time='23:59'){
 const recorded=recordedKeys(entries),slots=new Map(data.slots.map(s=>[s.id,s]));
 if(!validDate(today)||!validTime(time))return {unrecorded:0,subjects:[]};
 const through=today>data.calendar.end?data.calendar.end:today;
 const subjects=catalog(data).map(c=>{
  const unrecorded=futurePeriods(data,c.id,data.calendar.start,through)
   .filter(p=>(p.date<today||slots.get(p.slotId).start<=time)&&!recorded.has(attendanceKey(p.date,p.slotId))).length;
  return {code:c.id,unrecorded};
 });
 return {unrecorded:subjects.reduce((n,s)=>n+s.unrecorded,0),subjects};
}
export function projectionView(attended,held,remaining,miss){
 const result=forecast(attended,held,remaining,miss,80);
 if(!result)throw Error('Choose valid absences within the remaining period count.');
 // Eligibility uses exact unrounded values; presentation rounds separately.
 const percentage=result.projected;
 return {percentage,internalEligible:percentage!==null&&percentage>=80,eseEligible:percentage!==null&&percentage>=75};
}
export function leavePlanView(data,entries,today,time,date,selectedIds){
 if(!validDate(date)||date<today||date>data.calendar.end||date<data.calendar.start)throw Error('Choose a future class date within the S6 teaching term.');
 const schedule=planningScheduleView(data,entries,date,today,time);
 const chosen=new Set(selectedIds);
 const missed=schedule.items.filter(s=>chosen.has(s.id));
 if(!missed.length)throw Error('Select at least one available period.');
 return {projections:summaryView(data,entries).subjects.filter(s=>missed.some(m=>m.actualSubjectCode===s.code)).map(s=>{
  const absences=missed.filter(m=>m.actualSubjectCode===s.code).length;
  const remaining=futureAvailable(data,entries,s.code,today,date,time).length;
  return {code:s.code,shortName:s.shortName,absences,remaining,...projectionView(s.attended,s.total,remaining,absences)};
 })};
}
export function forecastView(data,entries,code,today,through,absences,time='23:59'){
 const subject=summaryView(data,entries).subjects.find(s=>s.code===code);if(!subject)throw Error('Choose an S6 subject.');
 const futureClasses=futureAvailable(data,entries,code,today,through,time);
 const remainingClasses=futureClasses.length;
 const planned=projectionView(subject.attended,subject.total,remainingClasses,absences);
 const maximum=projectionView(subject.attended,subject.total,remainingClasses,0).percentage;
 const current=subject.total?subject.percentage:null;
 const needed=subject.total?Math.max(0,Math.ceil((.9*subject.total-subject.attended)/.1-1e-9)):1;
 return {subject,current:{attended:subject.attended,total:subject.total,percentage:current},remainingClasses,maximum:{percentage:maximum},planned:{absences,...planned},target90:{needed,reachable:needed<=remainingClasses,reachDate:needed?futureClasses[needed-1]?.date:null},through,futureClasses,milestones:[{label:'Current',percentage:current},{label:'All attended',percentage:maximum},{label:'Planned',percentage:planned.percentage}]};
}
