import {useCallback, useEffect, useRef, useState, type FormEvent} from 'react';
import QuestionReview from './QuestionReview';
import {Link} from 'react-router-dom';
import {request, subjectLabels, type Attempt, type Subject} from './api';

type Status = 'NOT_STARTED' | 'IN_PROGRESS' | 'SUBMITTED' | 'OVERDUE';
type Assessment = {subject: Subject; mode: Attempt['mode']; count: number; minutes: number};
type ReadyPaper = {id:string; title:string; subject:Subject; revision:number; durationMinutes:number|null; _count:{items:number}};
const paperKey=(paper:ReadyPaper)=>paper.id+'/'+paper.revision;
type Assignment = Pick<Assessment, 'subject' | 'mode'> & {id: string; title: string; dueAt: string; minutes:number; teacherPaperRevision:number|null};
type Recipient = {id: string; displayName: string; status: Status; score: number | null; total: number | null};
type Task = Assignment & Pick<Recipient, 'status' | 'score' | 'total'> & {classroom: {name: string}; attemptId: string | null};
type Student = {id: string; student: {displayName: string}};
const statusLabel: Record<Status, string> = {NOT_STARTED: 'Not started', IN_PROGRESS: 'In progress', SUBMITTED: 'Submitted', OVERDUE: 'Overdue'};
const modeLabels: Record<Attempt['mode'], string> = {CUSTOM:'Teacher paper', FULL: 'Full paper', DAILY: 'Practice', REVISION: 'Revision'};
const formatDue = (date: string) => new Date(date).toLocaleString('en-AU', {dateStyle: 'medium', timeStyle: 'short'});

