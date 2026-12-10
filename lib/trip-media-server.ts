import { unstable_cache } from "next/cache";
import { createPublicServerClient } from "@/lib/supabase/public-server";

export type ServerTripMedia = { url: string; type: "image" | "video"; caption: string | null };

/** Public gallery for a trip page, cached 60s. [] when none (or migration not applied). */
export const getTripMediaServer = unstable_cache(async (tripId: string): Promise<ServerTripMedia[]> => {
  try {
    const supabase = createPublicServerClient();
    const { data, error } = await supabase
      .from("trip_media")
      .select("url, media_type, caption, display_order, created_at")
      .eq("trip_id", tripId)
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: true });
    if (error || !data) return [];
    return data.map((m) => ({ url: m.url, type: m.media_type === "video" ? "video" : "image", caption: m.caption }));
  } catch {
    return [];
  }
}, ["trip-media"], { revalidate: 60 });

/** First uploaded photo per trip, for listing cards. Empty map on any error. */
export async function getTripCoverPhotos(tripIds: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (tripIds.length === 0) return out;
  try {
    const supabase = createPublicServerClient();
    const { data, error } = await supabase
      .from("trip_media")
      .select("trip_id, url, display_order")
      .in("trip_id", tripIds)
      .eq("media_type", "image")
      .order("display_order", { ascending: true });
    if (error || !data) return out;
    for (const m of data) if (!out.has(m.trip_id)) out.set(m.trip_id, m.url);
  } catch {
    // ignore — cards fall back to destination/stock photos
  }
  return out;
}
