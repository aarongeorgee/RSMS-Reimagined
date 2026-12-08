import {attendanceSubject,catalog,subjectFor,summarize,trackingSlots,futurePeriods,forecast} from './s6-attendance.mjs';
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
export function forecastView(data,entries,code,today,through,absences){
 const subject=summaryView(data,entries).subjects.find(s=>s.code===code);if(!subject)throw Error('Choose an S6 subject.');
 const start=new Date(Date.parse(today+'T12:00:00Z')+86400000).toISOString().slice(0,10);
 const futureClasses=futurePeriods(data,code,start,through).map(p=>({...p,id:p.slotId,startTime:data.slots.find(s=>s.id===p.slotId)?.start||''}));
 const remainingClasses=futureClasses.length,result=forecast(subject.attended,subject.total,remainingClasses,absences,80);
 if(!result)throw Error('Choose valid absences within the remaining period count.');
 const needed=subject.total?Math.max(0,Math.ceil((.9*subject.total-subject.attended)/.1-1e-9)):1;
 return {subject,current:{attended:subject.attended,total:subject.total,percentage:subject.percentage},remainingClasses,maximum:{percentage:Number((result.maximum??0).toFixed(1))},planned:{absences,percentage:Number((result.projected??0).toFixed(1)),internalEligible:(result.projected??0)>=80,eseEligible:(result.projected??0)>=75},target90:{needed,reachable:needed<=remainingClasses,reachDate:needed?futureClasses[needed-1]?.date:null},through,futureClasses,milestones:[{label:'Current',percentage:subject.percentage},{label:'All attended',percentage:result.maximum??0},{label:'Planned',percentage:result.projected??0}]};
}
