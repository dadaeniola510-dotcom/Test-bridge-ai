declare const process: { env: Record<string,string|undefined> }
import { createClient } from '@supabase/supabase-js'

type Request={method?:string;headers:Record<string,string|string[]|undefined>;body?:any}
type Response={status:(code:number)=>Response;json:(body:unknown)=>void}

export default async function handler(req:Request,res:Response){
 if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'})
 try{
  const auth=req.headers.authorization
  const bearer=Array.isArray(auth)?auth[0]:auth
  const token=bearer?.startsWith('Bearer ')?bearer.slice(7):''
  if(!token)return res.status(401).json({error:'Sign in to apply.'})
  const url=process.env.SUPABASE_URL
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY
  if(!url||!key)return res.status(500).json({error:'Server configuration is incomplete.'})
  const admin=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}})
  const {data:{user},error:userError}=await admin.auth.getUser(token)
  if(userError||!user)return res.status(401).json({error:'Your session has expired. Sign in again.'})
  const opportunityId=typeof req.body?.opportunityId==='string'?req.body.opportunityId:''
  const coverNote=typeof req.body?.coverNote==='string'?req.body.coverNote.slice(0,5000):null
  if(!opportunityId)return res.status(400).json({error:'Choose an opportunity.'})
  const {data,error}=await admin.rpc('api_apply_for_opportunity',{p_user_id:user.id,p_opportunity_id:opportunityId,p_cover_note:coverNote})
  if(error)return res.status(400).json({error:error.message})
  return res.status(200).json(data)
 }catch(error){
  return res.status(500).json({error:error instanceof Error?error.message:'Could not submit application.'})
 }
}
