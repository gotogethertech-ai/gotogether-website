import { createPublicServerClient } from "@/lib/supabase/public-server";
import { ogCard, photoDataUrl, OG_SIZE } from "@/lib/og";
import { stockPhotoForDestination } from "@/lib/stock-photos";
import { formatFixedDates, formatAvailabilityWindow, formatPrice } from "@/lib/trip-dates";

export const alt = "Trip on GoTogether";
export const size = OG_SIZE;
export const contentType = "image/png";

/** Share card for a trip link (WhatsApp, Instagram DMs, X, LinkedIn…). */
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let title = "A trip on GoTogether";
  let place = "India";
  let dates = "";
  let badge: string | null = null;
  let cover: string | null = null;
  try {
    const supabase = createPublicServerClient();
    const { data: t } = await supabase
      .from("trips")
      .select("title, kind, cover_image_url, price, budget_min, max_group_size, fixed_start_date, fixed_end_date, availability_start, availability_end, destinations(name, cover_image_url)")
      .eq("id", id)
      .maybeSingle();
    if (t) {
      const dest = Array.isArray(t.destinations) ? t.destinations[0] : t.destinations;
      title = t.title;
      place = dest?.name ?? place;
      dates = t.kind === "verified_partner" ? formatFixedDates(t.fixed_start_date, t.fixed_end_date) : `Available ${formatAvailabilityWindow(t.availability_start, t.availability_end)}`;
      const price = t.kind === "verified_partner" ? formatPrice(t.price) : t.budget_min ? `from ${formatPrice(t.budget_min)}` : null;
      badge = price ? `${price} per person` : `Group of ${t.max_group_size}`;
      cover = t.cover_image_url || dest?.cover_image_url || stockPhotoForDestination(dest?.name)?.src || null;
    }
  } catch {
    // fall through to the generic card
  }
  const photo = await photoDataUrl(cover);
  return ogCard({ photo, eyebrow: `📍 ${place}`, title, lines: dates ? [dates] : [], badge });
}
