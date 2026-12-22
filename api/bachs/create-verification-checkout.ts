declare const process: { env: Record<string,string|undefined> }
import { createClient } from '@supabase/supabase-js'

type Request={method?:string;headers:Record<string,string|string[]|undefined>}
type Response={status:(code:number)=>Response;json:(body:unknown)=>void}

export default async function handler(req:Request,res:Response){
 if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'})
 try{
  const auth=req.headers.authorization
  const bearer=Array.isArray(auth)?auth[0]:auth
  const token=bearer?.startsWith('Bearer ')?bearer.slice(7):''
  if(!token)return res.status(401).json({error:'Sign in to continue.'})
  const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY,bachsKey=process.env.BACHS_API_KEY
  if(!url||!key||!bachsKey||!process.env.APP_URL)return res.status(500).json({error:'Server environment is not fully configured.'})
  const admin=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}})
  const {data:{user},error:userError}=await admin.auth.getUser(token)
  if(userError||!user)return res.status(401).json({error:'Your session has expired. Sign in again.'})
  const {data:order,error:orderError}=await admin.rpc('api_create_verification_order',{p_user_id:user.id})
  if(orderError)return res.status(400).json({error:orderError.message})
  const row=order as {id:string;reference:string;amount_kobo:number;checkout_url?:string|null}
  if(row.checkout_url)return res.status(200).json({checkoutUrl:row.checkout_url,reference:row.reference,status:'pending'})
  const environment=process.env.BACHS_ENV==='live'?'live':'sandbox'
  const base=environment==='live'?'https://api.bachs.io':'https://sandbox-api.bachs.io'
  const appUrl=process.env.APP_URL.replace(/\/$/,'')
  const gateway=await fetch(`${base}/v1/checkout-sessions`,{
   method:'POST',
   headers:{Authorization:`Bearer ${bachsKey}`,'Content-Type':'application/json',Accept:'application/json','Idempotency-Key':row.reference},
   body:JSON.stringify({
    pricing:{currency:'NGN',amount:(Number(row.amount_kobo)/100).toFixed(2)},
    customer:{email:user.email,name:user.user_metadata?.full_name||user.email},
    reference:row.reference,
    success_url:`${appUrl}/verification?payment=return&reference=${encodeURIComponent(row.reference)}`,
    cancel_url:`${appUrl}/verification?payment=cancelled&reference=${encodeURIComponent(row.reference)}`
   })
  })
  const payload=await gateway.json().catch(()=>({}))
  if(!gateway.ok||typeof payload.checkout_url!=='string'){
   await admin.from('verification_payment_orders').update({status:'failed'}).eq('id',row.id)
   return res.status(502).json({error:payload?.message||'Bachs could not start verification checkout.'})
  }
  const {error:updateError}=await admin.from('verification_payment_orders').update({checkout_id:payload.checkout_id,checkout_url:payload.checkout_url}).eq('id',row.id)
  if(updateError)return res.status(500).json({error:'Checkout was created but could not be saved. Contact support before retrying.'})
  return res.status(200).json({checkoutUrl:payload.checkout_url,reference:row.reference,status:'pending'})
 }catch(error){return res.status(500).json({error:error instanceof Error?error.message:'Could not start verification checkout.'})}
}
