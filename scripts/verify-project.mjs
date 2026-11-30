import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
const d=JSON.parse(readFileSync('data/s6.json','utf8'));
assert.equal(d.semester,6);assert.equal(d.calendar.start,'2026-11-30');assert.equal(d.calendar.end,'2027-03-09');
const portal=readFileSync('components/portal.tsx','utf8');assert.ok(!/Select semester|Semester 5|data\/rsms|academic-intelligence/.test(portal));
assert.ok(!/2026-06-15|2026-10-09|attendance_baselines/.test(readFileSync('worker/index.ts','utf8')));
const result=spawnSync(process.execPath,['--test','scripts/s6-data.test.mjs','scripts/s6-attendance.test.mjs','scripts/s6-workspace.test.mjs','scripts/s6-pwa.test.mjs','scripts/s6-deployment.test.mjs','scripts/s6-view.test.mjs'],{stdio:'inherit'});if(result.status!==0)process.exit(result.status||1);
console.log('S6 verification passed: active workspace, timetable, attendance, calendar, SGPA, persistence and migration.');
