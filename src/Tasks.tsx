import { useEffect,useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft,ClipboardList,UploadCloud,Wallet,CheckCircle2 } from 'lucide-react'
import { supabase } from './lib/supabase'

type Assignment={id:string;status:string;assigned_at:string;due_at:string|null;task:{id:string;title:string;description:string;instructions:string;reward_kobo:number;deadline:string|null}|null}
type Submission={id:string;assignment_id:string;submission_text:string;status:string;submitted_at:string}
type Earning={id:string;amount_kobo:number;status:string;description:string;created_at:string}
export default function TasksPage(){
 const [assignments,setAssignments]=useState<Assignment[]>([])
 const [submissions,setSubmissions]=useState<Submission[]>([])
 const [earnings,setEarnings]=useState<Earning[]>([])
 const [drafts,setDrafts]=useState<Record<string,string>>({})
 const [busy,setBusy]=useState('')
 const [error,setError]=useState('')
 const [notice,setNotice]=useState('')
 useEffect(()=>{let active=true;async function load(){
  if(!supabase)return
  const {data:{session}}=await supabase.auth.getSession()
  if(!session){location.href='/login';return}
  const [a,s,e]=await Promise.all([
   supabase.from('task_assignments').select('id,status,assigned_at,due_at,task:work_tasks(id,title,description,instructions,reward_kobo,deadline)').eq('student_id',session.user.id).order('assigned_at',{ascending:false}),
   supabase.from('task_submissions').select('id,assignment_id,submission_text,status,submitted_at').eq('student_id',session.user.id).order('submitted_at',{ascending:false}),
   supabase.from('earnings_ledger').select('id,amount_kobo,status,description,created_at').eq('student_id',session.user.id).order('created_at',{ascending:false}).limit(20)
  ])
  if(!active)return
  if(a.error)setError(a.error.message)
  setAssignments((a.data||[]) as unknown as Assignment[])
  setSubmissions((s.data||[]) as Submission[])
  setEarnings((e.data||[]) as Earning[])
 }load();return()=>{active=false}},[])
 async function submit(assignmentId:string){
  if(!supabase)return
  const text=(drafts[assignmentId]||'').trim()
  if(!text){setError('Write your submission before sending it.');return}
  setBusy(assignmentId);setError('');setNotice('')
  const {data:{user}}=await supabase.auth.getUser()
  if(!user){setError('Sign in again to submit.');setBusy('');return}
  const {error:e}=await supabase.from('task_submissions').insert({assignment_id:assignmentId,student_id:user.id,submission_text:text})
  if(e)setError(e.message);else{
   setNotice('Your task submission has been sent for review.')
   setDrafts(prev=>({...prev,[assignmentId]:''}))
   const {data}=await supabase.from('task_submissions').select('id,assignment_id,submission_text,status,submitted_at').eq('student_id',user.id).order('submitted_at',{ascending:false})
   setSubmissions((data||[]) as Submission[])
  }
  setBusy('')
 }
 const available=earnings.filter(e=>e.status==='available').reduce((sum,e)=>sum+Number(e.amount_kobo),0)
 return <main className="tasks-page"><header><Link to="/workspace"><ArrowLeft size={17}/> Back to workspace</Link><span>MANAGED WORK</span></header><section className="tasks-hero"><div className="eyebrow">TASKBRIDGE WORKSPACE</div><h1>Do the work.<br/><em>Earn with proof.</em></h1><p>Complete assigned tasks, submit your work for review, and track approved earnings.</p><div className="tasks-earnings"><Wallet/><small>AVAILABLE EARNINGS</small><strong>₦{(available/100).toLocaleString('en-NG')}</strong></div></section>
 {error&&<div className="form-error">{error}</div>}{notice&&<div className="credits-notice"><CheckCircle2/>{notice}</div>}
 <section className="tasks-list"><div className="eyebrow">YOUR ASSIGNMENTS</div><h2>Assigned tasks</h2>{assignments.length?assignments.map(a=>{const submitted=submissions.some(s=>s.assignment_id===a.id&&['submitted','approved'].includes(s.status));const latest=submissions.find(s=>s.assignment_id===a.id);return <article className="task-card" key={a.id}><div className="task-card-top"><span className="status-chip">{a.status.replaceAll('_',' ')}</span><b>₦{((a.task?.reward_kobo||0)/100).toLocaleString('en-NG')} reward</b></div><h3>{a.task?.title||'Assigned task'}</h3><p>{a.task?.description||a.task?.instructions||'Task instructions will be provided by the task manager.'}</p>{a.due_at&&<small>Due: {new Date(a.due_at).toLocaleString()}</small>}{latest&&<div className="task-review-state">Latest submission: <b>{latest.status.replaceAll('_',' ')}</b></div>}{!submitted&&<div className="task-submit"><textarea value={drafts[a.id]||''} onChange={e=>setDrafts(prev=>({...prev,[a.id]:e.target.value}))} placeholder="Describe your completed work and include links or references…"/><button disabled={busy===a.id} onClick={()=>submit(a.id)}><UploadCloud size={16}/>{busy===a.id?'Submitting…':'Submit task'}</button></div>}</article>}):<div className="empty-state"><ClipboardList/><b>No tasks assigned yet</b><p>When a Task Manager assigns work to you, it will appear here.</p></div>}</section>
 <section className="tasks-list"><div className="eyebrow">EARNINGS HISTORY</div><h2>Your approved earnings</h2>{earnings.length?earnings.map(e=><div className="credit-transaction" key={e.id}><div><b>{e.description}</b><small>{new Date(e.created_at).toLocaleString()}</small></div><strong>₦{(e.amount_kobo/100).toLocaleString('en-NG')}</strong><span>{e.status}</span></div>):<p className="empty-state">Approved task earnings will appear here.</p>}</section>
 </main>
}