export function ClassroomAssignments({classroomId, students}: {classroomId: string; students: Student[]}) {
 const path = `/assignments/classrooms/${classroomId}`;
 const [data, setData] = useState<{assignments: (Assignment & {visible:number; submitted:number})[]; tests: Assessment[]; papers:ReadyPaper[]} | null>(null);
 const [title, setTitle] = useState('');
 const [assessment, setAssessment] = useState('');
 const [minutes,setMinutes]=useState('30');
 const paper=data?.papers.find(p=>paperKey(p)===assessment);
 const retry=useRef<{payload:string;key:string}|null>(null);
 const [dueAt, setDueAt] = useState('');
 const [everyone, setEveryone] = useState(true);
 const [selected, setSelected] = useState<string[]>([]);
 const [busy, setBusy] = useState(false);
 const [error, setError] = useState('');
 const [notice, setNotice] = useState('');
 const load = useCallback(() => request<NonNullable<typeof data>>(path), [path]);

 useEffect(() => {
  let active = true;
  load().then(value => {if (active) setData(value);}).catch(err => {if (active) setError(String(err));});
  return () => {active = false;};
 }, [load]);

 async function run(action?: () => Promise<void>) {
  setBusy(true);
  setError('');
  setNotice('');
  try {
   await action?.();
   setData(await load());
  } catch (err) {
   setError(err instanceof Error ? err.message : String(err));
  } finally {
   setBusy(false);
  }
 }

 function deleteAssignment(assignment:Assignment) {
  if(busy||!window.confirm('Delete “'+assignment.title+'” for all recipients?\n\nThis removes the assignment from My Tasks and stops unfinished attempts. Completed results and the original paper will be kept. You cannot undo this action.'))return;
  void run(async()=>{
   await request('/assignments/'+assignment.id,'DELETE');
   setData(current=>current&&{...current,assignments:current.assignments.filter(item=>item.id!==assignment.id)});
   setNotice('Deleted “'+assignment.title+'”.');
  });
 }

 function assign(event: FormEvent) {
  event.preventDefault();
  const test = data?.tests.find(item => `${item.subject}/${item.mode}` === assessment);
  if (busy||(!test&&!paper)) return;
  void run(async () => {
   const common={title,dueAt:new Date(dueAt).toISOString(),...(everyone?{}:{memberIds:selected})};
   if(paper){
    const body={...common,sourceType:'TEACHER_PAPER',paperId:paper.id,
     revision:paper.revision,durationMinutes:Number(minutes)};
    const payload=JSON.stringify(body);
    if(retry.current?.payload!==payload)retry.current={payload,key:crypto.randomUUID()};
    await request(path,'POST',{...body,requestKey:retry.current.key});
    retry.current=null;
   }else if(test){
    await request(path,'POST',{...common,subject:test.subject,mode:test.mode});
   }
   setAssessment('');
   setTitle('');
   setDueAt('');
   setSelected([]);
   setNotice('Assessment assigned.');
  });
 }

 return <section aria-label="Classroom assignments">
  <h3>Assignments</h3>
  <GenerationUsage/>
  {students.length === 0 ? <p>Approve a student before assigning an assessment.</p> : data && <form className="assignment-form" onSubmit={assign}>
   <label>Task title <input value={title} onChange={event => setTitle(event.target.value)} maxLength={100} required disabled={busy}/></label>
   <label>Assessment <select value={assessment} onChange={event => {
    const value=event.target.value;
    setAssessment(value);
    const choice=data.papers.find(p=>paperKey(p)===value);
    if(choice){
     setTitle(choice.title);
     setMinutes(String(choice.durationMinutes??30));
    }
   }} required disabled={busy}>
    <option value="">Choose an assessment</option>
    <optgroup label="My approved papers">
     {data.papers.map(p=><option key={p.id} value={paperKey(p)}>
      {p.title} / v{p.revision} / {subjectLabels[p.subject]} / {p._count.items} questions
     </option>)}
    </optgroup>
    <optgroup label="System assessments">
    {data.tests.map(test => <option key={`${test.subject}/${test.mode}`} value={`${test.subject}/${test.mode}`}>
     {subjectLabels[test.subject]} · {modeLabels[test.mode]} · {test.count} questions · {test.minutes} min
    </option>)}
    </optgroup>
   </select></label>
   {paper&&<label>Time limit (minutes) <input type="number" min={1} max={600} required disabled={busy}
    value={minutes} onChange={e=>setMinutes(e.target.value)}/></label>}
   {assessment&&!paper&&!data.tests.some(t=>t.subject+'/'+t.mode===assessment)&&
    <p role="alert">Paper version changed. Choose an approved paper again.</p>}
   <label>Due date and time <input type="datetime-local" value={dueAt} onChange={event => setDueAt(event.target.value)} required disabled={busy}/></label>
   <fieldset disabled={busy}>
    <legend>Recipients</legend>
    <label><input type="checkbox" checked={everyone} onChange={event => setEveryone(event.target.checked)}/> All approved students</label>
    {!everyone && students.map(member => <label key={member.id}>
     <input type="checkbox" checked={selected.includes(member.id)} onChange={event => {
      setSelected(current => event.target.checked ? [...current, member.id] : current.filter(id => id !== member.id));
     }}/>{member.student.displayName}
    </label>)}
   </fieldset>
   <button className="primary" disabled={busy || (!everyone && selected.length === 0)}>Assign assessment</button>
  </form>}
  <button className="secondary" disabled={busy} onClick={()=>void run()}>Refresh progress</button>
  {error && <p className="error" role="alert">{error}</p>}
  {notice && <p role="status">{notice}</p>}
  {!data && !error && <p role="status">Loading assignments…</p>}
  {data?.assignments.length === 0 && <p>No assignments yet.</p>}
  {data?.assignments.map(assignment => <details key={assignment.id}>
   <summary><strong>{assignment.title}</strong> · {assignment.submitted}/{assignment.visible} submitted</summary>
   <p>{subjectLabels[assignment.subject]} · {assignment.minutes} min {assignment.teacherPaperRevision&&'(v'+assignment.teacherPaperRevision+')'} / Due {formatDue(assignment.dueAt)}</p>
   <button type="button" className="secondary deleteAssignment" disabled={busy}
    aria-label={'Delete assignment '+assignment.title} onClick={()=>deleteAssignment(assignment)}>Delete assignment</button>
   <AssignmentReport key={students.map(s=>s.id).join()} id={assignment.id}/>
  </details>)}
 </section>;
}

export function MyTasks() {
 const [tasks, setTasks] = useState<Task[] | null>(null);
 const [error, setError] = useState('');
 useEffect(() => {
  let active = true;
  request<{tasks: Task[]}>('/assignments/mine').then(({tasks}) => {if (active) setTasks(tasks);})
   .catch(err => {if (active) setError(err instanceof Error ? err.message : String(err));});
  return () => {active = false;};
 }, []);
 return <section className="card">
  <h1>My Tasks</h1>
  {error && <p className="error" role="alert">{error}</p>}
  {!tasks && !error && <p role="status">Loading tasks…</p>}
  {tasks?.length === 0 && <p>No assigned assessments yet.</p>}
  {tasks?.map(task => <article className="review" key={task.id}>
   <h2>{task.title}</h2>
   <p>{task.classroom.name} · {subjectLabels[task.subject]} · {task.minutes} min / Due {formatDue(task.dueAt)}</p>
   <p>{statusLabel[task.status]}{task.score !== null && <> · {task.score}/{task.total}</>}</p>
   {task.status === 'NOT_STARTED' || task.status === 'IN_PROGRESS'
    ? <Link to={`/tasks/${task.id}/${task.subject}/${task.mode}`}>{task.status === 'NOT_STARTED' ? 'Open task' : 'Resume task'}</Link>
    : task.attemptId && <Link to={`/review/${task.attemptId}`}>Review answers</Link>}
  </article>)}
 </section>;
}

