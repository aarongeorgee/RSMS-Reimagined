export const gradeScale=[['S',10],['A+',9],['A',8.5],['B+',8],['B',7.5],['C+',7],['C',6.5],['D',6],['P',5.5],['F',0]];
export function emptyWorkspace(){return {grades:{},project:{title:'',team:'',supervisor:'',notes:'',milestones:[]},syllabus:{},assessments:[]};}
const record=v=>v&&typeof v==='object'&&!Array.isArray(v);
const text=(v,max)=>typeof v==='string'&&v.length<=max;
export function validateWorkspace(data,value){
 if(!record(value)||!record(value.grades)||!record(value.project)||!record(value.syllabus)||!Array.isArray(value.assessments))return null;
 const graded=data.courses.filter(c=>c.credits>0), ids=new Set(data.courses.map(c=>c.id));
 if(Object.entries(value.grades).some(([k,v])=>!graded.some(c=>c.id===k)||!(v===''||gradeScale.some(g=>String(g[1])===v))))return null;
 const p=value.project;
 if(!['title','team','supervisor','notes'].every(k=>text(p[k],k==='notes'?10000:500))||!Array.isArray(p.milestones)||p.milestones.length>50)return null;
 if(p.milestones.some(m=>!record(m)||!text(m.id,80)||!text(m.title,300)||!validDateOrEmpty(m.due)||typeof m.done!=='boolean'))return null;
 if(new Set(p.milestones.map(m=>m.id)).size!==p.milestones.length)return null;
 if(Object.entries(value.syllabus).some(([k,v])=>!ids.has(k)||!Array.isArray(v)||v.some(n=>!Number.isInteger(n)||n<1||n>5)||new Set(v).size!==v.length))return null;
 if(value.assessments.length>100||value.assessments.some(a=>!record(a)||!text(a.id,80)||!ids.has(a.subject)||!text(a.title,200)||!validDateOrEmpty(a.date)||!Number.isFinite(a.maximum)||a.maximum<=0||a.maximum>1000||!(a.score===null||Number.isFinite(a.score)&&a.score>=0&&a.score<=a.maximum)))return null;
 if(new Set(value.assessments.map(a=>a.id)).size!==value.assessments.length)return null;
 return {grades:value.grades,project:{title:p.title,team:p.team,supervisor:p.supervisor,notes:p.notes,milestones:p.milestones.map(m=>({id:m.id,title:m.title,due:m.due,done:m.done}))},syllabus:value.syllabus,assessments:value.assessments.map(a=>({id:a.id,subject:a.subject,title:a.title,date:a.date,maximum:a.maximum,score:a.score}))};
}
function validDateOrEmpty(v){return v===''||typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v;}
export function sgpa(data,grades){const courses=data.courses.filter(c=>c.credits>0);if(courses.some(c=>grades[c.id]===undefined||grades[c.id]===''||!gradeScale.some(g=>String(g[1])===grades[c.id])))return null;return courses.reduce((s,c)=>s+c.credits*Number(grades[c.id]),0)/courses.reduce((s,c)=>s+c.credits,0);}
