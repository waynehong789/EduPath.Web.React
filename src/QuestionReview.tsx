import type {Question, ReadingGroup} from './api';
import {questionText} from './questionText';

export function Passages({group}: {group: ReadingGroup}) {
 return <section aria-label="Reading passages">
  <h2>{group.title}</h2>
  {group.passages.map((passage, index) => <div key={index}>
   {passage.label && <h3>{passage.label}</h3>}
   <p className="prompt">{questionText(passage.text)}</p>
  </div>)}
 </section>;
}

export default function QuestionReview({items, answerLabel = 'Your answer'}: {items: Question[]; answerLabel?: string}) {
 return <>{items.map((question, index) => <article key={question.questionId} className={`review ${question.isCorrect ? 'right' : 'wrong'}`}>
  {question.readingGroup && question.readingGroup.id !== items[index - 1]?.readingGroup?.id && <Passages group={question.readingGroup}/>}
  <strong>{index + 1}. {question.selectedIndex === null ? 'Unanswered' : question.isCorrect ? 'Correct' : 'Incorrect'}</strong>
  <p>{questionText(question.text)}</p>
  <p>{answerLabel}: {question.selectedIndex === null ? 'Not answered' : questionText(question.options[question.selectedIndex])}</p>
  <p>Correct answer: {question.correctIndex === undefined ? 'Unavailable' : questionText(question.options[question.correctIndex])}</p>
  <p className="muted">{questionText(question.explanation)}</p>
 </article>)}</>;
}

export function ChoiceList({text,options,name,dropdown,selected,disabled,onAnswer}:{
 text:string;options:string[];name:string;dropdown?:boolean;selected?:number|null;
 disabled?:boolean;onAnswer?:(value:number|null)=>void
}){
 return <><p className="prompt">{questionText(text)}</p>
  {dropdown?<label>Answer <select value={selected??''} disabled={disabled} onChange={event=>onAnswer?.(event.target.value===''?null:Number(event.target.value))}>
   <option value="">Choose an answer</option>
   {options.map((option,i)=><option key={i} value={i}>{questionText(option)}</option>)}
  </select></label>:options.map((option,i)=><label className={'choice '+(selected===i?'chosen':'')} key={i}>
   <input type="radio" name={'q-'+name} checked={selected===undefined?undefined:selected===i} disabled={disabled} onChange={()=>onAnswer?.(i)}/>
   <span><strong>{String.fromCharCode(65+i)}.</strong> {questionText(option)}</span>
  </label>)}
 </>;
}
