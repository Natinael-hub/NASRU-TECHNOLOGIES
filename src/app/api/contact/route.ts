import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { notifyInquiry } from "@/lib/inquiry-notifications";
export const runtime = "nodejs";
function clean(value: unknown, max: number) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }
export async function POST(req: Request) {
  let raw: Record<string, unknown>;
  try { const body = await req.json(); if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error(); raw = body; }
  catch { return NextResponse.json({ error: "Invalid submission." }, { status: 400 }); }
  if (raw.website) return NextResponse.json({ ok: true });
  const name = clean(raw.name, 120), email = clean(raw.email, 254).toLowerCase(), company = clean(raw.company, 160), phone = clean(raw.phone, 40), service = clean(raw.service, 120), message = clean(raw.message, 5000);
  if (!name || !service || !message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: "Please complete all required fields." }, { status: 400 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return NextResponse.json({ error: "Inquiry service unavailable." }, { status: 503 });
  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await supabase.rpc("submit_contact_inquiry", { p_name: name, p_email: email, p_organization: company, p_phone: phone, p_service: service, p_message: message });
  if (error) { console.error("Contact inquiry database error", error.code); return NextResponse.json({ error: "Unable to save inquiry." }, { status: 500 }); }
  await notifyInquiry("Contact", email, [["Name", name], ["Email", email], ["Organization", company], ["Phone", phone], ["Service", service], ["Message", message]]);
  return NextResponse.json({ ok: true });
}
