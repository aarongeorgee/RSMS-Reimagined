import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {scheduleView,summaryView,historyView,forecastView} from '../lib/s6-view.mjs';
const data=JSON.parse(readFileSync('data/s6.json','utf8'));
test('original visual model uses the S6 ledger without seeding attendance',()=>{const s=summaryView(data,[]);assert.equal(s.total,0);assert.equal(s.overallPercentage,null);assert.ok(s.subjects.some(c=>c.code==='SA'));assert.ok(!s.subjects.some(c=>c.code==='WP'));assert.equal(scheduleView(data,[],'2026-12-25').items.length,0);assert.equal(scheduleView(data,[],'2027-01-18').items.length,0);assert.equal(scheduleView(data,[],'2026-11-30').items.length,6)});
test('original history and summary reflect corrections and actual substitutions',()=>{const entries=[{date:'2026-11-30',slotId:'S6-1-1',status:'present',actualSubject:'SA'}];const s=summaryView(data,entries);assert.equal(s.subjects.find(c=>c.code==='SA').attended,1);const h=historyView(data,entries)[0];assert.equal(h.scheduledSubjectCode,'SIC');assert.equal(h.actualSubjectCode,'SA');const period=scheduleView(data,entries,'2026-11-30').items[0];assert.equal(period.actualSubject,'Software Architecture');assert.equal(period.attendanceStatus,'present')});
test('original forecast model stays bounded by the S6 calendar',()=>{const f=forecastView(data,[],'SA','2026-11-29','2027-03-09',0);assert.ok(f.remainingClasses>0);assert.equal(f.maximum.percentage,100);assert.ok(f.futureClasses.every(c=>c.date>='2026-11-30'&&c.date<='2027-03-09'));assert.throws(()=>forecastView(data,[],'SA','2026-11-29','2027-03-09',10000))});

test('original UI combines old lab records and new ML periods into one course',()=>{
 const entries=[{date:'2026-12-01',slotId:'S6-2-4',status:'present',actualSubject:'MLLAB'},{date:'2026-11-30',slotId:'S6-1-2',status:'absent',actualSubject:'ML'}];
 const view=summaryView(data,entries);assert.equal(view.total,2);assert.equal(view.subjects.find(c=>c.code==='ML').percentage,50);assert.ok(!view.subjects.some(c=>c.code==='MLLAB'));
 assert.equal(scheduleView(data,entries,'2026-12-01').items.find(s=>s.id==='S6-2-4').actualSubjectCode,'ML');assert.equal(historyView(data,entries)[0].actualSubjectCode,'ML');
 assert.equal(forecastView(data,entries,'ML','2026-11-29','2026-12-04',0).remainingClasses,7);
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
