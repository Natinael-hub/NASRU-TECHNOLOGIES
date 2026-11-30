"use client";
import { useEffect, useState } from "react";
import { Search, ArrowUpRight, RefreshCw } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";
type Row={keys?:string[];clicks:number;impressions:number;ctr:number;position:number};
type Data={status:string;property?:string;startDate?:string;endDate?:string;total?:Row;trend?:Row[];queries?:Row[];pages?:Row[];countries?:Row[];devices?:Row[]};
const messages:Record<string,string>={unconfigured:"Google credentials have not been configured. Complete service-account authorization in Google and Vercel.",credential:"Google rejected the service-account authentication. Check that the JSON key is valid, enabled and stored in the Vercel environment.",api_disabled:"Google reports the Search Console API is not enabled for the credential project.",property_missing:"Google authenticated the service account, but it cannot find an authorized NASRU property. Check the selected Search Console property and Users and permissions.",permission:"Google denied access to Search Console data after authentication. Check the service account’s access to the NASRU property.",quota:"Google's API quota was reached. Try again later.",upstream:"Google Search Console is temporarily unavailable.",unauthorized:"Your admin session has expired. Sign in again.",forbidden:"Administrator access is required.",unavailable:"Search analytics could not be loaded."};
const num=(n:number)=>new Intl.NumberFormat("en-US").format(n);
function label(key:string,kind:string) {
  if(kind==="page"){try{return new URL(key).pathname||"/";}catch{return key;}}
  return key;
}
function Ranking({title,rows,kind}:{title:string;rows:Row[];kind:string}) {
  return <article className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5"><h3 className="font-bold text-slate-900">{title}</h3>{!rows.length?<p className="mt-4 text-sm text-slate-500">No reportable data in this period.</p>:<div className="mt-3 overflow-x-auto"><table className="w-full text-left text-xs"><thead className="text-slate-500"><tr><th className="py-2 pr-2">Result</th><th className="py-2 pr-2 text-right">Clicks</th><th className="py-2 pr-2 text-right">Impressions</th><th className="py-2 text-right">Position</th></tr></thead><tbody>{rows.map((row,i)=><tr key={i} className="border-t border-slate-100"><td className="max-w-[200px] break-all py-2 pr-2 text-slate-700">{label(row.keys?.[0]||"Unknown",kind)}</td><td className="py-2 pr-2 text-right tabular-nums">{num(row.clicks)}</td><td className="py-2 pr-2 text-right tabular-nums">{num(row.impressions)}</td><td className="py-2 text-right tabular-nums">{row.position.toFixed(1)}</td></tr>)}</tbody></table></div>}</article>;
}
function DailyClicks({rows,startDate,endDate}:{rows:Row[];startDate?:string;endDate?:string}) {
  const reported=new Map(rows.map(r=>[r.keys?.[0]||"",r]));
  const dates:string[]=[];
  if(startDate&&endDate){
    const start=Date.parse(startDate+"T00:00:00Z"),end=Date.parse(endDate+"T00:00:00Z");
    if(Number.isFinite(start)&&Number.isFinite(end))for(let t=start;t<=end&&dates.length<100;t+=86400000)dates.push(new Date(t).toISOString().slice(0,10));
  }
  if(!dates.length)dates.push(...reported.keys());
  const [metric,setMetric]=useState<"clicks"|"impressions">("clicks");
  const [selected,setSelected]=useState<string|null>(null);
  const values=dates.map(date=>({date,value:reported.get(date)?.[metric]??0}));
  const max=Math.max(1,...values.map(r=>r.value));
  const step=Math.max(1,Math.ceil(max/4));
  const top=step*4;
  const width=720,height=220,left=46,right=12,plotTop=12,bottom=34;
  const plotHeight=height-plotTop-bottom,plotWidth=width-left-right,slot=plotWidth/Math.max(1,values.length);
  const color=metric==="clicks"?"#087e99":"#6d28d9";
  const label=(date:string)=>new Date(date+"T00:00:00Z").toLocaleDateString("en-US",{month:"short",day:"numeric",timeZone:"UTC"});
  const ticks=[...new Set([0,Math.floor((values.length-1)/4),Math.floor((values.length-1)/2),Math.floor((values.length-1)*3/4),values.length-1])].filter(i=>i>=0);
  return <div className="mt-4 rounded-xl border border-slate-200 bg-white p-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-bold text-slate-900">Daily Google performance</h3><div className="flex gap-1 rounded-lg border border-slate-200 p-1">{(["clicks","impressions"] as const).map(m=><button type="button" key={m} aria-pressed={metric===m} onClick={()=>{setMetric(m);setSelected(null);}} className={"rounded px-3 py-1.5 text-xs font-semibold capitalize "+(metric===m?"bg-slate-900 text-white":"text-slate-600 hover:bg-slate-100")}>{m}</button>)}</div></div>
    {!rows.length?<p className="mt-4 text-sm text-slate-500">No daily search data in this period.</p>:<>
    <div className="mt-3 flex items-center gap-2 text-xs text-slate-500"><span className="inline-block h-2.5 w-2.5 rounded-sm" style={{background:color}}/>{metric==="clicks"?"Google clicks":"Search impressions"} · dates without a reported row are shown as zero</div>
    <div className="mt-4 overflow-x-auto"><svg viewBox={"0 0 "+width+" "+height} className="block h-auto w-full min-w-[360px]" style={{minHeight:180}} role="img" aria-label={"Daily Google "+metric}>
      {[0,1,2,3,4].map(i=>{const y=plotTop+plotHeight-i*plotHeight/4;return <g key={i}><line x1={left} y1={y} x2={width-right} y2={y} stroke="#e2e8f0"/><text x={left-9} y={y+4} textAnchor="end" fontSize="11" fill="#64748b">{num(i*step)}</text></g>})}
      {values.map((r,i)=>{const h=r.value/top*plotHeight;const x=left+i*slot+slot*.16;return <g key={r.date}><title>{label(r.date)+": "+num(r.value)+" "+metric}</title><rect x={x} y={plotTop+plotHeight-Math.max(1,h)} width={Math.max(1,slot*.68)} height={Math.max(1,h)} rx="1.5" fill={color} opacity={r.value?1:.22}/></g>})}
      {ticks.map(i=><text key={i} x={left+(i+.5)*slot} y={height-10} fontSize="10" textAnchor={i===0?"start":i===values.length-1?"end":"middle"} fill="#64748b">{label(values[i].date)}</text>)}
    </svg></div>
    <label className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-600">Inspect a date <select value={selected||""} onChange={e=>setSelected(e.target.value||null)} className="rounded border border-slate-200 bg-white px-2 py-1"><option value="">Choose a day</option>{values.map(r=><option key={r.date} value={r.date}>{label(r.date)+" · "+num(r.value)}</option>)}</select>{selected&&<span className="font-semibold">{num(values.find(r=>r.date===selected)?.value||0)} {metric}</span>}</label>
    </>}
  </div>;
}

