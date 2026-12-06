/**
 * Travel areas: groups of destinations that one group can realistically
 * do together from Delhi NCR (same route / same base). Matching people on
 * AREA + MONTH, instead of exact place + exact date, is what lets
 * "Manali on the 12th", "Kasol on the 20th" and "Manali on the 25th" find
 * each other.
 *
 * Two levels:
 *  - area  → exact match ("great match": same circuit, can travel together)
 *  - state → nearby match ("also going to Himachal this month")
 *
 * Lives in code (not the DB) so matching works everywhere without a
 * migration; destinations are mapped by name/slug.
 */

export type TravelArea = {
  slug: string;
  name: string;
  state: string;
  places: string;
  /** Destination name/slug patterns that belong to this area. */
  match: RegExp;
  /** Months (1–12) when this area is in season. */
  bestMonths: number[];
};

export const TRAVEL_AREAS: TravelArea[] = [
  // Himachal
  { slug: "manali-kasol", name: "Manali–Kasol", state: "Himachal Pradesh", places: "Manali, Solang, Sissu, Kasol, Tosh, Kheerganga, Jibhi, Tirthan", match: /manali|solang|sissu|kasol|tosh|kheerganga|parvati|jibhi|tirthan|kullu|naggar|atal|malana/i, bestMonths: [1, 2, 3, 4, 5, 6, 9, 10, 11, 12] },
  { slug: "shimla", name: "Shimla belt", state: "Himachal Pradesh", places: "Shimla, Kufri, Narkanda, Chail, Kasauli", match: /shimla|kufri|narkanda|chail|kasauli|mashobra/i, bestMonths: [1, 2, 3, 4, 5, 6, 10, 11, 12] },
  { slug: "dharamshala", name: "Dharamshala belt", state: "Himachal Pradesh", places: "McLeodganj, Dharamshala, Triund, Bir Billing", match: /mcleod|dharamshala|dharamsala|triund|bir|billing|palampur/i, bestMonths: [3, 4, 5, 6, 9, 10, 11, 12] },
  { slug: "dalhousie", name: "Dalhousie", state: "Himachal Pradesh", places: "Dalhousie, Khajjiar", match: /dalhousie|khajjiar|chamba/i, bestMonths: [3, 4, 5, 6, 10, 11, 12] },
  { slug: "spiti", name: "Spiti", state: "Himachal Pradesh", places: "Kaza, Key, Chandratal, Kinnaur", match: /spiti|kaza|chandratal|kinnaur|kalpa|chitkul|sangla/i, bestMonths: [1, 2, 5, 6, 7, 8, 9, 10] },
  // Uttarakhand
  { slug: "rishikesh", name: "Rishikesh belt", state: "Uttarakhand", places: "Rishikesh, Haridwar, Mussoorie, Dhanaulti", match: /rishikesh|haridwar|mussoorie|dhanaulti|dehradun/i, bestMonths: [1, 2, 3, 4, 5, 9, 10, 11, 12] },
  { slug: "garhwal-treks", name: "Garhwal treks", state: "Uttarakhand", places: "Chopta, Tungnath, Auli, Kedarkantha, Kedarnath", match: /chopta|tungnath|auli|kedarkantha|kedarnath|har ki dun|valley of flowers|joshimath|badrinath/i, bestMonths: [1, 2, 3, 4, 5, 6, 9, 10, 11, 12] },
  { slug: "kumaon", name: "Kumaon", state: "Uttarakhand", places: "Nainital, Bhimtal, Mukteshwar, Jim Corbett", match: /nainital|bhimtal|mukteshwar|corbett|almora|ranikhet|kausani/i, bestMonths: [1, 2, 3, 4, 5, 6, 10, 11, 12] },
  { slug: "weekend-hills", name: "Weekend hills", state: "Uttarakhand", places: "Lansdowne, Kanatal", match: /lansdowne|kanatal|chakrata/i, bestMonths: [1, 2, 3, 4, 5, 6, 9, 10, 11, 12] },
  // J&K / Ladakh
  { slug: "kashmir", name: "Kashmir", state: "Jammu and Kashmir", places: "Srinagar, Gulmarg, Pahalgam, Sonmarg", match: /kashmir|srinagar|gulmarg|pahalgam|sonmarg|dal lake/i, bestMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12] },
  { slug: "ladakh", name: "Ladakh", state: "Ladakh", places: "Leh, Nubra, Pangong, Chadar trek", match: /ladakh|leh|nubra|pangong|zanskar|chadar/i, bestMonths: [1, 2, 5, 6, 7, 8, 9] },
  // Rajasthan
  { slug: "jaipur", name: "Jaipur belt", state: "Rajasthan", places: "Jaipur, Pushkar, Ajmer", match: /jaipur|pushkar|ajmer/i, bestMonths: [1, 2, 3, 10, 11, 12] },
  { slug: "udaipur", name: "Udaipur belt", state: "Rajasthan", places: "Udaipur, Mount Abu, Kumbhalgarh", match: /udaipur|mount abu|kumbhalgarh|chittorgarh/i, bestMonths: [1, 2, 3, 8, 9, 10, 11, 12] },
  { slug: "desert", name: "Desert", state: "Rajasthan", places: "Jaisalmer, Jodhpur", match: /jaisalmer|jodhpur|sam dunes|bikaner/i, bestMonths: [1, 2, 10, 11, 12] },
  // Coast
  { slug: "goa", name: "Goa", state: "Goa", places: "North Goa, South Goa, Gokarna", match: /goa|gokarna|palolem|anjuna/i, bestMonths: [1, 2, 3, 10, 11, 12] },
  // Near Delhi
  { slug: "near-delhi", name: "Weekend escapes", state: "Near Delhi", places: "Agra, Vrindavan, Neemrana, Alwar–Sariska", match: /agra|mathura|vrindavan|neemrana|alwar|sariska|bharatpur/i, bestMonths: [1, 2, 3, 10, 11, 12] },
  { slug: "varanasi", name: "Varanasi", state: "Uttar Pradesh", places: "Varanasi, Prayagraj", match: /varanasi|banaras|benaras|prayagraj|allahabad/i, bestMonths: [1, 2, 3, 10, 11, 12] },
  // North-East
  { slug: "meghalaya", name: "Meghalaya", state: "North-East", places: "Shillong, Cherrapunji, Dawki", match: /meghalaya|shillong|cherrapunji|sohra|dawki/i, bestMonths: [3, 4, 5, 6, 9, 10, 11] },
  { slug: "sikkim", name: "Sikkim–Darjeeling", state: "North-East", places: "Gangtok, Darjeeling, Pelling", match: /sikkim|gangtok|darjeeling|pelling|lachung/i, bestMonths: [3, 4, 5, 10, 11, 12] },
];

