declare const process: { env: Record<string,string|undefined> }
import { createClient } from '@supabase/supabase-js'

export const config = { api: { bodyParser: false } }

type RawRequest = { method?:string; headers:Record<string,string|string[]|undefined>; on:(event:string,callback:(chunk?:any)=>void)=>void }
type HandlerResponse = { status:(code:number)=>HandlerResponse; json:(body:unknown)=>void }

function readRawBody(req:RawRequest):Promise<string>{
  return new Promise((resolve,reject)=>{
    const chunks:Uint8Array[]=[]
    req.on('data',(chunk:any)=>{
      chunks.push(typeof chunk==='string'?new TextEncoder().encode(chunk):new Uint8Array(chunk))
    })
    req.on('end',()=>{
      const size=chunks.reduce((total,chunk)=>total+chunk.length,0)
      const body=new Uint8Array(size)
      let offset=0
      for(const chunk of chunks){body.set(chunk,offset);offset+=chunk.length}
      resolve(new TextDecoder().decode(body))
    })
    req.on('error',(error:any)=>reject(error))
  })
}
function toKobo(value:unknown):number{
  const raw=String(value ?? '')
  if(!/^\d+(\.\d{1,})?$/.test(raw)) throw new Error('Invalid payment amount')
  const [whole,decimal='']=raw.split('.')
  return Number(BigInt(whole)*100n+BigInt((decimal+'00').slice(0,2)))
}
function constantTimeEqual(a:string,b:string){
  if(a.length!==b.length)return false
  let diff=0
  for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i)
  return diff===0
}
async function verifySignature(raw:string,header:string,secret:string){
  const parts=header.split(',').map(v=>v.trim())
  const timestamp=parts.find(v=>v.startsWith('t='))?.slice(2)
  const signatures=parts.filter(v=>v.startsWith('v1=')).map(v=>v.slice(3))
  if(!timestamp || !/^\d+$/.test(timestamp) || !signatures.length)return false
  if(Math.abs(Date.now()/1000-Number(timestamp))>300)return false
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign'])
  const digest=await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(`${timestamp}.${raw}`))
  const expected=Array.from(new Uint8Array(digest)).map(v=>v.toString(16).padStart(2,'0')).join('')
  return signatures.some(signature=>constantTimeEqual(signature.toLowerCase(),expected))
}

export default async function handler(req:RawRequest,res:HandlerResponse){
  if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'})
  try{
    const raw=await readRawBody(req)
    const headerValue=req.headers['x-bachs-signature-v2']
    const signature=Array.isArray(headerValue)?headerValue[0]:headerValue
    const secret=process.env.BACHS_WEBHOOK_SECRET
    if(!secret || !signature || !(await verifySignature(raw,signature,secret)))return res.status(400).json({error:'Invalid webhook signature'})
    const event=JSON.parse(raw)
    const type=String(event?.type || '')
    const data=event?.data || {}
    const paid=(type==='checkout.completed' && data.payment_status==='paid') ||
      (type==='collection.succeeded' && String(data.status).toUpperCase()==='SUCCEEDED')
    if(!paid)return res.status(200).json({received:true,processed:false})

    const checkoutId=String(data.checkout_id || '')
    const reference=String(data.reference || '')
    const currency=String(data.currency || '').toUpperCase()
    if(currency!=='NGN')return res.status(400).json({error:'Unexpected payment currency'})
    const admin=createClient(process.env.SUPABASE_URL!,process.env.SUPABASE_SERVICE_ROLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false}})
    const amountKobo=toKobo(data.amount)
    let verificationQuery=admin.from('verification_payment_orders').select('id,order_reference,status').limit(1)
    if(reference)verificationQuery=verificationQuery.eq('order_reference',reference)
    else if(checkoutId)verificationQuery=verificationQuery.eq('checkout_id',checkoutId)
    const {data:verificationOrder}=await verificationQuery.maybeSingle()
    if(verificationOrder || reference.startsWith('TBV-')){
      const {data:fulfilled,error:fulfilError}=await admin.rpc('api_fulfill_verification_payment',{
        p_reference:reference,
        p_checkout_id:checkoutId || null,
        p_event_id:String(event.id || `${type}:${checkoutId}`),
        p_paid_kobo:amountKobo
      })
      if(fulfilError)return res.status(500).json({error:'Verification payment received but review status needs reconciliation'})
      return res.status(200).json({received:true,processed:Boolean(fulfilled),reference:reference||verificationOrder?.order_reference})
    }
    let query=admin.from('credit_purchase_orders').select('id,order_reference,amount_due_kobo,status').limit(1)
    if(reference)query=query.eq('order_reference',reference)
    else if(checkoutId)query=query.eq('provider_reference',checkoutId)
    else return res.status(400).json({error:'Webhook has no checkout reference'})
    const {data:order,error:lookupError}=await query.maybeSingle()
    if(lookupError || !order)return res.status(404).json({error:'Purchase order not found'})
    const {data:fulfilled,error:fulfilError}=await admin.rpc('api_fulfill_credit_purchase',{
      p_order_id:order.id,
      p_event_id:String(event.id || `${type}:${checkoutId}`),
      p_checkout_id:checkoutId || null,
      p_paid_kobo:amountKobo
    })
    if(fulfilError)return res.status(500).json({error:'Payment received but wallet fulfillment needs review'})
    return res.status(200).json({received:true,processed:Boolean(fulfilled),orderReference:order.order_reference})
  }catch(error){
    const message=error instanceof Error?error.message:'Webhook processing failed'
    return res.status(400).json({error:message})
  }
}
