/**
 * Trip detail shapes, filled by lib/real-trip-details*.ts.
 * (Formerly also held hardcoded mock data; that has been removed — every
 * screen now reads real Supabase data.)
 */
export type OrganizerInfo = {
  kind: "individual" | "company";
  id?: string;
  name: string;
  /** Public Supabase Storage URL for the organizer's profile photo, or
   * null/undefined when unset — falls back to an initials circle. */
  avatarUrl?: string | null;
  tripsHosted: number;
  responseTime: string;
  trustScore?: string;
  aggregateRating?: string;
  ratingTripCount?: number;
  verified: boolean;
};

export type TripStatus =
  | "open"
  | "full"
  | "closed"
  | "cancelled"
  | "completed";

export type TripMemberInfo = {
  id: string;
  name: string;
  /** Public Supabase Storage URL for the member's profile photo, or
   * null/undefined when unset — falls back to an initials circle. */
  avatarUrl?: string | null;
};

export type TripDetail = {
  id: string;
  destination: string;
  region: string;
  title: string;
  dates: string;
  duration: string;
  tripType: string;
  budgetLabel: string; // "Estimated budget" (community) or "Price" (partner)
  budget: string;
  // Raw numeric price fields for Verified Partner trips (kind: "partner"),
  // letting the detail page render the struck-through discount display
  // via PriceTag instead of just the plain `budget` string above. Unset
  // for community trips.
  priceValue?: number | null;
  originalPriceValue?: number | null;
  kind: "community" | "partner";
  status: TripStatus;
  imgSrc: string;
  organizer: OrganizerInfo;
  membersJoined: number;
  membersMax: number;
  members?: TripMemberInfo[];
  about: string;
  groupPreferences?: string[];
  itinerary?: { day: string; text: string }[];
  // Verified Partner only (migration 037) — real DB-backed fields, distinct
  // from the `itinerary` mock field above (which is only ever populated by
  // AUTHORED_DETAILS/buildFallbackDetail and never wired to a real column).
  // itineraryDays and itineraryPdfUrl are mutually exclusive in the editor
  // UI but both may be present/absent independently here.
  priceBreakdown?: { label: string; amount: number | null }[];
  inclusions?: string[];
  exclusions?: string[];
  itineraryDays?: { day: string; title: string; text: string }[];
  itineraryPdfUrl?: string | null;
  // Who can join, as set by the organizer in Create Trip (min_age always
  // has a value — defaults to MINIMUM_AGE — max_age/genderRestriction may
  // be unset/"any"). Rendered on the card and detail page so a visitor
  // knows before they request to join, not after.
  minAge?: number | null;
  maxAge?: number | null;
  genderRestriction?: "any" | "women_only" | "men_only";
  // The ISO date this trip closes to new joiners — availability_end
  // (community) or fixed_end_date (partner) — backing the "2 spots left" /
  // "2 days left" urgency badge, see lib/trip-dates.ts's getUrgencyBadge.
  deadlineDate?: string | null;
  // Community trips: the month window (availability_start/end) and length,
  // used by the group date poll; datesConfirmed once the group agreed.
  windowStart?: string | null;
  windowEnd?: string | null;
  durationMin?: number | null;
  datesConfirmed?: boolean;
  // Verified Partner only — the running company's real id (migration 052's
  // "Message company" / "Talk to our counsellor" actions need this to call
  // get_or_create_company_chat and to read counsellor_phone). Undefined
  // for a community trip, which has no company.
  companyId?: string | null;
  companyCounsellorPhone?: string | null;
};
