import { useEffect,useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft,Check,Plus,ShieldCheck,Users,BriefcaseBusiness,Ticket,BookOpen,Wallet,ClipboardList,LogOut,Settings,LifeBuoy } from 'lucide-react'
import { supabase } from './lib/supabase'

type Role='owner'|'admin'|'job_poster'|'recruiter'|'trainer'|'finance_manager'|'task_manager'
type Profile={id:string;full_name:string;email:string;university_name:string|null;department:string|null;account_status:string;created_at:string;cv_path:string|null;portfolio_url:string|null}
type Opportunity={id:string;title:string;status:string;category:string|null;created_at:string}
type Coupon={id:string;code:string;discount_percent:number;status:string;expires_at:string|null}
type Package={id:string;name:string;credits:number;price_kobo:number;is_active:boolean}
type Verification={id:string;student_id:string;amount_kobo:number;status:string;created_at:string;reviewer_note:string|null;evidence_urls:string[]}
type TaskRow={id:string;title:string;status:string;reward_kobo:number}
type AssignmentRow={id:string;task_id:string;student_id:string;status:string;assigned_at:string;due_at:string|null}
type SubmissionRow={id:string;assignment_id:string;student_id:string;submission_text:string;status:string;submitted_at:string;reviewer_feedback:string|null}
type WithdrawalRow={id:string;student_id:string;amount_kobo:number;bank_name:string;account_number:string;account_name:string;status:string;provider:string;created_at:string;reviewer_note:string|null}
type AssessmentRow={id:string;program_id:string;title:string;is_published:boolean;pass_mark:number}
type ApplicationRow={id:string;opportunity_id:string;student_id:string;status:string;created_at:string;cover_note:string|null}
type SupportRow={id:string;user_id:string;subject:string;category:string;priority:string;status:string;message:string;staff_reply:string|null;created_at:string;updated_at:string}
type AuditRow={id:string;actor_id:string|null;action:string;entity_type:string;entity_id:string|null;metadata:Record<string,unknown>;created_at:string}
type SettingRow={key:string;value:any;updated_at:string}
type DeletionRow={id:string;user_id:string;reason:string;status:string;requested_at:string;staff_note:string|null}
const money=(kobo:number)=>'₦'+(kobo/100).toLocaleString('en-NG')

