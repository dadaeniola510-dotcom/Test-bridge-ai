declare const process: { env: Record<string,string|undefined> }
import { createClient } from '@supabase/supabase-js'
type Req={method?:string;headers:Record<string,string|string[]|undefined>;body?:any}
type Res={status:(code:number)=>Res;json:(body:unknown)=>void}
export default async function handler(req:Req,res:Res){
 if(!['GET','POST','PATCH'].includes(req.method||''))return res.status(405).json({error:'Method not allowed'})
 try{
  const h=req.headers.authorization,auth=Array.isArray(h)?h[0]:h,token=auth?.startsWith('Bearer ')?auth.slice(7):''
  if(!token)return res.status(401).json({error:'Sign in to continue.'})
  const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY
  if(!url||!key)return res.status(500).json({error:'Server configuration is incomplete.'})
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}})
  const {data:{user},error:authError}=await db.auth.getUser(token)
  if(authError||!user)return res.status(401).json({error:'Your session has expired.'})
  if(req.method==='GET'){
   const [{data:ledger,error:ledgerError},{data:requests,error:requestError}]=await Promise.all([
    db.from('earnings_ledger').select('amount_kobo,entry_type,status').eq('student_id',user.id),
    db.from('withdrawal_requests').select('id,amount_kobo,status,bank_name,account_name,created_at,reviewer_note').eq('student_id',user.id).order('created_at',{ascending:false}).limit(30)
   ])
   if(ledgerError||requestError)return res.status(400).json({error:ledgerError?.message||requestError?.message})
   const earned=(ledger||[]).filter(x=>['earning','adjustment'].includes(x.entry_type)&&x.status==='available').reduce((n,x)=>n+Number(x.amount_kobo),0)
   const reserved=(ledger||[]).filter(x=>x.entry_type==='withdrawal'&&['pending','paid'].includes(x.status)).reduce((n,x)=>n+Number(x.amount_kobo),0)
   const {data:minimumSetting}=await db.from('platform_settings').select('value').eq('key','minimum_withdrawal_kobo').maybeSingle()\n   const minimumWithdrawalKobo=Math.max(0,Number(minimumSetting?.value??100000))\n   return res.status(200).json({availableKobo:Math.max(0,earned-reserved),withdrawals:requests||[],minimumWithdrawalKobo})
  }
  if(req.method==='POST'){
   const amount=Math.round(Number(req.body?.amountNaira)*100)
   const {data:minimumSetting}=await db.from('platform_settings').select('value').eq('key','minimum_withdrawal_kobo').maybeSingle()\n   const minimumWithdrawalKobo=Math.max(0,Number(minimumSetting?.value??100000))\n   if(!Number.isSafeInteger(amount)||amount<minimumWithdrawalKobo)return res.status(400).json({error:`Minimum withdrawal is ₦${(minimumWithdrawalKobo/100).toLocaleString('en-NG')}.`})
   const {data,error}=await db.rpc('api_create_withdrawal',{p_student_id:user.id,p_amount_kobo:amount,p_bank_name:String(req.body?.bankName||''),p_account_number:String(req.body?.accountNumber||''),p_account_name:String(req.body?.accountName||'')})
   if(error)return res.status(400).json({error:error.message})
   return res.status(201).json(data)
  }
  const {data:roles}=await db.from('user_roles').select('role').eq('user_id',user.id)
  if(!(roles||[]).some(r=>['owner','admin','finance_manager'].includes(r.role)))return res.status(403).json({error:'Finance access is required.'})
  const requestId=String(req.body?.requestId||''),status=String(req.body?.status||'')
  if(!requestId||!['processing','paid','rejected'].includes(status))return res.status(400).json({error:'Invalid withdrawal review.'})
  const {data,error}=await db.rpc('api_review_withdrawal',{p_reviewer_id:user.id,p_request_id:requestId,p_status:status,p_note:String(req.body?.note||'')})
  if(error)return res.status(400).json({error:error.message})
  return res.status(200).json(data)
 }catch(error){return res.status(500).json({error:error instanceof Error?error.message:'Withdrawal request failed.'})}
}
