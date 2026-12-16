import {useEffect,useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {request,type Subject} from './api';

export function GeneratePaper({subject,title,yearLevel}:{subject:Subject;title:string;yearLevel:number|null}){
 const navigate=useNavigate();
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 return <form onSubmit={async event=>{
  event.preventDefault();
  const data=new FormData(event.currentTarget);
  setBusy(true);setError('');
  try{
   const result=await request<{paperId:string}>('/teacher/papers/generate','POST',{
    subject,title,yearLevel,questionCount:Number(data.get('count')),difficulty:data.get('difficulty'),
    topics:data.get('topics'),language:data.get('language'),instructions:data.get('instructions')
   });
   navigate('/papers/'+result.paperId);
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }}>
  <p>Single-choice questions · Leave the title blank for an automatic title.</p>
  <div className="paperRow">
   <label>Number of questions<input name="count" type="number" min={1} max={50} defaultValue={10} required/></label>
   <label>Difficulty<select name="difficulty">{['Mixed','Easy','Medium','Hard'].map(s=><option key={s}>{s}</option>)}</select></label>
   <label>Language<input name="language" maxLength={60} defaultValue="Australian English" required/></label>
  </div>
  <label>Topics<input name="topics" maxLength={300} placeholder="Optional learning topics"/></label>
  <label>Teaching instructions<textarea rows={3} name="instructions" maxLength={1000} placeholder="Do not include student names or personal information."/></label>
  {error&&<p role="alert" className="error">{error}</p>}
  <button className="primary" disabled={busy}>{busy?'Creating draft…':'Generate questions'}</button>
 </form>;
}

type Job={jobType:string;id:string;status:string;generatedCount:number;requestedCount:number;progress:number;
 paperRevision:number;errorCode:string|null;retryCount:number};
export function JobProgress({id,revision,disabled,refresh}:{id:string;revision:number;disabled:boolean;refresh:()=>Promise<void>}){
 const path='/teacher/jobs/'+id;
 const [job,setJob]=useState<Job>();
 const [error,setError]=useState('');
 const [tick,reload]=useState(0);
 const [busy,lock]=useState(false);
 useEffect(()=>{
  let active=true,timer:number;
  async function poll(){
   try{
    const current=await request<Job>(path);
    if(!active)return;
    setJob(current);setError('');
    if(['QUEUED','PROCESSING','VALIDATING'].includes(current.status)){
     timer=window.setTimeout(poll,2000);
    }else if(current.paperRevision>revision&&!disabled)await refresh();
   }catch(e){if(active)setError((e as Error).message)}
  }
  void poll();
  return ()=>{active=false;window.clearTimeout(timer)};
 },[path,tick,revision,disabled,refresh]);
 async function act(action:string){
  lock(true);setError('');
  try{
   await request(path+'/'+action,'POST');
   await refresh();reload(x=>x+1);
  }catch(e){setError((e as Error).message)}finally{lock(false)}
 }
 if(error)return <p role="alert">{error} <button onClick={()=>reload(x=>x+1)}>Refresh status</button></p>;
 if(!job)return <p role="status">Loading generation progress…</p>;
 const running=['QUEUED','PROCESSING','VALIDATING'].includes(job.status);
 if(!running&&job.paperRevision<revision)return null;
 return <section aria-label="AI generation">
  <div className="paperRow" role="status">
   <progress value={job.progress} max={100} aria-label="Generation progress"/>
   <strong>{job.jobType==='PDF'?job.generatedCount+' extracted':job.generatedCount+'/'+job.requestedCount+' generated'} · {job.status.replaceAll('_',' ')}</strong>
   {running?<button disabled={busy||disabled} onClick={()=>act('cancel')}>Cancel generation</button>:
    job.status!=='COMPLETED'&&<button disabled={busy||disabled} onClick={()=>act('retry')}>{job.jobType==='PDF'?'Retry PDF pages':'Retry missing questions'}</button>}
  </div>
  {running?<p>You can leave this page and return from My Papers. If queued, check that the worker is running.</p>:
   <p>{job.requestedCount-job.generatedCount>0&&<strong>{job.requestedCount-job.generatedCount} still needed. </strong>}
    {job.errorCode==='QUOTA_EXHAUSTED'?'The AI provider quota is exhausted. Ask the administrator to check billing before retrying. ':
     job.errorCode==='NOT_CONFIGURED'?'Check the AI provider settings on the worker. ':job.errorCode&&job.errorCode+' · '}
    Check every question and answer, including any optional explanation.</p>}
 </section>;
}
