import {useEffect,useState,useRef,useCallback} from 'react';
import {Routes,Route,NavLink,useNavigate,useParams} from 'react-router-dom';
import {signIn,signOut,getCurrentUser,signUp,confirmSignUp,resetPassword,confirmResetPassword,resendSignUpCode} from 'aws-amplify/auth';
import {request,isDev,setDevUser,type Attempt,type Question,type Result} from './api';

type AuthScreen='login'|'register'|'confirm'|'forgot'|'reset';
function SignIn({onLogin}:{onLogin:()=>Promise<void>}){
 const [screen,setScreen]=useState<AuthScreen>('login');
 const [username,setUsername]=useState(isDev?'demo-student':'');
 const [password,setPassword]=useState('');
 const [confirmPassword,setConfirmPassword]=useState('');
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
    const response=await signUp({username:username.trim(),password,options:{userAttributes:{email:username.trim()}}});
    if(response.isSignUpComplete){switchTo('login');setNotice('Account created. Sign in to continue.');}
    else {switchTo('confirm');setNotice('We sent a verification code to your email.');}
   }else if(screen==='confirm'){
    const response=await confirmSignUp({username:username.trim(),confirmationCode:code.trim()});
    if(response.isSignUpComplete){switchTo('login');setNotice('Email confirmed. You can now sign in.');}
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
    if(response.isSignedIn)await onLogin();
    else if(response.nextStep.signInStep==='CONFIRM_SIGN_UP'){
     switchTo('confirm');setNotice('Please confirm your email before signing in.');
    }else throw Error('Additional authentication is required. Configure the Cognito challenge/hosted login flow for this user pool.');
   }
  }catch(err){setError(err instanceof Error?err.message:String(err))}finally{setBusy(false)}
 }
 const title=isDev?'Local development sign-in':({login:'Sign in',register:'Create an account',confirm:'Verify your email',forgot:'Reset your password',reset:'Choose a new password'} as const)[screen];
 return <section className="card auth"><h2>{title}</h2>
  <p className="muted">{isDev?'Development only: use a different test username in each browser. No password protection.':screen==='register'?'Use an email address you control. Student accounts should be created with parent or guardian permission.':'Each account has private exam history and can sign in on multiple devices.'}</p>
  <form onSubmit={submit}>
   <label>{isDev?'Development username':'Email'}<input type={isDev?'text':'email'} value={username} onChange={e=>setUsername(e.target.value)} autoComplete="username" required/></label>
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
function Shell({name,logout,children}:{name:string;logout:()=>void;children:React.ReactNode}){
 return <><header className="header"><div><NavLink to="/" className="brand">EduPath</NavLink><p className="muted">NSW Selective High School preparation</p></div><div className="userbox"><span>{name}</span><button onClick={logout} className="secondary">Sign out</button></div></header><nav className="topnav"><NavLink to="/">Dashboard</NavLink><NavLink to="/results">My Results</NavLink></nav><main className="container">{children}</main></>
}
function Dashboard(){const navigate=useNavigate();return <><h1>Daily practice dashboard</h1><p className="muted">Continue improving with personal exam history and server-side scoring.</p><section className="grid"><div className="card"><h2>Mathematical Reasoning</h2><p>35 questions · 40 minutes · five answer choices</p><button className="primary" onClick={()=>navigate('/math/FULL')}>Full Maths exam</button><button className="secondary" onClick={()=>navigate('/math/DAILY')}>Daily practice · 12</button><button className="secondary" onClick={()=>navigate('/math/REVISION')}>Personalised Revision #1 · 15</button></div><div className="card"><h2>Coming next</h2><p>Reading, Thinking Skills and Writing retain their original files inside <code>legacy-site/</code> for the next migration phase.</p><p className="muted">Their static pages are not connected to the new user database yet.</p></div></section></>}
function format(sec:number){const s=Math.max(0,sec);return `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`}
function useCountdown(deadline:string|undefined){const [now,setNow]=useState(Date.now());useEffect(()=>{if(!deadline)return;const id=window.setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(id)},[deadline]);return deadline?Math.max(0,Math.ceil((new Date(deadline).getTime()-now)/1000)):0}
function Test({userId}:{userId:string}){const {mode}=useParams();const navigate=useNavigate();const chosenMode=(['FULL','DAILY','REVISION'].includes(mode||'')?mode:'FULL') as 'FULL'|'DAILY'|'REVISION';
 const [attempt,setAttempt]=useState<Attempt|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[index,setIndex]=useState(0),[flags,setFlags]=useState<string[]>([]),[saving,setSaving]=useState(false);
 const pending=useRef<Promise<unknown>>(Promise.resolve());const remaining=useCountdown(attempt?.status==='IN_PROGRESS'?attempt.deadlineAt:undefined);
 const load=useCallback(async(id:string)=>{const a=await request<Attempt>(`/attempts/${id}`);setAttempt(a);return a},[]);
 useEffect(()=>{let cancelled=false;setAttempt(null);setIndex(0);setError('');const storageKey=`edupath_active_${userId}_${chosenMode}`;const oldKey=`ronald_active_${userId}_${chosenMode}`;const id=localStorage.getItem(storageKey)||localStorage.getItem(oldKey);if(id&&!localStorage.getItem(storageKey)){localStorage.setItem(storageKey,id);localStorage.removeItem(oldKey)}if(id)load(id).then(a=>{if(cancelled)return;if(a.status!=='IN_PROGRESS')localStorage.removeItem(`edupath_active_${userId}_${chosenMode}`)}).catch(()=>{if(!cancelled)localStorage.removeItem(`edupath_active_${userId}_${chosenMode}`)});return()=>{cancelled=true}},[chosenMode,load,userId]);
 async function start(){setError('');setBusy(true);try{const a=await request<Attempt>('/attempts','POST',{mode:chosenMode});setAttempt(a);localStorage.setItem(`edupath_active_${userId}_${chosenMode}`,a.id);setIndex(0)}catch(e){setError(String(e))}finally{setBusy(false)}}
 async function answer(q:Question,choice:number){if(!attempt||saving)return;setError('');setSaving(true);setAttempt(prev=>prev?{...prev,items:prev.items.map(i=>i.questionId===q.questionId?{...i,selectedIndex:choice}:i)}:prev);const p=pending.current.then(()=>request(`/attempts/${attempt.id}/answers`,'PATCH',{questionId:q.questionId,selectedIndex:choice}));pending.current=p.catch(()=>{});try{await p}catch(e){setError('Saving failed; refreshed server answer');await load(attempt.id)}finally{setSaving(false)}}
 async function submit(){if(!attempt||busy)return;setBusy(true);setError('');try{await pending.current;const a=await request<Attempt>(`/attempts/${attempt.id}/submit`,'POST');setAttempt(a);localStorage.removeItem(`edupath_active_${userId}_${chosenMode}`)}catch(e){setError(String(e))}finally{setBusy(false)}}
 // Server authoritative deadline: when local clock hits zero, request server review; server decides expiry.
 const didExpire=useRef('');useEffect(()=>{if(attempt?.status==='IN_PROGRESS'&&remaining===0&&didExpire.current!==attempt.id){didExpire.current=attempt.id;void submit()}},[remaining,attempt?.status,attempt?.id]);
 if(!attempt)return <div className="card"><h1>Maths · {chosenMode==='FULL'?'Full Paper':chosenMode==='DAILY'?'Daily Practice':'Personalised Revision #1'}</h1><p>{chosenMode==='FULL'?'35 questions · 40 minutes':chosenMode==='DAILY'?'12 questions · 18 minutes':'15 questions · 25 minutes'}</p><p className="muted">The original Maths bank was imported unchanged. Historical review labels are preserved but do not mean all items are independently verified.</p><button className="primary" disabled={busy} onClick={start}>{busy?'Preparing…':'Start / resume exam'}</button>{error&&<p className="error">{error}</p>}</div>;
 if(attempt.status!=='IN_PROGRESS')return <div className="card"><h1>Test results</h1><div className="score">{attempt.score} / {attempt.total}</div><p>{attempt.answered} answered · {attempt.status==='EXPIRED'?'Time expired':'Submitted'}</p><button className="secondary" onClick={()=>navigate('/results')}>My results</button><button className="secondary" onClick={()=>{setAttempt(null);setIndex(0)}}>Start another attempt</button><h2>Review answers</h2>{attempt.items.map((q,i)=><article key={q.questionId} className={'review '+(q.isCorrect?'right':'wrong')}><strong>{i+1}. {q.isCorrect?'Correct':'Incorrect'}</strong><p>{q.text}</p><p>Your answer: {q.selectedIndex===null?'Not answered':q.options[q.selectedIndex]}</p><p>Correct answer: {q.correctIndex===undefined?'Unavailable':q.options[q.correctIndex]}</p><p className="muted">{q.explanation}</p></article>)}</div>;
 const q=attempt.items[index];const selected=attempt.items.filter(x=>x.selectedIndex!==null).length;
 return <div className="card exam"><div className="examtop"><div><h1>Mathematical Reasoning</h1><span>Question {index+1} of {attempt.total} · {selected} answered</span></div><div className={'timer '+(remaining<120?'urgent':'')}>{format(remaining)}</div></div><div className="questionNav">{attempt.items.map((item,i)=><button key={item.questionId} className={`${i===index?'current':''} ${item.selectedIndex!==null?'answered':''} ${flags.includes(item.questionId)?'flagged':''}`} onClick={()=>setIndex(i)}>{i+1}</button>)}</div><div className="question"><p className="prompt">{q.text}</p>{q.options.map((option,i)=><label className={'choice '+(q.selectedIndex===i?'chosen':'')} key={i}><input type="radio" name={`q-${q.questionId}`} checked={q.selectedIndex===i} disabled={saving||busy||remaining===0} onChange={()=>void answer(q,i)}/><span><strong>{String.fromCharCode(65+i)}.</strong> {option}</span></label>)}</div><p className="muted">{saving?'Saving answer to server…':'Your selected answer is saved on the server.'}</p><div className="examactions"><button className="secondary" disabled={index===0} onClick={()=>setIndex(i=>i-1)}>Previous</button><button className="secondary" onClick={()=>setFlags(old=>old.includes(q.questionId)?old.filter(x=>x!==q.questionId):[...old,q.questionId])}>{flags.includes(q.questionId)?'Unflag':'Flag'} question</button><button className="secondary" disabled={index===attempt.items.length-1} onClick={()=>setIndex(i=>i+1)}>Next</button><button className="primary" disabled={busy||saving} onClick={()=>{if(window.confirm(`Submit now? ${attempt.total-selected} unanswered.`))void submit()}}>{busy?'Submitting…':'Submit test'}</button></div>{error&&<p className="error" role="alert">{error}</p>}</div>
}
function Results(){const [items,setItems]=useState<Result[]>([]),[error,setError]=useState('');const navigate=useNavigate();useEffect(()=>{request<{results:Result[]}>('/me/results').then(d=>setItems(d.results)).catch(e=>setError(String(e)))},[]);return <section className="card"><h1>My exam history</h1><p className="muted">Personal results are fetched from PostgreSQL through the authenticated API.</p>{error&&<p className="error">{error}</p>}{!items.length&&!error&&<p>No completed exams yet.</p>}<div className="history">{items.map(a=><button className="historyrow" key={a.id} onClick={()=>navigate(`/review/${a.id}`)}><strong>Maths · {a.mode}</strong><span>{a.score}/{a.total} · {new Date(a.submittedAt).toLocaleDateString('en-AU')}</span></button>)}</div></section>}
function Review(){const {id}=useParams();const [a,setA]=useState<Attempt|null>(null);const[error,setError]=useState('');useEffect(()=>{if(id)request<Attempt>(`/attempts/${id}`).then(setA).catch(e=>setError(String(e)))},[id]);return <div className="card">{error&&<p className="error">{error}</p>}{a?<><h1>Maths · {a.mode} review</h1><div className="score">{a.score} / {a.total}</div>{a.items.map((q,i)=><article className={'review '+(q.isCorrect?'right':'wrong')} key={q.questionId}><strong>{i+1}. {q.isCorrect?'Correct':'Incorrect'}</strong><p>{q.text}</p><p>Your answer: {q.selectedIndex===null?'Not answered':q.options[q.selectedIndex]}</p><p>Correct answer: {q.correctIndex===undefined?'—':q.options[q.correctIndex]}</p><p className="muted">{q.explanation}</p></article>)}</>:!error?<p>Loading…</p>:null}</div>}
export default function App(){const[logged,setLogged]=useState(false),[loading,setLoading]=useState(true),[name,setName]=useState(''),[userId,setUserId]=useState('');useEffect(()=>{(async()=>{try{if(!isDev){await getCurrentUser();const d=await request<{user:{id:string;displayName:string}}>('/me');setName(d.user.displayName);setUserId(d.user.id);setLogged(true)}}catch{}finally{setLoading(false)}})()},[]);async function onLogin(){const d=await request<{user:{id:string;displayName:string}}>('/me');setName(d.user.displayName);setUserId(d.user.id);setLogged(true)}async function logout(){if(!isDev)await signOut();setLogged(false);setUserId('');setName('')}if(loading)return <main className="container"><p>Loading…</p></main>;if(!logged)return <main className="container"><h1>EduPath</h1><SignIn onLogin={onLogin}/></main>;return <Shell name={name} logout={()=>void logout()}><Routes><Route path="/" element={<Dashboard/>}/><Route path="/math/:mode" element={<Test key={userId} userId={userId}/>}/><Route path="/results" element={<Results/>}/><Route path="/review/:id" element={<Review/>}/><Route path="*" element={<Dashboard/>}/></Routes></Shell>}
