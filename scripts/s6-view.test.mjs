import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {scheduleView,summaryView,historyView,forecastView,attendanceKey,planningScheduleView,attendanceCoverage,leavePlanView,projectionView} from '../lib/s6-view.mjs';
const data=JSON.parse(readFileSync('data/s6.json','utf8'));
test('original visual model uses the S6 ledger without seeding attendance',()=>{const s=summaryView(data,[]);assert.equal(s.total,0);assert.equal(s.overallPercentage,null);assert.ok(s.subjects.some(c=>c.code==='SA'));assert.ok(!s.subjects.some(c=>c.code==='WP'));assert.equal(scheduleView(data,[],'2026-12-25').items.length,0);assert.equal(scheduleView(data,[],'2027-01-18').items.length,0);assert.equal(scheduleView(data,[],'2026-11-30').items.length,6)});
test('original history and summary reflect corrections and actual substitutions',()=>{const entries=[{date:'2026-11-30',slotId:'S6-1-1',status:'present',actualSubject:'SA'}];const s=summaryView(data,entries);assert.equal(s.subjects.find(c=>c.code==='SA').attended,1);const h=historyView(data,entries)[0];assert.equal(h.scheduledSubjectCode,'SIC');assert.equal(h.actualSubjectCode,'SA');const period=scheduleView(data,entries,'2026-11-30').items[0];assert.equal(period.actualSubject,'Software Architecture');assert.equal(period.attendanceStatus,'present')});
test('original forecast model stays bounded by the S6 calendar',()=>{const f=forecastView(data,[],'SA','2026-11-29','2027-03-09',0);assert.ok(f.remainingClasses>0);assert.equal(f.maximum.percentage,100);assert.ok(f.futureClasses.every(c=>c.date>='2026-11-30'&&c.date<='2027-03-09'));assert.throws(()=>forecastView(data,[],'SA','2026-11-29','2027-03-09',10000))});

test('original UI combines old lab records and new ML periods into one course',()=>{
 const entries=[{date:'2026-12-01',slotId:'S6-2-4',status:'present',actualSubject:'MLLAB'},{date:'2026-11-30',slotId:'S6-1-2',status:'absent',actualSubject:'ML'}];
 const view=summaryView(data,entries);assert.equal(view.total,2);assert.equal(view.subjects.find(c=>c.code==='ML').percentage,50);assert.ok(!view.subjects.some(c=>c.code==='MLLAB'));
 assert.equal(scheduleView(data,entries,'2026-12-01').items.find(s=>s.id==='S6-2-4').actualSubjectCode,'ML');assert.equal(historyView(data,entries)[0].actualSubjectCode,'ML');
 assert.equal(forecastView(data,[],'ML','2026-11-29','2026-12-04',0).remainingClasses,7);
 assert.equal(forecastView(data,entries,'ML','2026-11-29','2026-12-04',0).remainingClasses,5);
});

test('January 7 is a regular teaching day despite the Founders Day event',()=>{
 const date='2027-01-07';
 const schedule=scheduleView(data,[],date,true);
 assert.equal(schedule.noClasses,false);
 assert.equal(schedule.events.find(e=>e.title.includes('Founders Day')).noClasses,false);
 assert.deepEqual(schedule.items.map(s=>s.scheduledSubjectCode),['LP','SA','UHV','ML','SIC']);
 assert.ok(schedule.items.every(s=>s.trackAttendance));
 for(const code of ['LP','SA','UHV','ML','SIC']){
  const f=forecastView(data,[],code,'2027-01-06',date,0);
  assert.equal(f.remainingClasses,1);
  assert.equal(f.futureClasses[0].date,date);
 }
 assert.equal(scheduleView(data,[],'2027-01-26',true).noClasses,true);
});

test('substitution drafts are isolated by date and period, not recurring weekly slot ID',()=>{
 const slot='S6-4-2',first='2026-12-10',second='2026-12-17';
 const drafts={[attendanceKey(first,slot)]:'SA'};
 assert.equal(drafts[attendanceKey(second,slot)],undefined);
 const rows=[{date:first,slotId:slot,status:'present',actualSubject:'SA'}];
 assert.equal(scheduleView(data,rows,first).items.find(s=>s.id===slot).actualSubjectCode,'SA');
 assert.equal(scheduleView(data,rows,second).items.find(s=>s.id===slot).actualSubjectCode,'LP');
});

test('same-day planning excludes started, already recorded and cancelled periods',()=>{
 const date='2027-01-07';
 const rows=[{date,slotId:'S6-4-3',status:'present',actualSubject:'SA'},{date,slotId:'S6-4-5',status:'cancelled',actualSubject:'ML'}];
 const plan=planningScheduleView(data,rows,date,date,'10:00');
 assert.deepEqual(plan.items.map(s=>s.scheduledSubjectCode),['UHV','SIC']);
 assert.throws(()=>leavePlanView(data,rows,date,'10:00',date,['S6-4-2','S6-4-3','S6-4-5']));
 const result=leavePlanView(data,rows,date,'10:00',date,['S6-4-6','S6-4-6']);
 assert.equal(result.projections[0].absences,1);
 assert.equal(result.projections[0].remaining,1);
 assert.equal(result.projections[0].percentage,0);
});

