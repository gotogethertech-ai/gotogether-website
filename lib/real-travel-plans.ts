import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/database.types";
import { isMissingRelation, type BrowsePlanRow } from "@/lib/travel-plans";

/** Browser-side reads/writes for Find Travel Partners. */

export type PlanFilters = {
  destination?: string;
  from?: string; // YYYY-MM-DD
  to?: string;
  styles?: string[];
  minAge?: number | null;
  maxAge?: number | null;
  gender?: string;
  verifiedOnly?: boolean;
  womenOnly?: boolean;
};

export type BrowseResult = { plans: BrowsePlanRow[]; unavailable: boolean; error: string | null };

export async function browsePlans(filters: PlanFilters, offset = 0, limit = 24): Promise<BrowseResult> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("browse_travel_plans", {
    p_destination: filters.destination || undefined,
    p_from: filters.from || undefined,
    p_to: filters.to || undefined,
    p_styles: filters.styles?.length ? filters.styles : undefined,
    p_min_age: filters.minAge ?? undefined,
    p_max_age: filters.maxAge ?? undefined,
    p_gender: filters.gender || undefined,
    p_verified_only: filters.verifiedOnly ?? false,
    p_women_only: filters.womenOnly ?? false,
    p_limit: limit,
    p_offset: offset,
  });
  if (error) {
    return { plans: [], unavailable: isMissingRelation(error), error: isMissingRelation(error) ? null : error.message };
  }
  return { plans: data ?? [], unavailable: false, error: null };
}

export type NewPlanInput = {
  destinationId: string | null;
  destinationName: string;
  startDate: string;
  endDate: string;
  flexibleDays: number;
  budgetMin: number | null;
  budgetMax: number | null;
  travelStyles: string[];
  groupSizeWanted: number | null;
  womenOnly: boolean;
  note: string;
};

export async function createPlan(userId: string, input: NewPlanInput): Promise<{ id?: string; error?: string }> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("travel_plans")
    .insert({
      user_id: userId,
      destination_id: input.destinationId,
      destination_name: input.destinationName,
      start_date: input.startDate,
      end_date: input.endDate,
      flexible_days: input.flexibleDays,
      budget_min: input.budgetMin,
      budget_max: input.budgetMax,
      travel_styles: input.travelStyles,
      group_size_wanted: input.groupSizeWanted,
      women_only: input.womenOnly,
      note: input.note.trim() || null,
    })
    .select("id")
    .single();
  if (error) {
    if (isMissingRelation(error)) return { error: "Travel partners is launching soon — please check back shortly." };
    return { error: friendly(error.message) };
  }
  return { id: data.id };
}

export type MyPlan = Database["public"]["Tables"]["travel_plans"]["Row"] & {
  interests: { userId: string; name: string; avatarUrl: string | null; message: string | null; createdAt: string }[];
  matchCount: number;
};

export async function getMyPlans(userId: string): Promise<{ plans: MyPlan[]; unavailable: boolean }> {
  const supabase = createClient();
  const { data: plans, error } = await supabase
    .from("travel_plans")
    .select("*")
    .eq("user_id", userId)
    .neq("status", "hidden")
    .order("start_date", { ascending: true });
  if (error) return { plans: [], unavailable: isMissingRelation(error) };
  if (!plans?.length) return { plans: [], unavailable: false };

  const ids = plans.map((p) => p.id);
  const [{ data: interests }, { data: matches }] = await Promise.all([
    supabase.from("travel_plan_interests").select("plan_id, user_id, message, created_at").in("plan_id", ids),
    supabase.rpc("my_plan_matches"),
  ]);
  const userIds = Array.from(new Set((interests ?? []).map((i) => i.user_id)));
  const { data: people } = userIds.length
    ? await supabase.from("public_user_profiles").select("id, name, avatar_url").in("id", userIds)
    : { data: [] as { id: string | null; name: string | null; avatar_url: string | null }[] };
  const personById = new Map((people ?? []).map((p) => [p.id, p]));
  const matchCount = new Map<string, number>();
  for (const m of matches ?? []) matchCount.set(m.my_plan_id, (matchCount.get(m.my_plan_id) ?? 0) + 1);

  return {
    unavailable: false,
    plans: plans.map((p) => ({
      ...p,
      matchCount: matchCount.get(p.id) ?? 0,
      interests: (interests ?? [])
        .filter((i) => i.plan_id === p.id)
        .map((i) => ({
          userId: i.user_id,
          name: personById.get(i.user_id)?.name ?? "Traveller",
          avatarUrl: personById.get(i.user_id)?.avatar_url ?? null,
          message: i.message,
          createdAt: i.created_at,
        })),
    })),
  };
}

export async function setPlanStatus(planId: string, status: "open" | "closed"): Promise<string | null> {
  const supabase = createClient();
  const { error } = await supabase.from("travel_plans").update({ status }).eq("id", planId);
  return error ? friendly(error.message) : null;
}

export async function deletePlan(planId: string): Promise<string | null> {
  const supabase = createClient();
  const { error } = await supabase.from("travel_plans").delete().eq("id", planId);
  return error ? friendly(error.message) : null;
}

export async function expressInterest(planId: string, userId: string, message: string): Promise<string | null> {
  const supabase = createClient();
  const { error } = await supabase
    .from("travel_plan_interests")
    .insert({ plan_id: planId, user_id: userId, message: message.trim() || null });
  if (error?.code === "23505") return null; // already interested
  return error ? friendly(error.message) : null;
}

export async function withdrawInterest(planId: string, userId: string): Promise<string | null> {
  const supabase = createClient();
  const { error } = await supabase.from("travel_plan_interests").delete().eq("plan_id", planId).eq("user_id", userId);
  return error ? friendly(error.message) : null;
}

// ── Blocking ──────────────────────────────────────────────────────────
export async function isBlocked(viewerId: string, otherId: string): Promise<boolean> {
  const supabase = createClient();
  const { data } = await supabase
    .from("user_blocks")
    .select("blocked_id")
    .eq("blocker_id", viewerId)
    .eq("blocked_id", otherId)
    .maybeSingle();
  return !!data;
}

export async function blockUser(viewerId: string, otherId: string): Promise<string | null> {
  const supabase = createClient();
  const { error } = await supabase.from("user_blocks").insert({ blocker_id: viewerId, blocked_id: otherId });
  if (error?.code === "23505") return null;
  if (error && isMissingRelation(error)) return "Blocking is launching soon. For now, please report the profile.";
  return error ? friendly(error.message) : null;
}

export async function unblockUser(viewerId: string, otherId: string): Promise<string | null> {
  const supabase = createClient();
  const { error } = await supabase.from("user_blocks").delete().eq("blocker_id", viewerId).eq("blocked_id", otherId);
  return error ? friendly(error.message) : null;
}

/** Strip Postgres noise from trigger messages ("ERROR: …"), keep our copy. */
function friendly(msg: string): string {
  if (/row-level security/i.test(msg)) return "You don't have permission to do that.";
  if (/check constraint/i.test(msg)) return "Some details aren't valid. Please check the form.";
  return msg.replace(/^ERROR:\s*/i, "");
}
