"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Analytics } from "@vercel/analytics/next";
import { Cookie, ShieldCheck } from "lucide-react";

const KEY = "nasru_privacy_v1";
const OPEN = "nasru:privacy-open";
const MAX_AGE = 180 * 24 * 60 * 60 * 1000;
type Preference = { analytics: boolean; savedAt: number };
function privacySignal() {
  return (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
}
function read(): Preference | null {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || "null");
    if (value && typeof value.analytics === "boolean" && typeof value.savedAt === "number" && value.savedAt <= Date.now() && Date.now() - value.savedAt < MAX_AGE) return value;
  } catch { /* fail closed */ }
  return null;
}
export function CookiePreferencesButton() {
  return <button type="button" className="text-left text-muted transition hover:text-cyan hover:underline" onClick={() => window.dispatchEvent(new Event(OPEN))}>Cookie preferences</button>;
}
export function permitsAssistantAnalytics(){
 return !privacySignal() && read()?.analytics===true
}
export function PrivacyControls({ analyticsEnabled }: { analyticsEnabled: boolean }) {
  const pathname = usePathname();
  const isAdmin = pathname === "/admin" || pathname.startsWith("/admin/");
  const [ready,setReady] = useState(false);
  const [preference,setPreference] = useState<Preference|null>(null);
  const [open,setOpen] = useState(false);
  const [custom,setCustom] = useState(false);
  const [draft,setDraft] = useState(false);
  const [gpc,setGpc] = useState(false);
  useEffect(() => {
    const sync = () => { const v=read(); setPreference(v); setDraft(!!v?.analytics); setGpc(privacySignal()); };
    const show = () => { sync(); setCustom(true); setOpen(true); };
    sync(); setReady(true);
    window.addEventListener(OPEN,show);
    window.addEventListener("storage",sync);
    window.addEventListener("focus",sync);
    return () => { window.removeEventListener(OPEN,show); window.removeEventListener("storage",sync); window.removeEventListener("focus",sync); };
  }, []);
  function save(analytics: boolean) {
    const value = { analytics: analytics && !privacySignal(), savedAt: Date.now() };
    try { localStorage.setItem(KEY,JSON.stringify(value)); } catch { value.analytics=false; }
    setPreference(value); setDraft(value.analytics); setOpen(false); setCustom(false);
  }
  const banner=ready && (open || (!isAdmin && preference===null));
  return <>
    {ready && analyticsEnabled && preference?.analytics && !gpc && !isAdmin && <Analytics beforeSend={event => {
      if (!read()?.analytics || privacySignal() || window.location.pathname === "/admin" || window.location.pathname.startsWith("/admin/")) return null;
      try { const url = new URL(event.url,window.location.origin); if(url.pathname === "/admin" || url.pathname.startsWith("/admin/")) return null; url.search=""; url.hash=""; return {...event,url:url.toString()}; } catch { return null; }
    }}/>}
    {banner && <aside role="region" aria-label="Cookie preferences" className="fixed inset-x-3 bottom-3 z-[90] mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-[0_12px_50px_rgba(7,17,31,.25)] sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-[530px] sm:p-6">
      <div className="flex items-center gap-3"><div className="rounded-xl bg-cyan-50 p-3 text-cyan-800"><Cookie size={24}/></div><h2 className="text-xl font-bold">Your privacy matters</h2></div>
      <p className="mt-3 text-sm leading-6 text-slate-600">We use essential technologies for website functionality and security. With your permission, optional analytics help us understand website traffic. You can change your choices anytime.</p>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-cyan-800"><Link href="/privacy" className="underline">Privacy policy</Link><Link href="/cookies" className="underline">Cookie policy</Link></div>
      {custom && <div className="mt-4 space-y-3 rounded-xl border border-slate-200 p-4">
        <div className="flex items-center justify-between gap-3"><div><p className="font-semibold">Essential</p><p className="text-xs text-slate-600">Security, preferences and administrator login</p></div><span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700"><ShieldCheck size={15}/> Always on</span></div>
        <label className="flex items-center justify-between gap-4 border-t pt-3"><span><span className="block font-semibold">Analytics</span><span className="text-xs text-slate-600">Page visits, approximate country, devices and referrals</span></span><input type="checkbox" className="h-5 w-5 accent-cyan-700" checked={draft&&!gpc} disabled={gpc} onChange={e=>setDraft(e.target.checked)}/></label>
      </div>}
      {gpc && <p className="mt-3 text-xs text-slate-600">Your browser privacy signal is enabled. Optional analytics remain off.</p>}
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button type="button" onClick={()=>save(false)} className="min-h-11 rounded-lg border border-slate-400 bg-white px-3 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-100">Reject all</button>
        <button type="button" onClick={()=>save(true)} disabled={gpc} className="min-h-11 rounded-lg border border-slate-400 bg-white px-3 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-100 disabled:opacity-50">Accept all</button>
      </div>
      {custom ? <button type="button" onClick={()=>save(draft)} className="mt-2 w-full rounded-lg bg-[#087e99] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#075d73]">Save preferences</button> : <button type="button" onClick={()=>{setDraft(!!preference?.analytics);setCustom(true);}} className="mt-2 min-h-10 w-full text-sm font-semibold text-cyan-800 hover:underline">Customize preferences</button>}
    </aside>}
  </>;
}
