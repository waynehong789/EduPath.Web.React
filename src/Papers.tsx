import {useCallback,useEffect,useId,useState} from 'react';
import {UploadPdf,Original,Source,type PdfInfo,type Origin} from './PdfPaper';
import {GeneratePaper,JobProgress} from './GeneratePaper';
import {Link,useNavigate,useParams} from 'react-router-dom';
import {request,subjectLabels,type Subject,type ReadingGroup} from './api';
import {Passages,ChoiceList} from './QuestionReview';
import './papers.css';

const base='/teacher/papers';
type Meta={title:string;subject:Subject;durationMinutes:number|null;yearLevel:number|null};
type Item={passageIndex?:number;pdf?:Origin;answerSource?:string;id?:string;text:string;options:string[];correctIndex:number|null;explanation:string;approved?:boolean};
type Summary=Meta&{id:string;status:string;revision:number;sourceType:string};
type Paper=Summary&{passages?:string[];jobId?:string;pdf?:PdfInfo;passage:string;questions:Item[]};
type Listing={papers:(Summary&{_count:{items:number};deleteBlocked:string|null})[];total:number};
type Preview=Meta&{contentVersion:number;readingGroup?:ReadingGroup;passage:string;questions:(Pick<Item,'text'|'options'>&{questionId?:string;readingGroup?:ReadingGroup})[]};
const subjects=Object.entries(subjectLabels).map(([k,v])=><option key={k} value={k}>{v}</option>);
const empty:Meta={title:'',subject:'math',durationMinutes:30,yearLevel:null};

function ApprovalButton({label,reason,onApprove}:{label:string;reason:string;onApprove:()=>void}){
 const hint=useId();
 return <span className="approvalControl" tabIndex={reason?0:undefined}
  aria-label={reason?label:undefined} aria-describedby={reason?hint:undefined}>
  <button type="button" disabled={!!reason} aria-describedby={reason?hint:undefined} onClick={onApprove}>{label}</button>
  {reason&&<span role="tooltip" id={hint}>{reason}</span>}
 </span>;
}

function missingContent(q:Item){
 if(!q.text.trim())return 'Enter the question text.';
 const choices=q.options.map(s=>s.trim().toLowerCase());
 if(choices.length<2||choices.length>8||choices.includes('')||new Set(choices).size!==choices.length)
  return 'Provide 2–8 distinct, non-empty options.';
 if(q.correctIndex===null||q.correctIndex<0||q.correctIndex>=choices.length)return 'Select the correct answer.';
 return '';
}

export function Papers(){
 const {id}=useParams();
 return <section className="papers">{id?<Editor key={id} id={id}/>:<Library/>}</section>;
}

