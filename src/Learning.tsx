import { useEffect,useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft,BookOpen,CheckCircle2,GraduationCap,LockKeyhole } from 'lucide-react'
import { supabase } from './lib/supabase'

type Program={id:string;title:string;summary:string;description:string;category:string|null;level:string}
type Enrollment={id:string;program_id:string;status:string;progress_percent:number}
type Lesson={id:string;program_id:string;title:string;content:string;video_url:string|null;sort_order:number;is_preview:boolean}
export default function LearningPage(){
 const [programs,setPrograms]=useState<Program[]>([])
 const [enrollments,setEnrollments]=useState<Enrollment[]>([])
 const [lessons,setLessons]=useState<Lesson[]>([])
 const [approved,setApproved]=useState(false)
 const [busy,setBusy]=useState('')
 const [error,setError]=useState('')
 const [notice,setNotice]=useState('')
 useEffect(()=>{let active=true;async function load(){
  if(!supabase)return
  const {data:{session}}=await supabase.auth.getSession()
  if(!session){location.href='/login';return}
  const [profile,programRows,enrollmentRows]=await Promise.all([
   supabase.from('profiles').select('account_status,email_verified_at').eq('id',session.user.id).maybeSingle(),
   supabase.from('training_programs').select('id,title,summary,description,category,level').eq('status','published').order('published_at',{ascending:false}),
   supabase.from('training_enrollments').select('id,program_id,status,progress_percent').eq('student_id',session.user.id)
  ])
  if(!active)return
  setApproved(profile.data?.account_status==='approved'&&Boolean(profile.data?.email_verified_at))
  setPrograms((programRows.data||[]) as Program[])
  const enrolled=(enrollmentRows.data||[]) as Enrollment[]
  setEnrollments(enrolled)
  if(enrolled.length){
   const {data}=await supabase.from('training_lessons').select('id,program_id,title,content,video_url,sort_order,is_preview').in('program_id',enrolled.filter(e=>e.status==='active').map(e=>e.program_id)).order('sort_order')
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
   const {data}=await supabase.from('training_enrollments').select('id,program_id,status,progress_percent').eq('student_id',user.id)
   setEnrollments((data||[]) as Enrollment[])
   const {data:lessonRows}=await supabase.from('training_lessons').select('id,program_id,title,content,video_url,sort_order,is_preview').eq('program_id',programId).order('sort_order')
   setLessons(prev=>[...prev,...((lessonRows||[]) as Lesson[])])
   setNotice('You are enrolled. Your lessons are now available.')
  }
  setBusy('')
 }
 return <main className="learning-page"><header><Link to="/workspace"><ArrowLeft size={17}/> Back to workspace</Link><span>LEARN. QUALIFY. WORK.</span></header><div className="learning-hero"><div className="eyebrow">TASKBRIDGE LEARNING</div><h1>Learn skills.<br/><em>Prove your ability.</em></h1><p>Follow practical training programmes created to prepare you for real opportunities.</p></div>
 {error&&<div className="form-error">{error}</div>}{notice&&<div className="credits-notice"><CheckCircle2/>{notice}</div>}
 {!approved&&<div className="credits-alert"><LockKeyhole/><div><b>Account approval required</b><p>Verify your email and wait for account approval before enrolling in training.</p></div></div>}
 <section className="learning-list"><div className="eyebrow">AVAILABLE PROGRAMMES</div><h2>Explore your learning path</h2>{programs.length?programs.map(p=>{const enrolled=enrollments.some(e=>e.program_id===p.id&&e.status==='active');const progress=enrollments.find(e=>e.program_id===p.id)?.progress_percent||0;const programLessons=lessons.filter(l=>l.program_id===p.id);return <article className="learning-card" key={p.id}><div className="learning-card-head"><span className="learning-icon"><GraduationCap/></span><span className="status-chip active">{p.level||'Beginner'}</span></div><h3>{p.title}</h3><p>{p.summary||p.description}</p><div className="learning-card-meta"><span>{p.category||'Professional skills'}</span><span>{programLessons.length} lessons unlocked</span></div>{enrolled?<div className="learning-progress"><span>Progress {progress}%</span><div><i style={{width:`${progress}%`}}/></div></div>:<button className="learning-enroll" disabled={!approved||busy===p.id} onClick={()=>enroll(p.id)}>{busy===p.id?'Enrolling…':'Enroll in programme'}</button>}{enrolled&&programLessons.map(l=><details className="lesson-item" key={l.id}><summary><BookOpen size={15}/>{l.title}{l.is_preview&&<span>Preview</span>}</summary><div className="lesson-content">{l.video_url&&<a href={l.video_url} target="_blank" rel="noreferrer">Watch lesson video ↗</a>}<p>{l.content||'Lesson content will be added soon.'}</p></div></details>)}</article>}):<div className="empty-state"><BookOpen/><b>No training programmes published yet</b><p>New programmes will appear here when the training team publishes them.</p></div>}</section></main>
}
