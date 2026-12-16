import {useEffect,useState,useRef,useCallback} from 'react';
import {Routes,Route,NavLink,useNavigate,useParams} from 'react-router-dom';
import {signIn,signOut,getCurrentUser,signUp,confirmSignUp,resetPassword,confirmResetPassword,resendSignUpCode} from 'aws-amplify/auth';
import {request,isDev,setDevUser,type Account,type RegistrationRole,subjectLabels,type Subject,type Attempt,type Question,type Result} from './api';
import Family from './Family';
import Classrooms from './Classrooms';
import Profile from './Profile';
import Writing from './Writing';
import {Papers} from './Papers';
import {MyTasks} from './Assignments';
import {ChoiceList} from './QuestionReview';
import QuestionReview, {Passages} from './QuestionReview';

type AuthScreen='login'|'register'|'confirm'|'forgot'|'reset';
const registrationRoleKey='edupath_registration_role';
const registrationRoleOptions={STUDENT:'Student',TEACHER:'Teacher',PARENT:'Parent'} as const;

function RoleSelect({role,onChange,disabled}:{role:RegistrationRole|'';onChange:(role:RegistrationRole|'')=>void;disabled:boolean}){
 return <label>Account role
  <select value={role} onChange={e=>onChange(e.target.value as RegistrationRole|'')} required disabled={disabled}>
   <option value="">Choose a role</option>
   {Object.entries(registrationRoleOptions).map(([value,label])=><option key={value} value={value}>{label}</option>)}
  </select>
 </label>;
}

