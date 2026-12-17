import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const dir=mkdtempSync(join(tmpdir(),'rsms-test-'));
process.env.NODE_ENV='test';process.env.RSMS_DB_PATH=join(dir,'test.sqlite');
const {app}=await import('../backend/server.js');const {db}=await import('../backend/db.js');
test('Express API authenticates, persists and isolates student data',async()=>{
 const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base='http://127.0.0.1:'+server.address().port+'/api';
 async function call(path,method='GET',body,token){return fetch(base+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})})}
 try{
 assert.equal((await call('/s6/workspace')).status,401);
 const response=await call('/auth/login','POST',{email:'demo@rsms.local',password:'demo123'});assert.equal(response.status,200);const {token}=await response.json();
 const state=await (await call('/s6/workspace','GET',null,token)).json();state.workspace.project.title='Saved from Express';
 assert.equal((await call('/s6/workspace','PUT',state,token)).status,200);assert.equal((await (await call('/s6/workspace','GET',null,token)).json()).workspace.project.title,'Saved from Express');
 assert.equal((await call('/s6/workspace','PUT',state,token)).status,409);
 db.prepare('INSERT INTO users(email,password_hash,role,student_roll_number) VALUES(?,?,?,?)').run('second@example.invalid',createHash('sha256').update('other123').digest('hex'),'student','SECOND');
 const other=await (await call('/auth/login','POST',{email:'second@example.invalid',password:'other123'})).json();assert.equal((await (await call('/s6/workspace','GET',null,other.token)).json()).workspace.project.title,'');
 assert.equal((await call('/marks','GET',null,token)).status,410);assert.equal((await call('/demo/reset','POST',null,token)).status,403);
 assert.equal((await (await call('/profile','GET',null,token)).json()).semester,6);
 }finally{await new Promise(r=>server.close(r));db.close();rmSync(dir,{recursive:true,force:true})}
});
