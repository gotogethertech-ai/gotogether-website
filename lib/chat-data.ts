/**
 * Chat message shapes, filled by lib/real-chat.ts.
 * (Formerly also held hardcoded mock data; that has been removed — every
 * screen now reads real Supabase data.)
 */
export type ChatMessage = {
  id: string;
  fromSelf: boolean;
  senderName?: string;
  text: string;
};

export type TripChat = {
  tripId: string;
  title: string;
  subtitle: string; // "Dec 20–24 · 5 members"
  lastMessage: string;
  time: string;
  unread: number;
  badge: string; // member count, or "VP" for a Verified Partner chat
  badgeVariant: "default" | "partner";
  messages: ChatMessage[];
};

export type DirectMessage = {
  id: string;
  name: string;
  initials: string;
  lastMessage: string;
};
