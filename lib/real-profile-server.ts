import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { ProfileData } from "@/lib/profiles-data";
import { buildProfile } from "@/lib/profile-builder";

/** Server-component profile reader (cookie session). Shaping lives in
 * lib/profile-builder.ts, shared with the browser reader. */
export async function getRealProfileByIdServer(userId: string): Promise<ProfileData | null> {
  const supabase = await createServerSupabaseClient();
  return buildProfile(supabase, userId);
}

/** Supabase user ids are UUIDs — anything else can't be a profile. */
export function looksLikeUserId(slug: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slug);
}
