import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { notifyInquiry } from "@/lib/inquiry-notifications";
import { paidTrainingFormat } from "@/lib/training-checkout";
import { configuredPaymentLink, trainingCheckoutUrl } from "@/lib/training-checkout-server";
import { ordersService, paymentConfiguration } from "@/lib/training-orders-server";
import { isTrainingFormatAllowed } from "@/lib/training-formats";
export const runtime = "nodejs";
function clean(value: unknown, max: number) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }
export async function POST(req: Request) {
  let raw: Record<string, unknown>;
  try { const body = await req.json(); if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error(); raw = body; }
  catch { return NextResponse.json({ error: "Invalid submission." }, { status: 400 }); }
  if (raw.website) return NextResponse.json({ ok: true });
  const name = clean(raw.p_name, 120), email = clean(raw.p_email, 254).toLowerCase(), organization = clean(raw.p_organization, 150), phone = clean(raw.p_phone, 40), course = clean(raw.p_course, 180), format = clean(raw.p_format, 120), message = clean(raw.p_message, 3000);
  const participants = raw.p_participants == null ? null : raw.p_participants;
  if (!name || !course || !format || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || (participants !== null && (typeof participants !== "number" || !Number.isInteger(participants) || participants < 1 || participants > 10000))) return NextResponse.json({ error: "Please check your inquiry details." }, { status: 400 });
  if (!isTrainingFormatAllowed(req.headers.get("x-vercel-ip-country"), format)) return NextResponse.json({ error: "This training format is unavailable in your region." }, { status: 403 });
  const paidFormat = paidTrainingFormat(course, format, participants as number | null);
  const link = paidFormat ? configuredPaymentLink(paidFormat) : null;
  const config = paidFormat ? paymentConfiguration() : null;
  const orderDb = paidFormat ? ordersService() : null;
  if (paidFormat && (!link || !config || !orderDb)) return NextResponse.json({ error: "Online checkout is not available yet. Please contact NASRU for assistance." }, { status: 503 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return NextResponse.json({ error: "Inquiry service unavailable." }, { status: 503 });
  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: inquiryId, error } = await supabase.rpc("submit_training_inquiry", { p_course: course, p_name: name, p_email: email, p_phone: phone, p_organization: organization, p_format: format, p_participants: participants, p_message: message });
  if (error) { console.error("Training inquiry database error", error.code); return NextResponse.json({ error: "Unable to save inquiry." }, { status: 500 }); }
  let orderId: string | null = null;
  if (paidFormat && config && orderDb) {
    if (typeof inquiryId !== "string") return NextResponse.json({error:"Registration could not be linked to payment."},{status:500});
    const {data:order,error:orderError}=await orderDb.from("training_orders").insert({
      inquiry_id:inquiryId,course,format:paidFormat,full_name:name,email,livemode:config.livemode,
      expected_amount:config.amount,currency:"usd",stripe_payment_link_id:config.linkId
    }).select("id").single();
    if(orderError||!order?.id){console.error("Training order creation failed",orderError?.code);return NextResponse.json({error:"Your inquiry was saved but checkout could not be opened. Please contact NASRU."},{status:500});}
    orderId=order.id;
  }
  await notifyInquiry("Training", email, [["Name", name], ["Email", email], ["Organization", organization], ["Phone", phone], ["Course", course], ["Format", format], ["Participants", participants === null ? "" : String(participants)], ["Message", message], ["Payment", paidFormat ? "Checkout requested; payment not confirmed" : "Inquiry only"]]);
  if (link) {
    if (!orderId) return NextResponse.json({ error: "Registration saved but payment could not be opened. Please contact NASRU." }, { status: 500 });
    return NextResponse.json({ ok: true, checkoutUrl: trainingCheckoutUrl(link, orderId) });
  }
  return NextResponse.json({ ok: true });
}