export function SearchConsolePanel(){
 const[days,setDays]=useState(28),[refresh,setRefresh]=useState(0),[data,setData]=useState<Data|null>(null),[loading,setLoading]=useState(true);
 useEffect(()=>{const controller=new AbortController();let active=true;setLoading(true);setData(null);void(async()=>{try{
   const s=getSupabaseBrowserClient();const session=await s?.auth.getSession();const token=session?.data.session?.access_token;
   if(!token){if(active)setData({status:"unauthorized"});return;}
   const response=await fetch("/api/admin/search-console?days="+days,{headers:{Authorization:"Bearer "+token},cache:"no-store",signal:controller.signal});
   const payload=await response.json() as Data;if(active)setData(payload);
 }catch{if(active)setData({status:"unavailable"});}finally{if(active)setLoading(false);}})();return()=>{active=false;controller.abort();};},[days,refresh]);
 const connected=data?.status==="connected"&&!!data.total;
 const trend=data?.trend||[];
 return <section aria-label="Google Search Console" className="mt-8 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-6">
   <div className="flex flex-wrap items-start justify-between gap-4"><div><div className="flex items-center gap-2"><Search size={24} className="text-cyan-700"/><h2 className="text-xl font-bold text-slate-900">Google Search Console</h2></div><p className="mt-2 text-sm text-slate-600">Organic search visibility, keywords and ranking performance.</p></div><div className="flex items-center gap-2"><select aria-label="Search performance date range" className="rounded-lg border border-slate-300 bg-white p-2 text-sm" value={days} onChange={e=>setDays(Number(e.target.value))}>{[7,28,90].map(d=><option key={d} value={d}>Last {d} days</option>)}</select><button aria-label="Refresh Google Search data" onClick={()=>setRefresh(x=>x+1)} className="rounded-lg border border-slate-300 bg-white p-2.5"><RefreshCw size={17}/></button></div></div>
   {loading?<p role="status" className="mt-5 text-sm text-slate-600">Checking Google Search Console…</p>:connected&&data?.total?<><p className="mt-4 text-xs text-slate-500">Finalized web search data: {data.startDate} – {data.endDate} (Pacific time). <span className="font-semibold text-emerald-700">Connected</span> · {data.property}</p><div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[{name:"Google clicks",value:num(data.total.clicks)},{name:"Impressions",value:num(data.total.impressions)},{name:"Average CTR",value:data.total.impressions?(data.total.ctr*100).toFixed(2)+"%":"—"},{name:"Average position",value:data.total.impressions?data.total.position.toFixed(1):"—"}].map(m=><article key={m.name} className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-sm text-slate-600">{m.name}</p><p className="mt-2 text-3xl font-bold tabular-nums text-slate-900">{m.value}</p></article>)}</div>
     <DailyClicks rows={trend} startDate={data.startDate} endDate={data.endDate}/><div className="mt-4 grid gap-4 lg:grid-cols-2"><Ranking title="Top search queries" rows={data.queries||[]} kind="query"/><Ranking title="Top search pages" rows={data.pages||[]} kind="page"/><Ranking title="Search countries" rows={data.countries||[]} kind="country"/><Ranking title="Search devices" rows={data.devices||[]} kind="device"/></div><p className="mt-3 text-xs leading-5 text-slate-500">Google may omit low-volume queries and returns top rows rather than every result. Search clicks are not equivalent to unique website visitors.</p></>:<p role="status" className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{messages[data?.status||"unavailable"]||messages.unavailable}</p>}
   <a href="https://search.google.com/search-console" target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900">Open Google Search Console <ArrowUpRight size={16}/></a>
 </section>;
}
