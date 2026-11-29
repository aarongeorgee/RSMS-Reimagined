'use client';
import {useEffect,useState} from 'react';
import data from '@/data/s6.json';

type PageProps={page:string;go:(page:string)=>void};
const days=['Monday','Tuesday','Wednesday','Thursday','Friday'];
const graded=data.courses.filter(c=>c.credits>0);
const credits=graded.reduce((sum,c)=>sum+c.credits,0);
function istNow(){
 const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',weekday:'long',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date());
 const get=(type:string)=>parts.find(p=>p.type===type)?.value||'';
 return {day:get('weekday'),time:get('hour')+':'+get('minute')};
}
function Panel({title,children}:{title:string;children:React.ReactNode}){return <section className="panel"><div className="section-head"><h2>{title}</h2></div><div style={{padding:'16px',display:'grid',gap:12}}>{children}</div></section>}
export default function SemesterSix({page,go}:PageProps){
 const [clock,setClock]=useState<{day:string;time:string}|null>(null);
 const [day,setDay]=useState('Monday');
 const [counts,setCounts]=useState<Record<string,{held:string;attended:string}>>({});
 const [grades,setGrades]=useState<Record<string,string>>({});
 useEffect(()=>{const refresh=()=>setClock(istNow());const initial=istNow();setDay(days.includes(initial.day)?initial.day:'Monday');refresh();const timer=window.setInterval(refresh,15000);return()=>window.clearInterval(timer)},[]);
 const today=clock?data.slots.filter(s=>s.day===clock.day):[];
 const current=clock?today.find(s=>s.start<=clock.time&&clock.time<s.end):undefined;
 const next=clock?today.find(s=>s.start>clock.time):undefined;
 const estimateReady=graded.every(c=>grades[c.id]!==undefined&&grades[c.id]!==''&&Number(grades[c.id])>=0&&Number(grades[c.id])<=10);
 const sgpa=estimateReady?graded.reduce((sum,c)=>sum+c.credits*Number(grades[c.id]),0)/credits:null;
 function rows(slots:typeof data.slots){return slots.map(s=><div className="record-row" key={s.id}><div style={{minWidth:105}}><strong>{s.start}–{s.end}</strong><p>{s.kind}</p></div><div><strong>{s.label}</strong><p>{s.room}</p></div>{current?.id===s.id&&<span className="badge green">Scheduled now</span>}</div>)}
 return <div style={{display:'grid',gap:16}}><div className="info-strip">Semester 6 · CS A · Software Architecture elective. Schedule effective November 2026. Independent student project; no official live RSMS attendance or marks are connected for S6.</div>
 {page==='Overview'&&<><div className="summary-band"><div><span>Graded credits</span><h2>{credits}</h2></div><div><span>Weekly periods</span><h2>{data.slots.length}</h2></div><div><span>Elective</span><h2>SA</h2></div></div><Panel title="Today’s scheduled classes"><p>{clock?clock.day+' · '+clock.time+' IST':'Loading local time…'}</p><p>{current?'Scheduled now: '+current.label:next?'Next scheduled: '+next.label+' at '+next.start:'No further scheduled classes today.'}</p><p className="footnote">Based on weekly timetable only. Holidays, substitutions and cancellations are not yet verified.</p>{rows(today)}<button className="secondary" onClick={()=>go('Timetable')}>Open weekly timetable</button></Panel><Panel title="Courses and faculty">{data.courses.map(c=><div className="record-row" key={c.id}><div><strong>{c.name}</strong><p>{c.code} · {c.faculty}</p></div><span className="badge neutral">{c.credits?c.credits+' credits':'Pass/Fail'}</span></div>)}<p className="footnote">Machine Learning lab is included in the five Machine Learning credits.</p><a href={data.curriculum} target="_blank" rel="noreferrer">Official RSET 2023 curriculum</a></Panel><Panel title="Mini project"><p>Use the Wednesday 14:00–16:15 project block in Zuse Lab (scheduled interval included). Confirm team, supervisor, proposal and deadlines with the department.</p></Panel></>}
 {page==='Timetable'&&<Panel title="Weekly timetable"><div className="row" style={{flexWrap:'wrap'}}>{days.map(d=><button key={d} className={d===day?'primary':'secondary'} onClick={()=>setDay(d)} aria-pressed={d===day}>{d}</button>)}</div>{rows(data.slots.filter(s=>s.day===day))}<p className="footnote">Elective and activity rooms are not specified in the supplied timetable. Breaks are reflected in the gaps between periods.</p></Panel>}
 {page==='Attendance'&&<Panel title="S6 attendance calculator"><p>Enter verified held and attended counts manually. These are temporary estimates only; they do not write to the S5 backend or the official RSMS.</p>{data.courses.map(c=>{const v=counts[c.id]||{held:'',attended:''};const held=Number(v.held),attended=Number(v.attended);const valid=v.held!==''&&v.attended!==''&&Number.isInteger(held)&&Number.isInteger(attended)&&held>=0&&attended>=0&&attended<=held;return <div key={c.id} style={{display:'grid',gap:8,borderBottom:'1px solid var(--border)',paddingBottom:12}}><strong>{c.name}</strong><div className="form-grid"><label>Held<input type="number" min="0" step="1" value={v.held} onChange={e=>setCounts(p=>({...p,[c.id]:{...v,held:e.target.value}}))}/></label><label>Attended<input type="number" min="0" step="1" value={v.attended} onChange={e=>setCounts(p=>({...p,[c.id]:{...v,attended:e.target.value}}))}/></label></div><p>{valid&&held>0?(100*attended/held).toFixed(1)+'%':valid?'No classes held':v.held!==''&&v.attended!==''?'Enter valid nonnegative counts; attended cannot exceed held.':'No attendance data'}</p></div>})}<p className="footnote">ML lab counts must follow the official reporting convention; do not double-count them. Calendar-based forecasts and official threshold verification are pending.</p></Panel>}
 {page==='Marks'&&<Panel title="S6 SGPA simulator"><p>No S6 marks have been supplied. Enter hypothetical grade points (0–10) to estimate credit-weighted SGPA, excluding the pass/fail course.</p>{graded.map(c=><label className="record-row" key={c.id}><span>{c.name} · {c.credits} credits</span><input aria-label={c.name+' grade points'} type="number" min="0" max="10" step="0.1" style={{width:90}} value={grades[c.id]??''} onChange={e=>setGrades(p=>({...p,[c.id]:e.target.value}))}/></label>)}<div className="summary-band"><div><span>Estimated SGPA</span><h2>{sgpa===null?'—':sgpa.toFixed(2)}</h2></div></div></Panel>}
 {page==='Examinations'&&<Panel title="S6 examinations"><p>No official assessment or examination dates have been supplied. S5 dates are not reused.</p><a href={data.curriculum} target="_blank" rel="noreferrer">RSET curriculum</a></Panel>}
 {page==='Academic Calendar'&&<Panel title="S6 academic calendar"><p>Official teaching dates, holidays, examination windows and semester end date are pending verification. The weekly timetable is available separately.</p><button className="secondary" onClick={()=>go('Timetable')}>View timetable</button></Panel>}
 </div>
}
