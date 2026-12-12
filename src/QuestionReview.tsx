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
