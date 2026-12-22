import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, KeyRound, LogOut, Save, ShieldCheck, UserRound } from 'lucide-react'
import { supabase } from './lib/supabase'

type Profile = { full_name:string; email:string; phone:string|null; university_id:string|null; university_name:string|null; department:string|null; academic_level:string|null; account_status:string;cv_path:string|null;portfolio_url:string|null }
type University = {id:string;name:string;state:string|null}

export default function AccountSettings(){
 const [profile,setProfile]=useState<Profile|null>(null)
 const [universities,setUniversities]=useState<University[]>([])
 const [loading,setLoading]=useState(true)
 const [saving,setSaving]=useState(false)
 const [passwordSaving,setPasswordSaving]=useState(false)
 const [newPassword,setNewPassword]=useState('')
 const [confirmPassword,setConfirmPassword]=useState('')
 const [cvFile,setCvFile]=useState<File|null>(null)
 const [cvBusy,setCvBusy]=useState(false)
 const [deletionRequest,setDeletionRequest]=useState<{id:string;status:string;requested_at:string}|null>(null)
 const [deletionReason,setDeletionReason]=useState('')
 const [deletionBusy,setDeletionBusy]=useState(false)
 const [backPath,setBackPath]=useState('/workspace')
 const [message,setMessage]=useState('')
 const [error,setError]=useState('')
 const navigate=useNavigate()
 useEffect(()=>{let active=true;async function load(){if(!supabase){setLoading(false);return}const {data:{user}}=await supabase.auth.getUser();if(!user){navigate('/login',{replace:true});return}const {data:roles}=await supabase.from('user_roles').select('role').eq('user_id',user.id);if((roles||[]).some(r=>['owner','admin','job_poster','recruiter','trainer','finance_manager','task_manager'].includes(r.role)))setBackPath('/admin');const [{data,error:e},{data:universityRows,error:universityError},{data:deletionRows}]=await Promise.all([supabase.from('profiles').select('full_name,email,phone,university_id,university_name,department,academic_level,account_status,cv_path,portfolio_url').eq('id',user.id).maybeSingle(),supabase.from('universities').select('id,name,state').eq('is_active',true).order('name').limit(1000),supabase.from('account_deletion_requests').select('id,status,requested_at').eq('user_id',user.id).in('status',['pending_review','approved','processing']).order('requested_at',{ascending:false}).limit(1)]);if(!active)return;if(e)setError(e.message);else setProfile((data||{full_name:'',email:user.email||'',phone:'',university_id:null,university_name:'',department:'',academic_level:'',account_status:'pending',cv_path:null,portfolio_url:''}) as Profile);if(universityError)setError(universityError.message);else setUniversities((universityRows||[]) as University[]);setDeletionRequest((deletionRows||[])[0]||null);setLoading(false)}load();return()=>{active=false}},[navigate])
 function update<K extends keyof Profile>(key:K,value:Profile[K]){setProfile(p=>p?{...p,[key]:value}:p)}
 async function saveProfile(e:FormEvent){e.preventDefault();if(!supabase||!profile)return;setSaving(true);setError('');setMessage('');const {data:{user}}=await supabase.auth.getUser();if(!user){navigate('/login');return}const selectedUniversity=universities.find(u=>u.id===profile.university_id);const {error:e2}=await supabase.from('profiles').update({full_name:profile.full_name.trim(),phone:profile.phone,university_id:profile.university_id,university_name:selectedUniversity?.name||null,department:profile.department,academic_level:profile.academic_level,portfolio_url:profile.portfolio_url?.trim()||null,updated_at:new Date().toISOString()}).eq('id',user.id);if(e2)setError(e2.message);else setMessage('Your account information has been saved.');setSaving(false)}
 async function uploadCv(){
  if(!supabase||!cvFile)return
  const allowed=['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/msword']
  if(!allowed.includes(cvFile.type)||cvFile.size>5*1024*1024){setError('Upload a PDF or Word CV no larger than 5 MB.');return}
  setCvBusy(true);setError('');setMessage('')
  const {data:{user}}=await supabase.auth.getUser()
  if(!user){setCvBusy(false);navigate('/login');return}
  const safeName=cvFile.name.toLowerCase().replace(/[^a-z0-9._-]+/g,'-')
  const path=user.id+'/'+Date.now()+'-'+safeName
  const {error:uploadError}=await supabase.storage.from('student-cvs').upload(path,cvFile,{contentType:cvFile.type,upsert:false})
  if(uploadError){setError(uploadError.message);setCvBusy(false);return}
  const {error:updateError}=await supabase.from('profiles').update({cv_path:path,updated_at:new Date().toISOString()}).eq('id',user.id)
  if(updateError){setError(updateError.message);await supabase.storage.from('student-cvs').remove([path])}
  else{setProfile(p=>p?{...p,cv_path:path}:p);setCvFile(null);setMessage('Your CV has been uploaded securely.')}
  setCvBusy(false)
 }
 async function openCv(){
  if(!supabase||!profile?.cv_path)return
  const {data,error:e}=await supabase.storage.from('student-cvs').createSignedUrl(profile.cv_path,300)
  if(e)setError(e.message);else if(data?.signedUrl)window.open(data.signedUrl,'_blank','noopener,noreferrer')
 }
 async function changePassword(e:FormEvent){e.preventDefault();if(!supabase)return;setError('');setMessage('');if(newPassword.length<8){setError('Use at least 8 characters for your new password.');return}if(newPassword!==confirmPassword){setError('The new passwords do not match.');return}setPasswordSaving(true);const {error:e2}=await supabase.auth.updateUser({password:newPassword});if(e2)setError(e2.message);else{setMessage('Your password has been changed successfully.');setNewPassword('');setConfirmPassword('')}setPasswordSaving(false)}
 async function submitDeletionRequest(){
  if(!supabase)return
  if(deletionReason.trim().length<10){setError('Please explain your request in at least 10 characters.');return}
  setDeletionBusy(true);setError('');setMessage('')
  const {data:{user}}=await supabase.auth.getUser()
  if(!user){setDeletionBusy(false);navigate('/login');return}
  const {data,error:e}=await supabase.from('account_deletion_requests').insert({user_id:user.id,reason:deletionReason.trim(),status:'pending_review'}).select('id,status,requested_at').single()
  if(e)setError(e.message);else{setDeletionRequest(data);setDeletionReason('');setMessage('Your account closure request has been submitted. You can cancel it while it is awaiting review.')}
  setDeletionBusy(false)
 }
 async function cancelDeletionRequest(){
  if(!supabase||!deletionRequest)return
  setDeletionBusy(true);setError('');setMessage('')
  const {error:e}=await supabase.from('account_deletion_requests').update({status:'cancelled'}).eq('id',deletionRequest.id).eq('status','pending_review')
  if(e)setError(e.message);else{setDeletionRequest(null);setMessage('Your account closure request has been cancelled.')}
  setDeletionBusy(false)
 }
 async function signOut(){await supabase?.auth.signOut();navigate('/login',{replace:true})}
 if(loading)return <div className="loading-screen">Loading account settings…</div>
 if(!profile)return <div className="settings-page"><p>We could not load your account. Please sign in again.</p><Link to="/login">Go to sign in</Link></div>
 return <main className="settings-page"><div className="settings-top"><Link to={backPath} className="settings-back"><ArrowLeft size={16}/> Back to workspace</Link><span className="settings-brand">TASKBRIDGE <b>AI</b></span></div><div className="settings-heading"><div className="eyebrow">YOUR ACCOUNT</div><h1>Account settings</h1><p>Manage your personal information, password and sign-in session.</p></div>{error&&<div className="form-error">{error}</div>}{message&&<div className="form-success">{message}</div>}<section className="settings-card"><div className="settings-card-heading"><span><UserRound/></span><div><h2>Personal information</h2><p>Keep your profile accurate so opportunities can find you.</p></div></div><form onSubmit={saveProfile} className="settings-form"><label>Full name<input required value={profile.full_name||''} onChange={e=>update('full_name',e.target.value)}/></label><label>Email address<input value={profile.email||''} disabled/><small>Email changes require a separate verification process.</small></label><label>Phone number<input value={profile.phone||''} onChange={e=>update('phone',e.target.value)} placeholder="Add your phone number"/></label><label>University<select value={profile.university_id||''} onChange={e=>update('university_id',e.target.value||null)}><option value="">Select your university</option>{universities.map(u=><option key={u.id} value={u.id}>{u.name}{u.state?` — ${u.state}`:''}</option>)}</select></label><label>Department<input value={profile.department||''} onChange={e=>update('department',e.target.value)} placeholder="Your department"/></label><label>Portfolio or LinkedIn URL<input type="url" value={profile.portfolio_url||''} onChange={e=>update('portfolio_url',e.target.value)} placeholder="https://…"/></label><label>Academic level<select value={profile.academic_level||''} onChange={e=>update('academic_level',e.target.value)}><option value="">Select academic level</option>{['100 Level','200 Level','300 Level','400 Level','500 Level','600 Level','Graduate','Other'].map(v=><option key={v}>{v}</option>)}</select></label><div className="settings-form-actions"><button className="btn btn-primary" disabled={saving}><Save size={16}/>{saving?'Saving…':'Save changes'}</button></div></form></section><section className="settings-card"><div className="settings-card-heading"><span><UserRound/></span><div><h2>CV & professional profile</h2><p>Upload a CV recruiters can review when considering your applications.</p></div></div><div className="settings-form"><label>Upload CV (PDF or Word, up to 5 MB)<input type="file" accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={e=>setCvFile(e.target.files?.[0]||null)}/></label><div className="settings-form-actions"><button type="button" className="btn btn-primary" disabled={!cvFile||cvBusy} onClick={uploadCv}>{cvBusy?"Uploading…":"Upload CV"}</button>{profile.cv_path&&<button type="button" className="btn" onClick={openCv}>View current CV</button>}</div></div></section><section className="settings-card"><div className="settings-card-heading"><span><KeyRound/></span><div><h2>Change password</h2><p>Choose a strong password you do not use on other websites.</p></div></div><form onSubmit={changePassword} className="settings-form"><label>New password<input type="password" autoComplete="new-password" minLength={8} required value={newPassword} onChange={e=>setNewPassword(e.target.value)} placeholder="At least 8 characters"/></label><label>Confirm new password<input type="password" autoComplete="new-password" minLength={8} required value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} placeholder="Enter the new password again"/></label><div className="settings-form-actions"><button className="btn btn-primary" disabled={passwordSaving}><ShieldCheck size={16}/>{passwordSaving?'Updating…':'Update password'}</button></div></form></section><section className="settings-card settings-danger"><div className="settings-card-heading"><span><ShieldCheck/></span><div><h2>Close your account</h2><p>Submit a request for the team to review. Your account is not deleted automatically, and you can cancel while the request is pending.</p></div></div>{deletionRequest?<div className="deletion-status"><b>Request status: {deletionRequest.status.replaceAll('_',' ')}</b><small>Submitted {new Date(deletionRequest.requested_at).toLocaleString('en-NG')}</small>{deletionRequest.status==='pending_review'&&<button type="button" onClick={cancelDeletionRequest} disabled={deletionBusy}>Cancel request</button>}</div>:<div className="settings-form"><label>Reason for account closure<textarea rows={4} minLength={10} maxLength={2000} value={deletionReason} onChange={e=>setDeletionReason(e.target.value)} placeholder="Tell us why you want to close your account."/></label><button type="button" className="btn" disabled={deletionBusy||deletionReason.trim().length<10} onClick={submitDeletionRequest}>{deletionBusy?'Submitting…':'Submit account closure request'}</button></div>}</section><section className="settings-signout"><div><b>Sign out of TASKBRIDGE AI</b><p>End your current session on this device.</p></div><button type="button" onClick={signOut}><LogOut size={16}/> Sign out</button></section><p className="settings-footnote"><CheckCircle2 size={14}/> Your account changes are saved securely to your TASKBRIDGE profile.</p></main>
}