const BY_SLUG = new Map(TRAVEL_AREAS.map((a) => [a.slug, a]));

export function areaBySlug(slug: string | null | undefined): TravelArea | null {
  return slug ? BY_SLUG.get(slug) ?? null : null;
}

/** The area a destination belongs to (by name and/or slug), or null. */
export function areaForDestination(name: string | null | undefined, slug?: string | null): TravelArea | null {
  const hay = `${name ?? ""} ${slug ?? ""}`.trim();
  if (!hay) return null;
  return TRAVEL_AREAS.find((a) => a.match.test(hay)) ?? null;
}

/** Stable grouping key: area slug, or the destination name itself when it
 * isn't in any area (so unknown places still group with themselves). */
export function areaKey(name: string | null | undefined, slug?: string | null): string {
  return areaForDestination(name, slug)?.slug ?? `place:${(name ?? "").trim().toLowerCase()}`;
}

export function inSeason(area: TravelArea | null, month: number): boolean {
  return !area || area.bestMonths.includes(month);
}

// ── Month + part of month ───────────────────────────────────────────────

export type MonthWindow = "any" | "early" | "mid" | "late";
export type TripLength = "weekend" | "short" | "week" | "long";

export const WINDOWS: { value: MonthWindow; label: string; hint: string }[] = [
  { value: "any", label: "Any time", hint: "Flexible within the month" },
  { value: "early", label: "Early", hint: "1st – 10th" },
  { value: "mid", label: "Mid", hint: "11th – 20th" },
  { value: "late", label: "Late", hint: "21st – end" },
];

