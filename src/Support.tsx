import { useEffect,useState,type FormEvent } from 'react'
import { Link,useNavigate } from 'react-router-dom'
import { ArrowLeft, Bell, CheckCircle2, LifeBuoy, Send } from 'lucide-react'
import { supabase } from './lib/supabase'

type Ticket={id:string;subject:string;category:string;priority:string;status:string;message:string;staff_reply:string|null;created_at:string;updated_at:string}
type Notice={id:string;title:string;body:string;category:string;read_at:string|null;created_at:string}
export default function SupportPage(){
 const [tickets,setTickets]=useState<Ticket[]>([])
 const [notices,setNotices]=useState<Notice[]>([])
 const [subject,setSubject]=useState('')
 const [category,setCategory]=useState('general')
 const [message,setMessage]=useState('')
 const [loading,setLoading]=useState(true)
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const [success,setSuccess]=useState('')
 const [supportEmail,setSupportEmail]=useState('support@taskbridge.ai')
 const navigate=useNavigate()
 async function load(){
  if(!supabase)return
  const {data:{session}}=await supabase.auth.getSession()
  if(!session){navigate('/login',{replace:true});return}
  const statusResponse=await fetch('/api/platform/status').catch(()=>null)
  if(statusResponse?.ok){const status=await statusResponse.json();if(status.supportEmail)setSupportEmail(String(status.supportEmail))}
  const [t,n]=await Promise.all([
   supabase.from('support_tickets').select('id,subject,category,priority,status,message,staff_reply,created_at,updated_at').eq('user_id',session.user.id).order('created_at',{ascending:false}).limit(50),
   supabase.from('notifications').select('id,title,body,category,read_at,created_at').eq('user_id',session.user.id).order('created_at',{ascending:false}).limit(30)
  ])
  if(t.error)setError(t.error.message);else setTickets((t.data||[]) as Ticket[])
  if(n.error)setError(n.error.message);else setNotices((n.data||[]) as Notice[])
  setLoading(false)
 }
 useEffect(()=>{void load()},[])
 async function createTicket(e:FormEvent){
  e.preventDefault();if(!supabase)return
  setBusy(true);setError('');setSuccess('')
  const {data:{user}}=await supabase.auth.getUser()
  if(!user){setBusy(false);navigate('/login');return}
  const {error:e2}=await supabase.from('support_tickets').insert({user_id:user.id,subject:subject.trim(),category,message:message.trim()})
  if(e2)setError(e2.message);else{setSubject('');setMessage('');setSuccess('Your support request has been sent. You can track replies below.');await load()}
  setBusy(false)
 }
 async function markRead(id:string){
  if(!supabase)return
  const {error:e}=await supabase.from('notifications').update({read_at:new Date().toISOString()}).eq('id',id)
  if(e)setError(e.message);else setNotices(rows=>rows.map(row=>row.id===id?{...row,read_at:new Date().toISOString()}:row))
 }
 if(loading)return <div className="loading-screen">Loading support centre…</div>
 return <main className="support-page"><div className="support-top"><Link to="/workspace"><ArrowLeft size={16}/> Back to workspace</Link><b>TASKBRIDGE <span>AI</span></b></div><div className="support-intro"><div className="eyebrow">HELP & ACCOUNT ACTIVITY</div><h1>Support centre</h1><p>Get help from our team and keep track of important account updates.</p></div>
 {error&&<div className="form-error">{error}</div>}{success&&<div className="form-success">{success}</div>}
 <div className="support-grid"><section className="support-card"><div className="support-card-title"><LifeBuoy/><div><h2>Contact support</h2><p>Tell us what you need help with. Please do not include passwords or payment secrets.</p></div></div><form className="support-form" onSubmit={createTicket}><label>Subject<input required minLength={5} maxLength={160} value={subject} onChange={e=>setSubject(e.target.value)} placeholder="What do you need help with?"/></label><label>Category<select value={category} onChange={e=>setCategory(e.target.value)}>{[['general','General'],['account','Account & sign-in'],['payments','Payments & credits'],['opportunities','Opportunities'],['training','Training'],['tasks','Tasks & earnings'],['verification','Identity verification'],['other','Other']].map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label><label>Message<textarea required minLength={10} maxLength={8000} rows={6} value={message} onChange={e=>setMessage(e.target.value)} placeholder="Explain what happened and what you expected to happen."/></label><button className="btn btn-primary" disabled={busy}>{busy?'Sending…':'Send support request'} <Send size={15}/></button></form></section>
 <section className="support-card"><div className="support-card-title"><Bell/><div><h2>Notifications</h2><p>Account approvals, application updates and support replies.</p></div></div>{notices.length?notices.map(n=><article className={'notice-row '+(!n.read_at?'unread':'')} key={n.id}><div><b>{n.title}</b><p>{n.body}</p><small>{new Date(n.created_at).toLocaleString('en-NG')}</small></div>{!n.read_at&&<button onClick={()=>markRead(n.id)}>Mark read</button>}</article>):<p className="support-empty">You are all caught up. New updates will appear here.</p>}</section></div>
 <section className="support-card support-ticket-list"><h2>Your support requests</h2>{tickets.length?tickets.map(t=><article className="ticket-row" key={t.id}><div className="ticket-meta"><b>{t.subject}</b><span className={'status-chip '+t.status}>{t.status.replaceAll('_',' ')}</span></div><small>{t.category.replaceAll('_',' ')} · Opened {new Date(t.created_at).toLocaleDateString('en-NG')}</small><p>{t.message}</p>{t.staff_reply&&<div className="ticket-reply"><b>TaskBridge support replied</b><p>{t.staff_reply}</p></div>}</article>):<p className="support-empty">You have not contacted support yet.</p>}</section>
 <p className="support-footer"><CheckCircle2 size={14}/> Your support requests and notifications are linked to your signed-in account.</p><p className="support-footer">Need another contact route? <a href={'mailto:'+supportEmail}>{supportEmail}</a></p></main>
}
