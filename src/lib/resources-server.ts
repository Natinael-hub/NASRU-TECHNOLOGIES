import "server-only";
import {createClient} from "@supabase/supabase-js";
import {resourceSummaryFields,type ResourceSummary,type ResourcePost,type ResourceCategory} from "@/lib/resources";
import {cache} from "react";
function client(){const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;return url&&key?createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input,init)=>fetch(input,{...init,cache:"no-store"})}}):null;}
export async function listPublishedResources(category?:ResourceCategory,limit=30):Promise<ResourceSummary[]|null>{
 const s=client();if(!s)return null;
 let query=s.from("resource_posts").select(resourceSummaryFields).eq("status","published").lte("published_at",new Date().toISOString());
 if(category)query=query.eq("category",category);
 const {data,error}=await query.order("featured",{ascending:false}).order("published_at",{ascending:false}).limit(limit);
 if(error){console.error("Resource listing unavailable",error.code);return null;}
 return (data||[]) as ResourceSummary[];
}
export const getPublishedResource=cache(async(category:string,slug:string):Promise<ResourcePost|null>=>{
 const s=client();if(!s)throw new Error("Resource service unavailable");
 const {data,error}=await s.from("resource_posts").select("*").eq("category",category).eq("slug",slug).eq("status","published").lte("published_at",new Date().toISOString()).maybeSingle();
 if(error)throw new Error("Resource service unavailable");
 return data as ResourcePost|null;
});
export async function resourceSitemapEntries():Promise<{category:string;slug:string;updated_at:string}[]>{
 const s=client();if(!s)return [];const {data,error}=await s.from("resource_posts").select("category,slug,updated_at").eq("status","published").lte("published_at",new Date().toISOString()).order("updated_at",{ascending:false}).limit(1000);return error?[]:data||[];
}
