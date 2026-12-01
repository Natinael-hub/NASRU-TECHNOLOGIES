"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { findPaymentOffer, offerPrice, type PaymentOffer } from "@/lib/training-checkout";
import { ArrowLeft, ArrowUpRight, CheckCircle2 } from "lucide-react";

export function TrainingInquiryForm({ formats, offers, offersAvailable, previewOnly }: { formats: readonly string[]; offers:PaymentOffer[]; offersAvailable:boolean; previewOnly:boolean }) {
  const params = useSearchParams();
  const course = (params.get("course") || "").slice(0, 180);
  const [status,setStatus] = useState<"idle"|"sending"|"success"|"error">("idle");
  const [error,setError] = useState("");
  const [selectedCourse,setSelectedCourse] = useState(course);
  const [selectedFormat,setSelectedFormat] = useState("");
  const [quantity,setQuantity] = useState("");
  const paidOffer = findPaymentOffer(offers,selectedCourse,selectedFormat,quantity.trim()?Number(quantity):null);
  const paidFormat=paidOffer?.format||null;
  async function submit(event:React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(status==="sending"||(paidOffer&&previewOnly)) return;
    const form=event.currentTarget;
    if(!form.reportValidity()) return;
    setStatus("sending");setError("");
    const data=new FormData(form);
    try {
      const participants=String(data.get("participants")||"").trim();
      const response=await fetch("/api/training-inquiry",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
        p_course:String(data.get("course")||""),
        p_name:String(data.get("full_name")||""),
        p_email:String(data.get("email")||""),
        p_phone:String(data.get("phone")||""),
        p_organization:String(data.get("organization")||""),
        p_format:String(data.get("preferred_format")||""),
        p_participants:participants?Number(participants):null,
        p_message:String(data.get("message")||""),
        p_offer_id:paidOffer?.id||null,
        p_expected_amount:paidOffer?.amount_cents??null,
        website:String(data.get("website")||"")
      })});
      if(response.status===403){setError("This training format is unavailable in your region. Please refresh the page and select an available format.");setStatus("error");return;}
      const result = await response.json().catch(()=>null) as {ok?:boolean;error?:string;checkoutUrl?:string}|null;
      if(!response.ok){setError(result?.error || "Unable to submit your request. Please try again.");setStatus("error");return;}
      if(result?.checkoutUrl){const destination=new URL(result.checkoutUrl);if(destination.protocol!=="https:"||destination.hostname!=="buy.stripe.com")throw new Error("Invalid checkout destination");window.location.assign(destination.href);return;}
      form.reset();
      setStatus("success");
    } catch {
      setError("We couldn't confirm delivery. Please try again, or email contact@nasrutechnologies.com.");
      setStatus("error");
    }
  }
  if(status==="success") return <div className="rounded-3xl border border-emerald-200 bg-white p-8 shadow-sm sm:p-12" role="status"><CheckCircle2 className="text-emerald-700" size={40}/><h2 className="mt-5 text-3xl font-bold text-slate-900">Your inquiry has been sent.</h2><p className="mt-4 leading-8 text-slate-600">Thank you for your interest. This is a training inquiry, not an enrollment or payment confirmation. Our team will follow up about availability and next steps.</p><Link href="/training" className="mt-6 inline-flex items-center gap-2 font-semibold text-cyan-800"><ArrowLeft size={17}/> Back to courses</Link></div>;
  return <form onSubmit={submit} className="grid gap-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
    <div className="hidden" aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off"/></label></div>
    <input type="hidden" name="inquiry_type" value="Training program inquiry"/>
    <input type="hidden" name="_subject" value="Nasru Technologies — Training Inquiry"/>
    <div className="grid gap-5 sm:grid-cols-2">
      <label className="grid gap-2 text-sm font-semibold text-slate-900">Full name *<input name="full_name" required autoComplete="name" maxLength={120} placeholder="Your full name" className="min-h-12 rounded-xl border border-slate-300 bg-white px-4 text-slate-900"/></label>
      <label className="grid gap-2 text-sm font-semibold text-slate-900">Email address *<input name="email" type="email" required autoComplete="email" maxLength={254} placeholder="you@example.com" className="min-h-12 rounded-xl border border-slate-300 bg-white px-4 text-slate-900"/></label>
      <label className="grid gap-2 text-sm font-semibold text-slate-900">Phone number<input name="phone" type="tel" autoComplete="tel" maxLength={40} className="min-h-12 rounded-xl border border-slate-300 bg-white px-4 text-slate-900"/></label>
      <label className="grid gap-2 text-sm font-semibold text-slate-900">Organization<input name="organization" autoComplete="organization" maxLength={150} className="min-h-12 rounded-xl border border-slate-300 bg-white px-4 text-slate-900"/></label>
    </div>
    <label className="grid gap-2 text-sm font-semibold text-slate-900">Course or certification *<input name="course" value={selectedCourse} onChange={e=>setSelectedCourse(e.target.value)} required maxLength={180} placeholder="e.g. ISO/IEC 27001 Lead Implementer" className="min-h-12 rounded-xl border border-slate-300 bg-white px-4 text-slate-900"/></label>
    <div className="grid gap-5 sm:grid-cols-2">
      <label className="grid gap-2 text-sm font-semibold text-slate-900">Preferred format *<select name="preferred_format" required value={selectedFormat} onChange={e=>setSelectedFormat(e.target.value)} className="min-h-12 rounded-xl border border-slate-300 bg-white px-4 text-slate-900"><option value="" disabled>Select a format</option>{formats.map(f=><option key={f} value={f}>{f}</option>)}</select></label>
      <label className="grid gap-2 text-sm font-semibold text-slate-900">Number of participants<input name="participants" type="number" value={quantity} onChange={e=>setQuantity(e.target.value)} min={1} max={10000} placeholder="1" className="min-h-12 rounded-xl border border-slate-300 bg-white px-4 text-slate-900"/></label>
    </div>
    {paidOffer&&<div aria-live="polite" className="rounded-xl border border-cyan-200 bg-cyan-50 p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-cyan-900">Individual enrollment · {paidOffer.format}</p><p className="mt-1 text-sm text-slate-700">Final amount, including any applicable tax, is shown at Stripe checkout.</p>{paidOffer.promotions_allowed&&<p className="mt-2 text-sm font-semibold text-cyan-800">Have a promotional code? Enter it on the secure Stripe checkout page.</p>}</div><p className="text-2xl font-bold text-slate-900">{offerPrice(paidOffer.amount_cents,paidOffer.currency)}</p></div>{previewOnly&&<p className="mt-3 text-sm text-amber-800">Preview only — live checkout is disabled here.</p>}</div>}
    <label className="grid gap-2 text-sm font-semibold text-slate-900">Preferred timing or questions<textarea name="message" rows={4} maxLength={3000} placeholder="Tell us your preferred dates, location, or questions about the program." className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900"/></label>

    {!offersAvailable&&<p className="text-sm text-amber-800">Online pricing is temporarily unavailable.</p>}
    <p className="text-sm leading-7 text-slate-600">{paidFormat ? "Your registration details will be saved before you are redirected to Stripe, where you can review the price and complete payment for one participant. Use the same email address at Stripe checkout so we can match your payment to your registration. Course access is subject to confirmed payment and NASRU processing. Do not enter card details here." : "Submitting this form requests information only. It does not reserve a seat, enroll you in a course, or charge a payment. Group training requests are reviewed separately. Please do not submit sensitive credentials or financial information."}</p>
    {status==="error"&&<p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>}
    <button type="submit" disabled={status==="sending"||!!(paidOffer&&previewOnly)} className="button-primary w-full disabled:cursor-wait disabled:opacity-60 sm:w-fit">{status==="sending"?(paidFormat?"Preparing secure checkout…":"Sending inquiry…"):paidFormat?"Continue to secure payment":"Send Training Inquiry"} <ArrowUpRight size={18}/></button>
  </form>;
}
