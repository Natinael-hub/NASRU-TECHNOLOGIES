import { NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { ordersService, paymentConfiguration } from "@/lib/training-orders-server";
export const runtime="nodejs";
export const dynamic="force-dynamic";
function verified(body:string,signature:string,secret:string) {
 const parts=signature.split(",").map(s=>s.trim().split("="));
 const t=parts.find(p=>p[0]==="t")?.[1];
 if(!t||!/^\d+$/.test(t)||Math.abs(Date.now()/1000-Number(t))>300)return false;
 const hash=createHmac("sha256",secret).update(t+"."+body).digest();
 return parts.some(([k,v])=>k==="v1"&&typeof v==="string"&&/^[a-f0-9]{64}$/i.test(v)&&timingSafeEqual(hash,Buffer.from(v,"hex")));
}
type Obj=Record<string,unknown>;
const str=(v:unknown)=>typeof v==="string"?v:null;
const integer=(v:unknown)=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0&&v<=2147483647?v:null;
const uuid=(v:unknown)=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)?v:null;
const object=(v:unknown):Obj=>v&&typeof v==="object"&&!Array.isArray(v)?v as Obj:{};
export async function POST(req:Request) {
 const config=paymentConfiguration(),db=ordersService();
 if(!config||!db)return NextResponse.json({error:"Webhook not configured"},{status:503});
 const signature=req.headers.get("stripe-signature");
 if(!signature)return NextResponse.json({error:"Missing signature"},{status:400});
 if(Number(req.headers.get("content-length")||0)>1000000)return NextResponse.json({error:"Request too large"},{status:413});
 const body=await req.text();
 if(body.length>1000000||!verified(body,signature,config.secret))return NextResponse.json({error:"Invalid signature"},{status:400});
 let event:Obj;try{event=object(JSON.parse(body));}catch{return NextResponse.json({error:"Invalid event"},{status:400});}
 const id=str(event.id),type=str(event.type),live=event.livemode;
 if(!id||!id.startsWith("evt_")||typeof live!=="boolean"||live!==config.livemode)return NextResponse.json({error:"Unexpected event mode"},{status:400});
 if(event.account)return NextResponse.json({received:true});
 if(!type||!["checkout.session.completed","checkout.session.async_payment_succeeded","checkout.session.async_payment_failed","charge.refunded"].includes(type))return NextResponse.json({received:true});
 const o=object(object(event.data).object),refund=type==="charge.refunded";
 if(!refund&&(o.mode!=="payment"||str(o.payment_link)!==config.linkId))return NextResponse.json({received:true});
 // Other Stripe products may also emit refunds. Audit only those with a payment intent; unmatched entries require reconciliation.
 const intent=str(o.payment_intent);
 if(refund&&!intent)return NextResponse.json({received:true});
 const details=object(o.customer_details);
 const {error}=await db.rpc("record_training_payment_event",{
  p_event_id:id,p_event_type:type,p_live:live,p_order_id:refund?null:uuid(o.client_reference_id),p_link:refund?null:str(o.payment_link),
  p_session:refund?null:str(o.id),p_intent:intent,p_email:refund?null:(str(details.email)||str(o.customer_email)),
  p_currency:str(o.currency),p_subtotal:refund?null:integer(o.amount_subtotal),p_total:integer(refund?o.amount:o.amount_total),
  p_refunded:refund?integer(o.amount_refunded):null,p_payment_status:refund?null:str(o.payment_status)
 });
 if(error){console.error("Training payment event database error",error.code);return NextResponse.json({error:"Temporary processing failure"},{status:500});}
 return NextResponse.json({received:true});
}
