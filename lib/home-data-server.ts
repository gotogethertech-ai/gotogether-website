import { unstable_cache } from "next/cache";
import { createPublicServerClient } from "@/lib/supabase/public-server";
import { fetchLiveTrips } from "@/lib/real-explore-shared";
import type { ExploreTrip } from "@/lib/mock-data";
import { bestCoverImage } from "@/lib/stock-photos";
import { slugify, dedupeSlugs } from "@/lib/real-companies";
import { getTripCoverPhotos } from "@/lib/trip-media-server";
import { readMonthWindow } from "@/lib/areas";

/**
 * Server-only data for the redesigned homepage. Every number shown on the
 * homepage comes from here and is REAL (live counts from Supabase) — no
 * invented stats. Each reader swallows errors and returns an empty value,
 * so a Supabase hiccup degrades a section to hidden rather than breaking
 * the page. Cached for 60–300s so `/` stays fast and mostly static.
 */

export type HomeStats = {
  liveTrips: number;
  travellers: number;
  destinations: number;
  companies: number;
};

export const getHomeStats = unstable_cache(
  async (): Promise<HomeStats> => {
    const empty = { liveTrips: 0, travellers: 0, destinations: 0, companies: 0 };
    try {
      const supabase = createPublicServerClient();
      const [trips, users, dests, companies] = await Promise.all([
        supabase.from("trips").select("id", { count: "exact", head: true }).in("status", ["live", "in_progress"]),
        supabase.from("public_user_profiles").select("id", { count: "exact", head: true }),
        supabase.from("destinations").select("id", { count: "exact", head: true }).eq("is_active", true),
        supabase.from("companies").select("id", { count: "exact", head: true }).eq("status", "verified"),
      ]);
      return {
        liveTrips: trips.count ?? 0,
        travellers: users.count ?? 0,
        destinations: dests.count ?? 0,
        companies: companies.count ?? 0,
      };
    } catch {
      return empty;
    }
  },
  ["home-stats"],
  { revalidate: 300 }
);

export type ShowcaseTrip = ExploreTrip & {
  /** Days until the trip can start (negative = already open/started). */
  daysToStart: number | null;
  spotsLeft: number | null;
};

function toShowcase(t: ExploreTrip): ShowcaseTrip {
  const start = t.startDate ? new Date(t.startDate).getTime() : NaN;
  // Month-based community trips have no start date yet (the group votes
  // on it), so no "starts in N days" countdown for them.
  const monthOnly = t.type === "community" && !!readMonthWindow(t.startDate ?? null, t.deadlineDate ?? null);
  const daysToStart = monthOnly || Number.isNaN(start) ? null : Math.ceil((start - Date.now()) / 86_400_000);
  const spotsLeft = t.maxGroupSize ? Math.max(0, t.maxGroupSize - (t.joinedCount ?? 0)) : null;
  return { ...t, daysToStart, spotsLeft };
}

export type HomeTrips = {
  /** Newest live trips (community + partner), for the main showcase. */
  featured: ShowcaseTrip[];
  /** Trips starting within the next ~35 days, soonest first. */
  leavingSoon: ShowcaseTrip[];
  /** Short trips (≤ 3 days) — weekend getaways from Delhi NCR. */
  weekend: ShowcaseTrip[];
  partners: ShowcaseTrip[];
  /** Live trip count per destination name (for the destination mosaic). */
  countsByDestination: Record<string, number>;
};

