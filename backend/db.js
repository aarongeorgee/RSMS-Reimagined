import { DatabaseSync } from 'node:sqlite';
import { readFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const dbPath=process.env.RSMS_DB_PATH||resolve(root,'backend/runtime/rsms.sqlite');
mkdirSync(dirname(dbPath),{recursive:true});
const firstRun=!existsSync(dbPath);
export const db=new DatabaseSync(dbPath);
db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;');
db.exec(readFileSync(resolve(root,'schema.sql'),'utf8'));
// Seed a new local demo only; startup never replaces existing identities or passwords.
if(firstRun){
 const p=JSON.parse(readFileSync(resolve(root,'data/profile.json'),'utf8')).profile;
 db.prepare('INSERT OR IGNORE INTO students(roll_number,name,email,program,branch,semester,section) VALUES(?,?,?,?,?,6,?)').run(p.rollNumber,p.name,p.email,p.program,p.branch,p.section);
 for(const [email,role] of [['demo@rsms.local','student'],['faculty@rsms.local','faculty']])db.prepare('INSERT OR IGNORE INTO users(email,password_hash,role,student_roll_number) VALUES(?,?,?,?)').run(email,createHash('sha256').update('demo123').digest('hex'),role,p.rollNumber);
}
export function resetDemoData(){throw new Error('Database reset is disabled; records are preserved.');}
