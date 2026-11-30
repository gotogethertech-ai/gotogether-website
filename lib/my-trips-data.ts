/**
 * My Trips row shapes (Going + Hosting tabs), filled by lib/real-going-trips.ts and lib/real-trips.ts.
 * (Formerly also held hardcoded mock data; that has been removed — every
 * screen now reads real Supabase data.)
 */
export type PendingRequest = {
  tripId: string;
  title: string;
  dates: string;
  organizer: string;
  status: "pending" | "waitlist";
  waitlistPosition?: number;
  requestedDaysAgo: number;
};

export type UpcomingTrip = {
  tripId: string;
  destination: string;
  dates: string;
  countdown: string;
  title: string;
  status: "Confirmed" | "Full";
  imgSrc: string;
};

export type PastGoingTrip = {
  tripId: string;
  destination: string;
  dates: string;
  title: string;
  status: "Completed" | "Cancelled" | "Removed";
  reason?: string;
  reviewWindowOpen?: boolean;
  imgSrc: string;
};

export type RecentRequest = {
  tripId: string;
  title: string;
  status: "rejected" | "expired";
  daysAgo: number;
  cooldownElapsed: boolean;
};

export type HostedTrip = {
  tripId: string;
  destination: string;
  title: string;
  status: "draft" | "live" | "in-progress" | "completed" | "cancelled";
  dates?: string;
  membersJoined?: number;
  membersMax?: number;
  pendingRequests?: number;
  waitingListCount?: number;
  draftExpiresInDays?: number;
  /** Shown on click-through per Chapter 2 §2.7's mandatory-reason rule for
   * a Cancelled trip; distinguishes an Organizer's own cancellation from a
   * Moderator-initiated one (critique fix #7) so the host isn't implied to
   * have personally chosen it when they didn't. */
  cancelledReason?: string;
  cancelledByModerator?: boolean;
  imgSrc: string;
};

export type ActiveTrip = {
  tripId: string;
  title: string;
  role: "going" | "hosting";
  imgSrc: string;
};
