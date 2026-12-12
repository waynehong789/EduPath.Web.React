import {useCallback, useEffect, useState, type FormEvent} from 'react';
import {request} from './api';
import {SharedResults} from './Family';
import {ClassroomAssignments} from './Assignments';

type Member = {id: string; approvedAt: string | null; student: {displayName: string}};
type Classroom = {id: string; name: string; members: Member[]};
type Membership = {id: string; approvedAt: string | null; classroom: {name: string; teacher: {displayName: string}}};
type Directory = {classrooms: Classroom[]} | {memberships: Membership[]};

export default function Classrooms({role}: {role: 'TEACHER' | 'STUDENT'}) {
 const teacher = role === 'TEACHER';
 const [directory, setDirectory] = useState<Directory | null>(null);
 const [input, setInput] = useState('');
 const [codes, setCodes] = useState<Record<string, string>>({});
 const [selected, setSelected] = useState<string | null>(null);
 const [assignmentClass, setAssignmentClass] = useState<string | null>(null);
 const [busy, setBusy] = useState(false);
 const [error, setError] = useState('');
 const [notice, setNotice] = useState('');
 const load = useCallback(() => request<Directory>('/classrooms'), []);

 useEffect(() => {
  let active = true;
  load().then(data => { if (active) setDirectory(data); })
   .catch(err => { if (active) setError(String(err)); });
  return () => { active = false; };
 }, [load]);

 async function act(action: () => Promise<void>) {
  setBusy(true);
  setError('');
  setNotice('');
  try {
   await action();
   setDirectory(await load());
  } catch (err) {
   setError(err instanceof Error ? err.message : String(err));
  } finally {
   setBusy(false);
  }
 }

 function submit(event: FormEvent) {
  event.preventDefault();
  void act(async () => {
   if (teacher) {
    const {classroom, code} = await request<{classroom: Classroom; code: string}>('/classrooms', 'POST', {name: input});
    setCodes(current => ({...current, [classroom.id]: code}));
   } else {
    const {membership} = await request<{membership: Pick<Membership, 'approvedAt'>}>('/classrooms/join', 'POST', {code: input});
    setNotice(membership.approvedAt ? 'You are already a member of this classroom.' : 'Request sent for teacher approval.');
   }
   setInput('');
  });
 }

 function remove(id: string, approved: boolean) {
  if (approved && !window.confirm(teacher ? 'Remove this student from the classroom?' : 'Leave this classroom?')) return;
  void act(async () => {
   await request(`/classrooms/members/${id}`, 'DELETE');
   setSelected(current => current === id ? null : current);
  });
 }

 const classrooms = directory && 'classrooms' in directory ? directory.classrooms : [];
 const memberships = directory && 'memberships' in directory ? directory.memberships : [];
 const selectedMember = classrooms.flatMap(classroom => classroom.members).find(member => member.id === selected && member.approvedAt);

 return <>
  <section className="card">
   <h1>{teacher ? 'Classrooms' : 'My classrooms'}</h1>
   <p>{teacher
    ? 'Share the join code with your students and approve their requests to view completed assessment summaries.'
    : 'Enter the code from your teacher. Once approved, your classroom teacher can view your completed assessment summaries.'}</p>
   <form className="inline-form" onSubmit={submit}>
    <label>{teacher ? 'Classroom name' : 'Classroom join code'} <input value={input} onChange={event => setInput(event.target.value)} required maxLength={teacher ? 80 : 16} disabled={busy} autoComplete="off"/></label>
    <button className="primary" disabled={busy}>{teacher ? 'Create classroom' : 'Request to join'}</button>
   </form>
   <button className="secondary" disabled={busy} onClick={() => void act(async () => setSelected(null))}>Refresh classrooms</button>
   {notice && <p role="status">{notice}</p>}
   {error && <p className="error" role="alert">{error}</p>}
   {!directory && !error && <p role="status">Loading classrooms…</p>}
   {directory && classrooms.length + memberships.length === 0 && <p>No classrooms yet.</p>}
   {memberships.length > 0 && <ul>{memberships.map(member => <li key={member.id}>
    <strong>{member.classroom.name}</strong> · {member.classroom.teacher.displayName} · {member.approvedAt ? 'Joined' : 'Awaiting teacher approval'}
    <button className="secondary" disabled={busy} onClick={() => remove(member.id, Boolean(member.approvedAt))}>{member.approvedAt ? 'Leave' : 'Cancel request'}</button>
   </li>)}</ul>}
  </section>
  {classrooms.map(classroom => <section className="card" key={classroom.id}>
   <h2>{classroom.name}</h2>
   {codes[classroom.id] && <p role="status">Join code <strong><code>{codes[classroom.id]}</code></strong></p>}
   <button className="secondary" disabled={busy} onClick={() => {
    if (!window.confirm('Replace the current join code? Existing requests and members will stay.')) return;
    void act(async () => {
     const {code} = await request<{code: string}>(`/classrooms/${classroom.id}/code`, 'POST');
     setCodes(current => ({...current, [classroom.id]: code}));
    });
   }}>Replace join code</button>
   <button className="secondary" onClick={() => setAssignmentClass(current => current === classroom.id ? null : classroom.id)}>
    {assignmentClass === classroom.id ? 'Hide assignments' : 'Manage assignments'}
   </button>
   {assignmentClass === classroom.id && <ClassroomAssignments classroomId={classroom.id} students={classroom.members.filter(member => member.approvedAt)}/>}
   {classroom.members.length === 0 ? <p>No students or requests yet.</p> : <ul>{classroom.members.map(member => <li key={member.id}>
    <strong>{member.student.displayName}</strong> · {member.approvedAt ? 'Joined' : 'Awaiting approval'}
    <div>
     {member.approvedAt
      ? <button className="primary" disabled={busy} onClick={() => setSelected(member.id)}>View results</button>
      : <button className="primary" disabled={busy} onClick={() => void act(async () => {
       await request(`/classrooms/members/${member.id}/approve`, 'POST');
      })}>Approve</button>}
     <button className="secondary" disabled={busy} onClick={() => remove(member.id, Boolean(member.approvedAt))}>{member.approvedAt ? 'Remove' : 'Decline'}</button>
    </div>
   </li>)}</ul>}
  </section>)}
  {selectedMember && <SharedResults key={selectedMember.id} displayName={selectedMember.student.displayName} path={`/classrooms/members/${selectedMember.id}/results`}/>}
 </>;
}