export const LENGTHS: { value: TripLength; label: string; hint: string; min: number; max: number }[] = [
  { value: "weekend", label: "Weekend", hint: "2–3 days", min: 2, max: 3 },
  { value: "short", label: "Short trip", hint: "4–5 days", min: 4, max: 5 },
  { value: "week", label: "A week", hint: "6–8 days", min: 6, max: 8 },
  { value: "long", label: "Longer", hint: "9–14 days", min: 9, max: 14 },
];

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const pad = (n: number) => String(n).padStart(2, "0");
const lastDay = (y: number, m: number) => new Date(y, m, 0).getDate(); // m: 1–12
const isoOf = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;
export const todayIso = () => {
  const d = new Date();
  return isoOf(d.getFullYear(), d.getMonth() + 1, d.getDate());
};

/** "2026-12" for a Date, and the next N months starting this month. */
export function upcomingMonths(count = 12): { value: string; short: string; long: string; year: number; month: number }[] {
  const out = [];
  const d = new Date();
  d.setDate(1);
  for (let i = 0; i < count; i++) {
    const y = d.getFullYear();
    const m = d.getMonth() + 1;
    out.push({ value: `${y}-${pad(m)}`, short: MONTHS_SHORT[m - 1], long: `${MONTHS_LONG[m - 1]} ${y}`, year: y, month: m });
    d.setMonth(d.getMonth() + 1);
  }
  return out;
}

/** Calendar bounds of a window within a month (start never before today). */
export function windowRange(month: string, w: MonthWindow): { start: string; end: string } | null {
  const [y, m] = month.split("-").map(Number);
  if (!y || !m) return null;
  const eom = lastDay(y, m);
  const [s, e] = w === "early" ? [1, 10] : w === "mid" ? [11, 20] : w === "late" ? [21, eom] : [1, eom];
  const start = isoOf(y, m, s);
  const end = isoOf(y, m, e);
  const today = todayIso();
  if (end < today) return null; // window already over
  return { start: start < today ? today : start, end };
}

/**
 * Reads a stored availability window back as month + part of month.
 * Encoding (see windowRange): early ends on the 10th, mid on the 20th,
 * late/any on the month's last day; the start may be clamped to "today".
 * Returns null for legacy windows that don't follow this shape.
 */
export function readMonthWindow(start: string | null, end: string | null): { month: string; window: MonthWindow } | null {
  if (!start || !end) return null;
  const [sy, sm, sd] = start.split("-").map(Number);
  const [ey, em, ed] = end.split("-").map(Number);
  if (!sy || sy !== ey || sm !== em) return null;
  const month = `${ey}-${pad(em)}`;
  if (ed === 10 && sd <= 10) return { month, window: "early" };
  if (ed === 20 && sd >= 11) return { month, window: "mid" };
  if (ed === lastDay(ey, em)) return { month, window: sd >= 21 ? "late" : "any" };
  return null;
}

/** "December 2026", "Early Dec 2026", "Late Dec 2026 · New Year". */
export function formatMonthWindow(month: string, w: MonthWindow): string {
  const [y, m] = month.split("-").map(Number);
  if (w === "any") return `${MONTHS_LONG[m - 1]} ${y}`;
  const label = `${w === "early" ? "Early" : w === "mid" ? "Mid" : "Late"} ${MONTHS_SHORT[m - 1]} ${y}`;
  return w === "late" && m === 12 ? `${label} · New Year` : label;
}

export function lengthFromDuration(min: number | null, max: number | null): TripLength | null {
  const n = max ?? min;
  if (!n) return null;
  if (n <= 3) return "weekend";
  if (n <= 5) return "short";
  if (n <= 8) return "week";
  return "long";
}

/** Do two calendar ranges overlap (inclusive)? */
export function rangesOverlap(a: { start: string | null; end: string | null }, b: { start: string | null; end: string | null }): boolean {
  const as = a.start ?? "0000-01-01";
  const ae = a.end ?? "9999-12-31";
  const bs = b.start ?? "0000-01-01";
  const be = b.end ?? "9999-12-31";
  return as <= be && bs <= ae;
}
