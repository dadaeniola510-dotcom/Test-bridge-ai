declare const process:{env:Record<string,string|undefined>}
import {createClient} from '@supabase/supabase-js'
type Req={method?:string}
type Res={status:(code:number)=>Res;json:(body:unknown)=>void}
export default async function handler(req:Req,res:Res){
 if(req.method!=='GET')return res.status(405).json({error:'Method not allowed'})
 try{
  const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY
  if(!url||!key)return res.status(500).json({error:'Platform status is temporarily unavailable.'})
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}})
  const [{data:registration,error},{data:support}]=await Promise.all([db.from('platform_settings').select('value').eq('key','registration_enabled').maybeSingle(),db.from('platform_settings').select('value').eq('key','support_email').maybeSingle()])
  if(error)return res.status(500).json({error:'Platform status is temporarily unavailable.'})
  return res.status(200).json({registrationEnabled:registration?.value!==false,supportEmail:String(support?.value||'support@taskbridge.ai')})
 }catch{return res.status(500).json({error:'Platform status is temporarily unavailable.'})}
}
