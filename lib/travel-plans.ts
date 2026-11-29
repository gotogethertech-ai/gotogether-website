import type { Database } from "@/lib/supabase/database.types";

/** Shared (client + server) travel-plan types and formatting. */

export type BrowsePlanRow = Database["public"]["Functions"]["browse_travel_plans"]["Returns"][number];

export const TRAVEL_STYLES = [
  { value: "backpacker", label: "Backpacker", emoji: "🎒" },
  { value: "comfort", label: "Comfort", emoji: "🛏️" },
  { value: "adventure", label: "Adventure", emoji: "🧗" },
  { value: "trekking", label: "Trekking", emoji: "🥾" },
  { value: "road_trip", label: "Road trip", emoji: "🚙" },
  { value: "chill", label: "Chill", emoji: "🌅" },
  { value: "party", label: "Party", emoji: "🎉" },
  { value: "spiritual", label: "Spiritual", emoji: "🕉️" },
  { value: "photography", label: "Photography", emoji: "📷" },
  { value: "foodie", label: "Foodie", emoji: "🍜" },
] as const;

export type TravelStyle = (typeof TRAVEL_STYLES)[number]["value"];

export function styleMeta(v: string) {
  return TRAVEL_STYLES.find((s) => s.value === v);
}

const fmtDay = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

export function formatPlanDates(start: string, end: string, flexibleDays = 0): string {
  const range = start === end ? fmtDay(start) : `${fmtDay(start)} – ${fmtDay(end)}`;
  return flexibleDays > 0 ? `${range} (±${flexibleDays}d)` : range;
}

export function formatPlanBudget(min: number | null, max: number | null): string | null {
  const f = (n: number) => `₹${n.toLocaleString("en-IN")}`;
  if (min && max) return min === max ? f(min) : `${f(min)}–${f(max).slice(1)}`;
  if (max) return `Up to ${f(max)}`;
  if (min) return `From ${f(min)}`;
  return null;
}

export function genderLabel(g: string | null): string | null {
  if (g === "female") return "Woman";
  if (g === "male") return "Man";
  if (g === "non_binary" || g === "non-binary") return "Non-binary";
  return null;
}

/** True when a Supabase error means the migration hasn't been applied yet. */
export function isMissingRelation(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  return (
    error.code === "PGRST202" || // function not found
    error.code === "PGRST205" || // table not found in schema cache
    error.code === "42P01" ||
    error.code === "42883" ||
    /does not exist|schema cache/i.test(error.message ?? "")
  );
}