type Accuracy = {skill:string;correct:number;received:number;unanswered:number};
type Report = {
 counts:Record<Status,number>; completion:number|null; average:number|null; scored:number; total:number;
 students:Omit<Recipient,'total'>[];
 questions:Accuracy[]; skills:Accuracy[];
};
const percent=(value:number|null)=>value===null?'No data':Number((value*100).toFixed(1))+'%';

function Resource<T>({path,children}:{path:string;children:(data:T)=>React.ReactNode}){
 const [data,setData]=useState<T|null>(null);
 const [error,setError]=useState('');
 const [version,reload]=useState(0);
 useEffect(()=>{
  let active=true;
  request<T>(path).then(value=>{if(active)setData(value)}).catch(e=>{if(active)setError(String(e))});
  return ()=>{active=false};
 },[path,version]);
 return <>
  {error?<p role="alert">{error}</p>:data?children(data):<p role="status">Loading...</p>}
  {(error||data)&&<button type="button" className="secondary" onClick={()=>{
   setData(null);setError('');reload(v=>v+1);
  }}>{error?'Retry':'Refresh'}</button>}
 </>;
}

function AssignmentReport({id}:{id:string}){
 const [open,setOpen]=useState(false);
 const path='/assignments/'+id+'/report';
 return <>
  <button type="button" aria-expanded={open} onClick={()=>setOpen(!open)}>{open?'Close report':'View report'}</button>
  {open&&<Resource<Report> path={path}>{r=><>
   <p>Includes only current approved recipients. Completion {percent(r.completion)} ({r.counts.SUBMITTED}/{r.students.length}).</p>
   <p>{(Object.keys(statusLabel) as Status[]).map(k=>statusLabel[k]+' '+r.counts[k]).join(' / ')}</p>
   <p><strong>Average {r.average===null?'No data':Number(r.average.toFixed(2))+'/'+r.total}</strong> &middot; {r.scored} valid submitted scores</p>
   {!r.students.length&&<p>No current recipients.</p>}
   {r.students.map(student=><StudentResult key={student.id} student={student} total={r.total} path={path+'/'+student.id}/>)}
   <h4>Question accuracy</h4>
   <p>Correct out of submitted attempts containing each question. Unanswered counts as incorrect.</p>
   <ol>{r.questions.map((q,i)=><AccuracyRow key={i} row={q}/>)}</ol>
   <h4>Skill accuracy</h4>
   <p>Each question received in a submitted attempt counts once.</p>
   <ul>{r.skills.map(q=><AccuracyRow key={q.skill} row={q}/>)}</ul>
  </>}</Resource>}
 </>;
}

function AccuracyRow({row:q}:{row:Accuracy}){
 return <li>{q.skill||'Unlabelled'} &middot; <strong>{percent(q.received?q.correct/q.received:null)}</strong> ({q.correct}/{q.received}) &middot; {q.unanswered} unanswered</li>;
}

function StudentResult({student,total,path}:{student:Report['students'][number];total:number;path:string}){
 const [open,setOpen]=useState(false);
 return <div>
  {student.displayName} &middot; {statusLabel[student.status]} {student.score!==null&&student.score+'/'+total}
  {student.status==='SUBMITTED'&&<button type="button" className="secondary" aria-expanded={open} onClick={()=>setOpen(!open)}>{open?'Hide answers':'Review answers'}</button>}
  {open&&<Resource<Attempt> path={path}>{a=><QuestionReview items={a.items} answerLabel="Student answer"/>}</Resource>}
 </div>;
}

function GenerationUsage(){
 const [path,setPath]=useState('');
 return <details>
  <summary>My generation usage</summary>
  <p>Recorded usage for your AI and PDF jobs created during the selected period.</p>
  {[7,30,90].map(days=><button type="button" className="secondary" key={days} onClick={()=>{
   const now=Date.now();
   setPath('/assignments/usage?from='+new Date(now-days*86400000).toISOString()+'&to='+new Date(now).toISOString());
  }}>Last {days} days</button>)}
  {path&&<Resource<{jobs:number;questions:number;calls:number;tokens:number}> key={path} path={path}>{u=>
   <p>{u.jobs} jobs &middot; {u.questions} questions &middot; {u.calls} calls &middot; {u.tokens} tokens</p>
  }</Resource>}
 </details>;
}
