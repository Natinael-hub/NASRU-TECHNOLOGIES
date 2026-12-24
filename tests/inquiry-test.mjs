import './loader.mjs'
const {POST}=await import('../src/app/api/inquiry/route.ts')
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
const data={id:randomUUID(),service:'Cybersecurity training',kind:'Meeting',note:'Training',company:'',person:'Example',email:'test@example.com',zone:'America/New_York',when:new Date(Date.now()+86400000).toISOString(),mode:'test'}
function post(fields={},origin='https://test.local'){
 const body=JSON.stringify({...data,...fields})
 return POST(new Request('https://test.local/api/inquiry',{method:'POST',headers:{host:'test.local',origin,'content-type':'application/json','content-length':String(Buffer.byteLength(body))},body}))
}
let n=0,mail=0
global.fetch=async(url,opts)=>{
 if(url.includes('supabase.co')){n++;assert.equal(JSON.parse(opts.body).p_service,'Training & Certification');return Response.json(randomUUID())}
 mail++;return Response.json({id:'mock'},{status:mail===1?500:200})
}
process.env.VERCEL_ENV='production'
assert.equal((await post()).status,404)
process.env.VERCEL_ENV='preview'
assert.equal((await post({},'https://other.local')).status,403)
assert.equal((await post({zone:'bad'})).status,400)
assert.equal((await post({when:'2020-01-01'})).status,400)
assert.equal((await post({mode:'live'})).status,400)
assert.deepEqual(await (await post()).json(),{test:true})
assert.equal(n+mail,0)
process.env.NEXT_PUBLIC_SUPABASE_URL='https://xuofgsczjrwaggmzglmq.supabase.co'
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY='mock'
process.env.RESEND_API_KEY='mock'
const live={mode:'live',consent:true}
let r=await (await post(live)).json()
assert.ok(r.saved&&!r.notified)
assert.deepEqual(await (await post(live)).json(),r)
assert.equal(n,1);assert.equal(mail,1)
assert.ok((await (await post({...live,id:randomUUID()})).json()).notified)
console.log('Inquiry checks passed')
