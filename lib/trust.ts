import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

/**
 * Trust Score facts (work list section 5).
 *
 * A score is only shown once someone has at least one published review
 * from a co-traveller (or an admin has frozen a manual score). Everyone
 * else is a "New traveller" — never a default 5.0 that looks earned.
 *
 * Uses the trust_summary() RPC when the migration is applied; otherwise
 * falls back to trust_scores + a published-review count so the rule above
 * holds either way.
 */

export type TrustFacts = {
  score: number | null;
  reviewCount: number;
  avgRating: number | null;
  tripsOrganizedCompleted: number;
  tripsJoinedCompleted: number;
  organizerCancellations: number;
};

export const EMPTY_TRUST: TrustFacts = {
  score: null,
  reviewCount: 0,
  avgRating: null,
  tripsOrganizedCompleted: 0,
  tripsJoinedCompleted: 0,
  organizerCancellations: 0,
};

export const TRUST_DISCLAIMER =
  "A Trust Score reflects past trip history and co-traveller reviews on GoTogether. It is not a background check or a safety guarantee.";

type Client = SupabaseClient<Database>;

export async function fetchTrustSummaries(supabase: Client, userIds: string[]): Promise<Map<string, TrustFacts>> {
  const ids = Array.from(new Set(userIds.filter(Boolean))).slice(0, 200);
  const out = new Map<string, TrustFacts>();
  if (ids.length === 0) return out;

  const { data, error } = await supabase.rpc("trust_summary", { p_user_ids: ids });
  if (!error && data) {
    for (const r of data) {
      out.set(r.user_id, {
        score: r.score === null ? null : Number(r.score),
        reviewCount: r.review_count,
        avgRating: r.avg_rating === null ? null : Number(r.avg_rating),
        tripsOrganizedCompleted: r.trips_organized_completed,
        tripsJoinedCompleted: r.trips_joined_completed,
        organizerCancellations: r.organizer_cancellations,
      });
    }
    return out;
  }

  // Fallback (migration not applied yet).
  const [{ data: scores }, { data: reviews }] = await Promise.all([
    supabase.from("trust_scores").select("user_id, score, is_frozen").in("user_id", ids),
    supabase.from("reviews").select("reviewee_id, rating").in("reviewee_id", ids).eq("visibility", "published"),
  ]);
  const agg = new Map<string, { n: number; sum: number }>();
  for (const r of reviews ?? []) {
    if (!r.reviewee_id) continue;
    const a = agg.get(r.reviewee_id) ?? { n: 0, sum: 0 };
    a.n += 1;
    a.sum += Number(r.rating);
    agg.set(r.reviewee_id, a);
  }
  const scoreBy = new Map((scores ?? []).map((s) => [s.user_id, s]));
  for (const id of ids) {
    const a = agg.get(id);
    const s = scoreBy.get(id);
    const earned = (a?.n ?? 0) > 0 || !!s?.is_frozen;
    out.set(id, {
      ...EMPTY_TRUST,
      score: earned && s ? Number(s.score) : null,
      reviewCount: a?.n ?? 0,
      avgRating: a ? Math.round((a.sum / a.n) * 100) / 100 : null,
    });
  }
  return out;
}

export async function fetchTrustFacts(supabase: Client, userId: string): Promise<TrustFacts> {
  return (await fetchTrustSummaries(supabase, [userId])).get(userId) ?? EMPTY_TRUST;
}

/** "8.4" or "New" — the string form listing cards use. */
export function trustLabel(score: number | null | undefined): string {
  return score === null || score === undefined || Number.isNaN(score) ? "New" : score.toFixed(1);
}
