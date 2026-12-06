import { createClient } from "@/lib/supabase/client";
import { isMissingRelation } from "@/lib/travel-plans";

/** Group date poll for community trips (browser side). */

export type PollOption = { id: string; start: string; end: string; votes: number; viewerVoted: boolean; confirmed: boolean };

const clean = (m: string) => m.replace(/^ERROR:\s*/i, "");

export async function getPoll(tripId: string): Promise<{ options: PollOption[]; unavailable: boolean }> {
  const { data, error } = await createClient().rpc("trip_date_poll", { p_trip_id: tripId });
  if (error) return { options: [], unavailable: isMissingRelation(error) };
  return {
    unavailable: false,
    options: (data ?? []).map((r) => ({
      id: r.option_id,
      start: r.start_date,
      end: r.end_date,
      votes: r.votes,
      viewerVoted: r.viewer_voted,
      confirmed: r.confirmed,
    })),
  };
}

export async function addOption(tripId: string, userId: string, start: string, end: string): Promise<string | null> {
  const { error } = await createClient()
    .from("trip_date_options")
    .insert({ trip_id: tripId, created_by: userId, start_date: start, end_date: end });
  if (error?.code === "23505") return "That option already exists.";
  return error ? clean(error.message) : null;
}

export async function removeOption(optionId: string): Promise<string | null> {
  const { error } = await createClient().from("trip_date_options").delete().eq("id", optionId);
  return error ? clean(error.message) : null;
}

export async function setVote(optionId: string, userId: string, on: boolean): Promise<string | null> {
  const supabase = createClient();
  const { error } = on
    ? await supabase.from("trip_date_votes").insert({ option_id: optionId, user_id: userId })
    : await supabase.from("trip_date_votes").delete().eq("option_id", optionId).eq("user_id", userId);
  if (error?.code === "23505") return null;
  return error ? clean(error.message) : null;
}

export async function confirmOption(optionId: string): Promise<string | null> {
  const { error } = await createClient().rpc("confirm_trip_dates", { p_option_id: optionId });
  return error ? clean(error.message) : null;
}
