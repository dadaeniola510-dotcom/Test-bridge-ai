import { useEffect,useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft,ClipboardList,UploadCloud,Wallet,CheckCircle2 } from 'lucide-react'
import { supabase } from './lib/supabase'

type Assignment={id:string;status:string;assigned_at:string;due_at:string|null;task:{id:string;title:string;description:string;instructions:string;reward_kobo:number;deadline:string|null}|null}
type Submission={id:string;assignment_id:string;submission_text:string;status:string;submitted_at:string}
type Earning={id:string;amount_kobo:number;status:string;description:string;created_at:string}
type Withdrawal={id:string;amount_kobo:number;status:string;bank_name:string;account_name:string;created_at:string;reviewer_note:string|null}
export default function TasksPage(){
 const [assignments,setAssignments]=useState<Assignment[]>([])
 const [submissions,setSubmissions]=useState<Submission[]>([])
 const [earnings,setEarnings]=useState<Earning[]>([])
 const [withdrawals,setWithdrawals]=useState<Withdrawal[]>([])
 const [availableKobo,setAvailableKobo]=useState(0)
 const [minimumWithdrawalNaira,setMinimumWithdrawalNaira]=useState(1000)
 const [bankName,setBankName]=useState('')
 const [accountNumber,setAccountNumber]=useState('')
 const [accountName,setAccountName]=useState('')
 const [amountNaira,setAmountNaira]=useState('')
 const [payoutReady,setPayoutReady]=useState(false)
 const [payoutStatus,setPayoutStatus]=useState('not_configured')
 const [drafts,setDrafts]=useState<Record<string,string>>({})
 const [busy,setBusy]=useState('')
 const [error,setError]=useState('')
 const [notice,setNotice]=useState('')
 useEffect(()=>{let active=true;async function load(){
  if(!supabase)return
  const {data:{session}}=await supabase.auth.getSession()
  if(!session){location.href='/login';return}
  const [a,s,e,w]=await Promise.all([
   supabase.from('task_assignments').select('id,status,assigned_at,due_at,task:work_tasks(id,title,description,instructions,reward_kobo,deadline)').eq('student_id',session.user.id).order('assigned_at',{ascending:false}),
   supabase.from('task_submissions').select('id,assignment_id,submission_text,status,submitted_at').eq('student_id',session.user.id).order('submitted_at',{ascending:false}),
   supabase.from('earnings_ledger').select('id,amount_kobo,status,description,created_at').eq('student_id',session.user.id).order('created_at',{ascending:false}).limit(20),
   supabase.from('withdrawal_requests').select('id,amount_kobo,status,bank_name,account_name,created_at,reviewer_note').eq('student_id',session.user.id).order('created_at',{ascending:false}).limit(20)
  ])
  if(!active)return
  if(a.error)setError(a.error.message)
  setAssignments((a.data||[]) as unknown as Assignment[])
  setSubmissions((s.data||[]) as Submission[])
  setEarnings((e.data||[]) as Earning[]);setWithdrawals((w.data||[]) as Withdrawal[])
  const {data:{session:currentSession}}=await supabase.auth.getSession()
  if(currentSession){
   const headers={Authorization:`Bearer ${currentSession.access_token}`}
   const [wr,pr]=await Promise.all([fetch('/api/withdrawals/manage',{headers}),fetch('/api/bachs/payout-setup',{headers})])
   const wp=await wr.json();const pp=await pr.json()
   if(wr.ok){setAvailableKobo(Number(wp.availableKobo||0));setMinimumWithdrawalNaira(Math.max(0,Number(wp.minimumWithdrawalKobo??100000)/100))}
   if(pr.ok){setPayoutReady(Boolean(pp.payoutReady));setPayoutStatus(String(pp.status||'not_configured'))}
   const payoutReturn=new URLSearchParams(location.search).get('payout')
   if(payoutReturn==='refresh'){
    const fresh=await fetch('/api/bachs/payout-setup',{method:'POST',headers})
    const freshData=await fresh.json()
    if(fresh.ok&&freshData.setupUrl){location.assign(freshData.setupUrl);return}
    setError(freshData.error||'Could not refresh your Bachs bank setup link.')
   }else if(payoutReturn==='return'){
    setNotice(pp.payoutReady?'Your Bachs bank account is ready for payouts.':'Bachs returned you to TaskBridge. If you just added your bank, refresh the page to confirm it is ready.')
   }
  }
 }load();return()=>{active=false}},[])
 async function setupBachsPayout(){
  if(!supabase)return
  setBusy('payout-setup');setError('');setNotice('')
  try{
   const {data:{session}}=await supabase.auth.getSession()
   if(!session)throw new Error('Sign in again to continue.')
   const response=await fetch('/api/bachs/payout-setup',{method:'POST',headers:{Authorization:`Bearer ${session.access_token}`}})
   const payload=await response.json()
   if(!response.ok)throw new Error(payload.error||'Could not start Bachs bank setup.')
   if(payload.setupUrl)location.assign(payload.setupUrl)
   else throw new Error('Bachs did not return a bank setup link.')
  }catch(e){setError(e instanceof Error?e.message:'Could not start Bachs bank setup.')}
  setBusy('')
 }
 async function requestBachsWithdrawal(){
  if(!supabase)return
  setBusy('withdrawal');setError('');setNotice('')
  try{
   const {data:{session}}=await supabase.auth.getSession()
   if(!session)throw new Error('Sign in again to continue.')
   const response=await fetch('/api/bachs/request-payout',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${session.access_token}`},body:JSON.stringify({amountNaira})})
   const payload=await response.json()
   if(!response.ok)throw new Error(payload.error||'Could not start Bachs payout.')
   setNotice(payload.message||'Your payout is being processed by Bachs.')
   setAmountNaira('')
   const [rows,balanceResponse]=await Promise.all([
    supabase.from('withdrawal_requests').select('id,amount_kobo,status,bank_name,account_name,created_at,reviewer_note').eq('student_id',session.user.id).order('created_at',{ascending:false}).limit(20),
    fetch('/api/withdrawals/manage',{headers:{Authorization:`Bearer ${session.access_token}`}})
   ])
   setWithdrawals((rows.data||[]) as Withdrawal[])
   const balancePayload=await balanceResponse.json();if(balanceResponse.ok)setAvailableKobo(Number(balancePayload.availableKobo||0))
  }catch(e){setError(e instanceof Error?e.message:'Could not start Bachs payout.')}
  setBusy('')
 }
 async function requestWithdrawal(){
  if(!supabase)return
  setBusy('withdrawal');setError('');setNotice('')
  try{
   const {data:{session}}=await supabase.auth.getSession()
   if(!session)throw new Error('Sign in again to continue.')
   const response=await fetch('/api/withdrawals/manage',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${session.access_token}`},body:JSON.stringify({amountNaira,bankName,accountNumber,accountName})})
   const payload=await response.json()
   if(!response.ok)throw new Error(payload.error||'Could not submit withdrawal request.')
   setNotice('Withdrawal request submitted. Finance will review and process your bank transfer.')
   setAmountNaira('');setBankName('');setAccountNumber('');setAccountName('')
   const {data}=await supabase.from('withdrawal_requests').select('id,amount_kobo,status,bank_name,account_name,created_at,reviewer_note').eq('student_id',session.user.id).order('created_at',{ascending:false}).limit(20)
   setWithdrawals((data||[]) as Withdrawal[])
   const balanceResponse=await fetch('/api/withdrawals/manage',{headers:{Authorization:`Bearer ${session.access_token}`}});const balancePayload=await balanceResponse.json();if(balanceResponse.ok)setAvailableKobo(Number(balancePayload.availableKobo||0))
  }catch(e){setError(e instanceof Error?e.message:'Could not submit withdrawal request.')}
  setBusy('')
 }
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
 const available=availableKobo
 return <main className="tasks-page"><header><Link to="/workspace"><ArrowLeft size={17}/> Back to workspace</Link><span>MANAGED WORK</span></header><section className="tasks-hero"><div className="eyebrow">TASKBRIDGE WORKSPACE</div><h1>Do the work.<br/><em>Earn with proof.</em></h1><p>Complete assigned tasks, submit your work for review, and track approved earnings.</p><div className="tasks-earnings"><Wallet/><small>AVAILABLE EARNINGS</small><strong>₦{(available/100).toLocaleString('en-NG')}</strong></div></section>
 {error&&<div className="form-error">{error}</div>}{notice&&<div className="credits-notice"><CheckCircle2/>{notice}</div>}
 <section className="tasks-list"><div className="eyebrow">YOUR ASSIGNMENTS</div><h2>Assigned tasks</h2>{assignments.length?assignments.map(a=>{const submitted=submissions.some(s=>s.assignment_id===a.id&&['submitted','approved'].includes(s.status));const latest=submissions.find(s=>s.assignment_id===a.id);return <article className="task-card" key={a.id}><div className="task-card-top"><span className="status-chip">{a.status.replaceAll('_',' ')}</span><b>₦{((a.task?.reward_kobo||0)/100).toLocaleString('en-NG')} reward</b></div><h3>{a.task?.title||'Assigned task'}</h3><p>{a.task?.description||a.task?.instructions||'Task instructions will be provided by the task manager.'}</p>{a.due_at&&<small>Due: {new Date(a.due_at).toLocaleString()}</small>}{latest&&<div className="task-review-state">Latest submission: <b>{latest.status.replaceAll('_',' ')}</b></div>}{!submitted&&<div className="task-submit"><textarea value={drafts[a.id]||''} onChange={e=>setDrafts(prev=>({...prev,[a.id]:e.target.value}))} placeholder="Describe your completed work and include links or references…"/><button disabled={busy===a.id} onClick={()=>submit(a.id)}><UploadCloud size={16}/>{busy===a.id?'Submitting…':'Submit task'}</button></div>}</article>}):<div className="empty-state"><ClipboardList/><b>No tasks assigned yet</b><p>When a Task Manager assigns work to you, it will appear here.</p></div>}</section>
 <section className="tasks-list"><div className="eyebrow">EARNINGS HISTORY</div><h2>Your approved earnings</h2>{earnings.length?earnings.map(e=><div className="credit-transaction" key={e.id}><div><b>{e.description}</b><small>{new Date(e.created_at).toLocaleString()}</small></div><strong>₦{(e.amount_kobo/100).toLocaleString('en-NG')}</strong><span>{e.status}</span></div>):<p className="empty-state">Approved task earnings will appear here.</p>}</section><section className="tasks-list"><div className="eyebrow">WITHDRAW YOUR EARNINGS</div><h2>Request a bank withdrawal</h2><p className="admin-hint">Minimum withdrawal ₦{minimumWithdrawalNaira.toLocaleString('en-NG')}. Requests are checked against your available earnings. Transfers are processed manually by Finance until Bachs Connect payouts are enabled.</p><div className="payout-setup-card"><div><b>{payoutReady?'Bachs bank payout is connected':'Connect your bank through Bachs'}</b><small>{payoutReady?'Your bank destination is ready. Approved earnings can now be sent to your bank.':payoutStatus==='pending_bank'?'Finish adding your bank on the secure Bachs page.':'Set up your payout account once. Your bank details are entered securely on Bachs, not stored on TaskBridge.'}</small></div><span className={'status-chip '+(payoutReady?'active':'pending')}>{payoutReady?'ready':payoutStatus.replaceAll('_',' ')}</span>{!payoutReady&&<button className="learning-enroll" disabled={busy==='payout-setup'} onClick={setupBachsPayout}>{busy==='payout-setup'?'Opening Bachs…':'Set up Bachs bank payouts'}</button>}</div><div className="withdrawal-form"><label>Amount (₦)<input type="number" min={minimumWithdrawalNaira} step="1" value={amountNaira} onChange={e=>setAmountNaira(e.target.value)} placeholder="1000"/></label>{payoutReady?<button className="learning-enroll" disabled={busy==='withdrawal'||Number(amountNaira)<minimumWithdrawalNaira||Number(amountNaira)*100>available} onClick={requestBachsWithdrawal}>{busy==='withdrawal'?'Sending to Bachs…':'Withdraw to my bank'}</button>:<><label>Bank name<input value={bankName} onChange={e=>setBankName(e.target.value)} placeholder="e.g. Moniepoint"/></label><label>Account name<input value={accountName} onChange={e=>setAccountName(e.target.value)} placeholder="Name on bank account"/></label><label>10-digit account number<input inputMode="numeric" maxLength={10} value={accountNumber} onChange={e=>setAccountNumber(e.target.value.replace(/\\D/g,'').slice(0,10))} placeholder="0123456789"/></label><button className="learning-enroll" disabled={busy==='withdrawal'||Number(amountNaira)<1000||Number(amountNaira)*100>available||!bankName||!accountName||accountNumber.length!==10} onClick={requestWithdrawal}>{busy==='withdrawal'?'Submitting…':'Request manual withdrawal'}</button></>}</div><h3>Withdrawal history</h3>{withdrawals.length?withdrawals.map(w=><div className="credit-transaction" key={w.id}><div><b>{w.bank_name} · {w.account_name}</b><small>{new Date(w.created_at).toLocaleString()} {w.reviewer_note||''}</small></div><strong>₦{(w.amount_kobo/100).toLocaleString('en-NG')}</strong><span>{w.status}</span></div>):<p className="empty-state">Your withdrawal requests will appear here.</p>}</section>
 </main>
}
