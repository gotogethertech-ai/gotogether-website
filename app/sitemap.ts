import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";
import { getActiveDestinations } from "@/lib/destinations-server";
import { getAllVerifiedCompanySlugsServer } from "@/lib/real-companies-server";
import { createPublicServerClient } from "@/lib/supabase/public-server";
import { fetchLiveTrips } from "@/lib/real-explore-shared";

// Regenerate hourly so newly opened trips appear and closed ones drop out.
export const revalidate = 3600;

const STATIC_ROUTES = [
  { path: "/", priority: 1, changeFrequency: "daily" as const },
  { path: "/explore", priority: 0.9, changeFrequency: "hourly" as const },
  { path: "/travel-partners", priority: 0.8, changeFrequency: "hourly" as const },
  { path: "/clicks", priority: 0.6, changeFrequency: "daily" as const },
  { path: "/destinations", priority: 0.8, changeFrequency: "daily" as const },
  { path: "/travel-companies", priority: 0.7, changeFrequency: "daily" as const },
  { path: "/how-it-works", priority: 0.5, changeFrequency: "monthly" as const },
  { path: "/trust-safety", priority: 0.5, changeFrequency: "monthly" as const },
  { path: "/about", priority: 0.4, changeFrequency: "monthly" as const },
  { path: "/help", priority: 0.4, changeFrequency: "monthly" as const },
  { path: "/legal/terms", priority: 0.2, changeFrequency: "yearly" as const },
  { path: "/legal/privacy", priority: 0.2, changeFrequency: "yearly" as const },
];

/**
 * Static marketing/legal pages, admin-managed destinations, verified
 * travel companies, and trips that are currently open to join (so shared
 * and searched trip links get indexed while they're bookable). Closed or
 * past trips drop out automatically on the next regeneration.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [destinations, companySlugs, liveTrips] = await Promise.all([
    getActiveDestinations().catch(() => []),
    getAllVerifiedCompanySlugsServer().catch(() => []),
    fetchLiveTrips(createPublicServerClient(), 500).catch(() => []),
  ]);

  const staticEntries: MetadataRoute.Sitemap = STATIC_ROUTES.map((r) => ({
    url: `${SITE_URL}${r.path}`,
    priority: r.priority,
    changeFrequency: r.changeFrequency,
  }));

  const destinationEntries: MetadataRoute.Sitemap = destinations.map((d) => ({
    url: `${SITE_URL}/destinations/${d.slug}`,
    lastModified: d.updated_at,
    priority: 0.6,
    changeFrequency: "weekly",
  }));

  const companyEntries: MetadataRoute.Sitemap = companySlugs.map((slug) => ({
    url: `${SITE_URL}/travel-companies/${slug}`,
    priority: 0.5,
    changeFrequency: "weekly",
  }));

  const tripEntries: MetadataRoute.Sitemap = liveTrips.map((t) => ({
    url: `${SITE_URL}/trips/${t.id}`,
    priority: 0.7,
    changeFrequency: "daily",
  }));

  return [...staticEntries, ...destinationEntries, ...companyEntries, ...tripEntries];
}
