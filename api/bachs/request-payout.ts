declare const process: { env: Record<string,string|undefined> }
import { createClient } from '@supabase/supabase-js'
type Req={method?:string;headers:Record<string,string|string[]|undefined>;body?:any}
type Res={status:(code:number)=>Res;json:(body:unknown)=>void}
const money=(kobo:number)=>(kobo/100).toFixed(2)
export default async function handler(req:Req,res:Res){
 if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'})
 try{
  const h=req.headers.authorization,auth=Array.isArray(h)?h[0]:h,token=auth?.startsWith('Bearer ')?auth.slice(7):''
  if(!token)return res.status(401).json({error:'Sign in to continue.'})
  const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY,bachsKey=process.env.BACHS_API_KEY
  if(!url||!key||!bachsKey)return res.status(500).json({error:'Supabase and Bachs server environment variables are required.'})
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}})
  const {data:{user},error:authError}=await db.auth.getUser(token)
  if(authError||!user)return res.status(401).json({error:'Your session has expired.'})
  const amountKobo=Math.round(Number(req.body?.amountNaira)*100)
  const {data:minimumSetting}=await db.from('platform_settings').select('value').eq('key','minimum_withdrawal_kobo').maybeSingle()
  const minimumWithdrawalKobo=Math.max(0,Number(minimumSetting?.value??100000))
  if(!Number.isSafeInteger(amountKobo)||amountKobo<minimumWithdrawalKobo)return res.status(400).json({error:`Minimum withdrawal is ₦${(minimumWithdrawalKobo/100).toLocaleString('en-NG')}.`})
  const {data:account}=await db.from('student_payout_accounts').select('bachs_account_id,payout_destination_id,payout_ready').eq('user_id',user.id).maybeSingle()
  if(!account?.payout_ready||!account.payout_destination_id)return res.status(409).json({error:'Connect and verify your bank with Bachs before requesting an automatic payout.'})
  const {data:request,error:requestError}=await db.rpc('api_create_bachs_withdrawal',{p_student_id:user.id,p_amount_kobo:amountKobo})
  if(requestError)return res.status(400).json({error:requestError.message})
  const requestId=String(request.id)
  const environment=process.env.BACHS_ENV==='live'?'live':'sandbox'
  const base=environment==='live'?'https://api.bachs.io':'https://sandbox-api.bachs.io'
  const transferResponse=await fetch(`${base}/v1/transfers`,{method:'POST',headers:{Authorization:`Bearer ${bachsKey}`,'Content-Type':'application/json',Accept:'application/json','Idempotency-Key':`taskbridge-${requestId}-fund`},body:JSON.stringify({destination:account.bachs_account_id,amount:money(amountKobo),currency:'NGN',description:'TASKBRIDGE student earnings withdrawal'})})
  const transfer=await transferResponse.json().catch(()=>({}))
  if(!transferResponse.ok||typeof transfer.id!=='string'){
   if(transferResponse.status>=500){
    await db.from('withdrawal_requests').update({status:'processing',provider_reference:`TBW-${requestId}`,reviewer_note:'Bachs transfer response was uncertain. Funds remain reserved while the platform reconciles the idempotent transfer.'}).eq('id',requestId).eq('status','pending')
    return res.status(202).json({status:'processing',message:'Bachs is reconciling your transfer. Your earnings remain reserved to prevent duplicate payment.'})
   }
   await db.rpc('api_fail_bachs_withdrawal',{p_request_id:requestId,p_note:transfer?.message||'Bachs could not fund the connected payout account.'})
   return res.status(502).json({error:transfer?.message||'Could not transfer your earnings to your Bachs payout account.'})
  }
  const payoutResponse=await fetch(`${base}/v1/payouts`,{method:'POST',headers:{Authorization:`Bearer ${bachsKey}`,'X-Account-Id':account.bachs_account_id,'Content-Type':'application/json',Accept:'application/json','Idempotency-Key':`taskbridge-${requestId}-payout`},body:JSON.stringify({destination:account.payout_destination_id,amount:money(amountKobo),reference:`TBW-${requestId}`,narration:'TB earnings'})})
  const payout=await payoutResponse.json().catch(()=>({}))
  if(!payoutResponse.ok||typeof payout.id!=='string'){
   if(payoutResponse.status>=500){
    await db.from('withdrawal_requests').update({status:'processing',provider_transfer_id:transfer.id,provider_reference:`TBW-${requestId}`,reviewer_note:'Bachs payout response was uncertain. The transfer is recorded; the payout is being reconciled by its idempotent reference.'}).eq('id',requestId).eq('status','pending')
    return res.status(202).json({status:'processing',message:'Bachs is confirming the payout request. Your earnings remain reserved while it is reconciled.'})
   }
   const sweep=await fetch(`${base}/v1/transfers`,{method:'POST',headers:{Authorization:`Bearer ${bachsKey}`,'X-Account-Id':account.bachs_account_id,'Content-Type':'application/json',Accept:'application/json','Idempotency-Key':`taskbridge-${requestId}-sweep`},body:JSON.stringify({destination:'self',amount:money(amountKobo),currency:'NGN',description:'Return failed TASKBRIDGE withdrawal'})})
   const sweepData=await sweep.json().catch(()=>({}))
   if(sweep.ok&&sweepData.id){
    await db.rpc('api_fail_bachs_withdrawal',{p_request_id:requestId,p_note:payout?.message||'Bachs payout was refused; funds were returned to the platform.'})
    return res.status(502).json({error:payout?.message||'Bachs could not complete the payout. Your earnings have been released back to your wallet.'})
   }
   await db.from('withdrawal_requests').update({status:'processing',provider_transfer_id:transfer.id,reviewer_note:'Payout creation needs reconciliation. The transfer succeeded; the connected account funds were not swept back.'}).eq('id',requestId).eq('status','pending')
   return res.status(202).json({status:'processing',message:'Your payout needs a manual Bachs reconciliation. Your earnings remain reserved to prevent duplicate payment.'})
  }
  const {error:updateError}=await db.from('withdrawal_requests').update({status:'processing',provider:'bachs_connect',provider_reference:payout.id,provider_transfer_id:transfer.id,reviewer_note:'Payout accepted by Bachs; awaiting payout.paid confirmation.'}).eq('id',requestId).eq('status','pending')
  if(updateError)return res.status(202).json({status:'processing',message:'Bachs accepted the payout; the platform is reconciling its reference.'})
  return res.status(202).json({status:'processing',payoutReference:payout.id,message:'Your payout has been sent to Bachs and is awaiting bank confirmation.'})
 }catch(error){return res.status(500).json({error:error instanceof Error?error.message:'Could not start Bachs payout.'})}
}
