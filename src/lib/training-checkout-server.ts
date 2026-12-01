import "server-only";
import type { PaidTrainingFormat } from "@/lib/training-checkout";
export function configuredPaymentLink(format: PaidTrainingFormat): URL | null {
  const raw = format === "E-course" ? process.env.STRIPE_ISO27001_LI_ECOURSE_PAYMENT_LINK : process.env.STRIPE_ISO27001_LI_SELF_PACED_PAYMENT_LINK;
  if (!raw) return null;
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== "https:" || url.hostname !== "buy.stripe.com" || url.port || url.username || url.password || !/^\/(?:test_)?[a-zA-Z0-9]+\/?$/.test(url.pathname)) return null;
    const test = url.pathname.startsWith("/test_");
    if (process.env.VERCEL_ENV === "production" ? test : !test) return null;
    url.hash = "";
    url.search = "";
    return url;
  } catch { return null; }
}
export function trainingCheckoutUrl(link: URL, inquiryId: string): string {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(inquiryId)) throw new Error("Invalid inquiry reference");
  const url = new URL(link);
  url.searchParams.set("client_reference_id", inquiryId);
  return url.toString();
}
