declare const process:{env:Record<string,string|undefined>}
import {createClient} from '@supabase/supabase-js'
type Req={method?:string;headers:Record<string,string|string[]|undefined>}
type Res={status:(code:number)=>Res;json:(body:unknown)=>void}
export default async function handler(req:Req,res:Res){
 if(req.method!=='GET')return res.status(405).json({error:'Method not allowed'})
 try{
  const raw=req.headers.authorization,auth=Array.isArray(raw)?raw[0]:raw,token=auth?.startsWith('Bearer ')?auth.slice(7):''
  if(!token)return res.status(401).json({error:'Sign in to continue.'})
  const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY
  if(!url||!key)return res.status(500).json({error:'Server configuration is incomplete.'})
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}})
  const {data:{user},error:authError}=await db.auth.getUser(token)
  if(authError||!user)return res.status(401).json({error:'Your session has expired.'})
  const {data,error}=await db.from('platform_settings').select('value').eq('key','verification_fee_kobo').maybeSingle()
  if(error)return res.status(500).json({error:'Could not load verification pricing.'})
  const feeKobo=Math.max(100,Math.min(5000000,Number(data?.value??5000000)))
  return res.status(200).json({verificationFeeKobo:feeKobo})
 }catch(e){return res.status(500).json({error:e instanceof Error?e.message:'Could not load verification pricing.'})}
}
