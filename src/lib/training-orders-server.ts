import "server-only";
import { createClient } from "@supabase/supabase-js";
export function ordersService() {
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)return null;
 return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
}
export function paymentConfiguration() {
 const linkId=process.env.STRIPE_TRAINING_PAYMENT_LINK_ID?.trim();
 const secret=process.env.STRIPE_TRAINING_WEBHOOK_SECRET?.trim();
 const amount=Number(process.env.STRIPE_TRAINING_UNIT_AMOUNT||"84900");
 if(!linkId||!/^plink_[a-zA-Z0-9]+$/.test(linkId)||!secret?.startsWith("whsec_")||!Number.isSafeInteger(amount)||amount<=0||amount>99999999)return null;
 return {linkId,secret,amount,livemode:process.env.VERCEL_ENV==="production"};
}
