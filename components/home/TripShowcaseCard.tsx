import Link from "next/link";
import { SmartImage } from "@/components/ui/SmartImage";
import { placeholderForDestination } from "@/lib/stock-photos";
import { formatAgeRange, genderRestrictionLabel } from "@/lib/trip-dates";
import type { ShowcaseTrip } from "@/lib/home-data-server";

function startLabel(days: number | null): string | null {
  if (days === null) return null;
  if (days < 0) return null;
  if (days === 0) return "Starts today";
  if (days === 1) return "Starts tomorrow";
  if (days <= 21) return `Starts in ${days} days`;
  return null;
}

function priceLine(t: ShowcaseTrip): { main: string; sub: string } {
  const fmt = (n: number) => `₹${n.toLocaleString("en-IN")}`;
  if (t.type === "partner" && t.price) return { main: fmt(t.price), sub: "per person" };
  if (t.budgetMin && t.budgetMax && t.budgetMin !== t.budgetMax)
    return { main: `${fmt(t.budgetMin)}–${fmt(t.budgetMax).replace("₹", "")}`, sub: "est. per person" };
  if (t.budgetMin || t.budgetMax) return { main: fmt((t.budgetMin || t.budgetMax)!), sub: "est. per person" };
  return { main: t.budget || "—", sub: "" };
}

/**
 * Large, photo-led trip card for the homepage rails: full-bleed cover with
 * a gradient, destination + countdown chips over the photo, price and
 * spots-left up front, organiser avatar and badges at the bottom. Lifts and
 * zooms its photo on hover.
 */
export function TripShowcaseCard({ trip, priority = false }: { trip: ShowcaseTrip; priority?: boolean }) {
  const isPartner = trip.type === "partner";
  const { main, sub } = priceLine(trip);
  const start = startLabel(trip.daysToStart);
  const spots = trip.spotsLeft;
  const ageRange = formatAgeRange(trip.minAge ?? null, trip.maxAge ?? null);
  const gender = trip.genderRestriction && trip.genderRestriction !== "any" ? genderRestrictionLabel(trip.genderRestriction) : null;
  const discount =
    isPartner && trip.price && trip.originalPrice && trip.originalPrice > trip.price
      ? Math.round(((trip.originalPrice - trip.price) / trip.originalPrice) * 100)
      : null;

  return (
    <Link
      href={`/trips/${trip.id}`}
      className="group block h-full overflow-hidden rounded-[22px] bg-surface shadow-[0_1px_2px_oklch(20%_0.02_255/0.06),0_8px_24px_-12px_oklch(20%_0.02_255/0.18)] ring-1 ring-border/70 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[0_24px_48px_-18px_oklch(20%_0.04_255/0.38)]"
    >
      <div className="relative aspect-[4/3.1] w-full overflow-hidden bg-surface-hover">
        <SmartImage
          src={trip.imgSrc}
          alt={`${trip.title} — ${trip.destination}`}
          fill
          sizes="(min-width: 1100px) 380px, (min-width: 640px) 45vw, 82vw"
          preload={priority}
          fallbackSrc={placeholderForDestination(trip.destination)}
          className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.07]"
        />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,oklch(10%_0.02_255/0.35)_0%,transparent_30%,transparent_55%,oklch(10%_0.02_255/0.75)_100%)]" />

        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-bold text-text-primary backdrop-blur">
            📍 {trip.destination}
          </span>
          {isPartner && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[oklch(68%_0.17_45)] px-2.5 py-1 text-[11px] font-bold text-white">
              ✓ Verified partner
            </span>
          )}
        </div>

        {(start || (spots !== null && spots > 0 && spots <= 4)) && (
          <div className="absolute top-3 right-3 flex flex-col items-end gap-1.5">
            {start && (
              <span className="rounded-full bg-[oklch(25%_0.03_255/0.75)] px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur">
                ⏳ {start}
              </span>
            )}
            {spots !== null && spots > 0 && spots <= 4 && (
              <span className="rounded-full bg-[oklch(60%_0.2_25)] px-2.5 py-1 text-[11px] font-bold text-white">
                🔥 Only {spots} spot{spots === 1 ? "" : "s"} left
              </span>
            )}
          </div>
        )}

        <div className="absolute right-4 bottom-3 left-4 text-white">
          <h3 className="line-clamp-2 font-display text-[19px] leading-snug font-bold drop-shadow">{trip.title}</h3>
          <p className="mt-0.5 text-[12.5px] text-white/85">{trip.dates}</p>
        </div>
      </div>

      <div className="flex items-end justify-between gap-3 px-4 pt-3.5 pb-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="relative h-9 w-9 flex-none overflow-hidden rounded-full bg-surface-avatar ring-2 ring-white">
            {trip.organizerAvatarUrl ? (
              <SmartImage src={trip.organizerAvatarUrl} alt="" fill sizes="36px" className="object-cover" />
            ) : (
              <span className="flex h-full w-full items-center justify-center text-[12px] font-bold text-text-secondary">
                {trip.organizer.slice(0, 1).toUpperCase()}
              </span>
            )}
          </div>
          <div className="min-w-0">
            <p className="truncate text-[12.5px] font-semibold text-text-primary">
              {isPartner ? trip.organizer : `Hosted by ${trip.organizer.split(" ")[0]}`}
              {trip.organizerIdVerified && !isPartner && (
                <span title="ID verified" className="ml-1 text-trust-fg">
                  ✓
                </span>
              )}
            </p>
            <p className="truncate text-[11.5px] text-text-muted">
              {trip.joinedCount ?? 0}/{trip.maxGroupSize ?? "—"} joined
              {gender ? ` · ${gender}` : ""}
              {ageRange ? ` · ${ageRange}` : ""}
            </p>
          </div>
        </div>
        <div className="flex-none text-right">
          {discount && (
            <span className="mb-0.5 inline-block rounded bg-trust-bg px-1.5 text-[10px] font-bold text-trust-fg">
              {discount}% off
            </span>
          )}
          <p className="font-display text-[17px] leading-none font-bold text-text-primary">{main}</p>
          {sub && <p className="mt-1 text-[10.5px] text-text-muted">{sub}</p>}
        </div>
      </div>
    </Link>
  );
}
