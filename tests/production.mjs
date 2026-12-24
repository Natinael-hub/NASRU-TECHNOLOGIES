import './loader.mjs'
import assert from 'node:assert/strict'
process.env.VERCEL_ENV='production'
process.env.NEXT_PUBLIC_SUPABASE_URL='https://xuofgsczjrwaggmzglmq.supabase.co'
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY='mock'
process.env.SUPABASE_SERVICE_ROLE_KEY='mock'
process.env.OPENAI_API_KEY='mock'
process.env.RESEND_API_KEY='mock'
const sid=crypto.randomUUID(),id=crypto.randomUUID()
const {POST:ask}=await import('../src/app/api/assistant/route.ts')
const {POST:lead}=await import('../src/app/api/inquiry/route.ts')
let events=0,allow=true,mails=0
global.fetch=async(url,opts)=>{
 const path=new URL(url).pathname
 if(path.endsWith('nasru_allow'))return Response.json(allow)
 if(path.endsWith('nasru_save_lead'))return Response.json(id)
 if(path.endsWith('nasru_chat_count')){events++;return new Response(null,{status:204})}
 if(path.endsWith('emails')){mails++;return Response.json({id:'test'})}
 if(path.endsWith('training_courses'))return Response.json([])
 if(path.endsWith('training_course_payment_options'))return Response.json([{course_title:'ISO/IEC 27001 Lead Implementer',currency:'usd',amount_cents:84900,format:'Self-paced'}])
 if(path.endsWith('responses'))return Response.json({output:[{type:'message',content:[{type:'output_text',text:JSON.stringify({topic:'training',answer:'$999',suggestions:[]})}]}]})
 throw Error('Unexpected request')
}
function req(data,gpc='0'){
 const body=JSON.stringify(data)
 return new Request('https://nasrutechnologies.com/api/',{method:'POST',headers:{host:'nasrutechnologies.com',origin:'https://nasrutechnologies.com','sec-gpc':gpc,'content-type':'application/json','content-length':String(Buffer.byteLength(body))},body})
}
const result=await (await ask(req({question:'ISO 27001 Lead Implementer price?',sid}))).json()
assert.match(result.answer,/849/)
assert.doesNotMatch((await (await ask(req({question:'Lead Auditor price?',sid},'1'))).json()).answer,/999|849/)
assert.equal(events,1)
const payload={mode:'live',consent:true,service:'General inquiry',person:'Test',email:'test@example.com',company:'',note:'Test',kind:'Question',sid,id}
assert.equal((await lead(req({...payload,mode:'test'}))).status,400)
assert.equal((await lead(req({...payload,consent:false}))).status,400)
assert.ok((await (await lead(req(payload))).json()).notified)
assert.equal(mails,1)
allow=false
assert.equal((await ask(req({question:'Hello'}))).status,429)
console.log('Production simulations passed')
