import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { notifyInquiry } from "@/lib/inquiry-notifications";
import { eligibleIndividualFormat, normalizedCourseTitle, findPaymentOffer } from "@/lib/training-checkout";
import { publicTrainingPaymentOffers, stripePaymentUrl, trainingCheckoutUrl } from "@/lib/training-checkout-server";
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
  const live=process.env.VERCEL_ENV==="production";
  const candidate=eligibleIndividualFormat(format,participants as number|null);
  const config=paymentConfiguration();
  const orderDb=ordersService();
  let offer:{id:string;course_title:string;format:string;amount_cents:number;currency:string;stripe_payment_link:string;stripe_payment_link_id:string;promotions_allowed:boolean;max_discount_percent:number}|null=null;
  let link:URL|null=null;
  const quotedId=typeof raw.p_offer_id==="string"?raw.p_offer_id:null;
  const quotedAmount=typeof raw.p_expected_amount==="number"?raw.p_expected_amount:null;
  if(candidate){
    // Preview may show live pricing, but only configured test offers can open a test checkout.
    const publicOffers=await publicTrainingPaymentOffers(live||!config||!orderDb);
    if(!publicOffers)return NextResponse.json({error:"Payment options are temporarily unavailable. Please try again."},{status:503});
    const matching=findPaymentOffer(publicOffers,course,format,participants as number|null);
    if(matching){
      if(!config||!orderDb)return NextResponse.json({error:"Online checkout is unavailable in this environment."},{status:503});
      const {data,error}=await orderDb.from("training_course_payment_options").select("id,course_title,format,amount_cents,currency,stripe_payment_link,stripe_payment_link_id,promotions_allowed,max_discount_percent").eq("course_key",normalizedCourseTitle(course)).eq("format",format).eq("livemode",config.livemode).eq("enabled",true).maybeSingle();
      if(error)return NextResponse.json({error:"Payment options are temporarily unavailable."},{status:503});
      if(!data||data.id!==quotedId||data.amount_cents!==quotedAmount||data.promotions_allowed!==matching.promotions_allowed||data.max_discount_percent!==matching.max_discount_percent)return NextResponse.json({error:"The course price or availability has changed. Refresh this page to review the current details."},{status:409});
      offer=data;
      link=stripePaymentUrl(data.stripe_payment_link,config.livemode);
      if(!link)return NextResponse.json({error:"Online checkout is temporarily unavailable. Please contact NASRU."},{status:503});
    }else if(quotedId)return NextResponse.json({error:"This payment option has changed. Refresh the page to review current availability."},{status:409});
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return NextResponse.json({ error: "Inquiry service unavailable." }, { status: 503 });
  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: inquiryId, error } = await supabase.rpc("submit_training_inquiry", { p_course: course, p_name: name, p_email: email, p_phone: phone, p_organization: organization, p_format: format, p_participants: participants, p_message: message });
  if (error) { console.error("Training inquiry database error", error.code); return NextResponse.json({ error: "Unable to save inquiry." }, { status: 500 }); }
  let orderId: string | null = null;
  if (offer && link && config && orderDb) {
    if (typeof inquiryId !== "string") return NextResponse.json({error:"Registration could not be linked to payment."},{status:500});
    const {data:order,error:orderError}=await orderDb.from("training_orders").insert({
      inquiry_id:inquiryId,course:offer.course_title,format:offer.format,full_name:name,email,livemode:config.livemode,
      expected_amount:offer.amount_cents,currency:offer.currency,stripe_payment_link_id:offer.stripe_payment_link_id,promotions_allowed:offer.promotions_allowed,max_discount_percent:offer.max_discount_percent
    }).select("id").single();
    if(orderError||!order?.id){console.error("Training order creation failed",orderError?.code);return NextResponse.json({error:"Your inquiry was saved but checkout could not be opened. Please contact NASRU."},{status:500});}
    orderId=order.id;
  }
  await notifyInquiry("Training", email, [["Name", name], ["Email", email], ["Organization", organization], ["Phone", phone], ["Course", course], ["Format", format], ["Participants", participants === null ? "" : String(participants)], ["Message", message], ["Payment", offer ? "Checkout requested; payment not confirmed" : "Inquiry only"]]);
  if (link) {
    if (!orderId) return NextResponse.json({ error: "Registration saved but payment could not be opened. Please contact NASRU." }, { status: 500 });
    return NextResponse.json({ ok: true, checkoutUrl: trainingCheckoutUrl(link, orderId) });
  }
  return NextResponse.json({ ok: true });
}
