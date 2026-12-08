import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHmac,createHash} from 'node:crypto';
import worker from '../.test-worker/index.js';
import {sqliteAdapter} from '../backend/sqlite-adapter.mjs';
import {emptyWorkspace} from '../lib/s6-workspace.mjs';
function setup(){const db=new DatabaseSync(':memory:');db.exec(readFileSync('schema.sql','utf8'));db.exec(readFileSync('seed.sql','utf8'));db.prepare('INSERT INTO users(email,password_hash,role,student_roll_number) VALUES(?,?,?,?)').run('other@example.invalid',createHash('sha256').update('other123').digest('hex'),'student','OTHER');return db;}
const secret='test-secret-never-deployed';
function jwt(roll='DEMO001',expired=false){const header=Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url'),payload=Buffer.from(JSON.stringify({email:'test@example.invalid',role:'student',rollNumber:roll,exp:Math.floor(Date.now()/1000)+(expired?-10:3600)})).toString('base64url');return header+'.'+payload+'.'+createHmac('sha256',secret).update(header+'.'+payload).digest('base64url')}
async function call(db,path,method='GET',body,token=jwt()){return worker.fetch(new Request('https://api.example.invalid/api'+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})}),{DB:sqliteAdapter(db),JWT_SECRET:secret})}
test('Worker rejects missing, forged and expired tokens; authenticates login',async()=>{const db=setup();for(const token of ['',jwt().slice(0,-2)+'xx',jwt('DEMO001',true)])assert.equal((await call(db,'/s6/workspace','GET',null,token)).status,401);assert.equal((await call(db,'/auth/login','POST',{email:'demo@rsms.local',password:'bad'},'')).status,401);const r=await call(db,'/auth/login','POST',{email:'demo@rsms.local',password:'demo123'},'');assert.equal(r.status,200);const login=await r.json();assert.ok(login.token);assert.equal((await call(db,'/session','GET',null,login.token)).status,200);db.close()});
test('Worker isolates authenticated workspaces and refuses overwrites from stale revisions',async()=>{const db=setup();const w=emptyWorkspace();w.project.title='My S6 project';assert.equal((await call(db,'/s6/workspace','PUT',{workspace:w,revision:0})).status,200);assert.equal((await (await call(db,'/s6/workspace','GET',null,jwt('OTHER'))).json()).workspace.project.title,'');assert.equal((await call(db,'/s6/workspace','PUT',{workspace:w,revision:0})).status,409);assert.equal((await (await call(db,'/profile')).json()).semester,6);db.close()});
test('Worker attendance validation prevents phantom/future entries and cross-account leakage',async()=>{const db=setup();const bad={date:'2027-02-30',slotId:'S6-1-1',status:'present'};assert.equal((await call(db,'/s6/attendance','PUT',bad)).status,400);assert.equal((await call(db,'/s6/attendance','PUT',{...bad,date:'2099-11-30'})).status,400);db.prepare('INSERT INTO s6_attendance_entries VALUES(?,?,?,?,?,?)').run('DEMO001','2026-11-30','S6-1-1','present','ML',new Date().toISOString());assert.equal((await (await call(db,'/s6/attendance')).json()).length,1);assert.equal((await (await call(db,'/s6/attendance','GET',null,jwt('OTHER'))).json()).length,0);db.close()});
test('Worker request CRUD is restricted to the signed-in student',async()=>{const db=setup();const made=await call(db,'/requests','POST',{type:'Grievance',details:'A local test request for isolation.'});assert.equal(made.status,201);const row=await made.json();assert.equal((await call(db,'/requests/'+row.id,'PUT',{details:'Attempt to edit another student request'},jwt('OTHER'))).status,404);assert.equal((await call(db,'/requests/'+row.id,'DELETE',null,jwt('OTHER'))).status,404);assert.equal((await call(db,'/requests/'+row.id,'DELETE')).status,204);db.close()});
test('Worker never returns legacy academic records; no reset route is available',async()=>{const db=setup();assert.equal((await call(db,'/marks')).status,410);assert.equal((await call(db,'/demo/reset','POST')).status,403);assert.equal((await call(db,'/s6/workspace')).headers.get('Cache-Control'),'no-store');db.close()});

test('Worker merges legacy ML lab attendance without modifying stored records',async()=>{
 const db=setup();const insert=db.prepare('INSERT INTO s6_attendance_entries VALUES(?,?,?,?,?,?)');
 insert.run('DEMO001','2026-11-30','S6-1-2','present','ML','2026-12-01');
 insert.run('DEMO001','2026-12-01','S6-2-4','absent','MLLAB','2026-12-01');
 const summary=await (await call(db,'/attendance/summary')).json(),ml=summary.find(c=>c.id==='ML');
 assert.equal(ml.held,2);assert.equal(ml.percentage,50);assert.equal(summary.some(c=>c.id==='MLLAB'),false);
 const rows=await (await call(db,'/s6/attendance')).json();assert.ok(rows.every(e=>e.actualSubject==='ML'));
 assert.equal(db.prepare("SELECT actual_subject FROM s6_attendance_entries WHERE slot_id='S6-2-4'").get().actual_subject,'MLLAB');
 const academic=await (await call(db,'/s6/academic')).json();assert.equal(academic.slots.find(s=>s.id==='S6-1-1').subject,'SIC');db.close();
});
