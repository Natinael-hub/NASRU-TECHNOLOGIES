import type { Metadata } from "next";
import { Suspense } from "react";
import { headers } from "next/headers";
import { publicTrainingPaymentOffers } from "@/lib/training-checkout-server";
import { getTrainingFormats } from "@/lib/training-formats";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { TrainingInquiryForm } from "@/components/training-inquiry-form";
export const metadata:Metadata={title:"Training Inquiry",description:"Request details about Nasru Technologies professional training and certification programs.",alternates:{canonical:"/training/register"}};
export const dynamic = "force-dynamic";
export default async function TrainingRegisterPage(){const country=(await headers()).get("x-vercel-ip-country");const formats=getTrainingFormats(country);const live=process.env.VERCEL_ENV==="production";const canTest=!!process.env.STRIPE_TRAINING_WEBHOOK_SECRET&&!!process.env.SUPABASE_SERVICE_ROLE_KEY;const offers=await publicTrainingPaymentOffers(live||!canTest);return <main id="main-content"><section className="hero-glow border-b border-white/10"><div className="container-nasru py-10 sm:py-14"><Link href="/training" className="inline-flex items-center gap-2 text-sm font-semibold text-cyan"><ArrowLeft size={17}/> Training catalog</Link><p className="eyebrow mt-8">Training inquiry</p><h1 className="mt-4 max-w-3xl text-4xl font-extrabold text-white sm:text-5xl">Ask about your next certification.</h1><p className="mt-5 max-w-2xl leading-8 text-slate-300">Share your details and preferred format. Eligible individual E-course and Self-paced registrations continue to secure payment; for other formats, we’ll follow up with available options.</p></div></section><section className="container-nasru py-9 sm:py-14"><div className="mx-auto max-w-3xl"><Suspense fallback={<div className="rounded-3xl border border-slate-200 bg-white p-8 text-slate-600">Loading inquiry form…</div>}><TrainingInquiryForm formats={formats} offers={offers||[]} offersAvailable={offers!==null} previewOnly={!live&&!canTest}/></Suspense></div></section></main>}
