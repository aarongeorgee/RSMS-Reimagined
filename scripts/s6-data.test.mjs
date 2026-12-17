import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const d=JSON.parse(readFileSync(new URL('../data/s6.json',import.meta.url),'utf8'));
test('S6 timetable and credits',()=>{assert.equal(d.slots.length,31);assert.equal(new Set(d.slots.map(s=>s.id)).size,31);assert.equal(d.courses.reduce((n,c)=>n+c.credits,0),22);assert.equal(d.courses.find(c=>c.id==='SA').code,'102003/CS601E');});
test('calendar dates and numbering',()=>{assert.equal(d.calendar.numberedDays.length,68);assert.equal(d.calendar.numberedDays[0],'2026-11-30');assert.equal(d.calendar.numberedDays[17],'2026-12-23');assert.equal(d.calendar.numberedDays[18],'2027-01-04');assert.equal(d.calendar.numberedDays[28],'2027-01-18');assert.equal(d.calendar.numberedDays[33],'2027-01-23');assert.equal(d.calendar.numberedDays[60],'2027-02-27');assert.equal(d.calendar.numberedDays[67],'2027-03-09');assert.ok(!d.calendar.numberedDays.includes('2027-01-26'));});

test('revised timetable matches every period in the supplied image',()=>{
 const expected=[['SIC','ML','AI','LPLAB','LPLAB','LPLAB'],['LP','SA','AI','ML','ML','ML'],['SIC','AI','LP','ML','MP','MP'],['PLACEMENT','LP','SA','UHV','ML','SIC'],['ML','SIC','LP','ACTIVITY','SA','UHV','AI']];
 expected.forEach((subjects,i)=>assert.deepEqual(d.slots.filter(s=>s.dayIndex===i+1).map(s=>s.subject),subjects));
 assert.equal(d.effectiveFrom,'2026-11-30');assert.equal(d.slots.find(s=>s.id==='S6-2-3').kind,'Tutorial');
 assert.equal(d.slots.find(s=>s.id==='S6-5-7').end,'16:30');
});
