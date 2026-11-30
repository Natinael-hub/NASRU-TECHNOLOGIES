import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getSearchPerformance, SearchConsoleError } from "@/lib/google-search-console";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET(req:Request) {
  const token=req.headers.get("authorization")?.match(/^Bearer ([^\s]+)$/i)?.[1];
  if(!token) return reply({status:"unauthorized"},401);
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if(!url||!key) return reply({status:"unavailable"},503);
  try {
    const s=createClient(url,key,{global:{headers:{Authorization:"Bearer "+token}},auth:{persistSession:false,autoRefreshToken:false}});
    const {data:{user},error:authError}=await s.auth.getUser(token);
    if(authError||!user)return reply({status:"unauthorized"},401);
    const {data:admin,error:adminError}=await s.from("admins").select("user_id").eq("user_id",user.id).maybeSingle();
    if(adminError||!admin)return reply({status:"forbidden"},403);
    const days=Number(new URL(req.url).searchParams.get("days")||28);
    if(![7,28,90].includes(days))return reply({status:"invalid_range"},400);
    const data=await getSearchPerformance(days);
    return reply({status:"connected",...data});
  } catch(e) {
    if(e instanceof SearchConsoleError) return reply({status:e.kind},e.kind==="unconfigured"?200:e.kind==="quota"?429:502);
    return reply({status:"unavailable"},502);
  }
}
