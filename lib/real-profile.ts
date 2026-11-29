import { createClient } from "@/lib/supabase/client";
import type { ProfileData } from "@/lib/profiles-data";
import { buildProfile, shapeReviews } from "@/lib/profile-builder";

/**
 * Browser-side profile reader. All shaping lives in lib/profile-builder.ts
 * (shared with the server reader) and uses real data only: computed trip
 * stats, trust facts (no default score), and the travel journey.
 */

export { shapeReviews };

export async function getRealProfileById(userId: string): Promise<ProfileData | null> {
  return buildProfile(createClient(), userId);
}

/** UUIDs (Supabase user ids) always look like this — used to decide
 * whether a /profile/[slug] route should be resolved against real
 * Supabase data or against the legacy mock profiles (still used by
 * trip/organizer/member/review UI that has no real backend yet). */
export function looksLikeUserId(slug: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slug);
}
