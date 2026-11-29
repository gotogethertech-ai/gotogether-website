import { unstable_cache } from "next/cache";
import { createPublicServerClient } from "@/lib/supabase/public-server";
import { bestCoverImage } from "@/lib/stock-photos";

/**
 * Real "Past Trips" homepage showcase — completed trips (status =
 * 'completed', set only via the organizer's explicit "Mark as Completed"
 * action in Host Management, never automatically by date — see migration
 * 035/036's mark_trip_completed()). Server Component only (app/page.tsx).
 *
 * Deliberately does NOT reuse fetchLiveTrips (lib/real-explore-shared.ts) —
 * that helper hardcodes `.in("status", ["live", "in_progress"])` and this
 * needs `status = 'completed'` instead, plus a much thinner shape (no
 * pricing/budget/trust — Past Trips is a proof-of-activity showcase, not
 * a joinable listing).
 *
 * Switched from createServerSupabaseClient() (cookie-based — forces the
 * whole route dynamic, same issue found and fixed for the WhatsApp button
 * and the "Trips For You"/"Verified Partner Trips" sections) to the
 * cookie-free public client + unstable_cache: this is the same public
 * "completed trips" listing for every visitor, no auth.uid() scoping.
 */
export type PastTrip = {
  id: string;
  title: string;
  destination: string;
  dates: string;
  memberCount: number;
  imgSrc: string;
  imgAlt: string;
};

async function fetchRecentCompletedTrips(limit: number): Promise<PastTrip[]> {
  const supabase = createPublicServerClient();

  const { data: trips, error } = await supabase
    .from("trips")
    .select(
      "id, title, availability_start, availability_end, fixed_start_date, fixed_end_date, kind, destinations(name, cover_image_url)"
    )
    .eq("status", "completed")
    .order("updated_at", { ascending: false })
    .limit(limit);

  if (error || !trips || trips.length === 0) return [];

  const tripIds = trips.map((t) => t.id);
  const { data: members } = await supabase
    .from("trip_members")
    .select("trip_id")
    .in("trip_id", tripIds)
    .eq("status", "accepted");
  const memberCounts = new Map<string, number>();
  for (const m of members ?? []) {
    memberCounts.set(m.trip_id, (memberCounts.get(m.trip_id) ?? 0) + 1);
  }

  return trips.map((t) => {
    const dest = Array.isArray(t.destinations) ? t.destinations[0] : t.destinations;
    const start = t.kind === "verified_partner" ? t.fixed_start_date : t.availability_start;
    const end = t.kind === "verified_partner" ? t.fixed_end_date : t.availability_end;
    return {
      id: t.id,
      title: t.title,
      destination: dest?.name ?? "—",
      dates: formatCompletedRange(start, end),
      memberCount: memberCounts.get(t.id) ?? 0,
      imgSrc: bestCoverImage({ destinationCover: dest?.cover_image_url, destinationName: dest?.name }),
      imgAlt: dest?.name ?? t.title,
    };
  });
}

export const getRecentCompletedTrips = unstable_cache(
  (limit = 6) => fetchRecentCompletedTrips(limit),
  ["recent-completed-trips"],
  { revalidate: 60 }
);

function formatCompletedRange(start: string | null, end: string | null): string {
  if (!start) return "";
  const opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" };
  const startLabel = new Date(start).toLocaleDateString("en-US", opts);
  if (!end || end === start) return startLabel;
  return `${startLabel} – ${new Date(end).toLocaleDateString("en-US", opts)}`;
}
