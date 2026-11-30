import { createSign } from "node:crypto";

const scope = "https://www.googleapis.com/auth/webmasters.readonly";
const tokenUrl = "https://oauth2.googleapis.com/token";
type Credentials = { client_email: string; private_key: string };
type SearchRow = { keys?: string[]; clicks: number; impressions: number; ctr: number; position: number };
type QueryResult = { rows?: SearchRow[] };
export class SearchConsoleError extends Error {
  constructor(public kind: "unconfigured" | "permission" | "upstream" | "quota") { super(kind); }
}
function credentials(): Credentials {
  const raw = process.env.GOOGLE_SEARCH_CONSOLE_SERVICE_ACCOUNT;
  if (!raw) throw new SearchConsoleError("unconfigured");
  try {
    const data = JSON.parse(raw) as Credentials;
    if (!data.client_email || !data.private_key) throw new Error();
    return data;
  } catch { throw new SearchConsoleError("unconfigured"); }
}
let cached: { value: string; expires: number } | null = null;
async function accessToken() {
  if (cached && cached.expires > Date.now() + 60000) return cached.value;
  const c = credentials();
  const now = Math.floor(Date.now()/1000);
  const part = (x: unknown) => Buffer.from(JSON.stringify(x)).toString("base64url");
  const unsigned = part({alg:"RS256",typ:"JWT"})+"."+part({iss:c.client_email,scope,aud:tokenUrl,iat:now,exp:now+3600});
  let assertion: string;
  try { assertion=unsigned+"."+createSign("RSA-SHA256").update(unsigned).sign(c.private_key,"base64url"); }
  catch { throw new SearchConsoleError("unconfigured"); }
  const res = await fetch(tokenUrl,{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion}),cache:"no-store",signal:AbortSignal.timeout(10000)});
  if(!res.ok) throw new SearchConsoleError(res.status===429?"quota":"permission");
  const json=await res.json() as {access_token?:string;expires_in?:number};
  if(!json.access_token) throw new SearchConsoleError("upstream");
  cached={value:json.access_token,expires:Date.now()+(json.expires_in||3600)*1000};
  return cached.value;
}
function dateInPacific(date: Date) { return new Intl.DateTimeFormat("en-CA",{timeZone:"America/Los_Angeles",year:"numeric",month:"2-digit",day:"2-digit"}).format(date); }
export async function getSearchPerformance(days: number) {
  const property=process.env.GOOGLE_SEARCH_CONSOLE_PROPERTY || "https://nasrutechnologies.com/";
  if(property!=="https://nasrutechnologies.com/" && property!=="sc-domain:nasrutechnologies.com") throw new SearchConsoleError("unconfigured");
  const token=await accessToken();
  const endDate=dateInPacific(new Date(Date.now()-3*86400000));
  const startDate=dateInPacific(new Date(Date.now()-(days+2)*86400000));
  const endpoint="https://www.googleapis.com/webmasters/v3/sites/"+encodeURIComponent(property)+"/searchAnalytics/query";
  // Domain properties can contain subdomains; limit these reports to the public NASRU host.
  const domainFilter=property.startsWith("sc-domain:") ? {dimensionFilterGroups:[{filters:[{dimension:"page",operator:"includingRegex",expression:"^https://(www\\.)?nasrutechnologies\\.com/"}]}]} : {};
  async function query(dimensions: string[], rowLimit: number) {
    const res=await fetch(endpoint,{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({startDate,endDate,type:"web",dataState:"final",dimensions,rowLimit,...domainFilter}),cache:"no-store",signal:AbortSignal.timeout(15000)});
    if(!res.ok) throw new SearchConsoleError(res.status===401||res.status===403||res.status===404?"permission":res.status===429?"quota":"upstream");
    const data=await res.json() as QueryResult;
    return data.rows||[];
  }
  const [total,trend,queries,pages,countries,devices]=await Promise.all([query([],1),query(["date"],days),query(["query"],15),query(["page"],15),query(["country"],15),query(["device"],5)]);
  return {property,startDate,endDate,total:total[0]||{clicks:0,impressions:0,ctr:0,position:0},trend,queries,pages,countries,devices};
}
