declare const process: { env: Record<string,string|undefined> }
import { createClient } from '@supabase/supabase-js'
type Req={method?:string;headers:Record<string,string|string[]|undefined>;query?:Record<string,string|string[]|undefined>;body?:any}
type Res={status:(code:number)=>Res;json:(body:unknown)=>void}
const safeQuestions=(raw:any[])=>raw.map((q,i)=>({id:String(q.id??i),prompt:String(q.prompt??q.question??''),options:Array.isArray(q.options)?q.options.map(String):[]}))
export default async function handler(req:Req,res:Res){
 if(!['GET','POST'].includes(req.method||''))return res.status(405).json({error:'Method not allowed'})
 try{
  const h=req.headers.authorization,auth=Array.isArray(h)?h[0]:h,token=auth?.startsWith('Bearer ')?auth.slice(7):''
  if(!token)return res.status(401).json({error:'Sign in to continue.'})
  const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY
  if(!url||!key)return res.status(500).json({error:'Server configuration is incomplete.'})
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}})
  const {data:{user},error:authError}=await db.auth.getUser(token)
  if(authError||!user)return res.status(401).json({error:'Your session has expired.'})
  const assessmentId=String(req.method==='GET'?req.query?.id||'':req.body?.assessmentId||'')
  if(!assessmentId)return res.status(400).json({error:'Assessment ID is required.'})
  const [{data:profile},{data:assessment,error:assessmentError}]=await Promise.all([
   db.from('profiles').select('account_status,email_verified_at').eq('id',user.id).maybeSingle(),
   db.from('training_assessments').select('id,program_id,title,instructions,questions,pass_mark,max_attempts,is_published').eq('id',assessmentId).maybeSingle()
  ])
  if(profile?.account_status!=='approved'||!profile.email_verified_at)return res.status(403).json({error:'Verify your email and wait for account approval.'})
  if(assessmentError||!assessment||!assessment.is_published)return res.status(404).json({error:'Published assessment not found.'})
  const {data:enrollment}=await db.from('training_enrollments').select('id,status').eq('student_id',user.id).eq('program_id',assessment.program_id).eq('status','active').maybeSingle()
  if(!enrollment)return res.status(403).json({error:'Enroll in this training programme before taking its assessment.'})
  const {count}=await db.from('assessment_attempts').select('id',{count:'exact',head:true}).eq('assessment_id',assessmentId).eq('student_id',user.id)
  if((count||0)>=assessment.max_attempts)return res.status(403).json({error:'You have used all attempts for this assessment.'})
  const questions=Array.isArray(assessment.questions)?assessment.questions:[]
  if(req.method==='GET')return res.status(200).json({assessment:{id:assessment.id,title:assessment.title,instructions:assessment.instructions,passMark:assessment.pass_mark,attemptsRemaining:Math.max(0,assessment.max_attempts-(count||0)),questions:safeQuestions(questions)}})
  const answers=req.body?.answers
  if(!answers||typeof answers!=='object'||Array.isArray(answers))return res.status(400).json({error:'Submit your answers before finishing.'})
  if(!questions.length)return res.status(400).json({error:'This assessment has no questions yet.'})
  let correct=0
  for(let i=0;i<questions.length;i++){
   const q=questions[i],answer=answers[String(q.id??i)]
   if(Number.isInteger(q.correctIndex)&&Number(answer)===q.correctIndex)correct++
  }
  const score=Math.round(correct/questions.length*10000)/100
  const passed=score>=Number(assessment.pass_mark)
  const cleanAnswers=Object.fromEntries(questions.map((q,i)=>[String(q.id??i),Number.isInteger(Number(answers[String(q.id??i)]))?Number(answers[String(q.id??i)]):-1]))
  const {data:attempt,error:insertError}=await db.from('assessment_attempts').insert({assessment_id:assessmentId,student_id:user.id,answers:cleanAnswers,score,passed,submitted_at:new Date().toISOString()}).select('id,score,passed,submitted_at').single()
  if(insertError)return res.status(400).json({error:insertError.message})
  return res.status(200).json({result:{id:attempt.id,score:attempt.score,passed:attempt.passed,correct,total:questions.length,submittedAt:attempt.submitted_at}})
 }catch(error){return res.status(500).json({error:error instanceof Error?error.message:'Assessment request failed.'})}
}
