import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { ProfileData, Review, TravelHistoryEntry } from "@/lib/profiles-data";
import { fetchTrustFacts } from "@/lib/trust";
import { fetchJourney, summarizeJourney } from "@/lib/journey";

/**
 * Builds the ProfileData every profile surface renders, from real data
 * only. Shared by the browser reader (lib/real-profile.ts) and the server
 * reader (lib/real-profile-server.ts) — each passes its own client.
 *
 * Stats are computed from completed trips + self-reported places
 * (travel_journey); admin-set *_override columns are used only as a
 * fallback when nothing has been computed yet.
 */

type Client = SupabaseClient<Database>;

const MONTH_YEAR = new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric" });
const DAY_MONTH_YEAR = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });

export function initialsFrom(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function verificationBadges(status: string): { label: string; description: string }[] {
  const badges: { label: string; description: string }[] = [
    { label: "Google account", description: "Signed in with a verified Google account" },
  ];
  if (status === "id_verified") {
    badges.push({ label: "ID Verified", description: "Government ID checked by the GoTogether team" });
  }
  return badges;
}

type ReviewRow = {
  id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  reviewer_id: string;
  reviewer_display_name?: string | null;
  trip_title_override?: string | null;
  users: { name: string; initials: string | null } | { name: string; initials: string | null }[] | null;
  trips: { title: string } | { title: string }[] | null;
};

/** reviewer_display_name (migration 043) overrides the shown name; the
 * reviewer link is kept only when that name is the linked account's own. */
export function shapeReviews(rows: ReviewRow[] | null): Review[] {
  if (!rows) return [];
  return rows.map((r) => {
    const reviewer = Array.isArray(r.users) ? r.users[0] : r.users;
    const trip = Array.isArray(r.trips) ? r.trips[0] : r.trips;
    const name = r.reviewer_display_name ?? reviewer?.name ?? "GoTogether Member";
    const nameMatchesLinkedAccount = !r.reviewer_display_name || r.reviewer_display_name === reviewer?.name;
    return {
      id: r.id,
      reviewerId: nameMatchesLinkedAccount ? r.reviewer_id : undefined,
      reviewerName: name,
      reviewerInitials: r.reviewer_display_name ? initialsFrom(name) : reviewer?.initials ?? initialsFrom(name),
      rating: r.rating,
      tripName: r.trip_title_override ?? trip?.title ?? "",
      date: MONTH_YEAR.format(new Date(r.created_at)),
      text: r.comment ?? "",
      tags: [],
    };
  });
}

export async function buildProfile(supabase: Client, userId: string): Promise<ProfileData | null> {
  const [{ data: row }, { data: reviewRows }, trust, journey] = await Promise.all([
    // The public view — users' own RLS only allows full-row reads of your
    // own account (it holds phone/email/DOB).
    supabase.from("public_user_profiles").select("*").eq("id", userId).maybeSingle(),
    supabase
      .from("reviews")
      .select(
        "id, rating, comment, created_at, reviewer_id, reviewer_display_name, trip_title_override, users!reviews_reviewer_id_fkey(name, initials), trips(title)"
      )
      .eq("reviewee_id", userId)
      .eq("visibility", "published")
      .order("created_at", { ascending: false }),
    fetchTrustFacts(supabase, userId),
    fetchJourney(supabase, userId),
  ]);

  if (!row || !row.id) return null;
  const id: string = row.id;
  const name = row.name ?? "";
  const memberSince = row.created_at ? MONTH_YEAR.format(new Date(row.created_at)) : "";
  const reviews = shapeReviews(reviewRows as ReviewRow[] | null);
  const summary = summarizeJourney(journey.places);

  const organized = trust.tripsOrganizedCompleted || row.trips_organized_override || 0;
  const joined = trust.tripsJoinedCompleted || row.trips_joined_override || 0;
  const completed = trust.tripsOrganizedCompleted + trust.tripsJoinedCompleted || row.trips_completed_override || 0;
  const cities = summary.places || row.cities_explored_override || 0;

  const history: TravelHistoryEntry[] = journey.places
    .filter((p) => p.source === "trip")
    .map((p, i) => ({
      id: p.tripId ?? `trip-${i}`,
      destination: p.tripTitle ? `${p.tripTitle} · ${p.placeName}` : p.placeName,
      dates: p.visitedOn ? DAY_MONTH_YEAR.format(new Date(`${p.visitedOn}T00:00:00`)) : "",
      role: p.role === "organizer" ? "Organizer" : "Member",
      status: "Completed",
    }));

  return {
    slug: id,
    name,
    initials: row.initials ?? initialsFrom(name),
    avatarUrl: row.avatar_url,
    city: "",
    memberSince,
    bio: row.bio ?? "",
    verifications: verificationBadges(row.verification_status ?? "unverified"),
    idVerified: row.verification_status === "id_verified",
    trustScore: trust.score,
    trustFacts: trust,
    reviewCount: reviews.length,
    tripsCompleted: completed,
    stats: {
      tripsJoined: joined,
      tripsCompleted: completed,
      tripsOrganized: organized,
      citiesExplored: cities,
      responseRate: null,
      avgReplyTime: null,
      memberSince,
    },
    badges: [],
    trustBreakdown: [],
    reviews,
    history,
    journey: journey.places,
  };
}
