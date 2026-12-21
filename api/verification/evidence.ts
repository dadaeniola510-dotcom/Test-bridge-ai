declare const process: { env: Record<string,string|undefined> }
import { createClient } from '@supabase/supabase-js'
type Req={method?:string;headers:Record<string,string|string[]|undefined>;body?:any}
type Res={status:(code:number)=>Res;json:(body:unknown)=>void}
export default async function handler(req:Req,res:Res){
 if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'})
 try{
  const h=req.headers.authorization,auth=Array.isArray(h)?h[0]:h,token=auth?.startsWith('Bearer ')?auth.slice(7):''
  if(!token)return res.status(401).json({error:'Sign in to continue.'})
  const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY
  if(!url||!key)return res.status(500).json({error:'Server configuration is incomplete.'})
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}})
  const {data:{user},error:authError}=await db.auth.getUser(token)
  if(authError||!user)return res.status(401).json({error:'Your session has expired.'})
  const verificationId=String(req.body?.verificationId||''),path=String(req.body?.path||'')
  if(!verificationId||!path.startsWith(user.id+'/'))return res.status(400).json({error:'Invalid evidence reference.'})
  const {data:verification,error:vError}=await db.from('student_verifications').select('id,evidence_urls,status').eq('id',verificationId).eq('student_id',user.id).maybeSingle()
  if(vError||!verification)return res.status(404).json({error:'Verification request not found.'})
  if(verification.status!=='pending_review')return res.status(409).json({error:'Payment must be confirmed before uploading identity evidence.'})
  const folder=path.split('/').slice(0,2).join('/')
  const filename=path.split('/').pop()||''
  const {data:files,error:listError}=await db.storage.from('verification-evidence').list(folder,{search:filename})
  if(listError||!files?.some(f=>f.name===filename))return res.status(400).json({error:'Evidence file was not found in secure storage.'})
  const {error:updateError}=await db.from('student_verifications').update({evidence_urls:[path]}).eq('id',verificationId).eq('student_id',user.id)
  if(updateError)return res.status(400).json({error:updateError.message})
  return res.status(200).json({success:true})
 }catch(error){return res.status(500).json({error:error instanceof Error?error.message:'Could not attach evidence.'})}
}
