import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/database.types";
import { isMissingRelation } from "@/lib/travel-plans";
import type { PlanningSignals } from "@/lib/planning";

/** Browser-side reads/writes for group planning on community trips. */

type Tables = Database["public"]["Tables"];
export type Poll = Tables["trip_polls"]["Row"] & {
  options: (Tables["trip_poll_options"]["Row"] & { votes: number })[];
  myVote: string | null;
  totalVotes: number;
};
export type Participation = { userId: string; name: string; avatarUrl: string | null; status: "in" | "maybe" | "out" | null; note: string | null; isOrganizer: boolean };
export type ItineraryItem = Tables["trip_itinerary_items"]["Row"] & { authorName: string };
export type Milestones = { budget_agreed: boolean; transport_booked: boolean; stay_booked: boolean };

const clean = (m: string) =>
  /row-level security/i.test(m) ? "Only trip members can do that." : m.replace(/^ERROR:\s*/i, "");

export async function getSignals(tripIds: string[]): Promise<{ signals: PlanningSignals[]; unavailable: boolean }> {
  if (tripIds.length === 0) return { signals: [], unavailable: false };
  const { data, error } = await createClient().rpc("trip_planning_signals_for", { p_trip_ids: tripIds });
  if (error) return { signals: [], unavailable: isMissingRelation(error) };
  return { signals: data ?? [], unavailable: false };
}

export async function getMyPlanningSignals(): Promise<{ signals: PlanningSignals[]; unavailable: boolean }> {
  const { data, error } = await createClient().rpc("my_trip_ids_for_planning");
  if (error) return { signals: [], unavailable: isMissingRelation(error) };
  return getSignals((data ?? []).map((r) => r.trip_id));
}

// ── Polls ───────────────────────────────────────────────────────────
export async function getPolls(tripId: string, userId: string): Promise<Poll[]> {
  const supabase = createClient();
  const { data: polls } = await supabase.from("trip_polls").select("*").eq("trip_id", tripId).order("created_at", { ascending: false });
  if (!polls?.length) return [];
  const ids = polls.map((p) => p.id);
  const [{ data: options }, { data: votes }] = await Promise.all([
    supabase.from("trip_poll_options").select("*").in("poll_id", ids).order("created_at"),
    supabase.from("trip_poll_votes").select("poll_id, option_id, user_id").in("poll_id", ids),
  ]);
  return polls.map((p) => {
    const pv = (votes ?? []).filter((v) => v.poll_id === p.id);
    return {
      ...p,
      options: (options ?? []).filter((o) => o.poll_id === p.id).map((o) => ({ ...o, votes: pv.filter((v) => v.option_id === o.id).length })),
      myVote: pv.find((v) => v.user_id === userId)?.option_id ?? null,
      totalVotes: pv.length,
    };
  });
}

export async function createPoll(
  tripId: string,
  userId: string,
  kind: "budget" | "custom",
  question: string,
  options: { label: string; min?: number | null; max?: number | null }[]
): Promise<string | null> {
  const supabase = createClient();
  const { data: poll, error } = await supabase
    .from("trip_polls")
    .insert({ trip_id: tripId, created_by: userId, kind, question })
    .select("id")
    .single();
  if (error) return clean(error.message);
  const rows = options
    .filter((o) => o.label.trim())
    .map((o) => ({ poll_id: poll.id, created_by: userId, label: o.label.trim(), budget_min: o.min ?? null, budget_max: o.max ?? null }));
  if (rows.length) {
    const { error: e2 } = await supabase.from("trip_poll_options").insert(rows);
    if (e2) return clean(e2.message);
  }
  return null;
}

export async function addPollOption(pollId: string, userId: string, label: string): Promise<string | null> {
  const { error } = await createClient().from("trip_poll_options").insert({ poll_id: pollId, created_by: userId, label: label.trim() });
  return error ? clean(error.message) : null;
}

export async function vote(pollId: string, optionId: string, userId: string, current: string | null): Promise<string | null> {
  const supabase = createClient();
  if (current) {
    const { error } = await supabase.from("trip_poll_votes").delete().eq("poll_id", pollId).eq("user_id", userId);
    if (error) return clean(error.message);
    if (current === optionId) return null; // tapping your vote again removes it
  }
  const { error } = await supabase.from("trip_poll_votes").insert({ poll_id: pollId, option_id: optionId, user_id: userId });
  return error ? clean(error.message) : null;
}

