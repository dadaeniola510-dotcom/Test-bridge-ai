import { useEffect,useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft,Check,Plus,ShieldCheck,Users,BriefcaseBusiness,Ticket,BookOpen,Wallet,ClipboardList } from 'lucide-react'
import { supabase } from './lib/supabase'

type Role='owner'|'admin'|'job_poster'|'recruiter'|'trainer'|'finance_manager'|'task_manager'
type Profile={id:string;full_name:string;email:string;university_name:string|null;department:string|null;account_status:string;created_at:string}
type Opportunity={id:string;title:string;status:string;category:string|null;created_at:string}
type Coupon={id:string;code:string;discount_percent:number;status:string;expires_at:string|null}
type Package={id:string;name:string;credits:number;price_kobo:number;is_active:boolean}
type Verification={id:string;student_id:string;amount_kobo:number;status:string;created_at:string;reviewer_note:string|null;evidence_urls:string[]}
type TaskRow={id:string;title:string;status:string;reward_kobo:number}
type AssignmentRow={id:string;task_id:string;student_id:string;status:string;assigned_at:string;due_at:string|null}
type SubmissionRow={id:string;assignment_id:string;student_id:string;submission_text:string;status:string;submitted_at:string;reviewer_feedback:string|null}\ntype WithdrawalRow={id:string;student_id:string;amount_kobo:number;bank_name:string;account_number:string;account_name:string;status:string;created_at:string;reviewer_note:string|null}\ntype AssessmentRow={id:string;program_id:string;title:string;is_published:boolean;pass_mark:number}\ntype ApplicationRow={id:string;opportunity_id:string;student_id:string;status:string;created_at:string;cover_note:string|null}
const money=(kobo:number)=>'₦'+(kobo/100).toLocaleString('en-NG')

export default function AdminWorkspace(){
 const [roles,setRoles]=useState<Role[]>([])
 const [allowed,setAllowed]=useState(false)
 const [loading,setLoading]=useState(true)
 const [tab,setTab]=useState('overview')
 const [profiles,setProfiles]=useState<Profile[]>([])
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
 const [assessmentQuestions,setAssessmentQuestions]=useState('[{"id":"q1","prompt":"What is the purpose of quality assurance?","options":["To check work meets requirements","To increase file size","To remove all feedback"],"correctIndex":0}]')
 const [assessmentPassMark,setAssessmentPassMark]=useState('70')
 const [assessmentMaxAttempts,setAssessmentMaxAttempts]=useState('3')
 const [assessmentProgramId,setAssessmentProgramId]=useState('')
 const [assessmentRows,setAssessmentRows]=useState<AssessmentRow[]>([])
 const [withdrawalRows,setWithdrawalRows]=useState<WithdrawalRow[]>([])\n const [applicationRows,setApplicationRows]=useState<ApplicationRow[]>([])
 const can=(...r:Role[])=>roles.some(role=>r.includes(role))
 async function refresh(){
  if(!supabase)return
  const [p,o,c,k,staff,v,programs,tasks,assignments,submissions,assessments,withdrawals,applications]=await Promise.all([
   supabase.from('profiles').select('id,full_name,email,university_name,department,account_status,created_at').order('created_at',{ascending:false}).limit(100),
   supabase.from('opportunities').select('id,title,status,category,created_at').order('created_at',{ascending:false}).limit(100),
   supabase.from('coupons').select('id,code,discount_percent,status,expires_at').order('created_at',{ascending:false}).limit(100),
   supabase.from('credit_packages').select('id,name,credits,price_kobo,is_active').order('sort_order'),
   supabase.from('user_roles').select('id,user_id,role').order('created_at',{ascending:false}),
   supabase.from('student_verifications').select('id,student_id,amount_kobo,status,created_at,reviewer_note,evidence_urls').order('created_at',{ascending:false}).limit(100),
   supabase.from('training_programs').select('id,title,status').order('created_at',{ascending:false}),
   supabase.from('work_tasks').select('id,title,status,reward_kobo').order('created_at',{ascending:false}),
   supabase.from('task_assignments').select('id,task_id,student_id,status,assigned_at,due_at').order('assigned_at',{ascending:false}).limit(100),
   supabase.from('task_submissions').select('id,assignment_id,student_id,submission_text,status,submitted_at,reviewer_feedback').order('submitted_at',{ascending:false}).limit(100),
   supabase.from('training_assessments').select('id,program_id,title,is_published,pass_mark').order('created_at',{ascending:false}),
   supabase.from('withdrawal_requests').select('id,student_id,amount_kobo,bank_name,account_number,account_name,status,created_at,reviewer_note').order('created_at',{ascending:false}).limit(100)
