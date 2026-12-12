import {useEffect, useState, type FormEvent} from 'react';
import {fetchUserAttributes} from 'aws-amplify/auth';
import {isDev, request, type Account} from './api';

export default function Profile({user, onSaved}: {user: Account; onSaved: (user: Account) => void}) {
 const [name, setName] = useState(user.displayName);
 const [email, setEmail] = useState<string | null>(null);
 const [emailLoading, setEmailLoading] = useState(!isDev);
 const [emailError, setEmailError] = useState(false);
 const [saving, setSaving] = useState(false);
 const [saved, setSaved] = useState(false);
 const [error, setError] = useState('');

 useEffect(() => {
  if (isDev) return;
  let active = true;
  fetchUserAttributes()
   .then(({email}) => { if (active) setEmail(email ?? null); })
   .catch(() => { if (active) setEmailError(true); })
   .finally(() => { if (active) setEmailLoading(false); });
  return () => { active = false; };
 }, []);

 async function save(event: FormEvent) {
  event.preventDefault();
  setSaving(true);
  setSaved(false);
  setError('');
  try {
   const {user: updated} = await request<{user: Account}>('/me/profile', 'PATCH', {displayName: name});
   setName(updated.displayName);
   onSaved(updated);
   setSaved(true);
  } catch (err) {
   setError(err instanceof Error ? err.message : String(err));
  } finally {
   setSaving(false);
  }
 }

 return <section className="card auth">
  <h1>My profile</h1>
  <dl>
   <dt>Email address</dt>
   <dd>{emailLoading ? 'Loading…' : emailError ? 'Could not load your email address.' : email ?? (isDev ? 'Development account' : 'No email address on file.')}</dd>
  </dl>
  <form onSubmit={save}>
   <label>Name<input value={name} onChange={event => { setName(event.target.value); setSaved(false); }} autoComplete="name" required maxLength={80} disabled={saving}/></label>
   <button className="primary" disabled={saving || !name.trim() || name.trim() === user.displayName}>{saving ? 'Saving…' : 'Save name'}</button>
  </form>
  {saved && <p role="status">Name saved.</p>}
  {error && <p className="error" role="alert">{error}</p>}
 </section>;
}
