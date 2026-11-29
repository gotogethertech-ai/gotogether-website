import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/database.types";
import { isMissingRelation } from "@/lib/travel-plans";

/** Browser-side reads/writes for visited places + bucket list (section 4). */

export type BucketItem = Database["public"]["Tables"]["bucket_list"]["Row"];
export type VisitedPlace = Database["public"]["Tables"]["visited_places"]["Row"];
type DestinationRow = Database["public"]["Tables"]["destinations"]["Row"];

export async function listBucket(userId: string): Promise<{ items: BucketItem[]; unavailable: boolean }> {
  const { data, error } = await createClient()
    .from("bucket_list")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) return { items: [], unavailable: isMissingRelation(error) };
  return { items: data ?? [], unavailable: false };
}

export async function listVisited(userId: string): Promise<VisitedPlace[]> {
  const { data } = await createClient()
    .from("visited_places")
    .select("*")
    .eq("user_id", userId)
    .order("visited_on", { ascending: false, nullsFirst: false });
  return data ?? [];
}

function geoFrom(dest: DestinationRow | null | undefined) {
  return {
    destination_id: dest?.id ?? null,
    state: dest?.state ?? null,
    latitude: dest?.latitude ?? null,
    longitude: dest?.longitude ?? null,
  };
}

function friendly(e: { code?: string; message: string }): string {
  if (e.code === "23505") return "That place is already on your list.";
  if (isMissingRelation(e)) return "This feature is launching soon.";
  return e.message.replace(/^ERROR:\s*/i, "");
}

export async function addBucket(
  userId: string,
  placeName: string,
  dest: DestinationRow | null,
  state?: string | null
): Promise<{ item?: BucketItem; error?: string }> {
  const geo = geoFrom(dest);
  const { data, error } = await createClient()
    .from("bucket_list")
    .insert({ user_id: userId, place_name: dest?.name ?? placeName.trim(), ...geo, state: geo.state ?? state ?? null })
    .select("*")
    .single();
  if (error) return { error: friendly(error) };
  return { item: data };
}

export async function removeBucket(id: string): Promise<string | null> {
  const { error } = await createClient().from("bucket_list").delete().eq("id", id);
  return error ? friendly(error) : null;
}

export async function addVisited(
  userId: string,
  input: { placeName: string; dest: DestinationRow | null; state: string | null; kinds: string[]; visitedOn: string | null }
): Promise<{ item?: VisitedPlace; error?: string }> {
  const geo = geoFrom(input.dest);
  const { data, error } = await createClient()
    .from("visited_places")
    .insert({
      user_id: userId,
      place_name: input.dest?.name ?? input.placeName.trim(),
      ...geo,
      state: geo.state ?? input.state,
      kinds: input.kinds.length ? input.kinds : input.dest?.kinds ?? [],
      visited_on: input.visitedOn || null,
    })
    .select("*")
    .single();
  if (error) return { error: friendly(error) };
  return { item: data };
}

export async function removeVisited(id: string): Promise<string | null> {
  const { error } = await createClient().from("visited_places").delete().eq("id", id);
  return error ? friendly(error) : null;
}

/** Public read of someone's bucket list (profiles). */
export async function getPublicBucket(userId: string): Promise<BucketItem[]> {
  return (await listBucket(userId)).items;
}
