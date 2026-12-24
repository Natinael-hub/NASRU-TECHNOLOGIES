'use client'
import {useState,useRef,useEffect} from 'react'
import {permitsAssistantAnalytics} from './privacy-controls'
import {usePathname} from 'next/navigation'
import './nasru-assistant.css'
type Turn={question:string;answer:string;topic:keyof typeof topics;suggestions:string[]}
type Result={test?:boolean;saved?:boolean;notified?:boolean;reference?:string}
const paths:Record<string,string>={
 reset:'M3 4v6h6 M3.5 10a9 9 0 1 1 1.6 7',
 min:'M5 12h14',send:'M12 20V4m-7 7 7-7 7 7',arrow:'M6 18 18 6M6 6h12v12',
 mail:'M3 5h18v14H3z M3 6l9 7 9-7',close:'M5 5l14 14M5 19 19 5',
 chat:'M4 4h16v13H9l-5 4z',book:'M2 6l10-4 10 4-10 4zM6 8v6q6 5 12 0V8M22 6v8',
 shield:'M12 2l8 3v6q0 6-8 11-8-5-8-11V5zM8 11l3 3 5-5',
 cloud:'M6 18a5 5 0 1 1 1-10 6 6 0 0 1 12 2 4 4 0 0 1-1 8Z'}
