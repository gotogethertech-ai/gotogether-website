import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { TripDetail, TripStatus } from "@/lib/trip-details";
import { formatAvailabilityWindow, formatDurationRange, formatFixedDates, formatPrice } from "@/lib/trip-dates";
import { bestCoverImage } from "@/lib/stock-photos";
import { fetchTrustFacts, trustLabel } from "@/lib/trust";

/**
 * Shape-only helpers shared between the client (lib/real-trip-details.ts)
 * and server (lib/real-trip-details-server.ts) trip readers. Deliberately
 * has NO import of either @/lib/supabase/client or @/lib/supabase/server —
 * the server client pulls in next/headers, which breaks the build the
 * moment anything importing it gets bundled into a Client Component (see
 * TripActionPanel.tsx). Splitting the shaping logic out here keeps that
 * import out of the client bundle entirely.
 */

export type SupaClient = SupabaseClient<Database>;

function mapStatus(status: Database["public"]["Enums"]["trip_status"], joined: number, max: number): TripStatus {
  if (status === "cancelled") return "cancelled";
  if (status === "completed") return "completed";
  if (status === "hidden" || status === "draft" || status === "deleted") return "closed";
  if (max > 0 && joined >= max) return "full";
  return "open";
}

function formatBudget(min: number | null, max: number | null): string {
  if (min && max && min !== max) return `₹${min.toLocaleString("en-IN")}–${max.toLocaleString("en-IN")}`;
  const n = max ?? min;
  return n ? `₹${n.toLocaleString("en-IN")}` : "";
}

export async function fetchTripDetail(supabase: SupaClient, id: string): Promise<TripDetail | null> {
  const { data: trip, error } = await supabase
    .from("trips")
    .select(
      "id, title, description, kind, status, cover_image_url, availability_start, availability_end, duration_min, duration_max, budget_min, budget_max, fixed_start_date, fixed_end_date, price, original_price, max_group_size, min_age, max_age, gender_restriction, organizer_id, company_id, price_breakdown, inclusions, exclusions, itinerary_days, itinerary_pdf_url, destinations(name, cover_image_url), users!trips_organizer_id_fkey(name, verification_status, avatar_url), companies(name, counsellor_phone)"
    )
    .eq("id", id)
    .maybeSingle();

  if (error || !trip) return null;

  const { count: membersJoined } = await supabase
    .from("trip_members")
    .select("id", { count: "exact", head: true })
    .eq("trip_id", id)
    .eq("status", "accepted");

  const { data: memberRows } = await supabase
    .from("trip_members")
    .select("user_id, joined_at, users(name, avatar_url)")
    .eq("trip_id", id)
    .eq("status", "accepted")
    .neq("user_id", trip.organizer_id)
    .order("joined_at", { ascending: true });

  // Real counts only — trips this organiser (or company) has published
  // that are live, running or completed; trust follows the "New traveller
  // until reviewed" rule (lib/trust.ts).
  const hostedQuery = supabase
    .from("trips")
    .select("id", { count: "exact", head: true })
    .in("status", ["live", "in_progress", "completed"]);
  const [trust, { count: hostedCount }] = await Promise.all([
    fetchTrustFacts(supabase, trip.organizer_id),
    trip.company_id ? hostedQuery.eq("company_id", trip.company_id) : hostedQuery.eq("organizer_id", trip.organizer_id),
  ]);

  const dest = Array.isArray(trip.destinations) ? trip.destinations[0] : trip.destinations;
  const organizer = Array.isArray(trip.users) ? trip.users[0] : trip.users;
  const company = Array.isArray(trip.companies) ? trip.companies[0] : trip.companies;
  const joined = membersJoined ?? 0;
  const isPartner = trip.kind === "verified_partner";
  // A partner trip can in principle exist without a company_id set (the
  // schema allows it), so this still falls back to the individual
  // organizer's own info rather than assuming company is present.
  const hasCompany = isPartner && !!trip.company_id && !!company;

  return {
    id: trip.id,
    destination: dest?.name ?? "—",
    region: dest?.name ? `${dest.name}, India` : "—",
    title: trip.title,
    dates: isPartner
      ? formatFixedDates(trip.fixed_start_date, trip.fixed_end_date)
      : formatAvailabilityWindow(trip.availability_start, trip.availability_end),
    duration: isPartner ? "" : formatDurationRange(trip.duration_min, trip.duration_max),
    tripType: "",
    budgetLabel: isPartner ? "Price" : "Estimated budget",
    budget: isPartner ? formatPrice(trip.price) ?? "" : formatBudget(trip.budget_min, trip.budget_max),
    priceValue: trip.price,
    originalPriceValue: trip.original_price,
    kind: isPartner ? "partner" : "community",
    status: mapStatus(trip.status, joined, trip.max_group_size),
    imgSrc: bestCoverImage({ tripCover: trip.cover_image_url, destinationCover: dest?.cover_image_url, destinationName: dest?.name }),
    organizer: hasCompany
      ? {
          kind: "company",
          id: trip.company_id ?? undefined,
          name: company?.name ?? "Travel Company",
          tripsHosted: hostedCount ?? 1,
          responseTime: "",
          verified: true,
        }
      : {
          kind: "individual",
          id: trip.organizer_id,
          name: organizer?.name ?? "Trip Organizer",
          avatarUrl: organizer?.avatar_url ?? null,
          tripsHosted: hostedCount ?? 1,
          responseTime: "",
          trustScore: trustLabel(trust.score),
          verified: organizer?.verification_status === "id_verified",
        },
    membersJoined: joined,
    membersMax: trip.max_group_size,
    members: (memberRows ?? []).map((m) => {
      const u = Array.isArray(m.users) ? m.users[0] : m.users;
      return { id: m.user_id, name: u?.name ?? "GoTogether Member", avatarUrl: u?.avatar_url ?? null };
    }),
    about: trip.description ?? "No description added yet.",
    minAge: trip.min_age,
    maxAge: trip.max_age,
    genderRestriction: trip.gender_restriction,
    deadlineDate: isPartner ? trip.fixed_end_date : trip.availability_end,
    windowStart: trip.availability_start,
    windowEnd: trip.availability_end,
    durationMin: trip.duration_min,
    datesConfirmed: !isPartner && !!trip.availability_start && trip.availability_start === trip.availability_end,
    companyId: hasCompany ? trip.company_id : undefined,
    companyCounsellorPhone: hasCompany ? company?.counsellor_phone ?? null : undefined,
    ...(isPartner
      ? {
          priceBreakdown: Array.isArray(trip.price_breakdown)
            ? (trip.price_breakdown as unknown as { label: string; amount: number | null }[])
            : undefined,
          inclusions: trip.inclusions ?? undefined,
          exclusions: trip.exclusions ?? undefined,
          itineraryDays: Array.isArray(trip.itinerary_days)
            ? (trip.itinerary_days as unknown as { day: string; title: string; text: string }[])
            : undefined,
          itineraryPdfUrl: trip.itinerary_pdf_url ?? undefined,
        }
      : {}),
  };
}
