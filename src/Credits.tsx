import { useEffect,useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft,ArrowUpRight,CheckCircle2,Clock3,Wallet } from 'lucide-react'
import { supabase } from './lib/supabase'

type Package={id:string;name:string;credits:number;price_kobo:number;sort_order:number}
type Transaction={id:string;type:string;amount:number;balance_after:number;description:string|null;created_at:string}

export default function CreditsPage(){
  const [packages,setPackages]=useState<Package[]>([])
  const [transactions,setTransactions]=useState<Transaction[]>([])
  const [balance,setBalance]=useState(0)
  const [coupon,setCoupon]=useState('')
  const [selected,setSelected]=useState('')
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [notice,setNotice]=useState('')
  const [approved,setApproved]=useState(false)
  const [email,setEmail]=useState('')
  useEffect(()=>{let active=true;async function load(){
    if(!supabase)return
    const {data:{session}}=await supabase.auth.getSession()
    if(!session){location.href='/login';return}
    setEmail(session.user.email||'')
    const [profile,wallet,packageRows,ledger]=await Promise.all([
      supabase.from('profiles').select('account_status').eq('id',session.user.id).maybeSingle(),
      supabase.from('credit_accounts').select('balance').eq('user_id',session.user.id).maybeSingle(),
      supabase.from('credit_packages').select('id,name,credits,price_kobo,sort_order').eq('is_active',true).order('sort_order'),
      supabase.from('credit_transactions').select('id,type,amount,balance_after,description,created_at').eq('user_id',session.user.id).order('created_at',{ascending:false}).limit(12)
    ])
    if(!active)return
    setApproved(profile.data?.account_status==='approved')
    setBalance(Number(wallet.data?.balance||0))
    setPackages((packageRows.data||[]) as Package[])
    setTransactions((ledger.data||[]) as Transaction[])
    if(new URLSearchParams(location.search).get('payment')==='return')setNotice('Your payment is being confirmed. Your credits will appear automatically after Bachs verifies it.')
    if(new URLSearchParams(location.search).get('payment')==='cancelled')setNotice('Checkout was cancelled. No credits have been added.')
  }load();return()=>{active=false}},[])
  async function buy(){
    setError('');setNotice('')
    if(!supabase||!selected){setError('Choose a package first.');return}
    setBusy(true)
    try{
      const {data:{session}}=await supabase.auth.getSession()
      if(!session)throw new Error('Please sign in again.')
      const response=await fetch('/api/bachs/create-checkout',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${session.access_token}`},body:JSON.stringify({packageId:selected,couponCode:coupon})})
      const payload=await response.json()
      if(!response.ok)throw new Error(payload.error||'Could not start checkout.')
      if(payload.status==='paid'){
        setNotice(`Coupon applied successfully. ${payload.credits} credits have been added to your wallet.`)
        const {data}=await supabase.from('credit_accounts').select('balance').eq('user_id',session.user.id).maybeSingle()
        setBalance(Number(data?.balance||0))
        const {data:ledger}=await supabase.from('credit_transactions').select('id,type,amount,balance_after,description,created_at').eq('user_id',session.user.id).order('created_at',{ascending:false}).limit(12)
        setTransactions((ledger||[]) as Transaction[])
      }else if(payload.checkoutUrl){location.assign(payload.checkoutUrl)}
      else throw new Error('The payment provider did not return a checkout link.')
    }catch(e){setError(e instanceof Error?e.message:'Something went wrong.')}
    finally{setBusy(false)}
  }
  return <main className="credits-page"><header><Link to="/workspace" className="credits-back"><ArrowLeft size={17}/> Back to workspace</Link><span>{email}</span></header><section className="credits-hero"><div><div className="eyebrow">YOUR TASKBRIDGE WALLET</div><h1>Credits that move<br/><em>you forward.</em></h1><p>Use credits to apply for selected opportunities and access paid platform services.</p></div><div className="credits-balance"><Wallet/><small>AVAILABLE BALANCE</small><strong>{balance.toLocaleString('en-NG',{maximumFractionDigits:3})}</strong><span>credits</span></div></section>
    {!approved&&<div className="credits-alert"><Clock3/><div><b>Account approval required</b><p>Your email must be verified and your student account approved before you can purchase credits.</p></div></div>}
    {notice&&<div className="credits-notice"><CheckCircle2/>{notice}</div>}{error&&<div className="form-error">{error}</div>}
    <section className="credits-shop"><div className="credits-heading"><div><div className="eyebrow">TOP UP YOUR WALLET</div><h2>Choose a credit package</h2></div><span>10 credits = ₦10,000</span></div><div className="package-grid">{packages.map(p=><button type="button" key={p.id} onClick={()=>setSelected(p.id)} className={'package-card '+(selected===p.id?'package-selected':'')}><small>{p.name}</small><strong>{Number(p.credits).toLocaleString('en-NG')} <i>credits</i></strong><b>₦{(p.price_kobo/100).toLocaleString('en-NG')}</b><span>{selected===p.id?'Selected':'Select package'}</span></button>)}</div>
    <div className="coupon-checkout"><label>Coupon code<input value={coupon} onChange={e=>setCoupon(e.target.value.toUpperCase())} placeholder="Enter coupon code (optional)"/></label><button className="btn btn-orange" disabled={busy||!approved||!selected} onClick={buy}>{busy?'Preparing checkout…':'Continue to secure checkout'} <ArrowUpRight size={16}/></button></div><small className="secure-note">Payments are processed by Bachs. Your wallet is only credited after a signed payment confirmation.</small></section>
    <section className="credits-history"><div className="eyebrow">WALLET ACTIVITY</div><h2>Recent transactions</h2>{transactions.length?transactions.map(t=><div className="credit-transaction" key={t.id}><div><b>{t.description||t.type.replaceAll('_',' ')}</b><small>{new Date(t.created_at).toLocaleString()}</small></div><strong>{t.amount>0?'+':''}{Number(t.amount).toLocaleString('en-NG')} credits</strong><span>{Number(t.balance_after).toLocaleString('en-NG')} balance</span></div>):<p className="empty-state">Your wallet transactions will appear here.</p>}</section>
  </main>
}