function Icon({id}:{id:string}){return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[id]}/></svg>}
const starts=[['book','Find a cybersecurity course'],['shield','Explore Veytrix for my team'],['cloud','Compare Microsoft 365 options']]
const courses=[['book','Compare ISO 27001 courses'],['shield','Explore EC-Council training'],['mail','I need training for my team']]
const topics={training:'Cybersecurity training',veytrix:'Veytrix demo',microsoft:'Microsoft 365',services:'IT services',contact:'General inquiry',other:'General inquiry'}
function Draft({topic,onClose,meeting,production,tracking}:{production:boolean;tracking:()=>string|null;topic:keyof typeof topics;onClose:()=>void;meeting:boolean}){
 const [step,setStep]=useState('edit'),[kind,setKind]=useState(meeting?'Meeting':'Question'),[data,setData]=useState<Record<string,string>>({})
 const [live,setLive]=useState(false),[error,setError]=useState(''),[reply,setReply]=useState<Result>({})
 const root=useRef<HTMLDivElement>(null),busy=useRef(false)
 const zone=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'
 useEffect(()=>{if(root.current)root.current.scrollTop=0},[step,error])
 function review(e:React.FormEvent<HTMLFormElement>){
 e.preventDefault()
 const f=Object.fromEntries(new FormData(e.currentTarget)) as Record<string,string>
 for(const k in f)f[k]=f[k].trim()
 if(!f.person||!f.note){setError('Please add your name and a message.');return}
 if(kind==='Meeting'){
 const date=new Date(f.when)
 if(!(date.getTime()>Date.now())||new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16)!==f.when){setError('Choose a valid future time in your local time zone.');return}
 f.when=date.toISOString();f.zone=zone
 }
 setData({...f,kind,id:crypto.randomUUID()});setLive(false);setError('');setStep('review')
 }
 async function submit(e:React.FormEvent<HTMLFormElement>){
 e.preventDefault();if(busy.current)return
 busy.current=true;setStep('sending');setError('')
 try{
 const r=await fetch('/api/inquiry',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,sid:tracking(),mode:live?'live':'test',consent:live}),signal:AbortSignal.timeout(21000)})
 if(!r.ok)throw Error(String(r.status))
 const response=await r.json()
 if(live?!response.saved:!response.test)throw Error()
 setReply(response);setStep('done')
 }catch(err){const e=err instanceof Error?err:new Error();
 setError(e.message==='400'?'Please check your details and preferred time.':e.message==='429'?'Too many requests. Please wait a minute.':live?'Submission unconfirmed. Please check with contact@nasrutechnologies.com before trying again.':'Test unavailable. No live request was made.')
 setStep('review')
 }finally{busy.current=false}
 }
 return <div className="draft" ref={root}>
 <div className="row"><b>{step==='edit'?'Contact Nasru':step==='done'?'Request status':'Review request'}</b><button disabled={step==='sending'} aria-label="Close request" onClick={onClose}><Icon id="close"/></button></div>
 {error&&<p role="alert">{error}</p>}
 <form hidden={step!=='edit'} onSubmit={review}>
 <p>Your chat stays separate. Only the details you review here go to the team.</p>
 <label>Request type<select value={kind} onChange={e=>setKind(e.target.value)}><option value="Question">Ask a question</option><option value="Quote">Request a quote</option><option value="Meeting">Request a meeting</option></select></label>
 <label>Service<select name="service" defaultValue={topics[topic]}>{[...new Set(Object.values(topics))].map(x=><option key={x}>{x}</option>)}</select></label>
 {kind==='Meeting'&&<><label>Preferred time ({zone})<input type="datetime-local" name="when" required/></label><p>Nasru will need to confirm availability. No time is reserved.</p></>}
 <label>Name<input required name="person" maxLength={100} autoComplete="name"/></label>
 <label>Reply email<input required name="email" type="email" maxLength={200} autoComplete="email"/></label>
 <label>Company (optional)<input name="company" maxLength={120} autoComplete="organization"/></label>
 <label>Message<textarea name="note" required maxLength={1000} rows={3} placeholder="What would you like to discuss?"/></label>
 <button className="cta">Review request</button></form>
 {(step==='review'||step==='sending')&&<form onSubmit={submit}>
 <pre>{[data.kind+' · '+data.service,data.when&&new Date(data.when).toLocaleString(undefined,{timeZoneName:'short'}),data.person,data.email,data.company,'',data.note].filter(Boolean).join('\n')}</pre>
 <label className="choice"><input type="checkbox" required={production} checked={live} disabled={busy.current} onChange={e=>setLive(e.target.checked)}/>{!production&&'Send a real inquiry. '}I agree to Nasru saving these details, notifying its team and contacting me about this request.</label>
 {!production&&<p>{live?'This will go to Nasru’s live inbox.':'Test mode checks your details without saving or emailing them.'}</p>}
 <button className="cta" disabled={busy.current||(production&&!live)}>{busy.current?'Processing…':(production||live)?'Send to Nasru':'Run test'}</button><button type="button" disabled={busy.current} onClick={()=>{setStep('edit');setError('')}}>Edit</button></form>}
 {step==='done'&&<div role="status"><h2>{reply.test?'Test passed':'Request saved'}</h2>
 <p>{reply.test?'No inquiry was saved or emailed.':'Reference '+reply.reference+'. '+(reply.notified?'The team notification was accepted for sending.':'The team can see your request in the inbox. Email notification is unconfirmed.')}</p>
 {kind==='Meeting'&&<p>No appointment has been booked. {reply.saved?'Please wait for Nasru to confirm your time.':''}</p>}
 {reply.test&&<button className="cta" onClick={()=>setStep('review')}>Back to review</button>}<button onClick={onClose}>Return to chat</button></div>}
 </div>
}
export function NasruAssistant({production}:{production:boolean}){
 const path=usePathname()
 if(/^\/(admin|training\/(register|enroll))(\/|$)/.test(path))return null
 return <Panel production={production} path={path}/>
}
function Panel({path,production}:{path:string;production:boolean}){
 const sid=useRef<string|null>(null)
 function tracking(){
  if(!production||!permitsAssistantAnalytics()){sid.current=null;return null}
  return sid.current??(sid.current=crypto.randomUUID())
 }
 const launcher=useRef<HTMLButtonElement>(null)
 const panel=useRef<HTMLElement>(null)
 const initialized=useRef(false)

 const [turns,setTurns]=useState<Turn[]>([]),[pending,setPending]=useState(''),[value,setValue]=useState(''),[error,setError]=useState('')
 const [open,setOpen]=useState(false),[view,setView]=useState('chat')
 const active=useRef<AbortController|null>(null),list=useRef<HTMLDivElement>(null),field=useRef<HTMLTextAreaElement>(null)
 const last=turns.at(-1)
 const [meeting,setMeeting]=useState(false)
 useEffect(()=>{if(list.current)list.current.scrollTop=list.current.scrollHeight},[turns,pending,open,view,error])
 useEffect(()=>()=>active.current?.abort(),[])
 useEffect(()=>{setOpen(false)},[path])
 useEffect(()=>{
  if(!open){if(initialized.current)launcher.current?.focus({preventScroll:true});return}
  initialized.current=true
  panel.current?.focus({preventScroll:true})
  function key(e:KeyboardEvent){
   if(e.key==='Escape'){if(view==='reset')setView('chat');else setOpen(false)}
   if(e.key==='Tab'&&window.matchMedia('(max-width:730px)').matches){
    const items=Array.from(panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled), textarea, input, select, a[href]')??[]).filter(n=>n.getClientRects().length)
    if(e.shiftKey&&(document.activeElement===items[0]||document.activeElement===panel.current)){e.preventDefault();items[items.length-1]?.focus()}
    else if(!e.shiftKey&&document.activeElement===items[items.length-1]){e.preventDefault();items[0]?.focus()}
   }
  }
  document.addEventListener('keydown',key)
  return ()=>document.removeEventListener('keydown',key)
 },[open,view])
 function reset(){sid.current=null;active.current?.abort();active.current=null;setTurns([]);setPending('');setValue('');setError('');setView('chat');field.current?.focus()}
 async function ask(q:string){
 q=q.trim();if(!q||active.current)return
 const controller=new AbortController();active.current=controller
 const timer=setTimeout(()=>controller.abort(),24000)
 setPending(q);setValue('');setError('')
 try{
 const res=await fetch('/api/assistant',{method:'POST',headers:{'Content-Type':'application/json'},signal:controller.signal,body:JSON.stringify({sid:tracking(),question:q,history:turns.slice(-5).map(({question,answer})=>({question,answer}))})})
 if(!res.ok)throw Error(String(res.status))
 const data=await res.json()
 if(controller===active.current)setTurns(t=>[...t.slice(-24),{...data,question:q}])
 }catch(err){const e=err instanceof Error?err:new Error();if(controller===active.current){setError(e.message==='429'?'The chat limit has been reached. Please try later or contact Nasru.':'I couldn’t reach the assistant. Retry or contact Nasru.');setValue(q)}}
 finally{clearTimeout(timer);if(controller===active.current){active.current=null;setPending('')}}
 }
 return <div className="nasru-ai">
 <section ref={panel} id="nasru-assistant" tabIndex={-1} role="dialog" aria-label="Nasru Assistant" hidden={!open}>
 <header><img src="/assets/img/logo.png" alt=""/><div><b>Nasru Assistant</b><small>AI assistant</small></div>
 <button disabled={view==="draft"} title="New conversation" aria-label="New conversation" onClick={()=>setView('reset')}><Icon id="reset"/></button>
 <button title="Minimize" aria-label="Minimize" onClick={()=>setOpen(false)}><Icon id="min"/></button></header>
 <div ref={list} className="stream" hidden={view==='draft'} role="log" aria-live="polite">
 <article>Hi, I’m Nasru’s AI assistant. {path.startsWith('/training')?'What would you like to learn? I can help you compare courses.':'How can I help you today?'}</article>
 {turns.map((t,i)=><div key={i}><article className="me" dir="auto">{t.question}</article><article dir="auto">{t.answer}</article></div>)}
 {pending?<><article className="me" dir="auto">{pending}</article><article className="typing" aria-label="Writing a reply"><i/><i/><i/></article></>:error?<div role="alert">{error}</div>:
 <nav>{(last?last.suggestions.map(x=>['',x]):path.startsWith('/training')?courses:starts).map(([icon,x],i)=><button key={i} onClick={()=>ask(x)}>{icon&&<Icon id={icon}/>}{x}<Icon id="arrow"/></button>)}</nav>}
 </div>
 {view==='draft'&&<Draft production={production} tracking={tracking} meeting={meeting} topic={last?.topic||(path.startsWith('/training')?'training':'contact')} onClose={()=>setView('chat')}/>}
 <footer hidden={view==='draft'}><div className="actions"><button className="contact" disabled={!!pending} onClick={()=>{setMeeting(true);setView('draft')}}><Icon id="book"/>Request meeting</button><button className="contact" onClick={()=>{setMeeting(false);setView('draft')}} disabled={!!pending}><Icon id="mail"/>Contact Nasru</button></div>
 <form className="composer" onSubmit={e=>{e.preventDefault();ask(value)}}>
 <textarea ref={field} dir="auto" rows={1} maxLength={600} readOnly={!!pending} aria-label="Message" value={value} placeholder="Ask a question…" onChange={e=>setValue(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();ask(value)}}}/>
 <button aria-label="Send" disabled={!!pending||!value.trim()}><Icon id="send"/></button></form>
 <small>Recent messages go to OpenAI. Omit personal details. <a href="/privacy" target="_blank" rel="noreferrer" className="underline">Privacy</a></small></footer>
 {view==='reset'&&<div className="confirm" role="dialog" aria-label="Start over" ><div><b>Start a new conversation?</b><p>This clears the chat and any unsent request from this page.</p><button autoFocus onClick={()=>setView('chat')}>Cancel</button><button className="cta" onClick={reset}>Start over</button></div></div>}
 </section>
 {!open&&<button ref={launcher} aria-label="Open Nasru Assistant" aria-controls="nasru-assistant" aria-haspopup="dialog" className="launch" onClick={()=>setOpen(true)}><Icon id="chat"/><span>Ask Nasru</span></button>}
 </div>
}
