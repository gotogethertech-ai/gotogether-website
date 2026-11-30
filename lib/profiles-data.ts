import type { TrustFacts } from "@/lib/trust";
import type { JourneyPlace } from "@/lib/journey";

/**
 * Profile / review types shared by the real profile + company readers.
 * (Formerly also held hardcoded mock data; that has been removed — every
 * screen now reads real Supabase data.)
 */
export type Badge = {
  key: string;
  label: string;
  icon: string;
  description: string;
};

export type TrustSubScore = {
  label: string;
  score: number; // 0-10
};

export type Review = {
  id: string;
  /** Real reviewer's user id, when known — used to link to their real
   * /profile/{id} page instead of the legacy name-encoded mock link. */
  reviewerId?: string;
  reviewerName: string;
  reviewerInitials: string;
  rating: number;
  tripName: string;
  date: string;
  text: string;
  tags: string[];
};

export type TravelHistoryEntry = {
  id: string;
  destination: string;
  dates: string;
  role: "Organizer" | "Member";
  status: "Completed" | "Cancelled";
};

export type ProfileData = {
  slug: string;
  name: string;
  initials: string;
  /** Public Supabase Storage URL for the user's uploaded profile photo.
   * Optional/undefined on the legacy mock records below (they predate
   * real photo upload) — every consumer falls back to the initials
   * circle when this is unset, same as SessionUser/AuthUser's avatarUrl. */
  avatarUrl?: string | null;
  city: string;
  memberSince: string;
  bio: string;
  verifications: { label: string; description: string }[];
  /** null = "New traveller" (no published reviews yet). */
  trustScore: number | null;
  trustFacts?: TrustFacts;
  idVerified?: boolean;
  reviewCount: number;
  tripsCompleted: number;
  stats: {
    tripsJoined: number;
    tripsCompleted: number;
    tripsOrganized: number;
    citiesExplored: number;
    responseRate: number | null; // null = never organized, conditionally hidden
    avgReplyTime: string | null;
    memberSince: string;
  };
  badges: Badge[];
  trustBreakdown: TrustSubScore[];
  reviews: Review[];
  history: TravelHistoryEntry[];
  /** Places visited (completed trips + self-reported) — section 4. */
  journey?: JourneyPlace[];
  activeTripId?: string;
  suspended?: boolean;
};