function SignIn({onLogin,onExistingSession}:{onLogin:(role?:RegistrationRole)=>Promise<void>;onExistingSession:()=>void}){
 const [screen,setScreen]=useState<AuthScreen>('login');
 const [username,setUsername]=useState(isDev?'demo-student':'');
 const [password,setPassword]=useState('');
 const [confirmPassword,setConfirmPassword]=useState('');
 const [role,setRole]=useState<RegistrationRole|''>('');
 const [code,setCode]=useState('');
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 const [busy,setBusy]=useState(false);
 function switchTo(target:AuthScreen){setScreen(target);setError('');setNotice('');setCode('');}
 async function submit(e:React.FormEvent){
  e.preventDefault();setError('');setNotice('');setBusy(true);
  try {
   if(isDev){
    if(!/^[a-zA-Z0-9_-]{1,40}$/.test(username))throw Error('Use letters, digits, - or _');
    setDevUser(username);await onLogin();return;
   }
   if(screen==='register'){
    if(password!==confirmPassword)throw Error('Passwords do not match');
    if(!role)throw Error('Choose an account role');
    const response=await signUp({username:username.trim(),password,options:{userAttributes:{email:username.trim()}}});
    try{
     localStorage.setItem(registrationRoleKey,JSON.stringify({email:username.trim(),role}));
    }catch{
     // The profile form still allows role selection when browser storage is unavailable.
    }
    if(response.isSignUpComplete){switchTo('login');setNotice('Account created. Sign in to complete registration.');}
    else {switchTo('confirm');setNotice('We sent a verification code to your email.');}
   }else if(screen==='confirm'){
    const response=await confirmSignUp({username:username.trim(),confirmationCode:code.trim()});
    if(response.isSignUpComplete){switchTo('login');setNotice('Email confirmed. Sign in to complete registration.');}
    else throw Error('Confirmation is not complete. Please check your code.');
   }else if(screen==='forgot'){
    const response=await resetPassword({username:username.trim()});
    if(response.nextStep.resetPasswordStep==='CONFIRM_RESET_PASSWORD_WITH_CODE'){switchTo('reset');setNotice('Enter the password reset code sent to your email.');}
    else {switchTo('login');setNotice('Follow the password reset instructions.');}
   }else if(screen==='reset'){
    if(password!==confirmPassword)throw Error('Passwords do not match');
    await confirmResetPassword({username:username.trim(),confirmationCode:code.trim(),newPassword:password});
    switchTo('login');setNotice('Password changed. Please sign in.');
   }else{
    const response=await signIn({username:username.trim(),password});
    if(response.isSignedIn)await onLogin(readRegistrationRole(username.trim()));
    else if(response.nextStep.signInStep==='CONFIRM_SIGN_UP'){
     switchTo('confirm');setNotice('Please confirm your email before signing in.');
    }else throw Error('Additional authentication is required. Configure the Cognito challenge/hosted login flow for this user pool.');
   }
  }catch(err){
   if(!isDev&&err instanceof Error&&err.name==='UserAlreadyAuthenticatedException'){
    onExistingSession();
   }else{
    setError(err instanceof Error?err.message:String(err));
   }
  }finally{setBusy(false)}
 }
 const title=isDev?'Local development sign-in':({login:'Sign in',register:'Create an account',confirm:'Verify your email',forgot:'Reset your password',reset:'Choose a new password'} as const)[screen];
 return <section className="card auth"><h2>{title}</h2>
  <p className="muted">{isDev?'Development only: use a different test username in each browser. No password protection.':screen==='register'?'Use an email address you control. Student accounts should be created with parent or guardian permission.':null}</p>
  <form onSubmit={submit}>
   <label>{isDev?'Development username':'Email'}<input type={isDev?'text':'email'} value={username} onChange={e=>setUsername(e.target.value)} autoComplete="username" required/></label>
   {!isDev&&screen==='register'&&<RoleSelect role={role} onChange={setRole} disabled={busy}/>}
   {!isDev&&(screen==='login'||screen==='register'||screen==='reset')&&<label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} autoComplete={screen==='login'?'current-password':'new-password'} required minLength={8}/></label>}
   {!isDev&&(screen==='register'||screen==='reset')&&<label>Confirm password<input type="password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} autoComplete="new-password" required minLength={8}/></label>}
   {!isDev&&(screen==='confirm'||screen==='reset')&&<label>Email verification code<input value={code} onChange={e=>setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" required/></label>}
   <button className="primary" disabled={busy}>{busy?'Please wait…':isDev?'Enter development account':({login:'Sign in',register:'Create account',confirm:'Confirm email',forgot:'Send reset code',reset:'Change password'} as const)[screen]}</button>
  </form>
  {notice&&<p className="notice" role="status">{notice}</p>}
  {error&&<p className="error" role="alert">{error}</p>}
  {!isDev&&<div className="authlinks">
   {screen==='login'&&<><button type="button" className="textlink" onClick={()=>switchTo('register')}>Create a new account</button><button type="button" className="textlink" onClick={()=>switchTo('forgot')}>Forgot password?</button></>}
   {screen==='confirm'&&<button type="button" className="textlink" disabled={busy} onClick={async()=>{setBusy(true);setError('');try{await resendSignUpCode({username:username.trim()});setNotice('A new verification code has been sent.')}catch(e){setError(String(e))}finally{setBusy(false)}}}>Resend verification code</button>}
   {screen!=='login'&&<button type="button" className="textlink" onClick={()=>switchTo('login')}>Back to sign in</button>}
  </div>}
 </section>
}
const roleLabels={...registrationRoleOptions,ADMIN:'Administrator'} as const;

function readRegistrationRole(email:string):RegistrationRole|undefined{
 try{
  const draft=JSON.parse(localStorage.getItem(registrationRoleKey)??'null');
  if(draft?.email===email&&Object.hasOwn(registrationRoleOptions,draft.role))return draft.role;
 }catch{}
}

function RegisterProfile({initialRole,onRegistered}:{initialRole:RegistrationRole|'';onRegistered:(user:Account)=>void}){
 const [displayName,setDisplayName]=useState('');
 const [role,setRole]=useState<RegistrationRole|''>(initialRole);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');

 async function submit(e:React.FormEvent){
  e.preventDefault();
  setBusy(true);
  setError('');
  try{
   const {user}=await request<{user:Account}>('/me/register','POST',{displayName,role});
   onRegistered(user);
  }catch(err){
   setError(err instanceof Error?err.message:String(err));
  }finally{
   setBusy(false);
  }
 }

 return <section className="card auth">
  <h1>Complete your registration</h1>
  <form onSubmit={submit}>
   <label>Display name<input value={displayName} onChange={e=>setDisplayName(e.target.value)} autoComplete="name" maxLength={80} required disabled={busy}/></label>
   <RoleSelect role={role} onChange={setRole} disabled={busy}/>
   <button className="primary" disabled={busy}>{busy?'Saving…':'Complete registration'}</button>
  </form>
  {error&&<p className="error" role="alert">{error}</p>}
 </section>
}

function Shell({user,logout,children}:{user:Account;logout:()=>void;children:React.ReactNode}){
 const canPractice=user.role==='STUDENT'||user.role==='ADMIN';
 return <><header className="header"><div><NavLink to="/" className="brand">EduPath</NavLink><p className="muted">NSW Selective High School preparation</p></div><div className="userbox">{user.role&&<span>{user.displayName} · {roleLabels[user.role]}</span>}<button onClick={logout} className="secondary">Sign out</button></div></header>{user.role&&<nav className="topnav"><NavLink to="/" end>{user.role==='PARENT'?'Linked students':user.role==='TEACHER'?'Classrooms':'Dashboard'}</NavLink>{user.role==='TEACHER'&&<><NavLink to="/papers" end>My Papers</NavLink><NavLink to="/papers/new">Create Paper</NavLink></>}{canPractice&&<NavLink to="/results">My Results</NavLink>}{user.role==='STUDENT'&&<><NavLink to="/family">Parent Links</NavLink><NavLink to="/classrooms">Classrooms</NavLink><NavLink to="/tasks">My Tasks</NavLink></>}<NavLink to="/profile">My profile</NavLink></nav>}<main className="container">{children}</main></>
}
function Dashboard(){
 const navigate=useNavigate();
 const [practice,setPractice]=useState<{subject:Subject;count:number;minutes:number}[]>([]);
 const [writingPrompts,setWritingPrompts]=useState(0);
 const [error,setError]=useState('');
 useEffect(()=>{
  let active=true;
  request<{tests:{subject:Subject;count:number;minutes:number}[];writingPrompts:number}>('/tests')
   .then(({tests,writingPrompts})=>{if(active){setPractice(tests.filter(test=>test.subject!=='math'));setWritingPrompts(writingPrompts);}})
   .catch(()=>{if(active)setError('Could not load additional practice subjects.');});
  return ()=>{active=false;};
 },[]);
 return <><h1>Daily practice dashboard</h1><section className="grid">
  <div className="card"><h2>Mathematical Reasoning</h2><p>35 questions &middot; 40 minutes &middot; five answer choices</p><button className="primary" onClick={()=>navigate('/math/FULL')}>Full Maths exam</button><button className="secondary" onClick={()=>navigate('/math/DAILY')}>Daily practice &middot; 12</button><button className="secondary" onClick={()=>navigate('/math/REVISION')}>Personalised Revision #1 &middot; 15</button></div>
  {practice.map(({subject,count,minutes})=><div className="card" key={subject}><h2>{subjectLabels[subject]}</h2><p>{count} {subject==='reading'?'answer parts':'questions'} &middot; {minutes} minutes</p><button className="primary" onClick={()=>navigate('/'+subject+'/DAILY')}>Start {subjectLabels[subject]} practice</button></div>)}
  {writingPrompts>0&&<div className="card"><h2>Writing</h2><p>{writingPrompts} {writingPrompts===1?'prompt':'prompts'}</p><button className="primary" onClick={()=>navigate('/writing')}>Open Writing practice</button></div>}
 </section>{error&&<p className="error" role="alert">{error}</p>}</>
}
function format(sec:number){const s=Math.max(0,sec);return `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`}
function useCountdown(deadline:string|undefined){const [now,setNow]=useState(Date.now());useEffect(()=>{if(!deadline)return;const id=window.setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(id)},[deadline]);return deadline?Math.max(0,Math.ceil((new Date(deadline).getTime()-now)/1000)):0}
function Test({userId,subject}:{userId:string;subject:Subject}){const {mode,assignmentId}=useParams();const navigate=useNavigate();const chosenMode=(subject!=='math'?'DAILY':['FULL','DAILY','REVISION'].includes(mode||'')?mode:'FULL') as 'FULL'|'DAILY'|'REVISION';
 const [attempt,setAttempt]=useState<Attempt|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[index,setIndex]=useState(0),[flags,setFlags]=useState<string[]>([]),[saving,setSaving]=useState(false);
 const storageKey=subject==='math'?`edupath_active_${userId}_${chosenMode}`:`edupath_active_${userId}_${subject}_${chosenMode}`;
 const pending=useRef<Promise<unknown>>(Promise.resolve());const remaining=useCountdown(attempt?.status==='IN_PROGRESS'?attempt.deadlineAt:undefined);
 const load=useCallback(async(id:string)=>{const a=await request<Attempt>(`/attempts/${id}`);setAttempt(a);return a},[]);
 useEffect(()=>{
  let cancelled=false;
  setAttempt(null);setIndex(0);setError('');setFlags([]);
  if(assignmentId)return;
  const oldKey=`ronald_active_${userId}_${chosenMode}`;
  const id=localStorage.getItem(storageKey)||(subject==='math'?localStorage.getItem(oldKey):null);
  if(id){
   request<Attempt>(`/attempts/${id}`).then(a=>{
    if(cancelled)return;
    setAttempt(a);
    if(a.status==='IN_PROGRESS')localStorage.setItem(storageKey,id);
    else localStorage.removeItem(storageKey);
    if(subject==='math')localStorage.removeItem(oldKey);
   }).catch(()=>{if(!cancelled)localStorage.removeItem(storageKey)});
  }
  return()=>{cancelled=true};
 },[assignmentId,chosenMode,storageKey,subject,userId]);
 function unavailable(err:unknown){
  if(!assignmentId||!(err instanceof Error)||!('status' in err)||err.status!==404)return false;
  setAttempt(null);
  setError('This assignment is no longer available. Return to My Tasks to check your assignments.');
  return true;
 }
 async function start(){setError('');setBusy(true);try{const a=await request<Attempt>(assignmentId?'/assignments/'+encodeURIComponent(assignmentId)+'/start':'/attempts','POST',assignmentId?undefined:{mode:chosenMode,subject});setAttempt(a);if(!assignmentId)localStorage.setItem(storageKey,a.id);setIndex(0)}catch(e){if(!unavailable(e))setError(String(e))}finally{setBusy(false)}}
 async function answer(q:Question,choice:number|null){if(!attempt||saving)return;setError('');setSaving(true);setAttempt(prev=>prev?{...prev,items:prev.items.map(i=>i.questionId===q.questionId?{...i,selectedIndex:choice}:i)}:prev);const p=pending.current.then(()=>request(`/attempts/${attempt.id}/answers`,'PATCH',{questionId:q.questionId,selectedIndex:choice}));pending.current=p.catch(()=>{});try{await p}catch(e){if(!unavailable(e)){setError('Saving failed. Reloading the saved answer.');try{await load(attempt.id)}catch(err){if(!unavailable(err))setError(String(err))}}}finally{setSaving(false)}}
 async function submit(){if(!attempt||busy)return;setBusy(true);setError('');try{await pending.current;const a=await request<Attempt>(`/attempts/${attempt.id}/submit`,'POST');setAttempt(a);if(!assignmentId)localStorage.removeItem(storageKey)}catch(e){if(!unavailable(e))setError(String(e))}finally{setBusy(false)}}
 // Server authoritative deadline: when local clock hits zero, request server review; server decides expiry.
 const didExpire=useRef('');useEffect(()=>{if(attempt?.status==='IN_PROGRESS'&&remaining===0&&didExpire.current!==attempt.id){didExpire.current=attempt.id;void submit()}},[remaining,attempt?.status,attempt?.id]);
 if(!attempt)return <div className="card"><h1>{subjectLabels[subject]} &middot; {assignmentId?'Assigned task':chosenMode==='FULL'?'Full Paper':chosenMode==='DAILY'?'Practice':'Personalised Revision #1'}</h1>{!assignmentId&&subject==='math'&&<p>{chosenMode==='FULL'?'35 questions / 40 minutes':chosenMode==='DAILY'?'12 questions / 18 minutes':'15 questions / 25 minutes'}</p>}<button className="primary" disabled={busy} onClick={start}>{busy?'Preparing…':'Start / resume practice'}</button>{assignmentId&&<button className="secondary" onClick={()=>navigate('/tasks')}>Back to My Tasks</button>}{error&&<p className="error">{error}</p>}</div>;
 if(attempt.status!=='IN_PROGRESS')return <div className="card"><h1>Test results</h1><div className="score">{attempt.score} / {attempt.total}</div><p>{attempt.answered} answered · {attempt.status==='EXPIRED'?'Time expired':'Submitted'}</p><button className="secondary" onClick={()=>navigate('/results')}>My results</button>{assignmentId?<button className="secondary" onClick={()=>navigate('/tasks')}>Back to My Tasks</button>:<button className="secondary" onClick={()=>{setAttempt(null);setIndex(0)}}>Start another attempt</button>}<h2>Review answers</h2><QuestionReview items={attempt.items}/></div>;
 const q=attempt.items[index];const selected=attempt.items.filter(x=>x.selectedIndex!==null).length;
 return <div className="card exam"><div className="examtop"><div><h1>{subjectLabels[subject]}</h1><span>Question {index+1} of {attempt.items.length} · {selected} answered</span></div><div className={'timer '+(remaining<120?'urgent':'')}>{format(remaining)}</div></div><div className="questionNav">{attempt.items.map((item,i)=><button key={item.questionId} className={`${i===index?'current':''} ${item.selectedIndex!==null?'answered':''} ${flags.includes(item.questionId)?'flagged':''}`} disabled={saving} onClick={()=>setIndex(i)}>{i+1}</button>)}</div><div className="question">{q.readingGroup&&<Passages context={q} group={q.readingGroup}/>}<ChoiceList context={q} text={q.text} options={q.options} name={q.questionId} dropdown={q.inputType==='dropdown'} selected={q.selectedIndex} disabled={saving||busy||remaining===0} onAnswer={i=>void answer(q,i)}/></div><p className="muted">{saving?'Saving answer to server…':'Your selected answer is saved on the server.'}</p><div className="examactions"><button className="secondary" disabled={saving||index===0} onClick={()=>setIndex(i=>i-1)}>Previous</button><button className="secondary" onClick={()=>setFlags(old=>old.includes(q.questionId)?old.filter(x=>x!==q.questionId):[...old,q.questionId])}>{flags.includes(q.questionId)?'Unflag':'Flag'} question</button><button className="secondary" disabled={saving||index===attempt.items.length-1} onClick={()=>setIndex(i=>i+1)}>Next</button><button className="primary" disabled={busy||saving} onClick={()=>{if(window.confirm(`Submit now? ${attempt.items.length-selected} unanswered.`))void submit()}}>{busy?'Submitting…':'Submit test'}</button></div>{error&&<p className="error" role="alert">{error}</p>}</div>
}
function AssignedTest({userId}:{userId:string}){
 const {subject,assignmentId}=useParams();
 if(subject!=='math'&&subject!=='thinking'&&subject!=='reading')return <MyTasks/>;
 return <Test key={userId+'-'+assignmentId} userId={userId} subject={subject}/>;
}
function Results(){const [items,setItems]=useState<Result[]>([]),[error,setError]=useState('');const navigate=useNavigate();useEffect(()=>{request<{results:Result[]}>('/me/results').then(d=>setItems(d.results)).catch(e=>setError(String(e)))},[]);return <section className="card"><h1>My exam history</h1><p className="muted">Personal results are fetched from PostgreSQL through the authenticated API.</p>{error&&<p className="error">{error}</p>}{!items.length&&!error&&<p>No completed exams yet.</p>}<div className="history">{items.map(a=><button className="historyrow" key={a.id} onClick={()=>navigate(`/review/${a.id}`)}><strong>{subjectLabels[a.subject]} &middot; {a.subject==='math'?a.mode:'Practice'}</strong><span>{a.score}/{a.total} · {new Date(a.submittedAt).toLocaleDateString('en-AU')}</span></button>)}</div></section>}
function Review(){const {id}=useParams();const [a,setA]=useState<Attempt|null>(null);const[error,setError]=useState('');useEffect(()=>{if(id)request<Attempt>(`/attempts/${id}`).then(setA).catch(e=>setError(String(e)))},[id]);return <div className="card">{error&&<p className="error">{error}</p>}{a?<><h1>{subjectLabels[a.subject]} &middot; {a.subject==='math'?a.mode:'Practice'} review</h1><div className="score">{a.score} / {a.total}</div><QuestionReview items={a.items}/></>:!error?<p>Loading…</p>:null}</div>}
export default function App(){
 const [user,setUser]=useState<Account|null>(null);
 const [initialRole,setInitialRole]=useState<RegistrationRole|''>('');
 const [loading,setLoading]=useState(true);
 const [sessionMessage,setSessionMessage]=useState('');

 const loadAccount=useCallback(async(role?:RegistrationRole)=>{
  const {user}=await request<{user:Account}>('/me');
  setInitialRole(role??'');
  setUser(user);
 },[]);

 const resumeAccount=useCallback(async(role?:RegistrationRole)=>{
  try{
   await loadAccount(role);
   setSessionMessage('');
  }catch{
   setSessionMessage('You are signed in, but EduPath could not load your account. Try again or sign out.');
  }
 },[loadAccount]);

 const restoreSession=useCallback(async()=>{
  setLoading(true);
  try{
   if(!isDev){
    const current=await getCurrentUser();
    await resumeAccount(readRegistrationRole(current.signInDetails?.loginId??''));
   }
  }catch(err){
   if(err instanceof Error&&err.name==='UserUnAuthenticatedException'){
    setSessionMessage('');
   }else{
    setSessionMessage('EduPath could not check your sign-in session. Try again or sign out.');
   }
  }finally{
   setLoading(false);
  }
 },[resumeAccount]);

 useEffect(()=>{void restoreSession()},[restoreSession]);

 async function logout(){
  try{
   if(!isDev)await signOut();
   setUser(null);
   setSessionMessage('');
  }catch{
   setSessionMessage('EduPath could not sign you out. Please try again.');
  }
 }

 if(loading)return <main className="container"><p>Loading…</p></main>;
 if(!user)return <main className="container"><h1>EduPath</h1>
  {sessionMessage?<section className="card auth">
   <h2>Sign-in session</h2>
   <p role="alert">{sessionMessage}</p>
   <button className="primary" onClick={()=>void restoreSession()}>Try again</button>
   <button className="secondary" onClick={()=>void logout()}>Sign out</button>
  </section>:<SignIn onLogin={isDev?loadAccount:resumeAccount} onExistingSession={()=>setSessionMessage('An account is already signed in. Continue with that account or sign out to switch accounts.')}/>}
 </main>;

 return <Shell user={user} logout={()=>void logout()}>
  {sessionMessage&&<p className="error" role="alert">{sessionMessage}</p>}
  {user.role===null?<RegisterProfile key={user.id} initialRole={initialRole} onRegistered={registered=>setUser(current=>current?.id===registered.id?registered:current)}/>
   :<Routes>
    <Route path="/profile" element={<Profile key={user.id} user={user} onSaved={updated=>setUser(current=>current?.id===updated.id?updated:current)}/>}/>
    {user.role==='PARENT'?<Route path="*" element={<Family key={user.id} role="PARENT"/>}/>
    :user.role==='TEACHER'?<><Route path="/papers/:id?" element={<Papers key={user.id}/>}/><Route path="*" element={<Classrooms key={user.id} role="TEACHER"/>}/></>
    :<>
    <Route path="/" element={<Dashboard/>}/>
    <Route path="/math/:mode" element={<Test key={user.id+'-math'} userId={user.id} subject="math"/>}/>
    <Route path="/thinking/DAILY" element={<Test key={user.id+'-thinking'} userId={user.id} subject="thinking"/>}/>
    <Route path="/reading/DAILY" element={<Test key={user.id+'-reading'} userId={user.id} subject="reading"/>}/>
    {user.role==='STUDENT'&&<Route path="/tasks" element={<MyTasks key={user.id}/>}/>}
    {user.role==='STUDENT'&&<Route path="/tasks/:assignmentId/:subject/:mode" element={<AssignedTest userId={user.id}/>}/>}
    <Route path="/writing" element={<Writing key={user.id}/>}/>
    <Route path="/results" element={<Results/>}/>
    {user.role==='STUDENT'&&<Route path="/family" element={<Family key={user.id} role="STUDENT"/>}/>}
    {user.role==='STUDENT'&&<Route path="/classrooms" element={<Classrooms key={user.id} role="STUDENT"/>}/>}
    <Route path="/review/:id" element={<Review/>}/>
    <Route path="*" element={<Dashboard/>}/>
    </>}
   </Routes>}
 </Shell>
}
