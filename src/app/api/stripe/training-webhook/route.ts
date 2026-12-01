import { NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { processPaidTrainingNotifications } from "@/lib/training-payment-notifications";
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
 if(!refund){
  const linkId=str(o.payment_link);
  if(o.mode!=="payment"||!linkId?.startsWith("plink_"))return NextResponse.json({received:true});
  const reference=uuid(o.client_reference_id);
  // Accept historical order snapshots even after an administrator changes or disables a link.
  const knownOrder=reference?await db.from("training_orders").select("id").eq("id",reference).eq("livemode",live).maybeSingle():null;
  if(knownOrder?.error)return NextResponse.json({error:"Temporary order lookup failure"},{status:500});
  if(!knownOrder?.data){
   const {data:known,error:knownError}=await db.from("training_course_payment_options").select("id").eq("stripe_payment_link_id",linkId).eq("livemode",live).limit(1);
   if(knownError)return NextResponse.json({error:"Temporary payment link lookup failure"},{status:500});
   if(!known?.length&&linkId!==process.env.STRIPE_TRAINING_PAYMENT_LINK_ID)return NextResponse.json({received:true});
  }
 }
 // Other Stripe products may also emit refunds. Audit only those with a payment intent; unmatched entries require reconciliation.
 const intent=str(o.payment_intent);
 if(refund&&!intent)return NextResponse.json({received:true});
 const details=object(o.customer_details), totals=object(o.total_details);
 const {data:outcome,error}=await db.rpc("record_training_payment_event_v2",{
  p_event_id:id,p_event_type:type,p_live:live,p_order_id:refund?null:uuid(o.client_reference_id),p_link:refund?null:str(o.payment_link),
  p_session:refund?null:str(o.id),p_intent:intent,p_email:refund?null:(str(details.email)||str(o.customer_email)),
  p_currency:str(o.currency),p_subtotal:refund?null:integer(o.amount_subtotal),p_total:integer(refund?o.amount:o.amount_total),
  p_refunded:refund?integer(o.amount_refunded):null,p_payment_status:refund?null:str(o.payment_status),
  p_discount:refund?null:integer(totals.amount_discount),p_tax:refund?null:integer(totals.amount_tax),p_shipping:refund?null:integer(totals.amount_shipping)
 });
 if(error){console.error("Training payment event database error",error.code);return NextResponse.json({error:"Temporary processing failure"},{status:500});}
 // Payment state is committed before sending. Retry emails only for a previously accepted payment event.
 if(live&&!refund&&["paid","already_paid","duplicate"].includes(String(outcome))){
  try{
   const {data:audit,error:auditError}=await db.from("training_payment_events").select("order_id,outcome").eq("event_id",id).maybeSingle();
   if(auditError)throw new Error("Payment audit read failed");
   if(audit?.order_id&&["paid","already_paid"].includes(audit.outcome)&&!await processPaidTrainingNotifications(db,audit.order_id))return NextResponse.json({error:"Temporary email processing failure"},{status:500});
  }catch{console.error("Training payment notification processing failed");return NextResponse.json({error:"Temporary notification processing failure"},{status:500});}
 }
 return NextResponse.json({received:true});
}
