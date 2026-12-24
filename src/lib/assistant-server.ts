import 'server-only'
import {createHmac} from 'node:crypto'
import {createClient} from '@supabase/supabase-js'

export const production=process.env.VERCEL_ENV==='production'
export function validOrigin(req:Request){
 const h=req.headers,host=h.get('host')
 return !!host&&(!production||['nasrutechnologies.com','www.nasrutechnologies.com'].includes(host))&&h.get('origin')==='https://'+host&&h.get('content-type')?.startsWith('application/json')
}
export function session(value:unknown,req:Request){
 return req.headers.get('sec-gpc')!=='1'&&typeof value==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(value)?value:null
}
export async function internal(name:'nasru_allow'|'nasru_chat_count'|'nasru_save_lead',args:Record<string,unknown>){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/,'')
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY
 if(!production||!key||url!=='https://xuofgsczjrwaggmzglmq.supabase.co')throw Error('Unavailable')
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}})
 const {data,error}=await db.rpc(name,args).abortSignal(AbortSignal.timeout(4500))
 if(error)throw Error('Unavailable')
 return data
}
export async function gate(req:Request,action:'lead'|'chat'){
 if(!production)return 200
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY
 if(!key)return 503
 const ip=req.headers.get('x-real-ip')||req.headers.get('x-vercel-forwarded-for')||'unknown'
 const client=createHmac('sha256',key).update('nasru-assistant:'+new Date().toISOString().slice(0,10)+':'+ip).digest('hex')
 try{return await internal('nasru_allow',{p_client:client,p_action:action})===true?200:429}catch{return 503}
}
export async function catalog(){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
 if(!url||!key)return ''
 try{
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}})
 const [courses,offers]=await Promise.all([
 db.from('training_courses').select('title,provider').eq('is_published',true).limit(40).abortSignal(AbortSignal.timeout(3000)),
 db.from('training_course_payment_options').select('course_title,format,amount_cents,currency').eq('enabled',true).eq('livemode',true).limit(20).abortSignal(AbortSignal.timeout(3000))])
 const names=(courses.data??[]).map(c=>String(c.provider+' '+c.title).slice(0,90))
 const prices=(offers.data??[]).filter(o=>o.currency.toLowerCase()==='usd'&&o.amount_cents>0).map(o=>[String(o.course_title).slice(0,90),String(o.format).slice(0,40),o.amount_cents/100])
 return JSON.stringify({names:names.slice(0,25),individualPricesUSD:prices.slice(0,6)})
 }catch{return ''}
}