test('leave planner includes intervening confirmed classes and assumes other future periods attended',()=>{
 const rows=[{date:'2026-11-30',slotId:'S6-1-1',status:'present',actualSubject:'SIC'}];
 const plan=leavePlanView(data,rows,'2027-01-04','08:00','2027-01-07',['S6-4-6']);
 const row=plan.projections[0];
 // Monday, Wednesday and Thursday SIC; miss Thursday, attend the first two.
 assert.equal(row.remaining,3);assert.equal(row.absences,1);assert.equal(row.percentage,75);
 assert.equal(row.eseEligible,true);assert.equal(row.internalEligible,false);
});

test('same-day forecast includes only still-upcoming and unrecorded periods',()=>{
 const date='2027-01-07';
 const earlier={date,slotId:'S6-4-2',status:'present',actualSubject:'LP'};
 const future={date,slotId:'S6-4-5',status:'cancelled',actualSubject:'ML'};
 assert.equal(forecastView(data,[earlier],'LP',date,date,0,'10:00').remainingClasses,0);
 assert.equal(forecastView(data,[],'ML',date,date,0,'10:00').remainingClasses,1);
 assert.equal(forecastView(data,[future],'ML',date,date,0,'10:00').remainingClasses,0);
 assert.equal(forecastView(data,[],'ML',date,date,0,'14:00').remainingClasses,0);
 assert.throws(()=>forecastView(data,[],'ML',date,'2027-02-30',0,'10:00'));
 assert.throws(()=>forecastView(data,[],'ML',date,'2027-03-10',0,'10:00'));
});

test('coverage reports only started confirmed scheduled periods missing ledger records',()=>{
 const date='2026-11-30';
 assert.equal(attendanceCoverage(data,[],date,'08:29').unrecorded,0);
 assert.equal(attendanceCoverage(data,[],date,'09:35').unrecorded,2);
 const rows=[{date,slotId:'S6-1-1',status:'cancelled',actualSubject:'SIC'}];
 const result=attendanceCoverage(data,rows,date,'09:35');
 assert.equal(result.unrecorded,1);assert.equal(result.subjects.find(s=>s.code==='ML').unrecorded,1);
 assert.equal(summaryView(data,rows).total,0);
 // Christmas holidays, exam block and uncertain events contribute no confirmed planned periods.
 assert.equal(attendanceCoverage(data,[],'2026-12-25','23:59').unrecorded,attendanceCoverage(data,[],'2026-12-23','23:59').unrecorded);
 assert.equal(attendanceCoverage(data,[],'2027-01-23','23:59').unrecorded,attendanceCoverage(data,[],'2027-01-17','23:59').unrecorded);
});

test('reprojection uses latest ledger corrections and never counts a recorded period twice',()=>{
 const date='2027-01-07',initial=[{date:'2026-12-03',slotId:'S6-4-6',status:'present',actualSubject:'SIC'}];
 const first=forecastView(data,initial,'SIC',date,date,0,'08:00');
 const corrected=forecastView(data,[{...initial[0],status:'absent'}],'SIC',date,date,0,'08:00');
 assert.equal(first.planned.percentage,100);assert.equal(corrected.planned.percentage,50);
 const firstLeave=leavePlanView(data,initial,date,'08:00',date,['S6-4-6']);
 const correctedLeave=leavePlanView(data,[{...initial[0],status:'absent'}],date,'08:00',date,['S6-4-6']);
 assert.equal(firstLeave.projections[0].percentage,50);assert.equal(correctedLeave.projections[0].percentage,0);
});

test('zero recorded and remaining periods show unavailable, while actual zero attendance stays zero',()=>{
 const date='2027-03-09';
 const empty=forecastView(data,[],'MP',date,date,0,'23:59');
 assert.equal(empty.current.percentage,null);assert.equal(empty.maximum.percentage,null);assert.equal(empty.planned.percentage,null);
 assert.ok(empty.milestones.every(m=>m.percentage===null));
 assert.equal(empty.planned.internalEligible,false);assert.equal(empty.planned.eseEligible,false);
 assert.equal(forecastView(data,[],'MP','2027-03-10',date,0,'08:00').maximum.percentage,null);
 const row={date:'2026-12-02',slotId:'S6-3-5',status:'absent',actualSubject:'MP'};
 assert.equal(forecastView(data,[row],'MP',date,date,0,'23:59').current.percentage,0);
 assert.equal(projectionView(1599,2000,0,0).internalEligible,false);
 assert.equal(projectionView(1499,2000,0,0).eseEligible,false);
 assert.equal(projectionView(4,5,0,0).internalEligible,true);
});
