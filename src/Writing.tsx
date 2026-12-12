import {useEffect, useState} from 'react';
import {request} from './api';
import {questionText} from './questionText';

type SavedResponse = {text: string; updatedAt: string; submittedAt: string | null};
type Prompt = {id: string; title: string; genre: string; prompt: string; response: SavedResponse | null};

export default function Writing() {
 const [prompts, setPrompts] = useState<Prompt[] | null>(null);
 const [selected, setSelected] = useState('');
 const [text, setText] = useState('');
 const [busy, setBusy] = useState(false);
 const [error, setError] = useState('');
 const [notice, setNotice] = useState('');
 const prompt = prompts?.find(item => item.id === selected);
 const dirty = text !== (prompt?.response?.text ?? '');

 useEffect(() => {
  let active = true;
  request<{prompts: Prompt[]}>('/writing').then(({prompts}) => {
   if (!active) return;
   setPrompts(prompts);
   setSelected(prompts[0]?.id ?? '');
   setText(prompts[0]?.response?.text ?? '');
  }).catch(err => {
   if (active) setError(err instanceof Error ? err.message : String(err));
  });
  return () => { active = false; };
 }, []);

 function choose(id: string) {
  if (dirty && !window.confirm('Switch prompts and discard unsaved edits?')) return;
  setSelected(id);
  setText(prompts?.find(item => item.id === id)?.response?.text ?? '');
  setError('');
  setNotice('');
 }

 async function save(submit: boolean) {
  if (!prompt || busy) return;
  if (submit && !window.confirm('Submit this response? You’ll be able to read it after submission.')) return;
  setBusy(true);
  setError('');
  setNotice('');
  try {
   const {response} = await request<{response: SavedResponse}>(
    `/writing/${encodeURIComponent(prompt.id)}/${submit ? 'submit' : 'draft'}`, submit ? 'POST' : 'PUT', {text}
   );
   setPrompts(current => current?.map(item => item.id === prompt.id ? {...item, response} : item) ?? null);
   setNotice(submit ? 'Response submitted.' : 'Draft saved.');
  } catch (err) {
   setError(err instanceof Error ? err.message : String(err));
  } finally {
   setBusy(false);
  }
 }

 return <section className="card">
  <h1>Writing practice</h1>
  {prompts === null && !error && <p role="status">Loading prompts…</p>}
  {prompts?.length === 0 && <p>No writing prompts are available yet.</p>}
  {prompt && <>
   <label>Writing prompt{' '}
    <select value={selected} disabled={busy} onChange={event => choose(event.target.value)}>
     {prompts?.map(item => <option key={item.id} value={item.id}>{item.title}{item.response?.submittedAt ? ' (submitted)' : item.response ? ' (draft)' : ''}</option>)}
    </select>
   </label>
   <h2>{prompt.title}</h2>
   <p className="question-text">{questionText(prompt.prompt)}</p>
   <label>Your response
    <textarea className="writing-response" rows={14} maxLength={12000} value={text} readOnly={!!prompt.response?.submittedAt} disabled={busy} onChange={event => {setText(event.target.value);setNotice('');}}/>
   </label>
   <p className="muted">{text.trim().split(/\s+/).filter(Boolean).length} words{dirty ? ' · Unsaved edits' : ''}</p>
   {prompt.response?.submittedAt ? <>
    <p>Submitted {new Date(prompt.response.submittedAt).toLocaleDateString('en-AU')}. Review your response using the checklist below.</p>
    <h2>Self-review checklist</h2>
    <ul><li>Develop your ideas or argument with clear details.</li><li>Check that the tone suits your purpose and audience.</li><li>Organise ideas in a logical sequence.</li><li>Review word choice, sentences, spelling and punctuation.</li></ul>
   </> : <>
    <button className="secondary" disabled={busy || !dirty} onClick={()=>void save(false)}>Save draft</button>
    <button className="primary" disabled={busy || !text.trim()} onClick={()=>void save(true)}>Submit response</button>
   </>}
  </>}
  {notice&&<p role="status">{notice}</p>}
  {error&&<p className="error" role="alert">{error}</p>}
 </section>;
}
