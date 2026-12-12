import {useEffect,useState,useMemo,Fragment} from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import {request} from './api';
import {questionText} from './questionText';

export type Context={contentVersion?:number;questionId?:string};

function Formula({source}:{source:string}){
 const html=useMemo(()=>{
  try{
   if(source.length>4096||/\\(?:href|url|includegraphics|html\w+)\b/i.test(source))return;
   return katex.renderToString(source.slice(2,-2),{displayMode:source[1]!=='(',
    trust:false,strict:'error',throwOnError:true,maxExpand:300,maxSize:15});
  }catch{return}
 },[source]);
 return html?<span className="contentScroll" tabIndex={0} dangerouslySetInnerHTML={{__html:html}}/>:
  <span className="error" role="alert">Check formula: <code>{source}</code></span>;
}

function Figure({path,alt}:{path:string;alt:string}){
 const [src,set]=useState<string>();
 const [failed,fail]=useState(false);
 const [revision,reload]=useState(0);
 const [zoom,toggle]=useState(false);
 useEffect(()=>{
  let live=true,url='';
  set(undefined);fail(false);
  request<Blob>(path).then(blob=>{
   if(live)set(url=URL.createObjectURL(blob));
  }).catch(()=>{if(live)fail(true)});
  return ()=>{live=false;if(url)URL.revokeObjectURL(url)};
 },[path,revision]);
 if(failed)return <span role="alert">Missing figure ({alt}). <button type="button" onClick={()=>reload(revision+1)}>Retry image</button></span>;
 if(!src)return <span role="status">Loading {alt}?</span>;
 return <span className="figureBox">
  <span className="contentScroll" tabIndex={0}><img src={src} alt={alt} style={{width:zoom?'200%':'100%'}} onError={()=>fail(true)}/></span>
  <button type="button" aria-pressed={zoom} onClick={()=>toggle(!zoom)}>{zoom?'Fit image':'Zoom image'}</button>
 </span>;
}

function inline(value:string,questionId?:string){
 return value.split(/(\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|\$\$[\s\S]*?\$\$|!\[[^\]\r\n]{1,200}\]\(asset:[a-f0-9-]{36}\))/g).map((part,i)=>{
  if(i%2===0)return <Fragment key={i}>{questionText(part)}</Fragment>;
  if(!part.startsWith('!'))return <Formula key={i} source={part}/>;
  const [alt,id]=part.slice(2,-1).split('](asset:');
  return <Figure key={questionId+part+i} path={'/figures/'+encodeURIComponent(questionId??'')+'/'+id} alt={alt}/>;
 });
}

export function Content({value,context}:{value?:string;context?:Context}){
 if(!value||context?.contentVersion!==2)return <>{questionText(value)}</>;
 const blocks=value.split(/((?:^\|[^\n]+\|[ \t]*(?:\r?\n|$))+)/gm);
 return <>{blocks.map((block,i)=>{
  if(i%2===0)return <Fragment key={i}>{inline(block,context.questionId)}</Fragment>;
  const rows=block.trim().split(/\r?\n/).map(line=>line.trim().slice(1,-1).split('|'));
  if(rows.length<2||rows.some(r=>r.length!==rows[0].length))return <Fragment key={i}>{inline(block,context.questionId)}</Fragment>;
  return <div key={i} className="contentScroll" tabIndex={0}><table><tbody>
   {rows.map((row,j)=>{
    if(j===1&&row.every(c=>/^:?-+:?$/.test(c.trim())))return null;
    const Cell=j?'td':'th';
    return <tr key={j}>{row.map((cell,k)=><Cell key={k}>{inline(cell.trim(),context.questionId)}</Cell>)}</tr>;
   })}
  </tbody></table></div>;
 })}</>;
}
