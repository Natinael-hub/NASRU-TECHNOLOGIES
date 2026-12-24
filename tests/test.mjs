import './loader.mjs'
const {POST}=await import('../src/app/api/assistant/route.ts')
import assert from 'node:assert/strict'
const ask=(question='audit',origin='https://test.local')=>{
 const body=JSON.stringify({topic:'home',question})
 return POST(new Request('https://test.local/api/assistant',{method:'POST',headers:{host:'test.local',origin,'Content-Type':'application/json','Content-Length':String(body.length)},body}))
}
process.env.VERCEL_ENV='production'
assert.equal((await ask()).status,404)
process.env.VERCEL_ENV='preview'
process.env.OPENAI_API_KEY=''
assert.equal((await ask()).status,503)
assert.equal((await ask('test','https://elsewhere.test')).status,403)
assert.equal((await ask('')).status,400)
process.env.OPENAI_API_KEY='fake'
let text=JSON.stringify({topic:'training',answer:'Lead Auditor',suggestions:['Compare']})
global.fetch=async()=>Response.json({output:[{type:'message',content:[{type:'output_text',text}]}]})
assert.equal((await (await ask()).json()).answer,'Lead Auditor')
text='unsupported'
assert.equal((await ask()).status,502)
for(let i=0;i<10;i++)await ask()
assert.equal((await ask()).status,429)
console.log('Seven checks passed')