export default function AdminWorkspace(){
 const [roles,setRoles]=useState<Role[]>([])
 const [allowed,setAllowed]=useState(false)
 const [loading,setLoading]=useState(true)
 const [tab,setTab]=useState('overview')
 const [profiles,setProfiles]=useState<Profile[]>([])
 const [studentProfiles,setStudentProfiles]=useState<Profile[]>([])
 const [opportunities,setOpportunities]=useState<Opportunity[]>([])
 const [coupons,setCoupons]=useState<Coupon[]>([])
 const [packages,setPackages]=useState<Package[]>([])
 const [error,setError]=useState('')
 const [message,setMessage]=useState('')
 const [title,setTitle]=useState('')
 const [description,setDescription]=useState('')
 const [pricingMode,setPricingMode]=useState<'free'|'credits'>('free')
 const [creditCost,setCreditCost]=useState('1')
 const [couponCode,setCouponCode]=useState('')
 const [discount,setDiscount]=useState('10')
 const [couponStarts,setCouponStarts]=useState('')
 const [couponExpires,setCouponExpires]=useState('')
 const [couponMax,setCouponMax]=useState('')
 const [couponPerStudent,setCouponPerStudent]=useState('1')
 const [couponMinimum,setCouponMinimum]=useState('0')
 const [couponPackages,setCouponPackages]=useState<string[]>([])
 const [staffRows,setStaffRows]=useState<{id:string;user_id:string;role:string}[]>([])
 const [verifications,setVerifications]=useState<Verification[]>([])
 const [trainingPrograms,setTrainingPrograms]=useState<{id:string;title:string;status:string}[]>([])
 const [lessonProgramId,setLessonProgramId]=useState('')
 const [lessonTitle,setLessonTitle]=useState('')
 const [lessonContent,setLessonContent]=useState('')
 const [lessonVideoUrl,setLessonVideoUrl]=useState('')
 const [staffUserId,setStaffUserId]=useState('')
 const [staffRole,setStaffRole]=useState('admin')
 const [packageName,setPackageName]=useState('')
 const [credits,setCredits]=useState('10')
 const [price,setPrice]=useState('10000')
 const [taskReward,setTaskReward]=useState('5000')
 const [taskTitle,setTaskTitle]=useState('')
 const [taskDescription,setTaskDescription]=useState('')
 const [taskInstructions,setTaskInstructions]=useState('')
 const [taskDeadline,setTaskDeadline]=useState('')
 const [taskSlots,setTaskSlots]=useState('1')
 const [taskRows,setTaskRows]=useState<TaskRow[]>([])
 const [assignmentRows,setAssignmentRows]=useState<AssignmentRow[]>([])
 const [submissionRows,setSubmissionRows]=useState<SubmissionRow[]>([])
 const [assignmentTaskId,setAssignmentTaskId]=useState('')
 const [assignmentStudentId,setAssignmentStudentId]=useState('')
 const [assignmentDueAt,setAssignmentDueAt]=useState('')
 const [programTitle,setProgramTitle]=useState('')
 const [assessmentTitle,setAssessmentTitle]=useState('')
 const [assessmentInstructions,setAssessmentInstructions]=useState('')
 const [assessmentQuestions,setAssessmentQuestions]=useState('[\
  {"id":"q1","prompt":"What is the purpose of quality assurance?","options":["To check work meets requirements","To increase file size","To remove all feedback"],"correctIndex":0}\
]')
 const [assessmentPassMark,setAssessmentPassMark]=useState('70')
 const [assessmentMaxAttempts,setAssessmentMaxAttempts]=useState('3')
 const [assessmentProgramId,setAssessmentProgramId]=useState('')
 const [assessmentRows,setAssessmentRows]=useState<AssessmentRow[]>([])
 const [withdrawalRows,setWithdrawalRows]=useState<WithdrawalRow[]>([])
 const [applicationRows,setApplicationRows]=useState<ApplicationRow[]>([])
 const [supportRows,setSupportRows]=useState<SupportRow[]>([])
 const [auditRows,setAuditRows]=useState<AuditRow[]>([])
 const [settingRows,setSettingRows]=useState<SettingRow[]>([])
 const [deletionRows,setDeletionRows]=useState<DeletionRow[]>([])
 const [studentSearch,setStudentSearch]=useState('')
 const [ticketReplies,setTicketReplies]=useState<Record<string,string>>({})
 const can=(...r:Role[])=>roles.some(role=>r.includes(role))
 async function refresh(){
  if(!supabase)return
  const [p,o,c,k,staff,v,programs,tasks,assignments,submissions,assessments,withdrawals,applications,support,audit,settings,deletions]=await Promise.all([
   can('owner','admin','recruiter','trainer','finance_manager','task_manager')?supabase.from('profiles').select('id,full_name,email,university_name,department,account_status,created_at,cv_path,portfolio_url').order('created_at',{ascending:false}).limit(200):Promise.resolve({data:[],error:null}),
   supabase.from('opportunities').select('id,title,status,category,created_at').order('created_at',{ascending:false}).limit(100),
   can('owner','admin','finance_manager')?supabase.from('coupons').select('id,code,discount_percent,status,expires_at').order('created_at',{ascending:false}).limit(100):Promise.resolve({data:[],error:null}),
   supabase.from('credit_packages').select('id,name,credits,price_kobo,is_active').order('sort_order'),
   supabase.from('user_roles').select('id,user_id,role').order('created_at',{ascending:false}),
   can('owner','admin','finance_manager')?supabase.from('student_verifications').select('id,student_id,amount_kobo,status,created_at,reviewer_note,evidence_urls').order('created_at',{ascending:false}).limit(100):Promise.resolve({data:[],error:null}),
   can('owner','admin','trainer')?supabase.from('training_programs').select('id,title,status').order('created_at',{ascending:false}):Promise.resolve({data:[],error:null}),
   can('owner','admin','task_manager')?supabase.from('work_tasks').select('id,title,status,reward_kobo').order('created_at',{ascending:false}):Promise.resolve({data:[],error:null}),
   can('owner','admin','task_manager')?supabase.from('task_assignments').select('id,task_id,student_id,status,assigned_at,due_at').order('assigned_at',{ascending:false}).limit(100):Promise.resolve({data:[],error:null}),
   can('owner','admin','task_manager')?supabase.from('task_submissions').select('id,assignment_id,student_id,submission_text,status,submitted_at,reviewer_feedback').order('submitted_at',{ascending:false}).limit(100):Promise.resolve({data:[],error:null}),
   can('owner','admin','trainer')?supabase.from('training_assessments').select('id,program_id,title,is_published,pass_mark').order('created_at',{ascending:false}):Promise.resolve({data:[],error:null}),
   can('owner','admin','finance_manager')?supabase.from('withdrawal_requests').select('id,student_id,amount_kobo,bank_name,account_number,account_name,status,provider,created_at,reviewer_note').order('created_at',{ascending:false}).limit(100):Promise.resolve({data:[],error:null}),
   can('owner','admin','recruiter')?supabase.from('applications').select('id,opportunity_id,student_id,status,created_at,cover_note').order('created_at',{ascending:false}).limit(100):Promise.resolve({data:[],error:null}),
   supabase.from('support_tickets').select('id,user_id,subject,category,priority,status,message,staff_reply,created_at,updated_at').order('created_at',{ascending:false}).limit(100),
   can('owner','admin','finance_manager')?supabase.from('audit_logs').select('id,actor_id,action,entity_type,entity_id,metadata,created_at').order('created_at',{ascending:false}).limit(100):Promise.resolve({data:[],error:null}),
   can('owner','admin')?supabase.from('platform_settings').select('key,value,updated_at').order('key'):Promise.resolve({data:[],error:null}),
   can('owner','admin')?supabase.from('account_deletion_requests').select('id,user_id,reason,status,requested_at,staff_note').order('requested_at',{ascending:false}).limit(100):Promise.resolve({data:[],error:null})
  ])
  const roleRows=(staff.data||[]) as {id:string;user_id:string;role:string}[];const staffUserIds=new Set(roleRows.filter(row=>row.role!=='student').map(row=>row.user_id));setProfiles((p.data||[]) as Profile[]);setStudentProfiles(((p.data||[]) as Profile[]).filter(profile=>!staffUserIds.has(profile.id)));setOpportunities((o.data||[]) as Opportunity[]);setCoupons((c.data||[]) as Coupon[]);setPackages((k.data||[]) as Package[]);setStaffRows(roleRows);setVerifications((v.data||[]) as Verification[]);setTrainingPrograms((programs.data||[]) as {id:string;title:string;status:string}[]);setTaskRows((tasks.data||[]) as TaskRow[]);setAssignmentRows((assignments.data||[]) as AssignmentRow[]);setSubmissionRows((submissions.data||[]) as SubmissionRow[]);setAssessmentRows((assessments.data||[]) as AssessmentRow[]);setWithdrawalRows((withdrawals.data||[]) as WithdrawalRow[]);setApplicationRows((applications.data||[]) as ApplicationRow[]);setSupportRows((support.data||[]) as SupportRow[]);setAuditRows((audit.data||[]) as AuditRow[]);setSettingRows((settings.data||[]) as SettingRow[]);setDeletionRows((deletions.data||[]) as DeletionRow[])
  const firstError=p.error||o.error||c.error||k.error||staff.error||v.error||programs.error||tasks.error||assignments.error||submissions.error||assessments.error||withdrawals.error||applications.error||support.error||audit.error||settings.error||deletions.error
  if(firstError)setError(firstError.message)
 }
 useEffect(()=>{let active=true;async function init(){
  if(!supabase){setLoading(false);return}
  const {data:{session}}=await supabase.auth.getSession()
  if(!session){location.href='/login';return}
  const {data}=await supabase.from('user_roles').select('role').eq('user_id',session.user.id)
  const assigned=(data||[]).map(r=>r.role as Role)
  if(!active)return
  setRoles(assigned);setAllowed(assigned.some(r=>['owner','admin','job_poster','recruiter','trainer','finance_manager','task_manager'].includes(r)))
  if(assigned.length)await refresh()
  setLoading(false)
 }init();return()=>{active=false}},[])
 async function viewStudentCv(path:string){
  if(!supabase)return
  const {data,error:e}=await supabase.storage.from('student-cvs').createSignedUrl(path,300)
  if(e)setError(e.message);else if(data?.signedUrl)window.open(data.signedUrl,'_blank','noopener,noreferrer')
 }
 async function updateSupportTicket(id:string,status:SupportRow['status']){
  if(!supabase)return
  const reply=(ticketReplies[id]||supportRows.find(t=>t.id===id)?.staff_reply||'').trim()
  const {data,error:e}=await supabase.from('support_tickets').update({status,staff_reply:reply||null,updated_at:new Date().toISOString(),resolved_at:status==='resolved'?new Date().toISOString():null}).eq('id',id).select('id').maybeSingle()
  if(e)setError(e.message);else if(!data)setError('The support ticket was not updated. Check your staff permissions.');else{setMessage('Support ticket updated and the student has been notified.');await refresh()}
 }
 async function updateDeletionRequest(id:string,status:'approved'|'rejected'|'processing'|'completed',note:string){
  if(!supabase||!can('owner','admin'))return
  const {data:{user}}=await supabase.auth.getUser()
  const {data,error:e}=await supabase.from('account_deletion_requests').update({status,staff_note:note.trim()||null,reviewer_id:user?.id,reviewed_at:new Date().toISOString()}).eq('id',id).select('id').maybeSingle()
  if(e)setError(e.message);else if(!data)setError('The account closure request was not updated.');else{setMessage('Account closure request updated and the user has been notified.');await refresh()}
 }
 async function saveSettings(entries:{key:string;value:unknown}[]){
  if(!supabase||!can('owner'))return
  const {data:{user}}=await supabase.auth.getUser()
  const rows=entries.map(entry=>({...entry,updated_by:user?.id,updated_at:new Date().toISOString()}))
  const {error:e}=await supabase.from('platform_settings').upsert(rows,{onConflict:'key'})
  if(e)setError(e.message);else{setMessage('Platform settings saved.');await refresh()}
 }
 async function approve(id:string,status:'approved'|'rejected'){
  if(!supabase)return
  setError('');setMessage('')
  const {data:updated,error:e}=await supabase.from('profiles').update({account_status:status}).eq('id',id).select('id,account_status').maybeSingle()
  if(e)setError(e.message);else if(!updated)setError('No student record was updated. Refresh the queue and check that your staff role is authorised.');else{setMessage(`Student account ${status}.`);await refresh()}
 }
 async function createOpportunity(publish:boolean){
  if(!supabase||!title.trim()||!description.trim())return
  const {data:{user}}=await supabase.auth.getUser()
  const {error:e}=await supabase.from('opportunities').insert({title,description,created_by:user?.id,category:'General',responsibilities:[],required_skills:[],country_eligibility:['NG'],positions:1,work_mode:'remote',recruitment_type:'managed_task',pricing_mode:pricingMode,credit_cost:pricingMode==='credits'?Math.max(0,Number(creditCost)):0,includes_training:false,training_config:{},compensation:{},submission_requirements:{},status:publish?'published':'draft',published_at:publish?new Date().toISOString():null})
  if(e)setError(e.message);else{setTitle('');setDescription('');setMessage('Opportunity saved.');await refresh()}
 }
 async function createCoupon(){
  if(!supabase||!couponCode.trim())return
  const value=Number(discount),perStudent=Math.max(1,Number(couponPerStudent)||1),minimum=Math.max(0,Number(couponMinimum)||0)
  if(!Number.isFinite(value)||value<0||value>100){setError('Discount must be between 0 and 100%.');return}
  if(couponStarts&&couponExpires&&new Date(couponExpires)<=new Date(couponStarts)){setError('Coupon expiry must be after its start date.');return}
  const {data:{user}}=await supabase.auth.getUser()
  const {error:e}=await supabase.from('coupons').insert({code:couponCode.trim().toUpperCase(),discount_percent:value,status:'active',starts_at:couponStarts?new Date(couponStarts).toISOString():null,expires_at:couponExpires?new Date(couponExpires).toISOString():null,max_redemptions:couponMax?Math.max(1,Number(couponMax)):null,per_student_limit:perStudent,minimum_purchase_kobo:Math.round(minimum*100),package_ids:couponPackages,created_by:user?.id})
  if(e)setError(e.message);else{setCouponCode('');setCouponStarts('');setCouponExpires('');setCouponMax('');setCouponPerStudent('1');setCouponMinimum('0');setCouponPackages([]);setMessage('Coupon created.');await refresh()}
 }
 async function reviewVerification(id:string,status:'approved'|'rejected'){
  if(!supabase)return
  const {data:{user}}=await supabase.auth.getUser()
  const {error:e}=await supabase.from('student_verifications').update({status,reviewer_id:user?.id,reviewed_at:new Date().toISOString(),reviewer_note:status==='approved'?'Identity verification approved.':'Please contact support for the next steps.'}).eq('id',id)
  if(e)setError(e.message);else{setMessage(`Verification request ${status}.`);await refresh()}
 }
 async function viewVerificationEvidence(v:Verification){
  if(!supabase||!v.evidence_urls?.[0]){setError('No identity document has been uploaded yet.');return}
  const {data,error:e}=await supabase.storage.from('verification-evidence').createSignedUrl(v.evidence_urls[0],300)
  if(e)setError(e.message);else if(data?.signedUrl)window.open(data.signedUrl,'_blank','noopener,noreferrer')
 }
 async function changeApplicationStatus(id:string,status:string){
  if(!supabase)return
  const {error:e}=await supabase.from('applications').update({status,updated_at:new Date().toISOString()}).eq('id',id)
  if(e)setError(e.message);else{setMessage('Application status updated.');await refresh()}
 }
 async function changeOpportunityStatus(id:string,status:'published'|'paused'|'closed'){
  if(!supabase)return
  const update:any={status}
  if(status==='published')update.published_at=new Date().toISOString()
  const {error:e}=await supabase.from('opportunities').update(update).eq('id',id)
  if(e)setError(e.message);else{setMessage('Opportunity status updated.');await refresh()}
 }
 async function removeStaffRole(id:string,role:string){
  if(!supabase||role==='owner'||role==='student')return
  const {error:e}=await supabase.from('user_roles').delete().eq('id',id)
  if(e)setError(e.message);else{setMessage('Staff role removed.');await refresh()}
 }
 async function assignStaffRole(){
  if(!supabase||!staffUserId)return
  const {error:e}=await supabase.from('user_roles').insert({user_id:staffUserId,role:staffRole})
  if(e)setError(e.message);else{setStaffUserId('');setMessage('Staff role assigned.');await refresh()}
 }
 async function createPackage(){
  if(!supabase||!packageName.trim())return
  const creditValue=Number(credits),priceValue=Number(price)
  if(creditValue<=0||priceValue<0){setError('Enter valid credits and price.');return}
  const {error:e}=await supabase.from('credit_packages').insert({name:packageName.trim(),credits:creditValue,price_kobo:Math.round(priceValue*100),is_active:true,sort_order:packages.length+1})
  if(e)setError(e.message);else{setPackageName('');setMessage('Credit package created.');await refresh()}
 }
 async function createTask(){
  if(!supabase||!taskTitle.trim())return
  const {data:{user}}=await supabase.auth.getUser()
  const {error:e}=await supabase.from('work_tasks').insert({title:taskTitle.trim(),description:taskDescription,instructions:taskInstructions,reward_kobo:Math.round(Number(taskReward)*100),slots:Math.max(1,Number(taskSlots)||1),deadline:taskDeadline?new Date(taskDeadline).toISOString():null,created_by:user?.id,status:'published'})
  if(e)setError(e.message);else{setTaskTitle('');setTaskDescription('');setTaskInstructions('');setTaskDeadline('');setTaskSlots('1');setMessage('Task published.');await refresh()}
 }
 async function assignTask(){
  if(!supabase||!assignmentTaskId||!assignmentStudentId)return
  const {data:{user}}=await supabase.auth.getUser()
  const {error:e}=await supabase.from('task_assignments').insert({task_id:assignmentTaskId,student_id:assignmentStudentId,assigned_by:user?.id,status:'assigned',due_at:assignmentDueAt?new Date(assignmentDueAt).toISOString():null})
  if(e)setError(e.message);else{setAssignmentStudentId('');setAssignmentDueAt('');setMessage('Task assigned to student.');await refresh()}
 }
 async function reviewTaskSubmission(submissionId:string,status:'approved'|'revision_requested'|'rejected'){
  if(!supabase)return
  const {data:{session}}=await supabase.auth.getSession()
  if(!session){setError('Sign in again to review.');return}
  const response=await fetch('/api/tasks/review',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${session.access_token}`},body:JSON.stringify({submissionId,status,note:status==='approved'?'Task approved.':status==='revision_requested'?'Please revise and resubmit your work.':'Submission rejected.'})})
  const payload=await response.json()
  if(!response.ok)setError(payload.error||'Could not review submission.')
  else{setMessage(status==='approved'?'Task approved and earnings credited.':`Submission marked ${status.replaceAll('_',' ')}.`);await refresh()}
 }
 async function createProgram(){
  if(!supabase||!programTitle.trim())return
  const {data:{user}}=await supabase.auth.getUser()
  const slug=programTitle.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')
  const {error:e}=await supabase.from('training_programs').insert({title:programTitle.trim(),slug,summary:'New learning programme',created_by:user?.id,status:'published',published_at:new Date().toISOString()})
  if(e)setError(e.message);else{setProgramTitle('');setMessage('Training programme published.');await refresh()}
 } async function createAssessment(){
  if(!supabase||!assessmentProgramId||!assessmentTitle.trim())return
  let questions:any[]
  try{questions=JSON.parse(assessmentQuestions)}catch{setError('Assessment questions must be valid JSON.');return}
  if(!Array.isArray(questions)||!questions.length||questions.some(q=>!q.prompt||!Array.isArray(q.options)||q.options.length<2||!Number.isInteger(q.correctIndex)||q.correctIndex<0||q.correctIndex>=q.options.length)){setError('Each question needs a prompt, at least two options, and a valid correctIndex.');return}
  const {error:e}=await supabase.from('training_assessments').insert({program_id:assessmentProgramId,title:assessmentTitle.trim(),instructions:assessmentInstructions,questions,pass_mark:Math.min(100,Math.max(0,Number(assessmentPassMark)||70)),max_attempts:Math.max(1,Number(assessmentMaxAttempts)||3),is_published:true})
  if(e)setError(e.message);else{setAssessmentTitle('');setAssessmentInstructions('');setMessage('Assessment published. Answer keys are only exposed to the server.');await refresh()}
 }
 async function reviewWithdrawal(requestId:string,status:'processing'|'paid'|'rejected'){
  if(!supabase)return
  const {data:{session}}=await supabase.auth.getSession()
  if(!session){setError('Sign in again to continue.');return}
  const note=status==='processing'?'Finance team is processing your bank transfer.':status==='paid'?'Bank transfer completed and confirmed.':'Withdrawal request rejected; the reserved earnings have been released.'
  const response=await fetch('/api/withdrawals/manage',{method:'PATCH',headers:{'Content-Type':'application/json',Authorization:`Bearer ${session.access_token}`},body:JSON.stringify({requestId,status,note})})
  const payload=await response.json()
  if(!response.ok)setError(payload.error||'Could not update withdrawal.')
  else{setMessage(status==='paid'?'Withdrawal marked paid. Confirm the bank transfer was completed first.':`Withdrawal marked ${status}.`);await refresh()}
 }
 async function createLesson(){
  if(!supabase||!lessonProgramId||!lessonTitle.trim())return
  const {error:e}=await supabase.from('training_lessons').insert({program_id:lessonProgramId,title:lessonTitle.trim(),content:lessonContent,video_url:lessonVideoUrl.trim()||null,sort_order:0,is_preview:false})
  if(e)setError(e.message);else{setLessonTitle('');setLessonContent('');setLessonVideoUrl('');setMessage('Lesson added to the programme.');await refresh()}
 }

 if(loading)return <div className="loading-screen">Loading staff workspace…</div>
 if(!allowed)return <main className="admin-denied"><ShieldCheck size={34}/><h1>Staff access only</h1><p>This workspace is restricted to assigned TaskBridge staff. If you are the platform owner, sign up with the configured owner email and complete verification before owner access is assigned.</p><Link className="btn btn-primary" to="/workspace">Return to workspace</Link></main>
 const tabs=[['overview','Overview'],['students','Students'],['opportunities','Opportunities'],['finance','Credits & coupons'],['training','Training'],['tasks','Tasks'],['support','Support inbox'],['audit','Audit log'],['settings','Platform settings'],['staff','Staff & roles']]
 return <div className="admin-shell"><aside className="admin-side"><Link to="/" className="brand"><span className="brand-mark"><i/></span><span>TASKBRIDGE<span className="brand-ai"> AI</span><small>STAFF WORKSPACE</small></span></Link><div className="side-label">OPERATIONS</div><nav>{tabs.filter(([key])=>key==='overview'||(key==='students'&&can('owner','admin'))||(key==='opportunities'&&can('owner','admin','recruiter','job_poster'))||(key==='finance'&&can('owner','admin','finance_manager'))||(key==='training'&&can('owner','admin','trainer'))||(key==='tasks'&&can('owner','admin','task_manager'))||(key==='support'&&can('owner','admin','finance_manager','recruiter','trainer','task_manager'))||(key==='audit'&&can('owner','admin','finance_manager'))||(key==='settings'&&can('owner'))||(key==='staff'&&can('owner'))).map(([key,label])=><button key={key} className={tab===key?'active':''} onClick={()=>{setTab(key);setError('');setMessage('')}}>{key==='staff'?<ShieldCheck size={17}/>:key==='students'?<Users size={17}/>:key==='opportunities'?<BriefcaseBusiness size={17}/>:key==='finance'?<Wallet size={17}/>:key==='training'?<BookOpen size={17}/>:key==='tasks'?<ClipboardList size={17}/>:key==='support'?<LifeBuoy size={17}/>:key==='audit'?<ClipboardList size={17}/>:key==='settings'?<Settings size={17}/>:<ShieldCheck size={17}/>} {label}</button>)}</nav><Link to="/workspace" className="admin-back"><ArrowLeft size={16}/> Switch to student view</Link></aside><main className="admin-main"><header><span>STAFF / {tab.toUpperCase()}</span><div className="admin-header-actions"><span>{roles.join(' · ')}</span><Link to="/settings" aria-label="Account settings"><Settings size={16}/> Account</Link><button type="button" onClick={async()=>{await supabase?.auth.signOut();location.href="/login"}}><LogOut size={16}/> Sign out</button></div></header><div className="admin-content"><div className="eyebrow">TASKBRIDGE OPERATIONS</div><h1>{tabs.find(t=>t[0]===tab)?.[1]}</h1>{error&&<div className="form-error">{error}</div>}{message&&<div className="form-success">{message}</div>}
 {tab==='overview'&&<><div className="admin-stats"><article><small>STUDENT PROFILES</small><strong>{studentProfiles.length}</strong></article><article><small>OPPORTUNITIES</small><strong>{opportunities.length}</strong></article><article><small>ACTIVE COUPONS</small><strong>{coupons.filter(c=>c.status==='active').length}</strong></article><article><small>CREDIT PACKAGES</small><strong>{packages.length}</strong></article></div><div className="admin-stats admin-stats-secondary"><article><small>PENDING APPROVALS</small><strong>{studentProfiles.filter(p=>p.account_status==='pending').length}</strong></article><article><small>APPLICATIONS</small><strong>{applicationRows.length}</strong></article><article><small>OPEN SUPPORT</small><strong>{supportRows.filter(t=>t.status==='open'||t.status==='in_progress'||t.status==='waiting_on_student').length}</strong></article><article><small>WITHDRAWALS TO REVIEW</small><strong>{withdrawalRows.filter(w=>w.status==='pending'||w.status==='processing').length}</strong></article></div><section className="admin-panel"><h2>Recent registrations</h2>{profiles.slice(0,6).map(p=><div className="admin-row" key={p.id}><div><b>{p.full_name||'Student'}</b><small>{p.email} · {p.university_name||'University not supplied'}</small></div><span className={'status-chip '+p.account_status}>{p.account_status}</span></div>)}</section><section className="admin-panel"><h2>Identity verification review</h2>{verifications.filter(v=>v.status==='pending_review').map(v=><div className="admin-row" key={v.id}><div><b>{profiles.find(p=>p.id===v.student_id)?.full_name||profiles.find(p=>p.id===v.student_id)?.email||v.student_id}</b><small>{profiles.find(p=>p.id===v.student_id)?.email||'Student'} · {money(v.amount_kobo)} · {new Date(v.created_at).toLocaleDateString()}</small></div><div className="admin-row-actions">{v.evidence_urls?.length?<button onClick={()=>viewVerificationEvidence(v)}>View identity document</button>:<span className="admin-hint">Evidence not uploaded</span>}<button disabled={!v.evidence_urls?.length} onClick={()=>reviewVerification(v.id,'approved')}><Check size={14}/> Approve</button><button className="reject" onClick={()=>reviewVerification(v.id,'rejected')}>Reject</button></div></div>)}{!verifications.some(v=>v.status==='pending_review')&&<p className="admin-hint">No verification requests are waiting for review.</p>}</section></>}
 {tab==='students'&&can('owner','admin')&&<section className="admin-panel"><h2>Student approval queue</h2><label>Search students<input value={studentSearch} onChange={e=>setStudentSearch(e.target.value)} placeholder="Search name, email, university or department"/></label>{studentProfiles.filter(p=>(p.full_name+' '+p.email+' '+(p.university_name||'')+' '+(p.department||'')).toLowerCase().includes(studentSearch.toLowerCase())).map(p=><div className="admin-row" key={p.id}><div><b>{p.full_name||'Student'}</b><small>{p.email} · {p.department||'Department not supplied'} · {p.university_name||'University not supplied'}</small></div><div className="admin-row-actions"><span className={'status-chip '+p.account_status}>{p.account_status}</span>{p.account_status==='pending'&&<><button onClick={()=>approve(p.id,'approved')}><Check size={14}/> Approve</button><button className="reject" onClick={()=>approve(p.id,'rejected')}>Reject</button></>}</div></div>)}</section>}
 {tab==='opportunities'&&can('owner','admin','recruiter','job_poster')&&<><section className="admin-panel"><h2>Create opportunity</h2><label>Opportunity title<input value={title} onChange={e=>setTitle(e.target.value)} placeholder="e.g. AI data quality reviewer"/></label><label>Description<textarea value={description} onChange={e=>setDescription(e.target.value)} placeholder="Describe the work, requirements and expected outcome."/></label><div className="admin-form-grid"><label>Application access<select value={pricingMode} onChange={e=>setPricingMode(e.target.value as 'free'|'credits')}><option value="free">Free application</option><option value="credits">Credit-based application</option></select></label>{pricingMode==='credits'&&<label>Credit cost<input type="number" min="0.001" step="0.001" value={creditCost} onChange={e=>setCreditCost(e.target.value)}/></label>}</div><div className="admin-actions"><button onClick={()=>createOpportunity(false)}>Save draft</button><button className="primary" onClick={()=>createOpportunity(true)}>Publish opportunity</button></div></section><section className="admin-panel"><h2>Existing opportunities</h2>{opportunities.map(o=><div className="admin-row" key={o.id}><div><b>{o.title}</b><small>{o.category||'General'} · {new Date(o.created_at).toLocaleDateString()}</small></div><div className="admin-row-actions"><span className={'status-chip '+o.status}>{o.status}</span>{o.status==='published'?<button onClick={()=>changeOpportunityStatus(o.id,'paused')}>Pause</button>:o.status==='paused'||o.status==='draft'?<button onClick={()=>changeOpportunityStatus(o.id,'published')}>Publish</button>:null}{o.status!=='closed'&&<button className="reject" onClick={()=>changeOpportunityStatus(o.id,'closed')}>Close</button>}</div></div>)}</section>{can('owner','admin','recruiter')&&<section className="admin-panel"><h2>Applicant review queue</h2>{applicationRows.map(a=><div className="admin-row" key={a.id}><div><b>{profiles.find(p=>p.id===a.student_id)?.full_name||profiles.find(p=>p.id===a.student_id)?.email||a.student_id}</b><small>{opportunities.find(o=>o.id===a.opportunity_id)?.title||'Opportunity'} · {new Date(a.created_at).toLocaleDateString()}{a.cover_note?' · '+a.cover_note:''}</small></div><div className="admin-row-actions"><span className="status-chip">{a.status.replaceAll('_',' ')}</span>{profiles.find(p=>p.id===a.student_id)?.cv_path&&<button onClick={()=>viewStudentCv(profiles.find(p=>p.id===a.student_id)!.cv_path!)}>View CV</button>}{profiles.find(p=>p.id===a.student_id)?.portfolio_url&&<a href={profiles.find(p=>p.id===a.student_id)!.portfolio_url!} target="_blank" rel="noreferrer">Portfolio ↗</a>}<select value={a.status} onChange={e=>changeApplicationStatus(a.id,e.target.value)}>{['submitted','under_review','shortlisted','interview','selected','rejected','withdrawn'].map(v=><option key={v} value={v}>{v.replaceAll('_',' ')}</option>)}</select></div></div>)}{!applicationRows.length&&<p className="admin-hint">No applications have been submitted yet.</p>}</section>}</>}
 {tab==='finance'&&can('owner','admin','finance_manager')&&<><section className="admin-panel"><h2>Withdrawal requests</h2><p className="admin-hint">Move a request to Processing before transferring funds manually. Only mark it Paid after the bank transfer is confirmed. Automatic Bachs Connect payouts are not enabled yet.</p>{withdrawalRows.map(w=><div className="admin-row" key={w.id}><div><b>{profiles.find(p=>p.id===w.student_id)?.full_name||profiles.find(p=>p.id===w.student_id)?.email||w.student_id} · {money(w.amount_kobo)}</b><small>{w.provider==='bachs_connect'?'Bachs Connect payout':w.bank_name+' · '+w.account_name+' · '+w.account_number} · {new Date(w.created_at).toLocaleDateString()}</small></div><div className="admin-row-actions"><span className="status-chip">{w.status}</span>{w.status==='pending'&&<button onClick={()=>reviewWithdrawal(w.id,'processing')}>Start processing</button>}{w.status==='processing'&&<><button onClick={()=>reviewWithdrawal(w.id,'paid')}>{w.provider==='bachs_connect'?'Confirm paid in Bachs':'Mark paid'}</button>{w.provider!=='bachs_connect'&&<button className="reject" onClick={()=>reviewWithdrawal(w.id,'rejected')}>Reject</button>}</>}</div></div>)}{!withdrawalRows.length&&<p className="admin-hint">No withdrawal requests yet.</p>}</section><section className="admin-panel"><h2>Create credit package</h2><label>Package name<input value={packageName} onChange={e=>setPackageName(e.target.value)} placeholder="e.g. Starter"/></label><div className="admin-form-grid"><label>Credits<input type="number" min="0.001" step="0.001" value={credits} onChange={e=>setCredits(e.target.value)}/></label><label>Price (₦)<input type="number" min="0" value={price} onChange={e=>setPrice(e.target.value)}/></label></div><button className="primary" onClick={createPackage}><Plus size={15}/> Add package</button></section><section className="admin-panel"><h2>Create percentage coupon</h2><label>Coupon code<input value={couponCode} onChange={e=>setCouponCode(e.target.value.toUpperCase())} placeholder="WELCOME20"/></label><label>Discount percentage (0–100)<input type="number" min="0" max="100" value={discount} onChange={e=>setDiscount(e.target.value)}/></label><div className="admin-form-grid"><label>Starts at<input type="datetime-local" value={couponStarts} onChange={e=>setCouponStarts(e.target.value)}/></label><label>Expires at<input type="datetime-local" value={couponExpires} onChange={e=>setCouponExpires(e.target.value)}/></label><label>Maximum total redemptions<input type="number" min="1" value={couponMax} onChange={e=>setCouponMax(e.target.value)} placeholder="Unlimited"/></label><label>Limit per student<input type="number" min="1" value={couponPerStudent} onChange={e=>setCouponPerStudent(e.target.value)}/></label><label>Minimum purchase (₦)<input type="number" min="0" value={couponMinimum} onChange={e=>setCouponMinimum(e.target.value)}/></label><label>Eligible packages (leave empty for all)<select multiple value={couponPackages} onChange={e=>setCouponPackages(Array.from(e.target.selectedOptions).map(o=>o.value))}>{packages.map(p=><option key={p.id} value={p.id}>{p.name} · {p.credits} credits</option>)}</select></label></div><button className="primary" onClick={createCoupon}><Ticket size={15}/> Create coupon</button></section><section className="admin-panel"><h2>Credit packages</h2>{packages.map(p=><div className="admin-row" key={p.id}><div><b>{p.name}</b><small>{p.credits} credits</small></div><strong>{money(p.price_kobo)}</strong></div>)}</section><section className="admin-panel"><h2>Coupons</h2>{coupons.map(c=><div className="admin-row" key={c.id}><div><b>{c.code}</b><small>{c.discount_percent}% discount</small></div><span className={'status-chip '+c.status}>{c.status}</span></div>)}</section></>}
 {tab==='training'&&can('owner','admin','trainer')&&<><section className="admin-panel"><h2>Create assessment</h2><label>Programme<select value={assessmentProgramId} onChange={e=>setAssessmentProgramId(e.target.value)}><option value="">Choose a programme</option>{trainingPrograms.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></label><label>Assessment title<input value={assessmentTitle} onChange={e=>setAssessmentTitle(e.target.value)} placeholder="e.g. Data annotation fundamentals"/></label><label>Instructions<textarea value={assessmentInstructions} onChange={e=>setAssessmentInstructions(e.target.value)} placeholder="Read each question and choose one answer."/></label><label>Questions JSON<textarea rows={9} value={assessmentQuestions} onChange={e=>setAssessmentQuestions(e.target.value)}/></label><div className="admin-form-grid"><label>Pass mark (%)<input type="number" min="0" max="100" value={assessmentPassMark} onChange={e=>setAssessmentPassMark(e.target.value)}/></label><label>Maximum attempts<input type="number" min="1" value={assessmentMaxAttempts} onChange={e=>setAssessmentMaxAttempts(e.target.value)}/></label></div><button className="primary" onClick={createAssessment}><Plus size={15}/> Publish assessment</button><p className="admin-hint">Question JSON format: each item has id, prompt, options array and correctIndex (zero-based). Correct answers are not sent to student browsers.</p></section><section className="admin-panel"><h2>Published assessments</h2>{assessmentRows.map(a=><div className="admin-row" key={a.id}><div><b>{a.title}</b><small>{trainingPrograms.find(p=>p.id===a.program_id)?.title||'Programme'} · pass mark {a.pass_mark}%</small></div><span className="status-chip">{a.is_published?'published':'draft'}</span></div>)}</section><section className="admin-panel"><h2>Publish training programme</h2><label>Programme title<input value={programTitle} onChange={e=>setProgramTitle(e.target.value)} placeholder="e.g. AI data annotation fundamentals"/></label><button className="primary" onClick={createProgram}><Plus size={15}/> Publish programme</button></section><section className="admin-panel"><h2>Add lesson</h2><label>Programme<select value={lessonProgramId} onChange={e=>setLessonProgramId(e.target.value)}><option value="">Choose a programme</option>{trainingPrograms.map(p=><option key={p.id} value={p.id}>{p.title} · {p.status}</option>)}</select></label><label>Lesson title<input value={lessonTitle} onChange={e=>setLessonTitle(e.target.value)} placeholder="e.g. Introduction to data annotation"/></label><label>Lesson content<textarea value={lessonContent} onChange={e=>setLessonContent(e.target.value)} placeholder="Write the lesson text and practical instructions."/></label><label>Video URL (optional)<input value={lessonVideoUrl} onChange={e=>setLessonVideoUrl(e.target.value)} placeholder="https://…"/></label><button className="primary" onClick={createLesson}><Plus size={15}/> Add lesson</button></section></>}
 {tab==='tasks'&&can('owner','admin','task_manager')&&<><section className="admin-panel"><h2>Publish managed task</h2><label>Task title<input value={taskTitle} onChange={e=>setTaskTitle(e.target.value)} placeholder="e.g. Review 20 short video clips"/></label><label>Description<textarea value={taskDescription} onChange={e=>setTaskDescription(e.target.value)} placeholder="Explain the task and expected outcome."/></label><label>Instructions<textarea value={taskInstructions} onChange={e=>setTaskInstructions(e.target.value)} placeholder="Provide step-by-step instructions and submission requirements."/></label><div className="admin-form-grid"><label>Reward (₦)<input type="number" min="0" value={taskReward} onChange={e=>setTaskReward(e.target.value)}/></label><label>Available slots<input type="number" min="1" value={taskSlots} onChange={e=>setTaskSlots(e.target.value)}/></label><label>Deadline<input type="datetime-local" value={taskDeadline} onChange={e=>setTaskDeadline(e.target.value)}/></label></div><button className="primary" onClick={createTask}><Plus size={15}/> Publish task</button></section><section className="admin-panel"><h2>Assign task to a student</h2><label>Task<select value={assignmentTaskId} onChange={e=>setAssignmentTaskId(e.target.value)}><option value="">Choose a published task</option>{taskRows.filter(t=>t.status==='published').map(t=><option key={t.id} value={t.id}>{t.title} · {money(t.reward_kobo)}</option>)}</select></label><label>Student<select value={assignmentStudentId} onChange={e=>setAssignmentStudentId(e.target.value)}><option value="">Choose an approved student</option>{studentProfiles.filter(p=>p.account_status==='approved').map(p=><option key={p.id} value={p.id}>{p.full_name||p.email} · {p.email}</option>)}</select></label><label>Due date (optional)<input type="datetime-local" value={assignmentDueAt} onChange={e=>setAssignmentDueAt(e.target.value)}/></label><button className="primary" onClick={assignTask}><Plus size={15}/> Assign task</button></section><section className="admin-panel"><h2>Task submissions waiting for review</h2>{submissionRows.filter(x=>x.status==='submitted'||x.status==='revision_requested').map(sub=><div className="submission-review" key={sub.id}><div><b>{profiles.find(p=>p.id===sub.student_id)?.full_name||profiles.find(p=>p.id===sub.student_id)?.email||sub.student_id}</b><small>{taskRows.find(t=>t.id===assignmentRows.find(a=>a.id===sub.assignment_id)?.task_id)?.title||'Managed task'} · {new Date(sub.submitted_at).toLocaleString()}</small><p>{sub.submission_text}</p></div><div className="admin-row-actions"><button onClick={()=>reviewTaskSubmission(sub.id,'approved')}><Check size={14}/> Approve & pay</button><button onClick={()=>reviewTaskSubmission(sub.id,'revision_requested')}>Request revision</button><button className="reject" onClick={()=>reviewTaskSubmission(sub.id,'rejected')}>Reject</button></div></div>)}{!submissionRows.some(x=>x.status==='submitted'||x.status==='revision_requested')&&<p className="admin-hint">No task submissions are waiting for review.</p>}</section><section className="admin-panel"><h2>Recent assignments</h2>{assignmentRows.map(a=><div className="admin-row" key={a.id}><div><b>{taskRows.find(t=>t.id===a.task_id)?.title||'Task'}</b><small>{profiles.find(p=>p.id===a.student_id)?.email||a.student_id}</small></div><span className="status-chip">{a.status.replaceAll('_',' ')}</span></div>)}</section></>}

 {tab==='support'&&can('owner','admin','finance_manager','recruiter','trainer','task_manager')&&<section className="admin-panel"><h2>Student support inbox</h2><p className="admin-hint">Reply to students and update ticket status. Students receive an in-app notification automatically.</p>{supportRows.map(t=><article className="admin-ticket" key={t.id}><div className="admin-row"><div><b>{t.subject}</b><small>{profiles.find(p=>p.id===t.user_id)?.full_name||profiles.find(p=>p.id===t.user_id)?.email||t.user_id} · {t.category} · {new Date(t.created_at).toLocaleString()}</small></div><span className={'status-chip '+t.status}>{t.status.replaceAll('_',' ')}</span></div><p>{t.message}</p><label>Staff reply<textarea rows={3} value={ticketReplies[t.id]??t.staff_reply??''} onChange={e=>setTicketReplies(v=>({...v,[t.id]:e.target.value}))} placeholder="Write a helpful response…"/></label><div className="admin-row-actions"><button onClick={()=>updateSupportTicket(t.id,'in_progress')}>In progress</button><button onClick={()=>updateSupportTicket(t.id,'waiting_on_student')}>Waiting on student</button><button className="primary" onClick={()=>updateSupportTicket(t.id,'resolved')}>Resolve & notify</button><button className="reject" onClick={()=>updateSupportTicket(t.id,'closed')}>Close</button></div></article>)}{!supportRows.length&&<p className="admin-hint">No support requests yet.</p>}</section>}
 {tab==='audit'&&can('owner','admin','finance_manager')&&<section className="admin-panel"><h2>Platform audit trail</h2><p className="admin-hint">Review important account, application and support changes. Audit records are generated by database events.</p>{auditRows.map(a=><div className="admin-row" key={a.id}><div><b>{a.action.replaceAll('.',' · ').replaceAll('_',' ')}</b><small>{a.entity_type} · {a.entity_id||'—'} · Actor {a.actor_id||'System'} · {new Date(a.created_at).toLocaleString()}</small><small>{JSON.stringify(a.metadata||{})}</small></div></div>)}{!auditRows.length&&<p className="admin-hint">No audit events have been recorded yet.</p>}</section>}
 {tab==='settings'&&can('owner','admin')&&<section className="admin-panel"><h2>Account closure requests</h2><p className="admin-hint">Review privacy and account closure requests. Do not delete accounts until outstanding balances, disputes and legal retention needs have been checked.</p>{deletionRows.map(d=><article className="admin-ticket" key={d.id}><div className="admin-row"><div><b>{profiles.find(p=>p.id===d.user_id)?.full_name||profiles.find(p=>p.id===d.user_id)?.email||d.user_id}</b><small>{new Date(d.requested_at).toLocaleString('en-NG')}</small></div><span className={'status-chip '+d.status}>{d.status.replaceAll('_',' ')}</span></div><p>{d.reason}</p><label>Staff note<textarea rows={2} defaultValue={d.staff_note||''} id={'deletion-note-'+d.id} placeholder="Record the review outcome or next step."/></label><div className="admin-row-actions"><button onClick={()=>updateDeletionRequest(d.id,'approved',(document.getElementById('deletion-note-'+d.id) as HTMLTextAreaElement)?.value||'')}>Approve request</button><button onClick={()=>updateDeletionRequest(d.id,'rejected',(document.getElementById('deletion-note-'+d.id) as HTMLTextAreaElement)?.value||'')}>Reject</button><button onClick={()=>updateDeletionRequest(d.id,'processing',(document.getElementById('deletion-note-'+d.id) as HTMLTextAreaElement)?.value||'')}>Processing</button><button className="primary" onClick={()=>updateDeletionRequest(d.id,'completed',(document.getElementById('deletion-note-'+d.id) as HTMLTextAreaElement)?.value||'')}>Mark completed</button></div></article>)}{!deletionRows.length&&<p className="admin-hint">No account closure requests.</p>}</section>}
 {tab==='settings'&&can('owner')&&<><section className="admin-panel"><h2>Platform controls</h2><p className="admin-hint">Changes apply to platform configuration. Keep maintenance mode off during normal operation.</p>{(()=>{const v=(key:string,fallback:any)=>settingRows.find(s=>s.key===key)?.value??fallback;return <><label>Support email<input id="setting-support-email" defaultValue={v('support_email','support@taskbridge.ai').replaceAll('"','')} /></label><label>Identity verification fee (₦)<input id="setting-verification-fee" type="number" min="1" max="50000" defaultValue={Number(v('verification_fee_kobo',5000000))/100}/></label><label>Minimum withdrawal (₦)<input id="setting-min-withdrawal" type="number" min="0" defaultValue={Number(v('minimum_withdrawal_kobo',100000))/100}/></label><div className="admin-setting-toggle"><label><input id="setting-registration" type="checkbox" defaultChecked={v('registration_enabled',true)===true}/> Allow new student registrations</label></div><div className="admin-actions"><button className="primary" onClick={()=>{const support=(document.getElementById('setting-support-email') as HTMLInputElement)?.value||'';const fee=Number((document.getElementById('setting-verification-fee') as HTMLInputElement)?.value||0);const minimum=Number((document.getElementById('setting-min-withdrawal') as HTMLInputElement)?.value||0);const registration=(document.getElementById('setting-registration') as HTMLInputElement)?.checked??true;if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(support)||fee<1||fee>50000||minimum<0){setError('Enter a valid support email and non-negative fees.');return}void saveSettings([{key:'support_email',value:support},{key:'verification_fee_kobo',value:Math.round(fee*100)},{key:'minimum_withdrawal_kobo',value:Math.round(minimum*100)},{key:'registration_enabled',value:registration}])}}>Save platform settings</button></div></>})()}</section><section className="admin-panel"><h2>Platform safety</h2><p className="admin-hint">Bachs API keys, webhook secrets and Supabase service credentials must remain in Vercel server-only environment variables. They are never stored in these editable settings.</p><div className="admin-row"><b>Payment provider</b><span>Bachs · server-side webhooks</span></div><div className="admin-row"><b>Currency</b><span>NGN</span></div><div className="admin-row"><b>Owner-only controls</b><span>Enabled</span></div></section></>}
 {tab==='staff'&&can('owner')&&<section className="admin-panel"><h2>Assign staff roles</h2><p className="admin-hint">Only the Owner can assign or remove staff roles. Owner access itself is deliberately not assignable from this form.</p><label>Registered account<select value={staffUserId} onChange={e=>setStaffUserId(e.target.value)}><option value="">Choose a registered user</option>{profiles.map(p=><option key={p.id} value={p.id}>{p.full_name||p.email} · {p.email}</option>)}</select></label><label>Role<select value={staffRole} onChange={e=>setStaffRole(e.target.value)}>{['admin','job_poster','trainer','recruiter','task_manager','finance_manager'].map(r=><option key={r} value={r}>{r.replaceAll('_',' ')}</option>)}</select></label><button className="primary" onClick={assignStaffRole}><Plus size={15}/> Assign role</button><h2 style={{marginTop:24}}>Current staff assignments</h2>{staffRows.filter(r=>r.role!=='student').map(r=><div className="admin-row" key={r.id}><div><b>{profiles.find(p=>p.id===r.user_id)?.full_name||profiles.find(p=>p.id===r.user_id)?.email||r.user_id}</b><small>{profiles.find(p=>p.id===r.user_id)?.email||'Account'}</small></div><div className="admin-row-actions"><span className="status-chip active">{r.role.replaceAll('_',' ')}</span>{r.role!=='owner'&&<button className="reject" onClick={()=>removeStaffRole(r.id,r.role)}>Remove role</button>}</div></div>)}</section>}
 </div></main></div>
}
