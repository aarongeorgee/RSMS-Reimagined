import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const data=JSON.parse(readFileSync(new URL('../data/s6.json',import.meta.url),'utf8'));
test('S6 credits and elective',()=>{assert.equal(data.courses.reduce((s,c)=>s+c.credits,0),22);assert.equal(data.courses.find(c=>c.id==='SA').code,'102003/CS601E');assert.equal(data.courses.find(c=>c.id==='ML').credits,5);});
test('31 unique periods with correct Friday times and labs',()=>{assert.equal(data.slots.length,31);assert.equal(new Set(data.slots.map(s=>s.id)).size,31);assert.equal(data.slots.filter(s=>s.day==='Friday').length,7);assert.equal(data.slots.filter(s=>s.day==='Friday').at(-1).end,'16:30');assert.equal(data.slots.filter(s=>s.label==='Machine Learning Lab').length,3);assert.equal(data.slots.filter(s=>s.subject==='LPLAB').length,3);for(const s of data.slots) assert.ok(s.start<s.end);});
