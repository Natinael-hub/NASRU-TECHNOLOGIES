import {resourceCategories} from "@/lib/resources";
import {resourceSitemapEntries} from "@/lib/resources-server";
import type { MetadataRoute } from "next";
const base = "https://nasrutechnologies.com";
const pages = ["","about","solutions","secure","smart","software","global","training","partners","careers","contact","privacy","cookies"];
export const dynamic="force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const resources=await resourceSitemapEntries();
  const staticPages:MetadataRoute.Sitemap=[...pages,"resources",...resourceCategories.map(c=>"resources/"+c.key)].map((page) => ({
    url: page ? `${base}/${page}` : base,
    changeFrequency: page === "training" || page === "careers" ? "weekly" : "monthly",
    priority: !page ? 1 : page === "solutions" || page === "training" ? 0.8 : 0.6
  }));
  return [...staticPages,...resources.map(r=>({url:base+"/resources/"+r.category+"/"+r.slug,lastModified:r.updated_at,changeFrequency:"monthly" as const,priority:0.6}))];
}
