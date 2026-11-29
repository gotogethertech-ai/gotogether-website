import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { isMissingRelation } from "@/lib/travel-plans";

/**
 * Personal travel journey (work list section 4): every place someone has
 * been — completed GoTogether trips plus self-reported visits — and the
 * stats derived from it. Shared by server and browser code.
 */

type Client = SupabaseClient<Database>;

export type JourneyPlace = {
  source: "trip" | "self";
  tripId: string | null;
  tripTitle: string | null;
  role: "organizer" | "member" | null;
  placeName: string;
  destinationSlug: string | null;
  state: string | null;
  kinds: string[];
  latitude: number | null;
  longitude: number | null;
  visitedOn: string | null;
};

export const PLACE_KINDS = [
  { value: "mountain", label: "Mountains", emoji: "🏔️" },
  { value: "beach", label: "Beaches", emoji: "🏖️" },
  { value: "city", label: "Cities", emoji: "🏙️" },
  { value: "heritage", label: "Heritage", emoji: "🏰" },
  { value: "spiritual", label: "Spiritual", emoji: "🛕" },
  { value: "lake", label: "Lakes", emoji: "🛶" },
  { value: "desert", label: "Desert", emoji: "🐪" },
  { value: "forest", label: "Forests", emoji: "🌲" },
  { value: "valley", label: "Valleys", emoji: "🏞️" },
  { value: "island", label: "Islands", emoji: "🏝️" },
  { value: "hill_station", label: "Hill stations", emoji: "⛰️" },
] as const;

export async function fetchJourney(supabase: Client, userId: string): Promise<{ places: JourneyPlace[]; unavailable: boolean }> {
  const { data, error } = await supabase.rpc("travel_journey", { p_user_id: userId });
  if (error) return { places: [], unavailable: isMissingRelation(error) };
  return {
    unavailable: false,
    places: (data ?? []).map((r) => ({
      source: r.source === "self" ? "self" : "trip",
      tripId: r.trip_id,
      tripTitle: r.trip_title,
      role: r.role === "organizer" ? "organizer" : r.role === "member" ? "member" : null,
      placeName: r.place_name,
      destinationSlug: r.destination_slug,
      state: r.state,
      kinds: r.kinds ?? [],
      latitude: r.latitude === null ? null : Number(r.latitude),
      longitude: r.longitude === null ? null : Number(r.longitude),
      visitedOn: r.visited_on,
    })),
  };
}

export type JourneySummary = {
  trips: number;
  places: number;
  states: number;
  stateNames: string[];
  byKind: Record<string, number>;
  firstYear: number | null;
  byYear: { year: number; count: number }[];
};

export function summarizeJourney(places: JourneyPlace[]): JourneySummary {
  const uniquePlaces = new Map<string, JourneyPlace>();
  for (const p of places) uniquePlaces.set(p.placeName.trim().toLowerCase(), p);
  const states = new Set(places.map((p) => p.state).filter((s): s is string => !!s));
  const byKind: Record<string, number> = {};
  for (const p of uniquePlaces.values()) for (const k of p.kinds) byKind[k] = (byKind[k] ?? 0) + 1;
  const years = new Map<number, number>();
  for (const p of places) {
    if (!p.visitedOn) continue;
    const y = Number(p.visitedOn.slice(0, 4));
    years.set(y, (years.get(y) ?? 0) + 1);
  }
  const byYear = Array.from(years.entries())
    .map(([year, count]) => ({ year, count }))
    .sort((a, b) => a.year - b.year);
  return {
    trips: places.filter((p) => p.source === "trip").length,
    places: uniquePlaces.size,
    states: states.size,
    stateNames: Array.from(states).sort(),
    byKind,
    firstYear: byYear[0]?.year ?? null,
    byYear,
  };
}

/** Map our state names to the map package's ids (pre-2019 boundaries:
 * Ladakh is drawn inside Jammu & Kashmir). */
export const STATE_TO_MAP_ID: Record<string, string> = {
  "andaman and nicobar islands": "an",
  "andhra pradesh": "ap",
  "arunachal pradesh": "ar",
  assam: "as",
  bihar: "br",
  chandigarh: "ch",
  chhattisgarh: "ct",
  "dadra and nagar haveli": "dn",
  "daman and diu": "dd",
  "dadra and nagar haveli and daman and diu": "dn",
  delhi: "dl",
  "new delhi": "dl",
  goa: "ga",
  gujarat: "gj",
  haryana: "hr",
  "himachal pradesh": "hp",
  "jammu and kashmir": "jk",
  "jammu & kashmir": "jk",
  ladakh: "jk",
  jharkhand: "jh",
  karnataka: "ka",
  kerala: "kl",
  lakshadweep: "ld",
  "madhya pradesh": "mp",
  maharashtra: "mh",
  manipur: "mn",
  meghalaya: "ml",
  mizoram: "mz",
  nagaland: "nl",
  odisha: "or",
  orissa: "or",
  puducherry: "py",
  pondicherry: "py",
  punjab: "pb",
  rajasthan: "rj",
  sikkim: "sk",
  "tamil nadu": "tn",
  telangana: "tg",
  tripura: "tr",
  "uttar pradesh": "up",
  uttarakhand: "ut",
  "west bengal": "wb",
};

export const INDIAN_STATES = [
  "Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh",
  "Chhattisgarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana",
  "Himachal Pradesh", "Jammu and Kashmir", "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep",
  "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Puducherry",
  "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand",
  "West Bengal",
];

/** Web-Mercator fit of the map's viewBox (calibrated against small
 * territories; < 1.5 units error). */
export function projectLatLng(lat: number, lng: number): { x: number; y: number } {
  const merc = Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
  return { x: 20.9492 * lng - 1429.0226, y: -1203.0352 * merc + 838.2384 };
}