function Library(){
 const [filters,setFilters]=useState({title:'',status:'',subject:'',sourceType:''});
 const [page,setPage]=useState(1);
 const [data,setData]=useState<Listing>();
 const [deleting,setDeleting]=useState('');
 const [notice,setNotice]=useState('');
 const [refresh,refreshList]=useState(0);
 async function deletePaper(p:Summary){
  if(deleting||!confirm('Permanently delete “'+p.title+'” from My Papers? This cannot be undone. Private questions and uploaded originals are kept separately.'))return;
  setDeleting(p.id);
  setNotice('');
  try{
   await request(base+'/'+p.id,'DELETE',{revision:p.revision});
   setNotice('Deleted “'+p.title+'”.');
  }catch(e){setNotice((e as Error).message)}
  finally{setDeleting('');refreshList(n=>n+1)}
 }
 const [error,setError]=useState('');
 useEffect(()=>{
  let active=true;
  const params=new URLSearchParams({page:String(page)});
  for(const [key,value] of Object.entries(filters))if(value)params.set(key,value);
  setError('');setData(undefined);
  const timer=setTimeout(()=>request<Listing>(base+'?'+params).then(result=>{
   if(!active)return;
   const lastPage=Math.max(1,Math.ceil(result.total/10));
   if(page>lastPage)setPage(lastPage);
   else setData(result);
  }).catch(e=>{if(active)setError(e.message)}),180);
  return ()=>{active=false;clearTimeout(timer)};
 },[filters,page,refresh]);
 function filter(key:keyof typeof filters,value:string){setFilters({...filters,[key]:value});setPage(1)}
 return <div className="card">
  <div className="paperRow"><h1>My Papers</h1><Link to="/papers/new">Create Paper</Link></div>
  <div role="status">{notice}</div>
  <div className="paperRow">
   <label>Title<input type="search" value={filters.title} onChange={e=>filter('title',e.target.value)}/></label>
   <label>Subject<select value={filters.subject} onChange={e=>filter('subject',e.target.value)}><option value="">All subjects</option>{subjects}</select></label>
   <label>Status<select value={filters.status} onChange={e=>filter('status',e.target.value)}><option value="">All statuses</option>
    {['DRAFT','IN_REVIEW','READY','ARCHIVED','PROCESSING','FAILED'].map(s=><option key={s}>{s}</option>)}</select></label>
   <label>Source<select value={filters.sourceType} onChange={e=>filter('sourceType',e.target.value)}><option value="">All sources</option>
    {['MANUAL','PDF','AI'].map(s=><option key={s}>{s}</option>)}</select></label>
  </div>
  {error?<p role="alert">{error}</p>:!data?<p>Loading…</p>:<>
   {!data.total&&<p>No matching papers. Create a paper or change your filters.</p>}
   {data.papers.map(p=><article key={p.id} className="paperRow paperEntry">
    <Link to={'/papers/'+p.id}>{p.title}</Link>
    <span>{subjectLabels[p.subject]} · {p._count.items} questions · {p.sourceType}</span>
    <strong>{p.status.replace('_',' ')}</strong>
    {p.deleteBlocked?<small>{p.deleteBlocked}</small>:
     <button className="deletePaper" disabled={!!deleting} aria-label={'Delete '+p.title}
      onClick={()=>deletePaper(p)}>{deleting===p.id?'Deleting…':'Delete'}</button>}
   </article>)}
   {data.total>10&&<div className="paperRow"><button disabled={page===1} onClick={()=>setPage(page-1)}>Previous</button>
    Page {page} of {Math.ceil(data.total/10)}
    <button disabled={page*10>=data.total} onClick={()=>setPage(page+1)}>Next</button></div>}
  </>}
 </div>;
}