export async function closePoll(pollId: string): Promise<string | null> {
  const { error } = await createClient().from("trip_polls").update({ status: "closed" }).eq("id", pollId);
  return error ? clean(error.message) : null;
}

export async function deletePoll(pollId: string): Promise<string | null> {
  const { error } = await createClient().from("trip_polls").delete().eq("id", pollId);
  return error ? clean(error.message) : null;
}

export async function applyBudget(optionId: string): Promise<string | null> {
  const { error } = await createClient().rpc("apply_budget_poll", { p_option_id: optionId });
  return error ? clean(error.message) : null;
}

// ── Participation ───────────────────────────────────────────────────
export async function getParticipation(tripId: string, organizerId: string): Promise<Participation[]> {
  const supabase = createClient();
  const [{ data: members }, { data: rows }] = await Promise.all([
    supabase.from("trip_members").select("user_id").eq("trip_id", tripId).eq("status", "accepted"),
    supabase.from("trip_participation").select("user_id, status, note").eq("trip_id", tripId),
  ]);
  const ids = Array.from(new Set([organizerId, ...(members ?? []).map((m) => m.user_id)]));
  const { data: people } = await supabase.from("public_user_profiles").select("id, name, avatar_url").in("id", ids);
  const byId = new Map((people ?? []).map((p) => [p.id, p]));
  const statusBy = new Map((rows ?? []).map((r) => [r.user_id, r]));
  return ids.map((id) => ({
    userId: id,
    name: byId.get(id)?.name ?? "Traveller",
    avatarUrl: byId.get(id)?.avatar_url ?? null,
    status: (statusBy.get(id)?.status as Participation["status"]) ?? null,
    note: statusBy.get(id)?.note ?? null,
    isOrganizer: id === organizerId,
  }));
}

export async function setParticipation(tripId: string, userId: string, status: "in" | "maybe" | "out", note: string): Promise<string | null> {
  const { error } = await createClient()
    .from("trip_participation")
    .upsert({ trip_id: tripId, user_id: userId, status, note: note.trim() || null, updated_at: new Date().toISOString() });
  return error ? clean(error.message) : null;
}

// ── Itinerary ───────────────────────────────────────────────────────
export async function getItinerary(tripId: string): Promise<ItineraryItem[]> {
  const supabase = createClient();
  const { data } = await supabase
    .from("trip_itinerary_items")
    .select("*")
    .eq("trip_id", tripId)
    .order("day")
    .order("created_at");
  const ids = Array.from(new Set((data ?? []).map((i) => i.created_by)));
  const { data: people } = ids.length
    ? await supabase.from("public_user_profiles").select("id, name").in("id", ids)
    : { data: [] as { id: string | null; name: string | null }[] };
  const nameBy = new Map((people ?? []).map((p) => [p.id, p.name]));
  return (data ?? []).map((i) => ({ ...i, authorName: nameBy.get(i.created_by)?.split(" ")[0] ?? "Someone" }));
}

export async function addItineraryItem(
  tripId: string,
  userId: string,
  item: { day: number; time: string; title: string; details: string; link: string }
): Promise<string | null> {
  const link = item.link.trim();
  if (link && !/^https:\/\//i.test(link)) return "Links must start with https://";
  const { error } = await createClient().from("trip_itinerary_items").insert({
    trip_id: tripId,
    created_by: userId,
    day: item.day,
    time_label: item.time.trim() || null,
    title: item.title.trim(),
    details: item.details.trim() || null,
    link: link || null,
  });
  return error ? clean(error.message) : null;
}

export async function deleteItineraryItem(id: string): Promise<string | null> {
  const { error } = await createClient().from("trip_itinerary_items").delete().eq("id", id);
  return error ? clean(error.message) : null;
}

// ── Organiser milestones ────────────────────────────────────────────
export async function setMilestone(tripId: string, patch: Partial<Milestones>): Promise<string | null> {
  const { error } = await createClient()
    .from("trip_planning")
    .upsert({ trip_id: tripId, ...patch, updated_at: new Date().toISOString() });
  return error ? clean(error.message) : null;
}
