import type {Metadata} from "next";
import Link from "next/link";
import {notFound} from "next/navigation";
import {ArrowLeft} from "lucide-react";
import {resourceCategory} from "@/lib/resources";
import {listPublishedResources} from "@/lib/resources-server";
import {ResourceListing} from "@/components/resource-listing";
export const dynamic="force-dynamic";
type Props={params:Promise<{category:string}>};
export async function generateMetadata({params}:Props):Promise<Metadata>{const c=resourceCategory((await params).category);return c?{title:c.label,description:c.description,alternates:{canonical:"/resources/"+c.key}}:{title:"Resource not found",robots:{index:false,follow:false}};}
export default async function ResourceCategoryPage({params}:Props){const c=resourceCategory((await params).category);if(!c)notFound();const posts=await listPublishedResources(c.key,120);return <main id="main-content"><section className="hero-glow border-b border-white/10"><div className="container-nasru py-12 sm:py-16"><Link href="/resources" className="inline-flex items-center gap-2 text-sm font-semibold text-cyan"><ArrowLeft size={16}/> All resources</Link><p className="eyebrow mt-7">NASRU Resources</p><h1 className="mt-4 text-4xl font-bold text-white sm:text-6xl">{c.label}</h1><p className="mt-5 max-w-2xl text-lg leading-8 text-slate-300">{c.description}</p></div></section><section className="container-nasru py-10 sm:py-12"><ResourceListing posts={posts||[]} category={c.key} unavailable={posts===null}/></section></main>;}
