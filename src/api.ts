import {fetchAuthSession} from 'aws-amplify/auth';
const base=import.meta.env.VITE_API_BASE||'/api';
export const isDev=import.meta.env.VITE_DEV_AUTH==='true';
export type RegistrationRole='STUDENT'|'TEACHER'|'PARENT';
export type Account={id:string;displayName:string;role:RegistrationRole|'ADMIN'|null};
export type Subject='math'|'thinking'|'reading';
export const subjectLabels:Record<Subject,string>={math:'Maths',thinking:'Thinking Skills',reading:'Reading'};
export type ReadingGroup={id:string;title:string;passages:{label:string;text:string}[]};
export type Question={contentVersion?:number;id:string;questionId:string;ordinal:number;text:string;options:string[];selectedIndex:number|null;skill:string;marks?:number;reviewState?:string;legacyReviewStatus?:string|null;correctIndex?:number;explanation?:string;isCorrect?:boolean|null;readingGroup?:ReadingGroup;inputType?:string|null};
export type Attempt={id:string;subject:Subject;mode:'FULL'|'DAILY'|'REVISION'|'CUSTOM';status:'IN_PROGRESS'|'SUBMITTED'|'EXPIRED';startedAt:string;deadlineAt:string;submittedAt:string|null;score:number|null;answered:number|null;total:number;items:Question[]};
export type Result={id:string;subject:Subject;mode:string;status:string;score:number;answered:number;total:number;startedAt:string;submittedAt:string};
let devUser='demo-student';export function setDevUser(value:string){devUser=value}
export function getDevUser(){return devUser}
export async function request<T>(path:string,method='GET',body?:unknown):Promise<T>{
 const headers:Record<string,string>={'Content-Type':'application/json'};
 if(isDev)headers['x-dev-user-id']=devUser;
 else {const token=(await fetchAuthSession()).tokens?.accessToken?.toString();if(!token)throw Error('Please sign in');headers.Authorization=`Bearer ${token}`}
 if(body instanceof File)headers['Content-Type'] = body.type==='image/png'?'image/png':'application/pdf';
 const r=await fetch(`${base}${path}`,{method,headers,body:body===undefined?undefined:body instanceof File?body:JSON.stringify(body)});
 if(!r.ok){const data=await r.json().catch(()=>({error:`HTTP ${r.status}`}));throw Object.assign(Error(data.error||`HTTP ${r.status}`),{status:r.status})}
 if(r.headers.get('content-type')?.startsWith('image/png'))return r.blob() as Promise<T>;
 return r.json() as Promise<T>;
}
