import "server-only";
import { createClient } from "@supabase/supabase-js";
export function ordersService() {
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)return null;
 return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
}
export function paymentConfiguration() {
 const secret=process.env.STRIPE_TRAINING_WEBHOOK_SECRET?.trim();
 if(!secret?.startsWith("whsec_"))return null;
 return {secret,livemode:process.env.VERCEL_ENV==="production"};
}
