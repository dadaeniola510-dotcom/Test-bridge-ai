declare const process: { env: Record<string,string|undefined> }
import { createClient } from '@supabase/supabase-js'
type Req={method?:string;headers:Record<string,string|string[]|undefined>}
type Res={status:(code:number)=>Res;json:(body:unknown)=>void}
export default async function handler(req:Req,res:Res){
 if(!['GET','POST'].includes(req.method||''))return res.status(405).json({error:'Method not allowed'})
 try{
  const h=req.headers.authorization,auth=Array.isArray(h)?h[0]:h,token=auth?.startsWith('Bearer ')?auth.slice(7):''
  if(!token)return res.status(401).json({error:'Sign in to continue.'})
  const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY,bachsKey=process.env.BACHS_API_KEY,appUrl=process.env.APP_URL
  if(!url||!key)return res.status(500).json({error:'Supabase server configuration is incomplete.'})
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}})
  const {data:{user},error:authError}=await db.auth.getUser(token)
  if(authError||!user)return res.status(401).json({error:'Your session has expired.'})
  const {data:profile}=await db.from('profiles').select('full_name,email,account_status,email_verified_at').eq('id',user.id).maybeSingle()
  if(profile?.account_status!=='approved'||!profile.email_verified_at)return res.status(403).json({error:'Verify your email and wait for account approval before setting up payouts.'})
  const {data:existing}=await db.from('student_payout_accounts').select('bachs_account_id,status,payout_destination_id,payout_ready').eq('user_id',user.id).maybeSingle()
  const environment=process.env.BACHS_ENV==='live'?'live':'sandbox'
  const base=environment==='live'?'https://api.bachs.io':'https://sandbox-api.bachs.io'
  if(req.method==='GET'){
   if(!existing)return res.status(200).json({configured:false,payoutReady:false,status:'not_configured'})
   if(!bachsKey)return res.status(200).json({configured:true,payoutReady:existing.payout_ready,status:existing.status})
   const response=await fetch(`${base}/v1/payouts/destinations`,{headers:{Authorization:`Bearer ${bachsKey}`,'X-Account-Id':existing.bachs_account_id,Accept:'application/json'}})
   const payload=await response.json().catch(()=>({}))
   if(!response.ok)return res.status(502).json({error:payload?.message||'Could not refresh your Bachs payout destination.'})
   const items=Array.isArray(payload.items)?payload.items:Array.isArray(payload.data)?payload.data:[]
   const destination=items.find((item:any)=>item.is_usable===true)||items.find((item:any)=>item.status==='active'||item.status==='approved')
   if(destination?.id){
    await db.from('student_payout_accounts').update({payout_destination_id:destination.id,payout_ready:true,status:'ready',updated_at:new Date().toISOString()}).eq('user_id',user.id)
    return res.status(200).json({configured:true,payoutReady:true,status:'ready',destinationLast4:String(destination.account_number_last4||destination.last4||'').slice(-4)})
   }
   await db.from('student_payout_accounts').update({payout_ready:false,status:'pending_bank',updated_at:new Date().toISOString()}).eq('user_id',user.id)
   return res.status(200).json({configured:true,payoutReady:false,status:'pending_bank'})
  }
  if(!bachsKey||!appUrl)return res.status(500).json({error:'Add BACHS_API_KEY and APP_URL to Vercel before setting up Bachs payouts.'})
  let accountId=existing?.bachs_account_id
  if(!accountId){
   const name=String(profile.full_name||user.email||'TaskBridge Student').trim().split(/\s+/)
   const firstName=name[0]||'TaskBridge'
   const lastName=name.slice(1).join(' ')||'Student'
   const created=await fetch(`${base}/v1/accounts`,{method:'POST',headers:{Authorization:`Bearer ${bachsKey}`,'Content-Type':'application/json',Accept:'application/json','Idempotency-Key':`taskbridge-student-${user.id}`},body:JSON.stringify({
    contact_email:user.email,
    display_name:profile.full_name||user.email,
    first_name:firstName,
    last_name:lastName,
    country:'NG',
    entity_type:'individual',
    capabilities:{payouts:{requested:true}},
    responsibilities:{losses:{collector:'platform'},fees:{collector:'platform'}},
    dashboard:'none'
   })})
   const account=await created.json().catch(()=>({}))
   if(!created.ok||typeof account.id!=='string')return res.status(502).json({error:account?.message||'Bachs could not create your connected payout account.'})
   accountId=account.id
   const {error:saveError}=await db.from('student_payout_accounts').insert({user_id:user.id,bachs_account_id:accountId,status:'pending_bank',payout_ready:false})
   if(saveError)return res.status(500).json({error:'Bachs account was created but could not be linked to your profile. Contact support.'})
  }
  const link=await fetch(`${base}/v1/accounts/${encodeURIComponent(accountId)}/account-links`,{method:'POST',headers:{Authorization:`Bearer ${bachsKey}`,'Content-Type':'application/json',Accept:'application/json','Idempotency-Key':`taskbridge-bank-link-${user.id}-${Date.now()}`},body:JSON.stringify({type:'payout_destination',refresh_url:`${appUrl.replace(/\/$/,'')}/tasks?payout=refresh`,return_url:`${appUrl.replace(/\/$/,'')}/tasks?payout=return`})})
  const linkData=await link.json().catch(()=>({}))
  if(!link.ok||typeof linkData.url!=='string')return res.status(502).json({error:linkData?.message||'Could not create the secure Bachs bank setup link.'})
  return res.status(200).json({setupUrl:linkData.url,status:'pending_bank'})
 }catch(error){return res.status(500).json({error:error instanceof Error?error.message:'Bachs payout setup failed.'})}
}
