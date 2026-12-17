import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {trackingSlots,validateEntry,subjectFor,summarize,futurePeriods,forecast,istDate} from '../lib/s6-attendance.mjs';
const d=JSON.parse(readFileSync(new URL('../data/s6.json',import.meta.url),'utf8'));
test('initial zero, period counts, holidays and exams',()=>{assert.equal(summarize(d,[]).every(s=>s.held===0&&s.percentage===null),true);assert.equal(trackingSlots(d,'2026-11-30').length,6);assert.equal(trackingSlots(d,'2026-12-25').length,0);assert.equal(trackingSlots(d,'2027-01-18').length,0);assert.equal(trackingSlots(d,'2027-01-26').length,0);assert.equal(trackingSlots(d,'2027-03-10').length,0);assert.equal(trackingSlots(d,'2026-12-01').filter(s=>subjectFor(s)==='ML').length,3);});
test('validate, reject future, wrong day, non-course and impossible dates',()=>{const base={date:'2026-11-30',slotId:'S6-1-1',status:'present'};assert.ok(validateEntry(d,base,'2026-11-30'));assert.equal(validateEntry(d,base,'2026-11-29'),null);assert.equal(validateEntry(d,{...base,slotId:'S6-2-1'},'2026-11-30'),null);assert.equal(validateEntry(d,{...base,actualSubject:'CN'},'2026-11-30'),null);assert.equal(validateEntry(d,{...base,date:'2027-02-30'},'2027-03-09'),null);assert.ok(validateEntry(d,{...base,status:'unrecorded'},'2026-11-30'));});
test('duty, cancellations, substitution and lab counts',()=>{const entries=[{actualSubject:'ML',status:'present'},{actualSubject:'ML',status:'absent'},{actualSubject:'ML',status:'duty'},{actualSubject:'ML',status:'cancelled'},{actualSubject:'MLLAB',status:'present'}];const s=summarize(d,entries);const ml=s.find(c=>c.id==='ML');assert.equal(ml.held,4);assert.equal(ml.attended,3);assert.equal(ml.percentage,75);assert.equal(s.some(c=>c.id==='MLLAB'),false);});
test('forecast excludes affected event slots and validates inputs',()=>{assert.equal(futurePeriods(d,'MP','2026-12-16','2026-12-16').length,0);assert.equal(futurePeriods(d,'ML','2027-01-18','2027-01-23').length,0);assert.equal(forecast(8,10,10,2,80).projected,80);assert.equal(forecast(8,10,10,2,80).allowed,2);assert.equal(forecast(0,0,0,0,80).projected,null);assert.equal(forecast(8,10,10,11,80),null);assert.equal(istDate(new Date('2026-11-29T19:00:00Z')),'2026-11-30');});

test('ML theory and laboratory share one weighted attendance percentage and forecast',()=>{
 const rows=[{actualSubject:'ML',status:'present'},...Array.from({length:3},()=>({actualSubject:'MLLAB',status:'absent'}))];
 const ml=summarize(d,rows).find(c=>c.id==='ML');assert.equal(ml.held,4);assert.equal(ml.attended,1);assert.equal(ml.percentage,25);
 assert.equal(futurePeriods(d,'ML','2026-11-30','2026-12-04').length,7);
 assert.deepEqual(futurePeriods(d,'MLLAB','2026-11-30','2026-12-04'),futurePeriods(d,'ML','2026-11-30','2026-12-04'));
 const entry=validateEntry(d,{date:'2026-12-01',slotId:'S6-2-4',status:'present'},'2026-12-08');assert.equal(entry.actualSubject,'ML');
 assert.equal(validateEntry(d,{...entry,actualSubject:'MLLAB'},'2026-12-08').actualSubject,'ML');
});
