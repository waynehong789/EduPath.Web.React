import {useEffect,useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {request} from './api';

export type PdfInfo={useAI?:boolean;answers?:string;documentId:string;start:number;end:number;checked:boolean;issues:string[];available:boolean};
export type Origin={number:number;section:string;page:number;keys:number[][];suggestion:number|null;boxes:number[][]};

export function UploadPdf({meta}:{meta:{title:string;subject:string;durationMinutes:number|null;yearLevel:number|null}}){
 const [useAI,setUseAI]=useState(false);
 const [file,choose]=useState<File>();
 const [start,from]=useState('1'),[end,to]=useState(''),[answers,mode]=useState('auto');
 const [busy,lock]=useState(false),[error,report]=useState('');
 const navigate=useNavigate();
 async function submit(){
  if(!file)return;
  lock(true);report('');
  try{
   if(file.size>25*1024*1024)throw Error('Choose a PDF up to 25 MB.');
   const doc=await request<{id:string}>('/teacher/documents','POST',file);
   const job=await request<{paperId:string}>('/teacher/papers/from-pdf','POST',{
    ...meta,documentId:doc.id,start:Number(start),end:end?Number(end):undefined,answers,useAI});
   navigate('/papers/'+job.paperId);
  }catch(e){report((e as Error).message)}finally{lock(false)}
 }
 return <fieldset disabled={busy}>
  <legend>Upload PDF</legend>
  <p>Up to 25 MB and 50 pages. Originals expire after 30 days. Remove personal information before uploading.</p>
  <label>PDF file<input type="file" accept="application/pdf" onChange={e=>choose(e.target.files?.[0])}/></label>
  <div className="paperRow">
   <label>First page<input type="number" min="1" max="50" value={start} onChange={e=>from(e.target.value)}/></label>
   <label>Last page<input type="number" min={start} max="50" placeholder="Final page" value={end} onChange={e=>to(e.target.value)}/></label>
   <label>Answer pages<select value={answers} onChange={e=>mode(e.target.value)}>
    <option value="auto">Auto detect</option><option value="yes">Included</option><option value="none">Ignore</option>
   </select></label>
   <label>AI assistance<select value={useAI?'yes':'no'} onChange={e=>setUseAI(e.target.value==='yes')} aria-describedby="pdf-mode">
    <option value="no">Off - local extraction only</option>
    <option value="yes">On - check answers and suggest explanations</option>
   </select></label>
   <p id="pdf-mode">{useAI
    ? 'The configured AI provider will receive extracted question text and choices. Charges may apply. If AI is unavailable, you can still review the draft manually.'
    : 'No AI requests. Local OCR and answer key matching still run. Select missing answers yourself. Explanations are optional.'}</p>
   <button className="primary" disabled={!file||!meta.title.trim()} onClick={submit}>{busy?'Uploading…':'Import questions'}</button>
  </div>
  {error&&<p role="alert">{error}</p>}
 </fieldset>;
}

export function Original({pdf,page,go}:{pdf:PdfInfo;page:number;go:(n:number)=>void}){
 const [url,set]=useState(''),[error,report]=useState('');
 const path='/teacher/documents/'+pdf.documentId;
 useEffect(()=>{
  let active=true,src='';
  set('');report('');
  request<Blob>(path+'/preview?page='+page).then(blob=>{
   if(active){src=URL.createObjectURL(blob);set(src)}
  }).catch(e=>{if(active)report(e.message)});
  return ()=>{active=false;if(src)URL.revokeObjectURL(src)};
 },[path,page]);
 return <aside className="card original">
  <div className="paperRow">
   <button disabled={page<=pdf.start} onClick={()=>go(page-1)}>Previous</button>
   Original page {page} of {pdf.end}
   <button disabled={page>=pdf.end} onClick={()=>go(page+1)}>Next</button>
   <button disabled={!url} onClick={async()=>{
    if(!confirm('Permanently delete the original for all linked drafts?'))return;
    try{await request(path,'DELETE');set('');report('Original deleted.')}catch(e){report((e as Error).message)}
   }}>Delete original</button>
  </div>
  {error?<p role="alert">{error}</p>:url?<img src={url} alt={'Original page '+page}/>:<p>Loading page…</p>}
 </aside>;
}

export function Source({origin,go}:{origin:Origin;go:(n:number)=>void}){
 const letter=(i:number)=>String.fromCharCode(65+i);
 return <div className="paperRow">
  Original {origin.section} Q{origin.number}
  {[...new Set(origin.boxes.map(b=>b[0]))].map(n=><button key={n} onClick={()=>go(n)}>Page {n}</button>)}
  {origin.keys.map(([n,i],j)=><button key={j} onClick={()=>go(n)}>Key {letter(i)} on page {n}</button>)}
  {origin.suggestion!==null&&<span>AI suggests {letter(origin.suggestion)}</span>}
 </div>;
}
