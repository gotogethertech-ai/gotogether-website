/**
 * Host Trip Management shapes, filled by lib/real-host-management.ts.
 * (Formerly also held hardcoded mock data; that has been removed — every
 * screen now reads real Supabase data.)
 */
export type PendingApplicant = {
  id: string;
  name: string;
  initials: string;
  trustScore: string;
  requestedDaysAgo: number;
  hoursRemaining: number; // SLA countdown per request, not just an aggregate count
};

export type Participant = {
  id: string;
  name: string;
  initials: string;
  trustScore: string;
  role: "organizer" | "member";
  joinedDate: string;
};

export type WaitingListEntry = {
  id: string;
  name: string;
  initials: string;
  position: number;
};

export type HostManagementRecord = {
  tripId: string;
  pendingApplicants: PendingApplicant[];
  participants: Participant[];
  waitingList: WaitingListEntry[];
};
