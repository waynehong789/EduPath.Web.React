import {useCallback, useEffect, useState, type FormEvent} from 'react';
import {request, subjectLabels, type Attempt, type Subject} from './api';
import QuestionReview from './QuestionReview';

type Link = {id: string; approved: boolean; displayName: string | null};
type Invitation = {code: string; expiresAt: string};
type Summary = {id: string; subject: Subject; mode: string; score: number | null; total: number; submittedAt: string | null};

function SharedAttempt({path, close}: {path: string; close: () => void}) {
 const [attempt, setAttempt] = useState<Attempt | null>(null);
 const [error, setError] = useState('');

 useEffect(() => {
  let active = true;
  request<Attempt>(path).then(attempt => {
   if (active) setAttempt(attempt);
  }).catch(err => {
   if (active) setError(err instanceof Error ? err.message : String(err));
  });
  return () => { active = false; };
 }, [path]);

 return <>
  <button className="secondary" onClick={close}>Back to results</button>
  {attempt ? <>
   <h3>{subjectLabels[attempt.subject]} · {attempt.subject === 'math' ? attempt.mode : 'Practice'}</h3>
   <p>{attempt.score ?? '—'}/{attempt.total} · {attempt.status === 'EXPIRED' ? 'Time expired' : 'Submitted'}</p>
   <QuestionReview items={attempt.items} answerLabel="Student’s answer"/>
  </> : error ? <p className="error" role="alert">{error}</p> : <p role="status">Loading answer review…</p>}
 </>;
}

export function SharedResults({displayName, path}: {displayName: string; path: string}) {
 const [results, setResults] = useState<Summary[] | null>(null);
 const [error, setError] = useState('');
 const [selectedAttempt, setSelectedAttempt] = useState<string | null>(null);

 useEffect(() => {
  let active = true;
  request<{results: Summary[]}>(path)
   .then(({results}) => { if (active) setResults(results); })
   .catch(err => { if (active) setError(String(err)); });
  return () => { active = false; };
 }, [path]);

 return <section className="card">
  <h2>{displayName}’s assessment results</h2>
  {selectedAttempt ? <SharedAttempt key={selectedAttempt} path={`${path}/${encodeURIComponent(selectedAttempt)}`} close={() => setSelectedAttempt(null)}/>
   : error ? <p className="error" role="alert">{error}</p>
   : results === null ? <p role="status">Loading results…</p>
   : results.length === 0 ? <p>No completed assessments yet.</p>
   : <div className="history">{results.map(result => <button className="historyrow" key={result.id} onClick={() => setSelectedAttempt(result.id)}>
    <span><strong>{subjectLabels[result.subject]} · {result.subject === 'math' ? result.mode : 'Practice'}</strong>
    {' · '}{result.score ?? '—'}/{result.total}
    {result.submittedAt && <> · {new Date(result.submittedAt).toLocaleDateString('en-AU')}</>}</span>
    <span>Review answers</span>
   </button>)}</div>}
 </section>;
}

export default function Family({role}: {role: 'STUDENT' | 'PARENT'}) {
 const student = role === 'STUDENT';
 const [links, setLinks] = useState<Link[] | null>(null);
 const [invite, setInvite] = useState<Invitation | null>(null);
 const [code, setCode] = useState('');
 const [resultLinkId, setResultLinkId] = useState<string | null>(null);
 const [busy, setBusy] = useState(false);
 const [error, setError] = useState('');
 const [notice, setNotice] = useState('');

 const refreshLinks = useCallback(async () => {
  const {links} = await request<{links: Link[]}>('/family/links');
  setLinks(links);
 }, []);

 useEffect(() => {
  let active = true;
  request<{links: Link[]}>('/family/links')
   .then(({links}) => { if (active) setLinks(links); })
   .catch(err => { if (active) setError(String(err)); });
  return () => { active = false; };
 }, []);

 async function act(action: () => Promise<void>) {
  setBusy(true);
  setError('');
  setNotice('');
  try {
   await action();
  } catch (err) {
   setError(err instanceof Error ? err.message : String(err));
  } finally {
   setBusy(false);
  }
 }

 function submitCode(event: FormEvent) {
  event.preventDefault();
  void act(async () => {
   const {approved} = await request<{approved: boolean}>('/family/links', 'POST', {code});
   setCode('');
   setNotice(approved ? 'This student is already linked.' : 'Request sent. The student needs to approve it.');
   await refreshLinks();
  });
 }

 const resultLink = links?.find(link => link.id === resultLinkId && link.approved);

 return <>
  <section className="card">
   <h1>{student ? 'Parent links' : 'Linked students'}</h1>
   {student ? <>
    <p>Share a one-time code privately with your parent. Approving their request shares your completed assessment summaries.</p>
    <button className="primary" disabled={busy} onClick={() => void act(async () => {
     setInvite(await request<Invitation>('/family/invites', 'POST'));
    })}>Generate invitation code</button>
    {invite && <p role="status">Code <strong><code>{invite.code}</code></strong> · expires at {new Date(invite.expiresAt).toLocaleTimeString('en-AU', {hour: 'numeric', minute: '2-digit'})}</p>}
   </> : <form className="inline-form" onSubmit={submitCode}>
    <label>Student invitation code <input value={code} onChange={event => setCode(event.target.value)} autoComplete="off" spellCheck={false} maxLength={19} required disabled={busy}/></label>
    <button className="primary" disabled={busy}>Request link</button>
   </form>}
   {notice && <p role="status">{notice}</p>}
   {error && <p className="error" role="alert">{error}</p>}
  </section>
  <section className="card">
   <h2>Links and requests</h2>
   <button className="secondary" disabled={busy} onClick={() => void act(async () => {
    setResultLinkId(null);
    await refreshLinks();
   })}>Refresh links</button>
   {links === null && !error && <p role="status">Loading links…</p>}
   {links?.length === 0 && <p>No links or requests yet.</p>}
   {links?.length ? <ul>{links.map(link => <li key={link.id}>
    <strong>{link.displayName ?? 'Student link request'}</strong> · {link.approved ? 'Linked' : 'Awaiting student approval'}
    <div>
     {student && !link.approved && <button className="primary" disabled={busy} onClick={() => void act(async () => {
      await request(`/family/links/${link.id}/approve`, 'POST');
      await refreshLinks();
     })}>Approve</button>}
     {!student && link.approved && <button className="primary" disabled={busy} onClick={() => setResultLinkId(link.id)}>View results</button>}
     <button className="secondary" disabled={busy} onClick={() => {
      if (link.approved && !window.confirm('Remove this link and stop sharing results?')) return;
      void act(async () => {
       await request(`/family/links/${link.id}`, 'DELETE');
       setLinks(current => current?.filter(item => item.id !== link.id) ?? null);
      });
     }}>{link.approved ? 'Unlink' : student ? 'Decline' : 'Cancel request'}</button>
    </div>
   </li>)}</ul> : null}
  </section>
  {resultLink?.displayName && <SharedResults key={resultLink.id} displayName={resultLink.displayName} path={`/family/links/${resultLink.id}/results`}/>}
 </>;
}
