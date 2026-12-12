import {Content,type Context} from './Content';
import type {Question, ReadingGroup} from './api';
import {questionText} from './questionText';

export function Passages({group,context}: {context?:Context;group: ReadingGroup}) {
 return <section aria-label="Reading passages">
  <h2>{group.title}</h2>
  {group.passages.map((passage, index) => <div key={index}>
   {passage.label && <h3>{passage.label}</h3>}
   <div className="prompt"><Content context={context} value={passage.text}/></div>
  </div>)}
 </section>;
}

export default function QuestionReview({items, answerLabel = 'Your answer'}: {items: Question[]; answerLabel?: string}) {
 return <>{items.map((question, index) => <article key={question.questionId} className={`review ${question.isCorrect ? 'right' : 'wrong'}`}>
  {question.readingGroup && question.readingGroup.id !== items[index - 1]?.readingGroup?.id && <Passages context={question} group={question.readingGroup}/>}
  <strong>{index + 1}. {question.selectedIndex === null ? 'Unanswered' : question.isCorrect ? 'Correct' : 'Incorrect'}</strong>
  <div><Content context={question} value={question.text}/></div>
  <div>{answerLabel}: {question.selectedIndex === null ? 'Not answered' : <Content context={question} value={question.options[question.selectedIndex]}/>}</div>
  <div>Correct answer: {question.correctIndex === undefined ? 'Unavailable' : <Content context={question} value={question.options[question.correctIndex]}/>}</div>
  <div className="muted"><Content context={question} value={question.explanation}/></div>
 </article>)}</>;
}

export function ChoiceList({context,text,options,name,dropdown,selected,disabled,onAnswer}:{
 context?:Context;text:string;options:string[];name:string;dropdown?:boolean;selected?:number|null;
 disabled?:boolean;onAnswer?:(value:number|null)=>void
}){
 return <><div className="prompt"><Content context={context} value={text}/></div>
  {dropdown&&context?.contentVersion!==2?<label>Answer <select value={selected??''} disabled={disabled} onChange={event=>onAnswer?.(event.target.value===''?null:Number(event.target.value))}>
   <option value="">Choose an answer</option>
   {options.map((option,i)=><option key={i} value={i}>{questionText(option)}</option>)}
  </select></label>:options.map((option,i)=><div className={'choice '+(selected===i?'chosen':'')} key={i}>
   <input id={name+'-'+i} aria-labelledby={name+"-label-"+i} type="radio" name={'q-'+name} checked={selected===undefined?undefined:selected===i} disabled={disabled} onChange={()=>onAnswer?.(i)}/>
   <div id={name+"-label-"+i} onClick={event=>{
    if(!(event.target as Element).closest('button'))document.getElementById(name+'-'+i)?.click();
   }}><strong>{String.fromCharCode(65+i)}.</strong> <Content context={context} value={option}/></div>
  </div>)}
 </>;
}
