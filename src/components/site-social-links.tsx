"use client";
import { useEffect, useState } from "react";
import { Globe } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";
type Social = { id: string; platform: string; url: string };
type Brand = "linkedin" | "instagram" | "facebook" | "youtube" | "tiktok" | "x" | "whatsapp" | "github" | "other";
function getBrand(platform: string, url: string): Brand {
  const label = platform.toLowerCase().replace(/[^a-z0-9]/g, "");
  let host = "";
  try { host = new URL(url).hostname.toLowerCase(); } catch { /* fallback to platform */ }
  const isHost = (domain: string) => host === domain || host.endsWith("." + domain);
  if (label.includes("linkedin") || isHost("linkedin.com")) return "linkedin";
  if (label.includes("instagram") || isHost("instagram.com")) return "instagram";
  if (label.includes("facebook") || isHost("facebook.com") || isHost("fb.com")) return "facebook";
  if (label.includes("youtube") || isHost("youtube.com") || isHost("youtu.be")) return "youtube";
  if (label.includes("tiktok") || isHost("tiktok.com")) return "tiktok";
  if (label === "x" || label.includes("twitter") || isHost("x.com") || isHost("twitter.com")) return "x";
  if (label.includes("whatsapp") || isHost("whatsapp.com") || isHost("wa.me")) return "whatsapp";
  if (label.includes("github") || isHost("github.com")) return "github";
  return "other";
}
function BrandIcon({ brand }: { brand: Brand }) {
  const cls = "h-5 w-5";
  if (brand === "other") return <Globe className={cls} aria-hidden="true"/>;
  if (brand === "instagram") return <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>;
  const paths: Record<Exclude<Brand, "other" | "instagram">, string> = {
    linkedin: "M5.2 7.8a2.1 2.1 0 1 0 0-4.2 2.1 2.1 0 0 0 0 4.2ZM3.4 9.4h3.7V21H3.4V9.4ZM9.4 9.4H13V11h.1c.5-1 1.7-2 3.5-2 3.8 0 4.5 2.5 4.5 5.7V21h-3.7v-5.6c0-1.4 0-3.1-1.9-3.1s-2.2 1.5-2.2 3V21H9.4V9.4Z",
    facebook: "M14 21v-8h2.8l.4-3H14V8.1c0-.9.3-1.6 1.7-1.6H17V3.8c-.3-.1-1.4-.2-2.5-.2-2.5 0-4.2 1.5-4.2 4.3V10H7.5v3h2.8v8H14Z",
    youtube: "M21.6 7.2a2.6 2.6 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4a2.6 2.6 0 0 0-1.8 1.8C2 8.8 2 12 2 12s0 3.2.4 4.8a2.6 2.6 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.6 2.6 0 0 0 1.8-1.8C22 15.2 22 12 22 12s0-3.2-.4-4.8ZM10 15V9l5.2 3L10 15Z",
    tiktok: "M16.6 2c.4 2.8 2 4.5 4.4 4.8v3.4a8.8 8.8 0 0 1-4.4-1.4v6.5a6.4 6.4 0 1 1-6.4-6.4c.4 0 .8 0 1.2.1v3.5a3.1 3.1 0 1 0 1.7 2.8V2h3.5Z",
    x: "M17.3 3H20l-6 6.9L21 21h-5.5l-4.3-6.5L5.5 21H2.7l6.5-7.5L2.5 3h5.7l3.9 5.9L17.3 3ZM16.3 19.2h1.5L7.3 4.7H5.7l10.6 14.5Z",
    whatsapp: "M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18a8 8 0 0 1-4.1-1.1l-.5-.3-2.7.7.7-2.6-.3-.5A8 8 0 1 1 12 20Zm4.5-5.6c-.3-.1-1.7-.8-2-.9-.3-.1-.5-.1-.7.2-.2.3-.7.9-.9 1-.2.2-.3.2-.6.1-1.5-.7-2.5-1.6-3.2-2.8-.2-.3 0-.5.2-.7l.4-.5c.1-.2.2-.4.1-.6l-.9-2.1c-.2-.5-.4-.5-.7-.5h-.5c-.3 0-.5.1-.8.4-.9.9-.9 2.3-.5 3.3.9 2.4 3.3 4.7 6 5.5 1.2.4 2.1.4 2.9-.1.7-.5 1-1.3 1-1.8 0-.2-.2-.3-.4-.5Z",
    github: "M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.9c-2.8.6-3.4-1.2-3.4-1.2-.5-1.1-1.1-1.4-1.1-1.4-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.3 1.1 2.9.8.1-.7.4-1.1.7-1.4-2.2-.2-4.5-1.1-4.5-4.9 0-1.1.4-2 1-2.7-.1-.2-.4-1.3.1-2.7 0 0 .8-.3 2.8 1a9.7 9.7 0 0 1 5 0c2-1.3 2.8-1 2.8-1 .5 1.4.2 2.5.1 2.7.6.7 1 1.6 1 2.7 0 3.8-2.3 4.7-4.5 4.9.4.3.7.9.7 1.9V21c0 .3.2.6.7.5A10 10 0 0 0 12 2Z"
  };
  return <svg className={cls} viewBox="0 0 24 24" fill="currentColor" fillRule="evenodd" aria-hidden="true"><path d={paths[brand]}/></svg>;
}
const brandStyles: Record<Brand,string> = {
  linkedin: "bg-[#0A66C2]", instagram: "bg-gradient-to-tr from-[#f9a826] via-[#e1306c] to-[#833ab4]",
  facebook: "bg-[#1877F2]", youtube: "bg-[#FF0000]", tiktok: "bg-[#171717]", x: "bg-black",
  whatsapp: "bg-[#128C7E]", github: "bg-[#24292f]", other: "bg-slate-700"
};
export function SiteSocialLinks() {
  const [links,setLinks] = useState<Social[]>([]);
  useEffect(() => {
    let active = true;
    const s = getSupabaseBrowserClient();
    if (!s) return;
    void s.from("site_social_links").select("id,platform,url").eq("is_visible",true).order("sort_order").then(({data}) => { if(active) setLinks(data || []); });
    return () => { active = false; };
  }, []);
  const visible = links.filter(link => { try { return new URL(link.url).protocol === "https:"; } catch { return false; } });
  if (!visible.length) return null;
  return <nav className="mt-6 flex flex-wrap gap-3" aria-label="Social media">
    {visible.map(link => {
      const brand = getBrand(link.platform, link.url);
      return <a key={link.id} href={link.url} target="_blank" rel="noopener noreferrer" aria-label={link.platform + " (opens in a new tab)"} title={link.platform} className={`inline-flex h-11 w-11 items-center justify-center rounded-lg border border-white/15 text-white transition hover:-translate-y-0.5 hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan ${brandStyles[brand]}`}><BrandIcon brand={brand}/></a>;
    })}
  </nav>;
}
