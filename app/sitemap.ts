import type { MetadataRoute } from "next";
import { SITE_URL } from "./lib/seo";

const staticRoutes = [
  "",
  "/menu",
  "/about",
  "/contact",
  "/order",
  "/track",
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const staticEntries = staticRoutes.map((route) => ({
    url: `${SITE_URL}${route}`,
    lastModified: now,
    changeFrequency: route === "" || route === "/menu" ? "daily" : "weekly",
    priority: route === "" ? 1 : route === "/menu" ? 0.9 : 0.7,
  })) satisfies MetadataRoute.Sitemap;

  return staticEntries;
}
