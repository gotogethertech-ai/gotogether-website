import type { Database } from "@/lib/supabase/database.types";

/**
 * Automatic trip planning status. The stage is worked out from what is
 * actually happening — people joining, chat activity, the date poll,
 * budget poll, confirmations, the shared itinerary and bookings — so the
 * group never has to update a status by hand. Shared by the home page,
 * the trip chat header and the trip page.
 */

export type PlanningSignals = Database["public"]["Functions"]["trip_planning_signals_for"]["Returns"][number];

export type StageKey =
  | "forming"
  | "discussing"
  | "dates"
  | "budget"
  | "confirming"
  | "itinerary"
  | "booking"
  | "ready"
  | "on_trip"
  | "done";

export type PlanningStep = { key: string; label: string; done: boolean; hint: string };

export type PlanningStatus = {
  stage: StageKey;
  label: string;
  emoji: string;
  /** What the group should do next, in plain words. */
  next: string;
  percent: number;
  steps: PlanningStep[];
};

const STAGE_META: Record<StageKey, { label: string; emoji: string }> = {
  forming: { label: "Group forming", emoji: "👥" },
  discussing: { label: "Discussing", emoji: "💬" },
  dates: { label: "Dates fixed", emoji: "📅" },
  budget: { label: "Budget agreed", emoji: "💰" },
  confirming: { label: "Confirming who's in", emoji: "✅" },
  itinerary: { label: "Planning the itinerary", emoji: "🗺️" },
  booking: { label: "Booking", emoji: "🎟️" },
  ready: { label: "Ready to go", emoji: "🎒" },
  on_trip: { label: "On the trip", emoji: "🏔️" },
  done: { label: "Trip done", emoji: "⭐" },
};

const today = () => new Date().toISOString().slice(0, 10);

export function computePlanningStatus(s: PlanningSignals): PlanningStatus {
  const groupFormed = s.people >= 2;
  const discussing = s.message_count >= 1;
  const everyoneIn = s.people >= 2 && s.confirmed_in >= s.people;
  const itinerary = s.itinerary_items > 0;
  const booked = s.transport_booked && s.stay_booked;

  const steps: PlanningStep[] = [
    { key: "group", label: "Group formed", done: groupFormed, hint: `${s.people} ${s.people === 1 ? "person" : "people"} so far` },
    { key: "chat", label: "Discussion started", done: discussing, hint: discussing ? `${s.message_count} messages` : "Say hi in the group chat" },
    { key: "dates", label: "Dates finalised", done: s.dates_confirmed, hint: s.dates_confirmed ? "Agreed in the date poll" : "Vote in the date poll" },
    { key: "budget", label: "Budget agreed", done: s.budget_agreed, hint: s.budget_agreed ? "Agreed" : "Run a budget poll" },
    { key: "confirm", label: "Everyone confirmed", done: everyoneIn, hint: `${s.confirmed_in}/${s.people} said they're in` },
    { key: "itinerary", label: "Itinerary ready", done: itinerary, hint: itinerary ? `${s.itinerary_items} plans added` : "Add day-by-day plans" },
    { key: "transport", label: "Travel booked", done: s.transport_booked, hint: s.transport_booked ? "Booked" : "Organiser ticks when booked" },
    { key: "stay", label: "Stay booked", done: s.stay_booked, hint: s.stay_booked ? "Booked" : "Organiser ticks when booked" },
  ];
  const percent = Math.round((steps.filter((x) => x.done).length / steps.length) * 100);

  // Time-based stages win once the trip has confirmed dates.
  const t = today();
  let stage: StageKey;
  if (s.trip_status === "completed" || (s.dates_confirmed && s.end_date && s.end_date < t)) stage = "done";
  else if (s.dates_confirmed && s.start_date && s.start_date <= t) stage = "on_trip";
  else if (!groupFormed) stage = "forming";
  else if (!s.dates_confirmed) stage = "discussing";
  else if (!s.budget_agreed) stage = "dates";
  else if (!everyoneIn) stage = "confirming";
  else if (!itinerary) stage = "itinerary";
  else if (!booked) stage = "booking";
  else stage = "ready";

  const next: Record<StageKey, string> = {
    forming: "Share the trip so more people join.",
    discussing: discussing ? "Agree the dates — vote in the date poll." : "Start the conversation in the group chat.",
    dates: "Dates are fixed. Agree a budget next.",
    budget: "Budget agreed. Ask everyone to confirm they're in.",
    confirming: `Waiting on ${Math.max(0, s.people - s.confirmed_in)} ${s.people - s.confirmed_in === 1 ? "person" : "people"} to confirm.`,
    itinerary: "Everyone's in. Build the itinerary together.",
    booking: "Book travel and stay, then tick them off.",
    ready: "All set — pack your bags!",
    on_trip: "Have a great trip! Share moments on Clicks.",
    done: "Leave reviews for your co-travellers.",
  };

  const meta = STAGE_META[stage];
  return {
    stage,
    label: meta.label,
    emoji: meta.emoji,
    next: next[stage],
    percent: stage === "done" || stage === "on_trip" ? 100 : percent,
    steps,
  };
}
