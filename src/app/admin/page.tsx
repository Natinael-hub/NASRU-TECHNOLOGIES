"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";

const notificationTables = ["contact_inquiries", "training_inquiries", "career_applications", "training_orders"] as const;
type NotificationTable = typeof notificationTables[number];
type Counts = Record<NotificationTable, number | null>;
const initialCounts: Counts = { contact_inquiries: null, training_inquiries: null, career_applications: null, training_orders: null };

const links: { href: string; label: string; table?: NotificationTable }[] = [
  { href: "/admin/analytics", label: "Website analytics" },
  { href: "/admin/training-revenue", label: "Training Revenue Analytics" },
  { href: "/admin/social", label: "Manage social media" },
  { href: "/admin/resources", label: "Manage Resources" },
  { href: "/admin/partners", label: "Manage partners" },
  { href: "/admin/jobs", label: "Manage job openings" },
  { href: "/admin/careers", label: "Career applications", table: "career_applications" },
  { href: "/admin/training-orders", label: "Training Orders & Payments", table: "training_orders" },
  { href: "/admin/registrations", label: "Manage registrations" },
  { href: "/admin/contact-inquiries", label: "Contact inquiries", table: "contact_inquiries" },
  { href: "/admin/inquiries", label: "View inquiries", table: "training_inquiries" },
  { href: "/admin/sessions", label: "Manage sessions" },
  { href: "/admin/courses", label: "Manage courses" },
  { href: "/admin/course-payments", label: "Course Payment Management" },
];

export default function AdminPage() {
  const router = useRouter();
  const [state, setState] = useState<"loading" | "authorized" | "unavailable">("loading");
  const [email, setEmail] = useState("");
  const [counts, setCounts] = useState<Counts>(initialCounts);
  const [countError, setCountError] = useState(false);

  useEffect(() => {
    let mounted = true;
    async function check() {
      const s = getSupabaseBrowserClient();
      if (!s) { if (mounted) setState("unavailable"); return; }
      const { data: { user } } = await s.auth.getUser();
      if (!mounted) return;
      if (!user) { router.replace("/admin/login"); return; }
      const { data: admin } = await s.from("admins").select("user_id").eq("user_id", user.id).maybeSingle();
      if (!mounted) return;
      if (!admin) { await s.auth.signOut(); router.replace("/admin/login"); return; }
      setEmail(user.email || "");
      setState("authorized");
    }
    void check();
    return () => { mounted = false; };
  }, [router]);

  useEffect(() => {
    if (state !== "authorized") return;
    const s = getSupabaseBrowserClient();
    if (!s) return;
    const client = s;
    let active = true;
    let busy = false;
    async function refreshCounts() {
      if (!active || busy || document.visibilityState === "hidden") return;
      busy = true;
      try {
        const results = await Promise.all(notificationTables.map(async table => {
          const base = client.from(table).select("id", { count: "exact", head: true });
          const { count, error } = await (table === "training_orders" ? base.eq("livemode", true).eq("payment_status", "paid").eq("enrollment_status", "pending").eq("review_required", false) : base.eq("status", "new"));
          return { table, count: error ? null : count };
        }));
        if (!active) return;
        const next = { ...initialCounts };
        for (const result of results) next[result.table] = result.count;
        setCounts(next);
        setCountError(results.some(result => result.count === null));
      } catch {
        if (active) { setCounts(initialCounts); setCountError(true); }
      } finally {
        busy = false;
      }
    }
    void refreshCounts();
    const timer = window.setInterval(() => void refreshCounts(), 30000);
    const refreshOnReturn = () => { void refreshCounts(); };
    window.addEventListener("focus", refreshOnReturn);
    document.addEventListener("visibilitychange", refreshOnReturn);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshOnReturn);
      document.removeEventListener("visibilitychange", refreshOnReturn);
    };
  }, [state]);

  async function signOut() {
    const s = getSupabaseBrowserClient();
    await s?.auth.signOut();
    router.replace("/admin/login");
  }

  return <main id="main-content">
    <section className="hero-glow py-16"><div className="container-nasru"><p className="eyebrow">Internal workspace</p><h1 className="mt-4 text-4xl font-bold text-white">Nasru Admin Dashboard</h1></div></section>
    <section className="container-nasru py-16">
      {state === "loading" ? <p>Verifying administrator access…</p> : state === "unavailable" ? <p>Supabase configuration is pending. Administrator access is not available yet.</p> :
        <div className="rounded-2xl border border-slate-200 bg-white p-8">
          <p className="font-semibold">Signed in as {email}</p>
          <p className="mt-3 text-slate-600">Your administrator account is verified. Manage courses, training sessions, inquiries, and registrations from this dashboard.</p>
          <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-6">
            {links.map(link => {
              const count = link.table ? counts[link.table] : null;
              return <Link key={link.href} href={link.href} className="button-primary relative inline-flex overflow-visible">
                {link.label}
                {count !== null && count > 0 && <span className="pointer-events-none absolute -right-2 -top-2 flex h-6 min-w-6 items-center justify-center rounded-full bg-red-600 px-1.5 text-xs font-bold leading-none text-white ring-2 ring-white" aria-hidden="true">{count > 99 ? "99+" : count}</span>}
                {count !== null && count > 0 && <span className="sr-only">, {count} {link.table === "training_orders" ? "paid orders awaiting enrollment" : "new"}</span>}
              </Link>;
            })}
            <button onClick={signOut} className="button-secondary">Sign out</button>
          </div>
          {countError && <p role="status" className="mt-4 text-sm text-slate-600">Some notification counts are unavailable. They will refresh automatically.</p>}
        </div>}
    </section>
  </main>;
}
