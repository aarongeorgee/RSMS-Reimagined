import {emptyWorkspace,validateWorkspace} from './s6-workspace.mjs';
import {attendanceSubject,validateEntry,summarize,trackingSlots,istDate} from './s6-attendance.mjs';
const headers={'Content-Type':'application/json','Cache-Control':'no-store','Access-Control-Allow-Origin':'*','X-Content-Type-Options':'nosniff'};
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers});
export async function serveS6(request,db,roll,data){
 const url=new URL(request.url),path=url.pathname,method=request.method;
 if(path==='/api/demo/reset')return reply({error:'Database reset is disabled. Existing records are preserved.'},403);
 if(path==='/api/s6/academic'&&method==='GET')return reply(data);
 if(path==='/api/s6/workspace'){
  if(method==='GET'){
   const row=await db.prepare('SELECT payload,revision,updated_at FROM s6_workspace WHERE roll_number=?').bind(roll).first();
   return reply(row?{workspace:JSON.parse(row.payload),revision:row.revision,updatedAt:row.updated_at}:{workspace:emptyWorkspace(),revision:0,updatedAt:null});
  }
  if(method==='PUT'){
   if(Number(request.headers.get('content-length'))>100000)return reply({error:'Workspace too large'},413);
   const body=await request.json().catch(()=>null),workspace=validateWorkspace(data,body?.workspace);
   if(!workspace||!Number.isSafeInteger(body?.revision)||body.revision<0)return reply({error:'Invalid workspace or revision'},400);
   const payload=JSON.stringify(workspace);if(payload.length>100000)return reply({error:'Workspace too large'},413);
   const now=new Date().toISOString();
   await db.prepare('INSERT OR IGNORE INTO s6_workspace(roll_number,payload,revision,updated_at) VALUES(?,?,0,?)').bind(roll,JSON.stringify(emptyWorkspace()),now).run();
   const result=await db.prepare('UPDATE s6_workspace SET payload=?,revision=revision+1,updated_at=? WHERE roll_number=? AND revision=?').bind(payload,now,roll,body.revision).run();
   if(!result.meta.changes)return reply({error:'Workspace changed on another device. Reload the server copy before saving.'},409);
   return reply({workspace,revision:body.revision+1,updatedAt:now});
  }
 }
 if(path==='/api/s6/attendance'){
  if(method==='GET'){
   const rows=await db.prepare('SELECT date,slot_id AS slotId,status,actual_subject AS actualSubject,updated_at AS updatedAt FROM s6_attendance_entries WHERE roll_number=? ORDER BY date,slot_id').bind(roll).all();return reply(rows.results.map(e=>({...e,actualSubject:attendanceSubject(e.actualSubject)})));
  }
  if(method==='PUT'){
   const entry=validateEntry(data,await request.json().catch(()=>null));if(!entry)return reply({error:'Invalid S6 date, period, subject or status'},400);
   if(entry.status==='unrecorded'){
    await db.prepare('DELETE FROM s6_attendance_entries WHERE roll_number=? AND date=? AND slot_id=?').bind(roll,entry.date,entry.slotId).run();return reply(entry);
   }
   const updatedAt=new Date().toISOString();
   await db.prepare('INSERT INTO s6_attendance_entries(roll_number,date,slot_id,status,actual_subject,updated_at) VALUES(?,?,?,?,?,?) ON CONFLICT(roll_number,date,slot_id) DO UPDATE SET status=excluded.status,actual_subject=excluded.actual_subject,updated_at=excluded.updated_at').bind(roll,entry.date,entry.slotId,entry.status,entry.actualSubject,updatedAt).run();return reply({...entry,updatedAt});
  }
 }
 if(path==='/api/notifications'&&method==='GET')return reply(data.calendar.events.filter(e=>e.start>=istDate()).slice(0,8).map(e=>({id:e.start+e.title,title:e.title,message:e.start,page:'Academic Calendar',severity:'info'})));
 if(path==='/api/subjects'&&method==='GET')return reply(data.courses);
 if(path==='/api/calendar'&&method==='GET')return reply(data.calendar.events);
 if(path==='/api/timetable'&&method==='GET')return reply(data.slots);
 if(path==='/api/schedule'&&method==='GET')return reply(trackingSlots(data,url.searchParams.get('date')||istDate()));
 if(path==='/api/attendance/summary'&&method==='GET'){
  const rows=await db.prepare('SELECT date,slot_id AS slotId,status,actual_subject AS actualSubject FROM s6_attendance_entries WHERE roll_number=?').bind(roll).all();return reply(summarize(data,rows.results));
 }
 // Retired academic endpoints cannot expose historical semester data.
 if(/^\/api\/(attendance|marks|notices|overrides|extra-classes)/.test(path))return reply({error:'This academic endpoint has been retired. Use the S6 workspace.'},410);
 if(path.startsWith('/api/s6/'))return reply({error:'S6 route or method not found'},404);
 return null;
}
