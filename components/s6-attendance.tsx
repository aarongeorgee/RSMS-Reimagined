'use client';
import {useEffect,useState} from 'react';
import data from '@/data/s6.json';
import {getApiBase} from '@/lib/api-base';
import {attendanceSubject,catalog,forecast,futurePeriods,istDate,subjectFor,summarize,trackingSlots,type S6Entry,type S6Status} from '@/lib/s6-attendance.mjs';

const subjects=catalog(data);
const statusOptions=['unrecorded','present','absent','duty','cancelled'] as const;
const display=(n:number|null)=>n===null?'—':n.toFixed(1)+'%';
const addDay=(date:string)=>new Date(Date.parse(date+'T00:00:00Z')+86400000).toISOString().slice(0,10);
function Panel({title,children}:{title:string;children:React.ReactNode}){return <section className="panel"><div className="section-head"><h2>{title}</h2></div><div style={{padding:16,display:'grid',gap:12}}>{children}</div></section>}
export default function S6Attendance({token,compact=false,go}:{token:string|null;compact?:boolean;go:(page:string)=>void}){
 const [today,setToday]=useState(istDate);
 const [date,setDate]=useState(()=>{const now=istDate();return now<data.calendar.start?data.calendar.start:now>data.calendar.end?data.calendar.end:now});
 const [entries,setEntries]=useState<S6Entry[]>([]);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 const [tab,setTab]=useState('Daily log');
 const [subject,setSubject]=useState('ML');
 const [miss,setMiss]=useState('0');
 const [target,setTarget]=useState('80');
 const [reload,setReload]=useState(0);
 const [through,setThrough]=useState(data.calendar.end);
 useEffect(()=>{const id=window.setInterval(()=>setToday(istDate()),30000);return()=>window.clearInterval(id)},[]);
 useEffect(()=>{let active=true;queueMicrotask(()=>{if(active){setLoading(true);setError('');setEntries([])}});if(!token){queueMicrotask(()=>{if(active){setError('Sign in to load attendance.');setLoading(false)}});return()=>{active=false}}fetch(getApiBase()+'/s6/attendance',{headers:{Authorization:'Bearer '+token},cache:'no-store'}).then(async r=>{if(!r.ok)throw Error('S6 attendance API unavailable ('+r.status+'). Deploy the updated API and apply its database migration.');const rows=await r.json();if(!Array.isArray(rows))throw Error('Invalid attendance response');if(active)setEntries(rows)}).catch(e=>{if(active)setError(e.message||'Unable to load attendance')}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[token,reload]);
 const summary=summarize(data,entries);
 const total=summary.reduce((n,s)=>n+s.held,0),attended=summary.reduce((n,s)=>n+s.attended,0);
 const canEdit=!loading&&!error&&!busy&&date<=today;
 const slots=trackingSlots(data,date);
 const selected=summary.find(s=>s.id===subject)!;
 const remaining=futurePeriods(data,subject,addDay(today),through).length;
 const prediction=miss!==''&&target!==''?forecast(selected.attended,selected.held,remaining,Number(miss),Number(target)):null;
 const unrecordedPast= data.calendar.numberedDays.filter(d=>d<=today).flatMap(d=>trackingSlots(data,d).filter(s=>!entries.some(e=>e.date===d&&e.slotId===s.id))).length;
 async function save(slotId:string,status:S6Status|'unrecorded',actualSubject:string){
  if(!canEdit||!token)return;
  setBusy(true);
  try{const r=await fetch(getApiBase()+'/s6/attendance',{method:'PUT',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({date,slotId,status,actualSubject})});const body=await r.json() as S6Entry & {error?:string};if(!r.ok)throw Error(body.error||'Unable to save');setEntries(prev=>[...prev.filter(e=>e.date!==date||e.slotId!==slotId),...(status==='unrecorded'?[]:[body])]);}
  catch(e){setError(e instanceof Error?e.message:'Save failed. Reload to retry.');}
  finally{setBusy(false)}
 }
 if(loading)return <Panel title="S6 attendance"><p>Loading attendance records…</p></Panel>;
 if(error)return <Panel title="S6 attendance"><div className="info-strip" role="alert">{error}</div><button className="secondary" onClick={()=>setReload(v=>v+1)}>Retry</button></Panel>;
 return <div style={{display:'grid',gap:16}}>
 <Panel title="Semester 6 attendance"><div className="summary-band"><div><span>Recorded attendance</span><h2>{display(total?100*attended/total:null)}</h2></div><div><span>Attended / held</span><h2>{attended}/{total}</h2></div><div><span>Unrecorded scheduled periods through today</span><h2>{unrecordedPast}</h2></div></div><p className="footnote">Self-recorded period attendance; not official RSMS. No automatic present marks. Duty counts as attended (app convention); cancelled and unrecorded periods do not affect percentages. ML theory and lab are tracked separately; institutional counting rules are not confirmed.</p>{compact&&<button className="secondary" onClick={()=>go('Attendance')}>Open attendance tracker</button>}</Panel>
 {!compact&&<><div className="row" style={{flexWrap:'wrap'}}>{['Daily log','Subject summary','History','Forecast'].map(t=><button className={t===tab?'primary':'secondary'} key={t} onClick={()=>setTab(t)} aria-pressed={t===tab}>{t}</button>)}</div>
 {tab==='Daily log'&&<Panel title="Record daily attendance"><label>Class date<input type="date" min={data.calendar.start} max={data.calendar.end} value={date} onChange={e=>{if(e.target.value)setDate(e.target.value)}} disabled={busy}/></label>{date>today&&<p>Future classes cannot be marked.</p>}{data.calendar.events.filter(e=>e.start<=date&&date<=e.end).map(e=><div key={e.title} className="info-strip">{e.title} · confirm actual teaching on event days</div>)}{!slots.length&&<p>No tracked regular periods on this date. Holiday, examination or weekend periods are not generated automatically.</p>}{slots.map(s=>{const row=entries.find(e=>e.date===date&&e.slotId===s.id);const actual=attendanceSubject(row?.actualSubject||subjectFor(s));return <div key={s.id} style={{display:'grid',gap:8,borderBottom:'1px solid var(--border)',paddingBottom:12}}><strong>{s.start}–{s.end} · {s.label}</strong><small>{s.room} · Period {s.period}</small><div className="form-grid"><label>Actual subject<select value={actual} disabled={!canEdit||!row} onChange={e=>{if(row)void save(s.id,row.status,e.target.value)}}>{subjects.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Attendance<select value={row?.status||'unrecorded'} disabled={!canEdit} onChange={e=>void save(s.id,e.target.value as S6Status|'unrecorded',actual)}>{statusOptions.map(v=><option value={v} key={v}>{v==='duty'?'On duty':v[0].toUpperCase()+v.slice(1)}</option>)}</select></label></div></div>})}<p className="footnote">Select Unrecorded to remove a mistaken entry. Mark a period first, then change its actual subject if a substitution occurred. All records are saved to your signed-in app account.</p></Panel>}
 {tab==='Subject summary'&&<Panel title="Subject-wise attendance">{summary.map(s=><div className="record-row" key={s.id}><div><strong>{s.name}</strong><p>{s.attended}/{s.held} attended · {s.absent} absent · {s.duty} duty · {s.cancelled} cancelled</p></div><strong>{display(s.percentage)}</strong></div>)}</Panel>}
 {tab==='History'&&<Panel title="Attendance history">{!entries.length&&<p>No attendance recorded yet.</p>}{[...entries].sort((a,b)=>b.date.localeCompare(a.date)||a.slotId.localeCompare(b.slotId)).map(e=><button className="record-row" key={e.date+e.slotId} onClick={()=>{setDate(e.date);setTab('Daily log')}}><span>{e.date} · {subjects.find(s=>s.id===e.actualSubject)?.name}</span><strong>{e.status}</strong></button>)}</Panel>}
 {tab==='Forecast'&&<Panel title="Attendance forecast"><div className="form-grid"><label>Subject<select value={subject} onChange={e=>{setSubject(e.target.value);setMiss('0')}}>{subjects.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label><label>Forecast through<input type="date" min={data.calendar.start} max={data.calendar.end} value={through} onChange={e=>{if(e.target.value>=data.calendar.start&&e.target.value<=data.calendar.end)setThrough(e.target.value)}}/></label><label>Planned missed periods<input type="number" min="0" max={remaining} step="1" value={miss} onChange={e=>setMiss(e.target.value)}/></label><label>Target (%)<input type="number" min="1" max="100" value={target} onChange={e=>setTarget(e.target.value)}/></label></div><div className="summary-band"><div><span>Remaining planned periods</span><h2>{remaining}</h2></div><div><span>Projected</span><h2>{display(prediction?.projected??null)}</h2></div><div><span>Maximum</span><h2>{display(prediction?.maximum??null)}</h2></div></div><p>{!prediction?'Enter valid planned absences and target.':prediction.allowed===null?'Target is not reachable from recorded counts and planned periods, or no periods exist.':'Maximum future missed periods at target: '+prediction.allowed}</p><p className="footnote">Starts tomorrow and assumes all held periods through today are recorded. Holidays, exam dates, uncertain events and affected afternoons are excluded. No Saturday makeup classes are assumed. Your target is a simulation, not a verified eligibility rule.</p></Panel>}
 </>}
 </div>
}
