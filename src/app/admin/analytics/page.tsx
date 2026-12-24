"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BarChart3, Globe, Mail, GraduationCap, Users, CalendarDays, ArrowUpRight, RefreshCw } from "lucide-react";
import { SearchConsolePanel } from "@/components/search-console-panel";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";

const metrics = [
  { table:"contact_inquiries", label:"Contact inquiries", icon:Mail, color:"bg-blue-50 text-blue-700" },
  { table:"training_inquiries", label:"Training inquiries", icon:GraduationCap, color:"bg-cyan-50 text-cyan-700" },
  { table:"training_registrations", label:"Registration requests", icon:CalendarDays, color:"bg-violet-50 text-violet-700" },
  { table:"career_applications", label:"Career applications", icon:Users, color:"bg-emerald-50 text-emerald-700" }
] as const;
type Metric = { label:string; count:number|null };
type Demand = { name:string; count:number };
export default function AnalyticsPage() {
  const router=useRouter();
  const [authorized,setAuthorized]=useState(false);
  const [error,setError]=useState("");
  const [period,setPeriod]=useState(30);
  const [refresh,setRefresh]=useState(0);
  const [loading,setLoading]=useState(true);
  const [counts,setCounts]=useState<Metric[]>([]);
  const [demand,setDemand]=useState<Demand[]>([]);
  const [chat,setChat]=useState<{sessions:number;converted:number}|null>(null);
  const [limited,setLimited]=useState(false);
  useEffect(()=>{let active=true;void(async()=>{
    const s=getSupabaseBrowserClient();
    if(!s){if(active){setError("Analytics service is unavailable.");setLoading(false);}return;}
    const {data:{user},error:authError}=await s.auth.getUser();
    if(!active)return;
    if(authError||!user){router.replace("/admin/login");return;}
    const {data:admin,error:adminError}=await s.from("admins").select("user_id").eq("user_id",user.id).maybeSingle();
    if(!active)return;
    if(adminError||!admin){router.replace("/admin/login");return;}
    setAuthorized(true);
  })();return()=>{active=false;};},[router]);
  useEffect(()=>{if(!authorized)return;let active=true;const s=getSupabaseBrowserClient();if(!s)return;
    setLoading(true);setError("");setCounts([]);setChat(null);setDemand([]);setLimited(false);
    const since=new Date(Date.now()-period*86400000).toISOString();
    void(async()=>{
      try {
        const stats=await s.rpc('nasru_chat_stats',{p_days:period})
        if(active&&!stats.error)setChat(stats.data)
        const values=await Promise.all(metrics.map(async m=>{const {count,error:e}=await s.from(m.table).select("id",{count:"exact",head:true}).gte("created_at",since);return {label:m.label,count:e?null:count};}));
        if(!active)return;setCounts(values);
        const grouped=new Map<string,number>();let rows=0;
        for(let start=0;start<5000;start+=500){
          const {data,error:e}=await s.from("training_inquiries").select("course_requested").gte("created_at",since).order("created_at",{ascending:false}).order("id",{ascending:false}).range(start,start+499);
          if(e)throw e;
          if(!active)return;
          const batch=data||[];rows+=batch.length;
          for(const item of batch){const name=String(item.course_requested||"Unspecified course").trim().slice(0,180);grouped.set(name,(grouped.get(name)||0)+1);}
          if(batch.length<500)break;
        }
        if(!active)return;
        setDemand(Array.from(grouped,([name,count])=>({name,count})).sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name)).slice(0,8));
        setLimited(rows===5000);
        if(values.some(v=>v.count===null))setError("Some totals are unavailable. Refresh to try again.");
      } catch {if(active)setError("Some analytics could not be loaded.");}
      finally{if(active)setLoading(false);}
    })();return()=>{active=false;};},[authorized,period,refresh]);
  return <main id="main-content">
    <section className="hero-glow py-12"><div className="container-nasru"><Link href="/admin" className="text-sm font-semibold text-cyan">← Admin dashboard</Link><p className="eyebrow mt-5">Business intelligence</p><h1 className="mt-3 text-4xl font-bold text-white">Website Analytics</h1><p className="mt-3 max-w-2xl text-slate-300">Monitor interest in NASRU services, training and recruitment.</p><Link href="/admin/training-revenue" className="mt-5 inline-flex items-center gap-2 rounded-lg border border-white/30 px-4 py-2 text-sm font-semibold text-white">Training Revenue Analytics <ArrowUpRight size={16}/></Link></div></section>
    <section className="container-nasru py-10">
      {!authorized ? <p>{error||"Verifying administrator access…"}</p> : <>
        <div className="flex flex-wrap items-center justify-between gap-4"><div><h2 className="text-2xl font-bold text-slate-900">Business overview</h2><p className="mt-1 text-sm text-slate-600">Actual records submitted through the website.</p></div><div className="flex items-center gap-2"><label className="sr-only" htmlFor="period">Date range</label><select id="period" value={period} onChange={e=>setPeriod(Number(e.target.value))} className="rounded-lg border border-slate-300 bg-white p-2.5 text-sm">{[7,30,90].map(n=><option key={n} value={n}>Last {n} days</option>)}</select><button type="button" onClick={()=>setRefresh(n=>n+1)} aria-label="Refresh analytics" className="rounded-lg border border-slate-300 bg-white p-3"><RefreshCw size={17}/></button></div></div>
        {error&&<p role="alert" className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{error}</p>}
        <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{metrics.map(({label,icon:Icon,color})=><article key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between gap-2"><p className="text-sm font-medium text-slate-600">{label}</p><span className={"rounded-xl p-2 "+color}><Icon size={21}/></span></div><p className="mt-4 text-3xl font-bold tabular-nums text-slate-900">{loading?"…":counts.find(v=>v.label===label)?.count??"—"}</p></article>)}</div>
        <div className="mt-6 grid gap-5 lg:grid-cols-2">
          <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"><div className="flex items-center gap-2"><BarChart3 className="text-cyan-700" size={23}/><h2 className="text-lg font-bold text-slate-900">Training demand</h2></div><p className="mt-2 text-sm text-slate-600">Most requested courses by inquiry count.</p>
          {loading?<p className="mt-6 text-sm text-slate-600">Loading…</p>:demand.length===0?<p className="mt-6 text-sm text-slate-600">{error?"No course breakdown available.":"No training inquiries in this period."}</p>:<div className="mt-5 space-y-4">{demand.map(d=><div key={d.name}><div className="flex justify-between gap-3 text-sm"><span className="break-words text-slate-700">{d.name}</span><span className="font-semibold text-slate-900">{d.count}</span></div><div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-cyan-600" style={{width:(d.count/demand[0].count*100)+"%"}}/></div></div>)}</div>}
          {limited&&<p className="mt-4 text-xs text-slate-500">Course breakdown is based on up to the latest 5,000 inquiries in this period.</p>}</article>
          <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"><div className="flex items-center gap-2"><Globe className="text-cyan-700" size={23}/><h2 className="text-lg font-bold text-slate-900">Traffic & audience</h2></div><p className="mt-3 text-sm leading-6 text-slate-600">Vercel Web Analytics provides visitor counts, page views, visitor countries, referring websites and devices. Traffic is not yet imported into this admin portal.</p><div className="mt-5 grid grid-cols-2 gap-2">{["Visitors","Page views","Countries","Traffic sources","Devices","Popular pages"].map(x=><div key={x} className="rounded-lg border border-slate-200 p-3 text-sm text-slate-600">{x}<span className="mt-1 block text-xs text-slate-500">Vercel Analytics</span></div>)}</div><a href="https://vercel.com/meet-vendors-projects/nasru-nextjs-preview/analytics" target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#087e99] px-4 py-3 text-sm font-semibold text-white">Open Vercel Analytics <ArrowUpRight size={16}/></a><p className="mt-3 text-xs leading-5 text-slate-500">Activation and analytics access are managed in Vercel. Optional tracking requires visitor consent. Inquiry counts are not conversion rates.</p></article>
        </div>
        <article className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 text-slate-900">
        <h2 className="text-xl font-bold">Nasru Assistant</h2>
        <p className="mt-1 text-sm text-slate-600">Opted-in sessions with a reply or inquiry. Conversion counts each session with a saved inquiry once.</p>
        {chat?<dl className="mt-4 grid gap-4 sm:grid-cols-3">{[['Sessions',chat.sessions],['Sessions with inquiries',chat.converted],['Conversion',chat.sessions?(100*chat.converted/chat.sessions).toFixed(1)+'%':'—']].map(([label,value])=><div key={label}><dt className="text-sm">{label}</dt><dd className="text-2xl font-bold">{value}</dd></div>)}</dl>:<p>{loading?'Loading…':'Assistant totals unavailable.'}</p>}
        </article><SearchConsolePanel/>
      </>}
    </section>
  </main>;
}
