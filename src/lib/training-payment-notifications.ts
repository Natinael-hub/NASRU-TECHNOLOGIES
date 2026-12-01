import "server-only";
import type { ordersService } from "@/lib/training-orders-server";
type DB=NonNullable<ReturnType<typeof ordersService>>;
type Payload={from:string;to:string[];reply_to:string;subject:string;text:string};
type Job={kind:"customer"|"admin";first_attempt_at:string|null;payload:Payload|null};
const currency=(amount:number,code:string)=>new Intl.NumberFormat("en-US",{style:"currency",currency:code.toUpperCase()}).format(amount/100);
const MAX_RETRY_AGE=23*60*60*1000;
export async function processPaidTrainingNotifications(db:DB,orderId:string):Promise<boolean> {
 const {data:order,error:readError}=await db.from("training_orders").select("id,full_name,email,course,format,amount_paid,amount_discount,expected_amount,currency,payment_status,review_required,livemode").eq("id",orderId).maybeSingle();
 if(readError)throw new Error("Order read failed");
 if(!order||!order.livemode)return true;
 const {data:jobs,error:listError}=await db.from("training_payment_notifications").select("kind,first_attempt_at,payload").eq("order_id",orderId).eq("status","pending");
 if(listError)throw new Error("Notification read failed");
 if(!jobs?.length)return true;
 const update=async(kind:string,fields:Record<string,unknown>)=>{
  const {error}=await db.from("training_payment_notifications").update(fields).eq("order_id",orderId).eq("kind",kind).eq("status","pending");
  if(error)throw new Error("Notification status update failed");
 };
 if(order.payment_status!=="paid"||order.review_required||order.amount_paid===null){
  for(const job of jobs)await update(job.kind,{status:"cancelled",last_error:"Order no longer eligible for automatic confirmation"});
  return true;
 }
 const from=process.env.INQUIRY_NOTIFICATION_FROM||"NASRU Website <notifications@nasrutechnologies.com>";
 const contact="contact@nasrutechnologies.com";
 const adminRecipients=(process.env.INQUIRY_NOTIFICATION_TO||"nbekele@nasrutechnologies.com").split(",").map(x=>x.trim()).filter(Boolean);
 const amount=currency(order.amount_paid,order.currency);
 const details=["Course: "+order.course,"Format: "+order.format,...(order.amount_discount>0?["Standard price: "+currency(order.expected_amount,order.currency),"Discount applied: "+currency(order.amount_discount,order.currency)]:[]),"Amount paid: "+amount,"Order reference: "+order.id].join("\n");
 const results=await Promise.all((jobs as Job[]).map(async job=>{
  const kind=job.kind;
  if(job.first_attempt_at&&Date.now()-Date.parse(job.first_attempt_at)>=MAX_RETRY_AGE){await update(kind,{status:"needs_attention",last_error:"Automatic retry window expired; check Resend before sending manually."});return true;}
  const key=process.env.RESEND_API_KEY;
  if(!key){await update(kind,{status:"needs_attention",last_error:"Email provider not configured"});return true;}
  let payload=job.payload;
  if(!payload){
   const prepared:Payload=kind==="customer"?{from,to:[order.email],reply_to:contact,subject:"NASRU training payment confirmed",text:"Hello "+order.full_name+",\n\nThank you for registering with Nasru Technologies. Your payment has been confirmed.\n\n"+details+"\n\nOur team will process your PECB enrollment and provide course access instructions separately. This email confirms payment only; it is not a course access credential.\n\nQuestions? Contact "+contact+".\n\nNasru Technologies"}:{from,to:adminRecipients,reply_to:order.email,subject:"NASRU — verified training payment",text:"A training payment has been verified by Stripe.\n\nCustomer: "+order.full_name+"\nEmail: "+order.email+"\n"+details+"\n\nReview the order and enrollment status: https://nasrutechnologies.com/admin/training-orders"};
   if(!prepared.to.length){await update(kind,{status:"needs_attention",last_error:"No admin notification recipient configured"});return true;}
   const {error:saveError}=await db.from("training_payment_notifications").update({payload:prepared,first_attempt_at:new Date().toISOString()}).eq("order_id",orderId).eq("kind",kind).eq("status","pending").is("payload",null);
   if(saveError)throw new Error("Notification payload save failed");
   const {data:stored,error:storedError}=await db.from("training_payment_notifications").select("payload,status,first_attempt_at").eq("order_id",orderId).eq("kind",kind).single();
   if(storedError||!stored)throw new Error("Notification payload read failed");
   if(stored.status!=="pending")return true;
   if(!stored.payload)throw new Error("Notification payload missing");
   payload=stored.payload as Payload;
  }
  let response:Response;
  try{response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json","Idempotency-Key":"nasru-training-paid/"+orderId+"/"+kind},body:JSON.stringify(payload),signal:AbortSignal.timeout(8000)});}
  catch{await update(kind,{last_error:"Temporary email provider connection error"});return false;}
  if(!response.ok){const retryable=response.status===429||response.status===409||response.status>=500;await update(kind,{...(retryable?{}:{status:"needs_attention"}),last_error:"Email provider HTTP "+response.status});return !retryable;}
  const data=await response.json().catch(()=>null) as {id?:string}|null;
  if(!data?.id){await update(kind,{last_error:"Email provider response missing message ID"});return false;}
  await update(kind,{status:"accepted",accepted_at:new Date().toISOString(),provider_message_id:data.id,last_error:null});
  return true;
 }));
 return results.every(Boolean);
}
