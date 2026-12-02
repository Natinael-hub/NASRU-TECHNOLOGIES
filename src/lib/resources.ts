export const resourceCategories=[
 {key:"news",label:"News & Updates",description:"Company announcements, partnerships and important developments."},
 {key:"articles",label:"Articles",description:"Practical perspectives on cybersecurity, technology and professional development."},
 {key:"webinars",label:"Webinars",description:"Educational sessions, presentations and recordings."},
 {key:"guides",label:"Guides & Whitepapers",description:"Useful guides, research and in-depth learning resources."}
] as const;
export type ResourceCategory=typeof resourceCategories[number]["key"];
export type ResourcePost={id:string;slug:string;title:string;category:ResourceCategory;excerpt:string;body:string;author:string;cover_url:string|null;external_url:string|null;status:"draft"|"published";featured:boolean;published_at:string|null;created_at:string;updated_at:string};
export type ResourceSummary=Omit<ResourcePost,"body"|"status"|"created_at"|"updated_at">;
export const resourceSummaryFields="id,slug,title,category,excerpt,author,cover_url,external_url,featured,published_at";
export function resourceCategory(key:string){return resourceCategories.find(c=>c.key===key);}
export function resourceHref(post:Pick<ResourcePost,"category"|"slug">){return "/resources/"+post.category+"/"+post.slug;}
export function resourceDate(value:string|null){return value?new Intl.DateTimeFormat("en-US",{month:"long",day:"numeric",year:"numeric",timeZone:"UTC"}).format(new Date(value)):"";}
export function resourceSlug(value:string){return value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,150).replace(/-+$/g,"");}
export function safeResourceUrl(value:string|null|undefined):string|null{if(!value)return null;try{const u=new URL(value);return u.protocol==="https:"&&!u.username&&!u.password?u.href:null;}catch{return null;}}