function Editor({id}:{id:string}){
 const creating=id==='new';
 const path=base+'/'+id;
 const navigate=useNavigate();
 const [p,set]=useState<Paper>({...empty,id,revision:0,status:'DRAFT',sourceType:'MANUAL',questions:[],passage:''});
 const [figure,setFigure]=useState('');
 const [preview,show]=useState<Preview>();
 const [removed,remove]=useState<string[]>([]);
 const [dirty,mark]=useState(false);
 const [error,report]=useState('');
 const [busy,lock]=useState(!creating);
 const [ai,setAI]=useState(false);
 const [upload,setUpload]=useState(false);
 const [page,go]=useState<number>();
 const readonly=p.status==='ARCHIVED'||p.status==='PROCESSING'||!['MANUAL','AI','PDF'].includes(p.sourceType);
 const refresh=useCallback(async()=>{set(await request<Paper>(path))},[path]);
 useEffect(()=>{
  if(creating)return;
  let active=true;
  request<Paper>(path).then(data=>{if(active)set(data)}).catch(e=>{if(active)report(e.message)})
   .finally(()=>{if(active)lock(false)});
  return ()=>{active=false};
 },[path,creating]);
 useEffect(()=>{
  if(!dirty)return;
  const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=true};
  window.addEventListener('beforeunload',warn);
  return ()=>window.removeEventListener('beforeunload',warn);
 },[dirty]);
 function edit(patch:Partial<Paper>){set({...p,...patch});mark(true)}
 function update(i:number,patch:Partial<Item>){
  edit({questions:p.questions.map((q,j)=>i===j?{...q,...patch,approved:false}:q)});
 }
 function move(i:number,d:number){
  const questions=[...p.questions];
  [questions[i],questions[i+d]]=[questions[i+d],questions[i]];
  edit({questions});
 }
 const passages=p.passages??[p.passage];
 function changePassage(index:number,text:string){
  edit({passages:passages.map((v,i)=>i===index?text:v),
   questions:p.questions.map(q=>(q.passageIndex??0)===index?{...q,approved:false}:q)});
 }
 function removePassage(index:number){
  edit({passages:passages.filter((_,i)=>i!==index),questions:p.questions.map(q=>{
   const n=q.passageIndex??0;
   return {...q,passageIndex:n>index?n-1:n};
  })});
 }
 async function run(action:string){
  lock(true);report('');
  try{
   if(action.endsWith('/regenerate')){
    await request(path+'/'+action,'POST',{revision:p.revision});
    await refresh();return;
   }
   if(action==='preview'){show(await request<Preview>(path+'/preview'));return}
   const {title,subject,durationMinutes,yearLevel,revision}=p;
   const meta={title,subject,durationMinutes,yearLevel};
   if(action==='rescan'&&p.pdf){
    const {documentId,start,end,answers}=p.pdf;
    const job=await request<{paperId:string}>(base+'/from-pdf','POST',{
     ...meta,title:title.slice(0,91)+' (rescan)',documentId,start,end,answers,useAI:false});
    navigate('/papers/'+job.paperId);
    return;
   }
   const result=creating?await request<Paper>(base,'POST',meta):
    action==='save'?await request<Paper>(path,'PATCH',{...meta,passage:passages[0],passages:subject==='reading'?passages:undefined,revision,removedIds:removed,
     questions:p.questions.map(({approved,pdf,answerSource,passageIndex,...item})=>({...item,passageIndex:subject==='reading'?passageIndex??0:undefined}))}):
    await request<Paper>(path+'/'+action,'POST',{revision});
   mark(false);remove([]);
   if(result.id!==id)navigate('/papers/'+result.id);
   else set(result);
  }catch(e){report((e as Error).message)}finally{lock(false)}
 }
 if(!creating&&!p.revision)return <p role="status">{error||'Loading paper…'}</p>;
 if(preview)return <div className="card">
  <button className="secondary" onClick={()=>show(undefined)}>Back to paper</button>
  <h1>{preview.title}</h1><p>Student preview · Answers are not saved</p>
  {preview.questions.map((q,i)=><article key={i}>
   {i===0&&preview.readingGroup&&<Passages context={{...q,contentVersion:preview.contentVersion}} group={preview.readingGroup}/>}
   {q.readingGroup&&preview.questions[i-1]?.readingGroup?.id!==q.readingGroup.id&&
    <Passages context={{...q,contentVersion:preview.contentVersion}} group={q.readingGroup}/>}
   <h2>Question {i+1}</h2>
   <ChoiceList context={{...q,contentVersion:preview.contentVersion}} text={q.text} options={q.options} name={'preview'+i}/></article>)}
 </div>;
 const reviewed=p.questions.filter(q=>q.approved).length;
 const blocked=busy?'Please wait for the current request to finish.':
  readonly?'This paper is read-only.':dirty?'Save your draft first.':'';
 const passageNeeded=(q:Item)=>p.subject==='reading'&&!passages[q.passageIndex??0]?.trim()?'Add the linked reading passage.':'';
 const incomplete=p.questions.findIndex(q=>passageNeeded(q)||missingContent(q));
 const sourceReason=blocked||(!p.pdf?.available?'Finish importing the PDF first.':
  !p.questions.length?'Add a question first.':
  (incomplete>=0?'Question '+(incomplete+1)+' needs attention. '+(passageNeeded(p.questions[incomplete])||missingContent(p.questions[incomplete])):''));
 const paperReason=blocked||(p.status==='READY'?'This paper is already approved.':
  !p.questions.length?'Add a question first.':reviewed!==p.questions.length?'Approve every question first.':
  p.sourceType==='PDF'&&!p.pdf?.checked?'Check the original PDF and confirm the source first.':'');
 return <fieldset className="paperShell" disabled={busy}>
  <div className="card">
   <Link to="/papers" onClick={e=>{if(dirty&&!confirm('Discard unsaved edits?'))e.preventDefault()}}>My Papers</Link>
   <h1>{creating?'Create Paper':p.title}</h1>
   {creating?<div className="paperRow">
    <button aria-pressed={!ai&&!upload} className={!ai&&!upload?'primary':''} onClick={()=>{setAI(false);setUpload(false)}}>Manual entry</button>
    <button aria-pressed={ai} className={ai?'primary':''} onClick={()=>{setAI(true);setUpload(false)}}>Generate with AI</button>
    <button aria-pressed={upload} className={upload?'primary':''} onClick={()=>{setAI(false);setUpload(true)}}>Upload PDF</button>
   </div>:
    <p role="status">{dirty?'Unsaved changes':p.status.replace('_',' ')+' · Version '+p.revision} · {reviewed}/{p.questions.length} reviewed</p>}
   <fieldset disabled={readonly} className="paperRow">
    <label>Title<input maxLength={100} value={p.title} onChange={e=>edit({title:e.target.value})}/></label>
    <label>Subject<select value={p.subject} onChange={e=>edit({subject:e.target.value as Subject})}>{subjects}</select></label>
    <label>Year (optional)<input type="number" min="1" max="12" value={p.yearLevel??''} onChange={e=>edit({yearLevel:e.target.value?Number(e.target.value):null})}/></label>
    {!(creating&&ai)&&<label>Minutes<input type="number" min="1" max="600" value={p.durationMinutes??''} onChange={e=>edit({durationMinutes:e.target.value?Number(e.target.value):null})}/></label>}
   </fieldset>
    {creating&&upload&&<UploadPdf meta={{title:p.title,subject:p.subject,yearLevel:p.yearLevel,durationMinutes:p.durationMinutes}}/>}
   {creating&&ai&&<GeneratePaper subject={p.subject} title={p.title} yearLevel={p.yearLevel}/>}
   {p.jobId&&p.status!=='ARCHIVED'&&<JobProgress key={p.jobId} id={p.jobId} revision={p.revision} disabled={dirty||busy} refresh={refresh}/>}
   {!creating&&p.subject==='reading'&&<fieldset disabled={readonly}>
    <legend>Reading passages</legend>
    {passages.map((text,index)=>{
     const linked=p.questions.flatMap((q,n)=>(q.passageIndex??0)===index?[n+1]:[]);
     return <div key={index}>
      <label>Passage {index+1}<textarea rows={6} value={text} onChange={e=>changePassage(index,e.target.value)}/></label>
      <p>{linked.length?'Questions '+linked.join(', '):'No linked questions. Assign questions below or remove this passage before saving.'}</p>
      {!linked.length&&passages.length>1&&<button onClick={()=>removePassage(index)}>Remove passage {index+1}</button>}
     </div>;
    })}
    <button onClick={()=>edit({passages:[...passages,'']})}>Add passage</button>
   </fieldset>}
   {!creating&&<div className="paperRow">
    <button disabled={dirty} onClick={()=>run('preview')}>Student preview</button>
    <button disabled={dirty||p.status==='PROCESSING'||!!p.pdf&&!p.pdf.checked} onClick={()=>run('duplicate')}>Duplicate</button>
    {!readonly&&<button disabled={dirty} onClick={()=>confirm('Archive this paper? It will become read-only.')&&run('archive')}>Archive</button>}
   </div>}
  </div>
  {p.pdf&&<div className="card">
   <h2>Check against the original</h2>
   {!readonly&&<button disabled={dirty||busy} onClick={()=>{
    if(confirm('Run local OCR on the original PDF and create a separate draft? Your current paper will be kept. No AI requests will be made.'))void run('rescan');
   }}>Rescan into new draft</button>}
   {p.pdf.useAI!==undefined&&<p>{p.pdf.useAI?'AI assistance requested':'Local extraction only. Select missing answers. Explanations are optional.'}</p>}
   {p.pdf.issues.map((s,i)=><p key={i}>{s}</p>)}
   {p.pdf.checked?<p>Source checked</p>:<><p>You can approve saved questions individually. Before approving the paper, compare every page, restore missing content, remove answers from question text and resolve conflicts.</p>
    <ApprovalButton reason={sourceReason} onApprove={()=>run('confirm-source')} label="I checked every page and resolved all issues"/></>}
  </div>}
  <div className={p.pdf?'pdfCompare':''}>
  {p.pdf&&<Original pdf={p.pdf} page={page??p.pdf.start} go={go}/>}
  <div>
  {!creating&&!readonly&&<details className="card">
   <summary>Formulas, tables and figures</summary>
   <p>Use <code>{String.raw`\(\frac{1}{2}\)`}</code> inline or <code>{String.raw`\[\sqrt{9}\]`}</code> on its own line.
    For tables, enter one row per line, starting with headings, e.g. | Day | Total |.
    Paste reading pages in order with a blank line between pages.</p>
   <p>Upload a cropped PNG (up to 2 MB). Only include student material. Check for answers, annotations and personal details first.</p>
   <label>Student figure<input type="file" accept="image/png" onChange={async e=>{
    const file=e.target.files?.[0];e.target.value='';
    if(!file)return;
    setFigure('');
    if(file.type!=='image/png'){report('Choose a PNG file.');return}
    const alt=window.prompt('Describe this figure for students');
    if(!alt?.trim()||/[\]\r\n]/.test(alt)||alt.length>200){report('Enter a description of 1?200 characters without closing brackets.');return}
    lock(true);
    try{
     const {id}=await request<{id:string}>('/figures','POST',file);
     setFigure('!['+alt.trim()+'](asset:'+id+')');
    }catch{report('Upload failed. Choose a valid PNG up to 2 MB and 8 megapixels.')}
    finally{lock(false)}
   }}/></label>
   {figure&&<label>Copy into the question, an option or the shared passage, then save and preview.
    <input readOnly onFocus={e=>e.target.select()} value={figure}/></label>}
  </details>}
  {p.questions.map((q,i)=><fieldset className="card" disabled={readonly} key={q.id??i}>
   <div className="paperRow"><h2>Question {i+1}</h2>
    <button disabled={!i} onClick={()=>move(i,-1)}>Move up</button>
    <button disabled={i===p.questions.length-1} onClick={()=>move(i,1)}>Move down</button>
    <button onClick={()=>{
     if(q.id)remove([...removed,q.id]);
     edit({questions:p.questions.filter((_,j)=>j!==i)});
    }}>Remove</button>
   </div>
   {q.pdf&&<><Source origin={q.pdf} go={go}/><small>{q.answerSource||'Answer unresolved'}</small></>}
   {p.subject==='reading'&&<label>Reading passage for question {i+1}
    <select value={q.passageIndex??0} onChange={e=>update(i,{passageIndex:Number(e.target.value)})}>
     {passages.map((_,index)=><option key={index} value={index}>Passage {index+1}</option>)}
    </select>
   </label>}
   <label>Question text<textarea value={q.text} onChange={e=>update(i,{text:e.target.value})}/></label>
   <p>Choose the correct answer after checking all options.</p>
   {q.options.map((option,j)=><div className="optionRow" key={j}>
    <input type="radio" aria-label={'Correct option '+(j+1)} name={'key'+i} checked={q.correctIndex===j} onChange={()=>update(i,{correctIndex:j})}/>
    <input aria-label={'Option '+(j+1)} value={option} onChange={e=>update(i,{options:q.options.map((v,k)=>k===j?e.target.value:v)})}/>
    <button disabled={q.options.length<=2} aria-label={'Remove option '+(j+1)} onClick={()=>update(i,{options:q.options.filter((_,k)=>k!==j),correctIndex:null})}>×</button>
   </div>)}
   <button disabled={q.options.length>=8} onClick={()=>update(i,{options:[...q.options,'']})}>Add option</button>
   <label>Explanation (optional)<textarea value={q.explanation} onChange={e=>update(i,{explanation:e.target.value})}/></label>
   {p.sourceType==='AI'&&q.id&&<button disabled={dirty} onClick={()=>{
    if(confirm('Generate a replacement for question '+(i+1)+'? The paper will need approval again.'))void run('questions/'+q.id+'/regenerate');
   }}>Regenerate question {i+1}</button>}
   <ApprovalButton label={q.approved?'Reviewed':'Approve question '+(i+1)}
    reason={blocked||(q.approved?'This question is already approved.':passageNeeded(q)||missingContent(q))}
    onApprove={()=>run('questions/'+q.id+'/approve')}/>
  </fieldset>)}
  </div></div>
  {!(creating&&(ai||upload))&&<div className="card paperBar">
   {error&&<p className="error" role="alert">{error}</p>}
   {!readonly&&<div className="paperRow">
    {!creating&&<button onClick={()=>edit({questions:[...p.questions,{passageIndex:passages.length-1,text:'',options:['',''],correctIndex:null,explanation:''}]})}>Add question</button>}
    <button className="primary" disabled={!p.title.trim()||!dirty} onClick={()=>run('save')}>{creating?'Create draft':'Save draft'}</button>
    {!creating&&<ApprovalButton label="Approve paper" reason={paperReason} onApprove={()=>run('approve')}/>}
   </div>}
  </div>}
 </fieldset>;
}
