declare const process: { env: Record<string,string|undefined> }
import { createClient } from '@supabase/supabase-js'

type HandlerRequest = { method?: string; headers: Record<string, string | string[] | undefined>; body?: any }
type HandlerResponse = { status: (code:number)=>HandlerResponse; json:(body:unknown)=>void }

const required = (name:string) => {
  const value = process.env[name]
  if (!value) throw new Error(`Missing server environment variable: ${name}`)
  return value
}
const naira = (kobo:number) => (kobo / 100).toFixed(2)

export default async function handler(req:HandlerRequest,res:HandlerResponse) {
  if (req.method !== 'POST') return res.status(405).json({error:'Method not allowed'})
  try {
    const authHeader = req.headers.authorization
    const bearer = Array.isArray(authHeader) ? authHeader[0] : authHeader
    const accessToken = bearer?.startsWith('Bearer ') ? bearer.slice(7) : ''
    if (!accessToken) return res.status(401).json({error:'Sign in to continue.'})

    const supabaseUrl = required('SUPABASE_URL')
    const serviceKey = required('SUPABASE_SERVICE_ROLE_KEY')
    const admin = createClient(supabaseUrl, serviceKey, {auth:{persistSession:false,autoRefreshToken:false}})
    const {data:{user},error:userError} = await admin.auth.getUser(accessToken)
    if (userError || !user) return res.status(401).json({error:'Your session has expired. Sign in again.'})

    const packageId = typeof req.body?.packageId === 'string' ? req.body.packageId : ''
    const couponCode = typeof req.body?.couponCode === 'string' ? req.body.couponCode.trim() : null
    if (!packageId) return res.status(400).json({error:'Choose a credit package.'})

    const {data:order,error:orderError} = await admin.rpc('api_create_credit_purchase_order',{
      p_user_id:user.id,p_package_id:packageId,p_coupon_code:couponCode || null
    })
    if (orderError) return res.status(400).json({error:orderError.message})
    if (!order || typeof order !== 'object') return res.status(500).json({error:'Could not create purchase order.'})
    const orderData = order as {id:string;reference:string;credits:number;amount_due_kobo:number;status:string}
    if (orderData.status === 'paid' || Number(orderData.amount_due_kobo) === 0) {
      return res.status(200).json({status:'paid',orderReference:orderData.reference,credits:orderData.credits})
    }

    const bachsKey = required('BACHS_API_KEY')
    const environment = process.env.BACHS_ENV === 'live' ? 'live' : 'sandbox'
    const baseUrl = environment === 'live' ? 'https://api.bachs.io' : 'https://sandbox-api.bachs.io'
    const appUrl = required('APP_URL').replace(/\/$/,'')
    const response = await fetch(`${baseUrl}/v1/checkout-sessions`,{
      method:'POST',
      headers:{
        Authorization:`Bearer ${bachsKey}`,
        'Content-Type':'application/json',
        Accept:'application/json',
        'Idempotency-Key':orderData.reference
      },
      body:JSON.stringify({
        pricing:{currency:'NGN',amount:naira(Number(orderData.amount_due_kobo))},
        customer:{email:user.email,name:user.user_metadata?.full_name || user.email},
        reference:orderData.reference,
        success_url:`${appUrl}/credits?payment=return&reference=${encodeURIComponent(orderData.reference)}`,
        cancel_url:`${appUrl}/credits?payment=cancelled&reference=${encodeURIComponent(orderData.reference)}`
      })
    })
    const payload = await response.json().catch(()=>({}))
    if (!response.ok || typeof payload.checkout_url !== 'string') {
      await admin.from('credit_purchase_orders').update({status:'failed',metadata:{gateway_error:payload}}).eq('id',orderData.id)
      return res.status(502).json({error:payload?.message || 'Bachs could not start checkout. Please try again.'})
    }
    const {error:updateError} = await admin.from('credit_purchase_orders')
      .update({provider_reference:payload.checkout_id || null,metadata:{checkout_id:payload.checkout_id,environment}})
      .eq('id',orderData.id)
    if (updateError) return res.status(500).json({error:'Checkout started but the order could not be saved. Contact support before retrying.'})
    return res.status(200).json({status:'pending',checkoutUrl:payload.checkout_url,orderReference:orderData.reference})
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unexpected checkout error'
    return res.status(500).json({error:message})
  }
}