export const getHomeTrips = unstable_cache(
  async (): Promise<HomeTrips> => {
    const empty: HomeTrips = { featured: [], leavingSoon: [], weekend: [], partners: [], countsByDestination: {} };
    try {
      const supabase = createPublicServerClient();
      const live = await fetchLiveTrips(supabase, 60);
      // Prefer an organiser-uploaded gallery photo over destination/stock art.
      const covers = await getTripCoverPhotos(live.filter((t) => !t.coverImageUrl).map((t) => t.id));
      const trips = live.map((t) => toShowcase(covers.has(t.id) ? { ...t, imgSrc: covers.get(t.id)! } : t));
      const open = trips.filter((t) => t.spotsLeft === null || t.spotsLeft > 0);

      const countsByDestination: Record<string, number> = {};
      for (const t of trips) countsByDestination[t.destination] = (countsByDestination[t.destination] ?? 0) + 1;

      const leavingSoon = open
        .filter((t) => t.daysToStart !== null && t.daysToStart >= 0 && t.daysToStart <= 35)
        .sort((a, b) => (a.daysToStart ?? 0) - (b.daysToStart ?? 0))
        .slice(0, 10);

      const weekend = open
        .filter((t) => {
          const max = t.durationMax ?? t.durationMin;
          if (max) return max <= 3;
          if (t.type === "partner" && t.startDate && t.deadlineDate) {
            const days = (new Date(t.deadlineDate).getTime() - new Date(t.startDate).getTime()) / 86_400_000 + 1;
            return days <= 3;
          }
          return false;
        })
        .slice(0, 10);

      return {
        featured: open.slice(0, 9),
        leavingSoon,
        weekend,
        partners: open.filter((t) => t.type === "partner").slice(0, 9),
        countsByDestination,
      };
    } catch {
      return empty;
    }
  },
  ["home-trips-v2"],
  { revalidate: 60 }
);

export type HomeClick = {
  id: string;
  title: string;
  destination: string | null;
  imageUrl: string;
  authorName: string;
  authorAvatarUrl: string | null;
};

export const getRecentClicks = unstable_cache(
  async (limit = 10): Promise<HomeClick[]> => {
    try {
      const supabase = createPublicServerClient();
      const { data: clicks } = await supabase
        .from("clicks")
        .select("id, title, destination, cover_image_url, user_id")
        .eq("status", "published")
        .order("created_at", { ascending: false })
        .limit(limit * 2);
      if (!clicks?.length) return [];

      const ids = clicks.map((c) => c.id);
      const userIds = Array.from(new Set(clicks.map((c) => c.user_id)));
      const [{ data: photos }, { data: authors }] = await Promise.all([
        supabase.from("click_photos").select("click_id, image_url, display_order").in("click_id", ids).order("display_order"),
        supabase.from("public_user_profiles").select("id, name, avatar_url").in("id", userIds),
      ]);
      const firstPhoto = new Map<string, string>();
      for (const p of photos ?? []) if (!firstPhoto.has(p.click_id)) firstPhoto.set(p.click_id, p.image_url);
      const authorById = new Map((authors ?? []).map((a) => [a.id, a]));

      return clicks
        .map((c): HomeClick | null => {
          const imageUrl = c.cover_image_url ?? firstPhoto.get(c.id);
          if (!imageUrl) return null; // the showcase is photo-led; skip text-only Clicks
          const a = authorById.get(c.user_id);
          return {
            id: c.id,
            title: c.title,
            destination: c.destination,
            imageUrl,
            authorName: a?.name ?? "Traveller",
            authorAvatarUrl: a?.avatar_url ?? null,
          };
        })
        .filter((c): c is HomeClick => c !== null)
        .slice(0, limit);
    } catch {
      return [];
    }
  },
  ["home-recent-clicks"],
  { revalidate: 120 }
);

export type HomeCompany = { id: string; name: string; slug: string };

export const getPartnerCompanies = unstable_cache(
  async (): Promise<HomeCompany[]> => {
    try {
      const supabase = createPublicServerClient();
      const { data } = await supabase.from("companies").select("id, name").eq("status", "verified").order("name");
      return dedupeSlugs((data ?? []).map((c) => ({ ...c, slug: slugify(c.name) })));
    } catch {
      return [];
    }
  },
  ["home-partner-companies"],
  { revalidate: 300 }
);

/** Destination cover for the mosaic: admin cover → stock photo → placeholder. */
export function destinationCover(d: { name: string; cover_image_url: string | null }): string {
  return bestCoverImage({ destinationCover: d.cover_image_url, destinationName: d.name });
}
