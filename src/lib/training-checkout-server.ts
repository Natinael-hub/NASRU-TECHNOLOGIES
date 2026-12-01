import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { PaymentOffer } from "@/lib/training-checkout";
export function stripePaymentUrl(raw:string,live:boolean):URL|null{
 try{
  const url=new URL(raw.trim());
  if(url.protocol!=="https:"||url.hostname!=="buy.stripe.com"||url.port||url.username||url.password||url.search||url.hash||!/^\/(?:test_)?[a-zA-Z0-9]+\/?$/.test(url.pathname))return null;
  if(url.pathname.startsWith("/test_")===live)return null;
  return url;
 }catch{return null;}
}
export function trainingCheckoutUrl(link:URL,orderId:string):string{
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(orderId))throw new Error("Invalid order reference");
 const url=new URL(link);url.searchParams.set("client_reference_id",orderId);return url.toString();
}
export async function publicTrainingPaymentOffers(live=true):Promise<PaymentOffer[]|null>{
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
 if(!url||!key)return null;
 const s=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data,error}=await s.from("training_course_payment_options").select("id,course_title,course_key,format,amount_cents,currency,promotions_allowed,max_discount_percent").eq("enabled",true).eq("livemode",live).order("course_title");
 if(error){console.error("Course payment metadata unavailable",error.code);return null;}
 return (data||[]) as PaymentOffer[];
}
