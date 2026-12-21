import { useEffect,useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft,Check,Plus,ShieldCheck,Users,BriefcaseBusiness,Ticket,BookOpen,Wallet,ClipboardList } from 'lucide-react'
import { supabase } from './lib/supabase'

type Role='owner'|'admin'|'recruiter'|'trainer'|'finance_manager'|'task_manager'
type Profile={id:string;full_name:string;email:string;university_name:string|null;department:string|null;account_status:string;created_at:string}
type Opportunity={id:string;title:string;status:string;category:string|null;created_at:string}
type Coupon={id:string;code:string;discount_percent:number;status:string;expires_at:string|null}
type Package={id:string;name:string;credits:number;price_kobo:number;is_active:boolean}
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
 const [couponCode,setCouponCode]=useState('')
 const [discount,setDiscount]=useState('10')
 const [packageName,setPackageName]=useState('')
 const [credits,setCredits]=useState('10')
 const [price,setPrice]=useState('10000')
 const [taskReward,setTaskReward]=useState('5000')
 const [taskTitle,setTaskTitle]=useState('')
 const [programTitle,setProgramTitle]=useState('')
 const can=(...r:Role[])=>roles.some(role=>r.includes(role))
 async function refresh(){
  if(!supabase)return
  const [p,o,c,k]=await Promise.all([
   supabase.from('profiles').select('id,full_name,email,university_name,department,account_status,created_at').order('created_at',{ascending:false}).limit(100),
   supabase.from('opportunities').select('id,title,status,category,created_at').order('created_at',{ascending:false}).limit(100),
   supabase.from('coupons').select('id,code,discount_percent,status,expires_at').order('created_at',{ascending:false}).limit(100),
   supabase.from('credit_packages').select('id,name,credits,price_kobo,is_active').order('sort_order')
  ])
  setProfiles((p.data||[]) as Profile[]);setOpportunities((o.data||[]) as Opportunity[]);setCoupons((c.data||[]) as Coupon[]);setPackages((k.data||[]) as Package[])
  const firstError=p.error||o.error||c.error||k.error
  if(firstError)setError(firstError.message)
 }
 useEffect(()=>{let active=true;async function init(){
  if(!supabase){setLoading(false);return}
  const {data:{session}}=await supabase.auth.getSession()
  if(!session){location.href='/login';return}
  const {data}=await supabase.from('user_roles').select('role').eq('user_id',session.user.id)
  const assigned=(data||[]).map(r=>r.role as Role)
  if(!active)return
  setRoles(assigned);setAllowed(assigned.some(r=>['owner','admin','recruiter','trainer','finance_manager','task_manager'].includes(r)))
  if(assigned.length)await refresh()
  setLoading(false)
 }init();return()=>{active=false}},[])
 async function approve(id:string,status:'approved'|'rejected'){
  if(!supabase)return
  setError('');setMessage('')
  const {error:e}=await supabase.from('profiles').update({account_status:status}).eq('id',id)
  if(e)setError(e.message);else{setMessage(`Student account ${status}.`);await refresh()}
 }
 async function createOpportunity(publish:boolean){
  if(!supabase||!title.trim()||!description.trim())return
  const {data:{user}}=await supabase.auth.getUser()
  const {error:e}=await supabase.from('opportunities').insert({title,description,created_by:user?.id,category:'General',responsibilities:[],required_skills:[],country_eligibility:['NG'],positions:1,work_mode:'remote',recruitment_type:'managed_task',pricing_mode:'free',credit_cost:0,includes_training:false,training_config:{},compensation:{},submission_requirements:{},status:publish?'published':'draft',published_at:publish?new Date().toISOString():null})
  if(e)setError(e.message);else{setTitle('');setDescription('');setMessage('Opportunity saved.');await refresh()}
 }
 async function createCoupon(){
  if(!supabase||!couponCode.trim())return
  const value=Number(discount)
  if(!Number.isFinite(value)||value<0||value>100){setError('Discount must be between 0 and 100%.');return}
  const {data:{user}}=await supabase.auth.getUser()
  const {error:e}=await supabase.from('coupons').insert({code:couponCode.trim().toUpperCase(),discount_percent:value,status:'active',per_student_limit:1,minimum_purchase_kobo:0,package_ids:[],created_by:user?.id})
  if(e)setError(e.message);else{setCouponCode('');setMessage('Coupon created.');await refresh()}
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
  const {error:e}=await supabase.from('work_tasks').insert({title:taskTitle.trim(),reward_kobo:Math.round(Number(taskReward)*100),created_by:user?.id,status:'published'})
  if(e)setError(e.message);else{setTaskTitle('');setMessage('Task published.');await refresh()}
 }
 async function createProgram(){
  if(!supabase||!programTitle.trim())return
  const {data:{user}}=await supabase.auth.getUser()
  const slug=programTitle.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')
  const {error:e}=await supabase.from('training_programs').insert({title:programTitle.trim(),slug,summary:'New learning programme',created_by:user?.id,status:'published',published_at:new Date().toISOString()})
  if(e)setError(e.message);else{setProgramTitle('');setMessage('Training programme published.');await refresh()}
 }
 if(loading)return <div className="loading-screen">Loading staff workspace…</div>
 if(!allowed)return <main className="admin-denied"><ShieldCheck size={34}/><h1>Staff access only</h1><p>This workspace is restricted to assigned TaskBridge staff. If you are the platform owner, sign up with the configured owner email and complete verification before owner access is assigned.</p><Link className="btn btn-primary" to="/workspace">Return to workspace</Link></main>
 const tabs=[['overview','Overview'],['students','Students'],['opportunities','Opportunities'],['finance','Credits & coupons'],['training','Training'],['tasks','Tasks']]
 return <div className="admin-shell"><aside className="admin-side"><Link to="/" className="brand"><span className="brand-mark"><i/></span><span>TASKBRIDGE<span className="brand-ai"> AI</span><small>STAFF WORKSPACE</small></span></Link><div className="side-label">OPERATIONS</div><nav>{tabs.filter(([key])=>key==='overview'||(key==='students'&&can('owner','admin'))||(key==='opportunities'&&can('owner','admin','recruiter'))||(key==='finance'&&can('owner','admin','finance_manager'))||(key==='training'&&can('owner','admin','trainer'))||(key==='tasks'&&can('owner','admin','task_manager'))).map(([key,label])=><button key={key} className={tab===key?'active':''} onClick={()=>{setTab(key);setError('');setMessage('')}}>{key==='students'?<Users size={17}/>:key==='opportunities'?<BriefcaseBusiness size={17}/>:key==='finance'?<Wallet size={17}/>:key==='training'?<BookOpen size={17}/>:key==='tasks'?<ClipboardList size={17}/>:<ShieldCheck size={17}/>} {label}</button>)}</nav><Link to="/workspace" className="admin-back"><ArrowLeft size={16}/> Student workspace</Link></aside><main className="admin-main"><header><span>STAFF / {tab.toUpperCase()}</span><span>{roles.join(' · ')}</span></header><div className="admin-content"><div className="eyebrow">TASKBRIDGE OPERATIONS</div><h1>{tabs.find(t=>t[0]===tab)?.[1]}</h1>{error&&<div className="form-error">{error}</div>}{message&&<div className="form-success">{message}</div>}
 {tab==='overview'&&<><div className="admin-stats"><article><small>STUDENT PROFILES</small><strong>{profiles.length}</strong></article><article><small>OPPORTUNITIES</small><strong>{opportunities.length}</strong></article><article><small>ACTIVE COUPONS</small><strong>{coupons.filter(c=>c.status==='active').length}</strong></article><article><small>CREDIT PACKAGES</small><strong>{packages.length}</strong></article></div><section className="admin-panel"><h2>Recent registrations</h2>{profiles.slice(0,6).map(p=><div className="admin-row" key={p.id}><div><b>{p.full_name||'Student'}</b><small>{p.email} · {p.university_name||'University not supplied'}</small></div><span className={'status-chip '+p.account_status}>{p.account_status}</span></div>)}</section></>}
 {tab==='students'&&can('owner','admin')&&<section className="admin-panel"><h2>Student approval queue</h2>{profiles.map(p=><div className="admin-row" key={p.id}><div><b>{p.full_name||'Student'}</b><small>{p.email} · {p.department||'Department not supplied'} · {p.university_name||'University not supplied'}</small></div><div className="admin-row-actions"><span className={'status-chip '+p.account_status}>{p.account_status}</span>{p.account_status==='pending'&&<><button onClick={()=>approve(p.id,'approved')}><Check size={14}/> Approve</button><button className="reject" onClick={()=>approve(p.id,'rejected')}>Reject</button></>}</div></div>)}</section>}
 {tab==='opportunities'&&can('owner','admin','recruiter')&&<><section className="admin-panel"><h2>Create opportunity</h2><label>Opportunity title<input value={title} onChange={e=>setTitle(e.target.value)} placeholder="e.g. AI data quality reviewer"/></label><label>Description<textarea value={description} onChange={e=>setDescription(e.target.value)} placeholder="Describe the work, requirements and expected outcome."/></label><div className="admin-actions"><button onClick={()=>createOpportunity(false)}>Save draft</button><button className="primary" onClick={()=>createOpportunity(true)}>Publish opportunity</button></div></section><section className="admin-panel"><h2>Existing opportunities</h2>{opportunities.map(o=><div className="admin-row" key={o.id}><div><b>{o.title}</b><small>{o.category||'General'} · {new Date(o.created_at).toLocaleDateString()}</small></div><span className={'status-chip '+o.status}>{o.status}</span></div>)}</section></>}
 {tab==='finance'&&can('owner','admin','finance_manager')&&<><section className="admin-panel"><h2>Create credit package</h2><label>Package name<input value={packageName} onChange={e=>setPackageName(e.target.value)} placeholder="e.g. Starter"/></label><div className="admin-form-grid"><label>Credits<input type="number" min="0.001" step="0.001" value={credits} onChange={e=>setCredits(e.target.value)}/></label><label>Price (₦)<input type="number" min="0" value={price} onChange={e=>setPrice(e.target.value)}/></label></div><button className="primary" onClick={createPackage}><Plus size={15}/> Add package</button></section><section className="admin-panel"><h2>Create percentage coupon</h2><label>Coupon code<input value={couponCode} onChange={e=>setCouponCode(e.target.value.toUpperCase())} placeholder="WELCOME20"/></label><label>Discount percentage (0–100)<input type="number" min="0" max="100" value={discount} onChange={e=>setDiscount(e.target.value)}/></label><button className="primary" onClick={createCoupon}><Ticket size={15}/> Create coupon</button><p className="admin-hint">Coupons currently use a one-redemption-per-student default. Package, expiry, minimum spend and global limits can be edited in the coupon manager once those controls are added.</p></section><section className="admin-panel"><h2>Credit packages</h2>{packages.map(p=><div className="admin-row" key={p.id}><div><b>{p.name}</b><small>{p.credits} credits</small></div><strong>{money(p.price_kobo)}</strong></div>)}</section><section className="admin-panel"><h2>Coupons</h2>{coupons.map(c=><div className="admin-row" key={c.id}><div><b>{c.code}</b><small>{c.discount_percent}% discount</small></div><span className={'status-chip '+c.status}>{c.status}</span></div>)}</section></>}
 {tab==='training'&&can('owner','admin','trainer')&&<section className="admin-panel"><h2>Publish training programme</h2><label>Programme title<input value={programTitle} onChange={e=>setProgramTitle(e.target.value)} placeholder="e.g. AI data annotation fundamentals"/></label><button className="primary" onClick={createProgram}><Plus size={15}/> Publish programme</button><p className="admin-hint">Add lessons and assessments from the training programme editor after publishing.</p></section>}
 {tab==='tasks'&&can('owner','admin','task_manager')&&<section className="admin-panel"><h2>Publish managed task</h2><label>Task title<input value={taskTitle} onChange={e=>setTaskTitle(e.target.value)} placeholder="e.g. Review 20 short video clips"/></label><label>Reward (₦)<input type="number" min="0" value={taskReward} onChange={e=>setTaskReward(e.target.value)}/></label><button className="primary" onClick={createTask}><Plus size={15}/> Publish task</button></section>}
 </div></main></div>
}
