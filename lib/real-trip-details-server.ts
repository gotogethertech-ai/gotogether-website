import { cache } from "react";
import { unstable_cache } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createPublicServerClient } from "@/lib/supabase/public-server";
import type { TripDetail } from "@/lib/trip-details";
import { fetchTripDetail } from "@/lib/real-trip-details-shared";

/**
 * Server Component entry point for trip reads (app/trips/[id]/page.tsx).
 * Kept separate from lib/real-trip-details.ts so next/headers never
 * reaches a Client Component bundle.
 *
 * Speed:
 *  - Public trips (anything a signed-out visitor can see) are read with
 *    the cookie-free client and cached for 60s, so most trip page views —
 *    including ad clicks — don't hit the database at all.
 *  - React cache() dedupes the call shared by generateMetadata and the
 *    page, so one request reads the trip once, not twice.
 *  - Trips that aren't public (e.g. a host viewing their own draft) fall
 *    back to the signed-in reader, same as before.
 */
const getPublicTripCached = unstable_cache(
  async (id: string): Promise<TripDetail | null> => {
    try {
      return await fetchTripDetail(createPublicServerClient(), id);
    } catch {
      return null;
    }
  },
  ["trip-detail-public"],
  { revalidate: 60 }
);

export const getRealTripDetailServer = cache(async (id: string): Promise<TripDetail | null> => {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const publicTrip = await getPublicTripCached(id);
  if (publicTrip) return publicTrip;
  return fetchTripDetail(await createServerSupabaseClient(), id);
});
