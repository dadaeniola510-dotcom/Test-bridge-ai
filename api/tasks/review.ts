declare const process: { env: Record<string,string|undefined> }
import { createClient } from '@supabase/supabase-js'

type Request={method?:string;headers:Record<string,string|string[]|undefined>;body?:any}
type Response={status:(code:number)=>Response;json:(body:unknown)=>void}
export default async function handler(req:Request,res:Response){
 if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'})
 try{
  const h=req.headers.authorization;const bearer=Array.isArray(h)?h[0]:h;const token=bearer?.startsWith('Bearer ')?bearer.slice(7):''
  if(!token)return res.status(401).json({error:'Sign in to continue.'})
  const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY
  if(!url||!key)return res.status(500).json({error:'Server configuration is incomplete.'})
  const admin=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}})
  const {data:{user},error:userError}=await admin.auth.getUser(token)
  if(userError||!user)return res.status(401).json({error:'Your session has expired.'})
  const {data:roles}=await admin.from('user_roles').select('role').eq('user_id',user.id)
  if(!(roles||[]).some(r=>['owner','admin','task_manager'].includes(r.role)))return res.status(403).json({error:'Task manager access is required.'})
  const submissionId=typeof req.body?.submissionId==='string'?req.body.submissionId:''
  const status=typeof req.body?.status==='string'?req.body.status:''
  const note=typeof req.body?.note==='string'?req.body.note.slice(0,4000):null
  if(!submissionId||!['approved','revision_requested','rejected'].includes(status))return res.status(400).json({error:'Invalid review request.'})
  const {data,error}=await admin.rpc('api_review_task_submission',{p_reviewer_id:user.id,p_submission_id:submissionId,p_status:status,p_note:note})
  if(error)return res.status(400).json({error:error.message})
  return res.status(200).json(data)
 }catch(error){return res.status(500).json({error:error instanceof Error?error.message:'Could not review task submission.'})}
}
