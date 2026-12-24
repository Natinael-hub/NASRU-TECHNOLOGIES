import {production,gate,session,internal,validOrigin} from '@/lib/assistant-server'
export const runtime='nodejs'
const services:Record<string,string>={'Cybersecurity training':'Training & Certification','Veytrix demo':'Software Development','Microsoft 365':'IT & Cybersecurity','IT services':'IT & Cybersecurity','General inquiry':'General Inquiry'}
const cache=new Map(),counts=new Map()
const result=(status:number,data={})=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}})
async function save(x:Record<string,string>,url:string,key:string,sid:string|null){
 const service=services[x.service]
 const when=x.kind==='Meeting'? 'Preferred time (pending confirmation): '+new Date(x.when).toISOString()+' / '+x.zone+' ('+new Date(x.when).toLocaleString('en-US',{timeZone:x.zone,timeZoneName:'short'})+')':''
 const message=[(production?'[Nasru Assistant] ':'[Assistant preview] ')+x.kind+' • '+x.service,when,x.note].filter(Boolean).join('\n\n')
 let id
 try{
 if(production){
 id=await internal('nasru_save_lead',{p_request:x.id,p_sid:sid,p_name:x.person,p_email:x.email,p_organization:x.company,p_service:service,p_message:message})
 }else{
 const res=await fetch(url+'/rest/v1/rpc/submit_contact_inquiry',{method:'POST',signal:AbortSignal.timeout(8000),cache:'no-store',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({p_name:x.person,p_email:x.email,p_organization:x.company,p_phone:'',p_service:service,p_message:message})})
 if(!res.ok)return {status:res.status>=500?503:422}
 id=await res.json()
 }
 if(typeof id!=='string'||!id)return {status:503}
 }catch{return {status:503}}
 const saved={status:200,data:{saved:true,notified:false,reference:id.slice(0,8)}}
 if(!process.env.RESEND_API_KEY)return saved
 try{
 const r=await fetch('https://api.resend.com/emails',{method:'POST',signal:AbortSignal.timeout(7000),headers:{Authorization:'Bearer '+process.env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'assistant-'+id},body:JSON.stringify({
 from:'NASRU Website <notifications@nasrutechnologies.com>',to:['nbekele@nasrutechnologies.com'],reply_to:x.email,
 subject:'Nasru Assistant | '+x.kind+' | '+x.service,
 text:['New inquiry saved. Reference '+id,'https://nasrutechnologies.com/admin/contact-inquiries','Visitor details (unverified)',x.person,x.email,x.company,message].filter(Boolean).join('\n\n')
 })})
 saved.data.notified=r.ok&&!!(await r.json()).id
 }catch{}
 return saved
}
export async function POST(req:Request){
 if(!production&&process.env.VERCEL_ENV!=='preview')return result(404)
 const h=req.headers
 if(!validOrigin(req)||!h.get('host')||h.get('origin')!=='https://'+h.get('host')||!h.get('content-type')?.startsWith('application/json'))return result(403)
 const n=Number(h.get('content-length'))
 if(!Number.isInteger(n)||n<1||n>10000)return result(413)
 const x=await req.json().catch(()=>null)
 const valid=(v:unknown,len:number)=>typeof v==='string'&&v.trim()&&v.length<=len&&!/[\r\n\0]/.test(v)
 if(!x||!valid(x.person,100)||!valid(x.email,200)||!/^\S+@[^@\s]+\.[^@\s]+$/.test(x.email)||x.email.split('@').length!==2||typeof x.company!=='string'||(x.company!==''&&!valid(x.company,120))||
 typeof x.note!=='string'||!x.note.trim()||x.note.length>1000||typeof x.service!=='string'||!Object.hasOwn(services,x.service)||!['Quote','Meeting','Question'].includes(x.kind)||!['test','live'].includes(x.mode))return result(400)
 if(x.kind==='Meeting'){
 if(!valid(x.zone,80)||!valid(x.when,40)||!(Date.parse(x.when)>Date.now()))return result(400)
 try{new Intl.DateTimeFormat('en',{timeZone:x.zone})}catch{return result(400)}
 }
 if(x.mode==='test'&&production)return result(400)
 if(x.mode==='test')return result(200,{test:true})
 if(x.consent!==true||!valid(x.id,36)||!/^[a-f0-9-]{36}$/i.test(x.id))return result(400)
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/,'')
 const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
 if(!key||url!=='https://xuofgsczjrwaggmzglmq.supabase.co')return result(503)
 const now=Date.now(),ip=h.get('x-real-ip')||'shared'
 for(const map of [counts,cache])for(const [k,v] of map)if(v.until<now)map.delete(k)
 if(!cache.has(x.id)){
 const allowed=await gate(req,'lead')
 if(allowed!==200)return result(allowed)
 const item=counts.get(ip)||{until:now+60000,count:0}
 if(++item.count>4||counts.size>=1000||cache.size>=2000)return result(429)
 counts.set(ip,item)
 cache.set(x.id,{until:now+600000,promise:save(x,url,key,session(x.sid,req))})
 }
 const reply=await cache.get(x.id).promise
 return result(reply.status,reply.data)
}
