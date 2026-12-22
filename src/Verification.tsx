import { useEffect,useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft,ShieldCheck,CheckCircle2,ArrowUpRight,UploadCloud,FileCheck2 } from 'lucide-react'
import { supabase } from './lib/supabase'

type Verification={id:string;verification_type:string;amount_kobo:number;status:string;created_at:string;reviewer_note:string|null;evidence_urls:string[]}
export default function VerificationPage(){
 const [rows,setRows]=useState<Verification[]>([])
 const [email,setEmail]=useState('')
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const [notice,setNotice]=useState('')
 const [evidence,setEvidence]=useState<File|null>(null)
 const [uploading,setUploading]=useState(false)
 const [verificationFeeKobo,setVerificationFeeKobo]=useState(5000000)
 useEffect(()=>{let active=true;async function load(){
  if(!supabase)return
  const {data:{session}}=await supabase.auth.getSession()
  if(!session){location.href='/login';return}
  const pricing=await fetch('/api/verification/settings',{headers:{Authorization:`Bearer ${session.access_token}`}}).catch(()=>null)
  if(pricing?.ok){const price=await pricing.json();setVerificationFeeKobo(Number(price.verificationFeeKobo||5000000))}
  setEmail(session.user.email||'')
  const {data,error}=await supabase.from('student_verifications').select('id,verification_type,amount_kobo,status,created_at,reviewer_note,evidence_urls').eq('student_id',session.user.id).order('created_at',{ascending:false}).limit(10)
  if(!active)return
  if(error)setError(error.message)
  setRows((data||[]) as Verification[])
  const payment=new URLSearchParams(location.search).get('payment')
  if(payment==='return')setNotice('Payment submitted. Your verification will move to review after Bachs confirms the payment.')
  if(payment==='cancelled')setNotice('Checkout was cancelled. No verification payment was recorded.')
 }load();return()=>{active=false}},[])
 async function start(){
  if(!supabase)return
  setBusy(true);setError('');setNotice('')
  try{
   const {data:{session}}=await supabase.auth.getSession()
   if(!session)throw new Error('Sign in again to continue.')
   const response=await fetch('/api/bachs/create-verification-checkout',{method:'POST',headers:{Authorization:`Bearer ${session.access_token}`}})
   const payload=await response.json()
   if(!response.ok)throw new Error(payload.error||'Could not start verification checkout.')
   if(payload.checkoutUrl)location.assign(payload.checkoutUrl)
   else throw new Error('Bachs did not return a checkout link.')
  }catch(e){setError(e instanceof Error?e.message:'Something went wrong.')}
  finally{setBusy(false)}
 }
 async function uploadEvidence(){
  if(!supabase||!evidence)return
  const currentVerification=rows.find(r=>r.status==='pending_review')
  if(!currentVerification){setError('Complete the verification payment before uploading evidence.');return}
  if(!['image/jpeg','image/png','application/pdf'].includes(evidence.type)||evidence.size>10*1024*1024){setError('Upload a JPG, PNG or PDF file up to 10 MB.');return}
  setUploading(true);setError('');setNotice('')
  try{
   const {data:{session}}=await supabase.auth.getSession()
   if(!session)throw new Error('Sign in again to continue.')
   const ext=evidence.name.split('.').pop()?.toLowerCase()||'bin'
   const path=`${session.user.id}/${currentVerification.id}/identity-${crypto.randomUUID()}.${ext}`
   const {error:uploadError}=await supabase.storage.from('verification-evidence').upload(path,evidence,{contentType:evidence.type,upsert:false})
   if(uploadError)throw uploadError
   const response=await fetch('/api/verification/evidence',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${session.access_token}`},body:JSON.stringify({verificationId:currentVerification.id,path})})
   const payload=await response.json()
   if(!response.ok)throw new Error(payload.error||'Could not attach your document.')
   setEvidence(null);setNotice('Your identity document has been uploaded securely. The review team can now inspect it.')
   const {data}=await supabase.from('student_verifications').select('id,verification_type,amount_kobo,status,created_at,reviewer_note,evidence_urls').eq('student_id',session.user.id).order('created_at',{ascending:false}).limit(10)
   setRows((data||[]) as Verification[])
  }catch(e){setError(e instanceof Error?e.message:'Could not upload evidence.')}
  setUploading(false)
 }
 const current=rows.find(r=>r.status==='pending_payment'||r.status==='pending_review')||rows[0]
 return <main className="verification-page"><header><Link to="/workspace"><ArrowLeft size={17}/> Back to workspace</Link><span>{email}</span></header><section className="verification-hero"><div className="eyebrow">TASKBRIDGE VERIFIED</div><ShieldCheck size={38}/><h1>Build trust.<br/><em>Stand out.</em></h1><p>Complete the verification process to strengthen your TaskBridge profile and help opportunity providers recognise your identity.</p><div className="verification-price"><small>ONE-TIME VERIFICATION FEE</small><strong>₦{(verificationFeeKobo/100).toLocaleString('en-NG')}</strong><span>Paid securely through Bachs</span></div></section>
 {notice&&<div className="credits-notice"><CheckCircle2/>{notice}</div>}{error&&<div className="form-error">{error}</div>}
 <section className="verification-card"><div><div className="eyebrow">YOUR VERIFICATION STATUS</div><h2>{current?current.status.replaceAll('_',' '):'Not started'}</h2><p>{current?.status==='approved'?'Your verification has been approved.':current?.status==='pending_review'?'Your payment is confirmed and your request is waiting for review.':current?.status==='rejected'?'Your request was not approved. Check the reviewer note and contact support.':current?.status==='pending_payment'?'Complete the payment to submit your verification request.':'Start your verification request when you are ready.'}</p>{current?.reviewer_note&&<p className="reviewer-note">Reviewer note: {current.reviewer_note}</p>}</div><span className={'status-chip '+(current?.status||'pending')}>{current?.status?.replaceAll('_',' ')||'Not started'}</span></section>
 {(!current||current.status==='pending_payment'||current.status==='rejected')&&<button className="btn btn-orange verification-start" disabled={busy} onClick={start}>{busy?'Preparing secure checkout…':current?.status==='rejected'?'Submit a new verification request':'Pay ₦50,000 and continue'} <ArrowUpRight size={16}/></button>}{current?.status==='pending_review'&&<section className="verification-upload"><div><FileCheck2/><b>Submit your identity document</b><p>Upload a clear image or PDF of the identity document requested by the verification team. Your file is private and only visible to you and authorised reviewers.</p></div>{current.evidence_urls?.length?<div className="evidence-status"><CheckCircle2/> Evidence received — awaiting review.</div>:<><label className="evidence-picker">Choose JPG, PNG or PDF (max 10 MB)<input type="file" accept="image/jpeg,image/png,application/pdf" onChange={e=>setEvidence(e.target.files?.[0]||null)}/></label><button className="btn btn-primary" disabled={!evidence||uploading} onClick={uploadEvidence}><UploadCloud size={16}/>{uploading?'Uploading securely…':'Upload identity document'}</button></>}</section>}
 <section className="verification-steps"><h2>What happens next?</h2><ol><li><b>Pay the verification fee</b><span>Complete the secure Bachs checkout.</span></li><li><b>Identity review</b><span>Our verification team reviews your submitted information.</span></li><li><b>Verification decision</b><span>Your status changes to approved or rejected with a review note.</span></li></ol></section>
 </main>
}
