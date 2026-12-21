import { useEffect,useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft,BookOpen,CheckCircle2,GraduationCap,LockKeyhole,ClipboardCheck,Check } from 'lucide-react'
import { supabase } from './lib/supabase'

type Program={id:string;title:string;summary:string;description:string;category:string|null;level:string}
type Enrollment={id:string;program_id:string;status:string;progress_percent:number}
type Lesson={id:string;program_id:string;title:string;content:string;video_url:string|null;sort_order:number;is_preview:boolean}
type AssessmentSummary={id:string;program_id:string;title:string;instructions:string;pass_mark:number;max_attempts:number}
type Question={id:string;prompt:string;options:string[]}
type ActiveAssessment={id:string;title:string;instructions:string;passMark:number;attemptsRemaining:number;questions:Question[]}
type Result={score:number;passed:boolean;correct:number;total:number}
export default function LearningPage(){
 const [programs,setPrograms]=useState<Program[]>([])
 const [enrollments,setEnrollments]=useState<Enrollment[]>([])
 const [lessons,setLessons]=useState<Lesson[]>([])
 const [completed,setCompleted]=useState<string[]>([])
 const [assessments,setAssessments]=useState<AssessmentSummary[]>([])
 const [approved,setApproved]=useState(false)
 const [busy,setBusy]=useState('')
 const [error,setError]=useState('')
 const [notice,setNotice]=useState('')
 const [activeAssessment,setActiveAssessment]=useState<ActiveAssessment|null>(null)
 const [answers,setAnswers]=useState<Record<string,number>>({})
 const [result,setResult]=useState<Result|null>(null)
 useEffect(()=>{let active=true;async function load(){
  if(!supabase)return
  const {data:{session}}=await supabase.auth.getSession()
  if(!session){location.href='/login';return}
  const [profile,programRows,enrollmentRows,assessmentRows,completionRows]=await Promise.all([
   supabase.from('profiles').select('account_status,email_verified_at').eq('id',session.user.id).maybeSingle(),
   supabase.from('training_programs').select('id,title,summary,description,category,level').eq('status','published').order('published_at',{ascending:false}),
   supabase.from('training_enrollments').select('id,program_id,status,progress_percent').eq('student_id',session.user.id),
   supabase.from('training_assessments').select('id,program_id,title,instructions,pass_mark,max_attempts').eq('is_published',true),
   supabase.from('training_lesson_completions').select('lesson_id').eq('student_id',session.user.id)
  ])
  if(!active)return
  setApproved(profile.data?.account_status==='approved'&&Boolean(profile.data?.email_verified_at))
  setPrograms((programRows.data||[]) as Program[])
  setEnrollments((enrollmentRows.data||[]) as Enrollment[])
  setAssessments((assessmentRows.data||[]) as AssessmentSummary[])
  setCompleted((completionRows.data||[]).map(x=>x.lesson_id))
  const activeProgramIds=(enrollmentRows.data||[]).filter(e=>e.status==='active'||e.status==='completed').map(e=>e.program_id)
  if(activeProgramIds.length){
   const {data}=await supabase.from('training_lessons').select('id,program_id,title,content,video_url,sort_order,is_preview').in('program_id',activeProgramIds).order('sort_order')
   if(active)setLessons((data||[]) as Lesson[])
  }
 }load();return()=>{active=false}},[])
 async function enroll(programId:string){
  if(!supabase)return
  setBusy(programId);setError('');setNotice('')
  const {data:{user}}=await supabase.auth.getUser()
  if(!user){setError('Sign in again to enroll.');setBusy('');return}
  const {error:e}=await supabase.from('training_enrollments').insert({program_id:programId,student_id:user.id})
  if(e)setError(e.message);else{
   const [{data:enrolled},{data:lessonRows}]=await Promise.all([
    supabase.from('training_enrollments').select('id,program_id,status,progress_percent').eq('student_id',user.id),
    supabase.from('training_lessons').select('id,program_id,title,content,video_url,sort_order,is_preview').eq('program_id',programId).order('sort_order')
   ])
   setEnrollments((enrolled||[]) as Enrollment[])
   setLessons(prev=>[...prev,...((lessonRows||[]) as Lesson[])])
   setNotice('You are enrolled. Your lessons are now available.')
  }
  setBusy('')
 }
 async function markComplete(lessonId:string){
  if(!supabase)return
  setBusy(lessonId);setError('')
  const {data:{user}}=await supabase.auth.getUser()
  if(!user){setError('Sign in again to continue.');setBusy('');return}
  const {error:e}=await supabase.from('training_lesson_completions').insert({lesson_id:lessonId,student_id:user.id})
  if(e&&e.code!=='23505')setError(e.message)
  else{
   setCompleted(prev=>prev.includes(lessonId)?prev:[...prev,lessonId])
   const {data}=await supabase.from('training_enrollments').select('id,program_id,status,progress_percent').eq('student_id',user.id)
   setEnrollments((data||[]) as Enrollment[])
   setNotice('Lesson marked complete. Your programme progress has been updated.')
  }
  setBusy('')
 }
 async function openAssessment(id:string){
  if(!supabase)return
  setBusy(id);setError('');setNotice('');setResult(null);setAnswers({})
  try{
   const {data:{session}}=await supabase.auth.getSession()
   if(!session)throw new Error('Sign in again to continue.')
   const response=await fetch('/api/training/assessment?id='+encodeURIComponent(id),{headers:{Authorization:`Bearer ${session.access_token}`}})
   const data=await response.json()
   if(!response.ok)throw new Error(data.error||'Could not open assessment.')
   setActiveAssessment(data.assessment as ActiveAssessment)
  }catch(e){setError(e instanceof Error?e.message:'Could not open assessment.')}
  setBusy('')
 }
 async function submitAssessment(){
  if(!activeAssessment||!supabase)return
  setBusy(activeAssessment.id);setError('')
  try{
   if(Object.keys(answers).length!==activeAssessment.questions.length)throw new Error('Answer every question before submitting.')
   const {data:{session}}=await supabase.auth.getSession()
   if(!session)throw new Error('Sign in again to continue.')
   const response=await fetch('/api/training/assessment',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${session.access_token}`},body:JSON.stringify({assessmentId:activeAssessment.id,answers})})
   const data=await response.json()
   if(!response.ok)throw new Error(data.error||'Could not submit assessment.')
   setResult(data.result as Result)
   setActiveAssessment(null)
   setNotice('Your assessment has been graded securely.')
  }catch(e){setError(e instanceof Error?e.message:'Could not submit assessment.')}
  setBusy('')
 }
 return <main className="learning-page"><header><Link to="/workspace"><ArrowLeft size={17}/> Back to workspace</Link><span>LEARN. QUALIFY. WORK.</span></header><div className="learning-hero"><div className="eyebrow">TASKBRIDGE LEARNING</div><h1>Learn skills.<br/><em>Prove your ability.</em></h1><p>Follow practical training programmes created to prepare you for real opportunities.</p></div>
 {error&&<div className="form-error">{error}</div>}{notice&&<div className="credits-notice"><CheckCircle2/>{notice}</div>}
 {result&&<section className="assessment-result"><b>{result.passed?'Assessment passed':'Assessment submitted'}</b><strong>{result.score}%</strong><p>You answered {result.correct} of {result.total} questions correctly.</p></section>}
 {!approved&&<div className="credits-alert"><LockKeyhole/><div><b>Account approval required</b><p>Verify your email and wait for account approval before enrolling in training.</p></div></div>}
 {activeAssessment&&<section className="assessment-panel"><div className="assessment-panel-head"><div><div className="eyebrow">KNOWLEDGE CHECK</div><h2>{activeAssessment.title}</h2><p>{activeAssessment.instructions}</p></div><button onClick={()=>setActiveAssessment(null)}>Close</button></div>{activeAssessment.questions.map((q,i)=><fieldset className="assessment-question" key={q.id}><legend>{i+1}. {q.prompt}</legend>{q.options.map((option,index)=><label key={index}><input type="radio" name={q.id} checked={answers[q.id]===index} onChange={()=>setAnswers(prev=>({...prev,[q.id]:index}))}/>{option}</label>)}</fieldset>)}<button className="learning-enroll" disabled={busy===activeAssessment.id} onClick={submitAssessment}>{busy===activeAssessment.id?'Submitting…':'Submit assessment'}</button></section>}
 <section className="learning-list"><div className="eyebrow">AVAILABLE PROGRAMMES</div><h2>Explore your learning path</h2>{programs.length?programs.map(p=>{const enrollment=enrollments.find(e=>e.program_id===p.id);const enrolled=Boolean(enrollment&&['active','completed'].includes(enrollment.status));const progress=Number(enrollment?.progress_percent||0);const programLessons=lessons.filter(l=>l.program_id===p.id);const programAssessments=assessments.filter(a=>a.program_id===p.id);return <article className="learning-card" key={p.id}><div className="learning-card-head"><span className="learning-icon"><GraduationCap/></span><span className="status-chip active">{p.level||'Beginner'}</span></div><h3>{p.title}</h3><p>{p.summary||p.description}</p><div className="learning-card-meta"><span>{p.category||'Professional skills'}</span><span>{programLessons.length} lessons</span></div>{enrolled?<div className="learning-progress"><span>Progress {progress}%</span><div><i style={{width:`${progress}%`}}/></div></div>:<button className="learning-enroll" disabled={!approved||busy===p.id} onClick={()=>enroll(p.id)}>{busy===p.id?'Enrolling…':'Enroll in programme'}</button>}{enrolled&&programLessons.map(l=><details className="lesson-item" key={l.id}><summary><BookOpen size={15}/>{l.title}{completed.includes(l.id)?<span>Completed</span>:l.is_preview&&<span>Preview</span>}</summary><div className="lesson-content">{l.video_url&&<a href={l.video_url} target="_blank" rel="noreferrer">Watch lesson video ↗</a>}<p>{l.content||'Lesson content will be added soon.'}</p>{!completed.includes(l.id)&&<button className="lesson-complete" disabled={busy===l.id} onClick={()=>markComplete(l.id)}><Check size={14}/>{busy===l.id?'Saving…':'Mark lesson complete'}</button>}</div></details>)}{enrolled&&programAssessments.map(a=><div className="assessment-row" key={a.id}><div><b><ClipboardCheck size={16}/> {a.title}</b><small>Pass mark {a.pass_mark}% · {a.max_attempts} attempts</small></div><button onClick={()=>openAssessment(a.id)} disabled={busy===a.id}>Take assessment</button></div>)}</article>}):<div className="empty-state"><BookOpen/><b>No training programmes published yet</b><p>New programmes will appear here when the training team publishes them.</p></div>}</section></main>
}
