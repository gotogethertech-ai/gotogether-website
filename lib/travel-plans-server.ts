import { unstable_cache } from "next/cache";
import { createPublicServerClient } from "@/lib/supabase/public-server";
import type { BrowsePlanRow } from "@/lib/travel-plans";

/**
 * Upcoming open travel plans for the homepage teaser (anonymous view).
 * Returns [] if the travel-partners migration isn't applied yet, so the
 * section simply shows its "be the first" state.
 */
export const getOpenTravelPlansPreview = unstable_cache(
  async (limit = 6): Promise<BrowsePlanRow[]> => {
    try {
      const supabase = createPublicServerClient();
      const { data, error } = await supabase.rpc("browse_travel_plans", { p_limit: limit });
      if (error || !data) return [];
      return data;
    } catch {
      return [];
    }
  },
  ["home-travel-plans"],
  { revalidate: 120 }
);
