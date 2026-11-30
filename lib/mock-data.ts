/**
 * ExploreTrip — the card shape shared by Explore, Destinations, Saved Trips and company pages.
 * (Formerly also held hardcoded mock data; that has been removed — every
 * screen now reads real Supabase data.)
 */
export type ExploreTrip = {
  id: string;
  destination: string;
  title: string;
  dates: string;
  organizer: string;
  trust: string;
  members: string;
  budget: string;
  type: "community" | "partner";
  imgSrc: string;
  // Who-can-join preferences (Aug 2026 product decision) — optional since
  // the seed mock trips below predate this field; real trips always set
  // these (min_age defaults to 18, gender_restriction defaults to "any").
  minAge?: number | null;
  maxAge?: number | null;
  genderRestriction?: "any" | "women_only" | "men_only";
  // Raw numeric fields backing the Budget/Duration filter panel — `budget`
  // and `dates` above are already-formatted display strings, not usable
  // for range comparisons. Optional for the same reason as the age/gender
  // fields: the seed mock trips below predate real filtering.
  budgetMin?: number | null;
  budgetMax?: number | null;
  durationMin?: number | null;
  durationMax?: number | null;
  // Verified Partner trips only: fixed price (+ optional higher
  // originalPrice for the struck-through discount display via PriceTag).
  // null/undefined for community trips, which use budgetMin/budgetMax
  // instead.
  price?: number | null;
  originalPrice?: number | null;
  // Raw fields backing the "2 spots left" / "2 days left" urgency badge
  // (see lib/trip-dates.ts's getUrgencyBadge) — optional for the same
  // reason as the fields above: the seed mock trips below predate it.
  // joinedCount/maxGroupSize come from `members` ("N/M") on real trips;
  // deadlineDate is availability_end (community) or fixed_end_date
  // (Verified Partner) — whichever date the trip closes to new joiners.
  joinedCount?: number | null;
  maxGroupSize?: number | null;
  deadlineDate?: string | null;
  /** ISO timestamp the trip was published — backs Explore's "Newest" sort. */
  createdAt?: string | null;
  /** Earliest date the trip can start (availability_start for community
   * trips, fixed_start_date for partner trips) — backs "Leaving Soon". */
  startDate?: string | null;
  /** Trip's own cover photo when the organiser uploaded one. */
  coverImageUrl?: string | null;
  destinationSlug?: string | null;
  organizerAvatarUrl?: string | null;
  /** Organiser has passed GoTogether's ID check (verification_status = id_verified). */
  organizerIdVerified?: boolean;
  /** Set for verified-partner trips run by a travel company. */
  companyName?: string | null;
};
