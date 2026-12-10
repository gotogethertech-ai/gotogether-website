import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { OrganizerCard } from "@/components/trip/OrganizerCard";
import { MembersSection } from "@/components/trip/MembersSection";
import { ConditionalSection } from "@/components/trip/ConditionalSection";
import { TripActionPanelConnected } from "@/components/trip/TripRelationshipProvider";
import { TripStatusChip } from "@/components/trip/TripStatusChip";
import { getRealTripDetailServer } from "@/lib/real-trip-details-server";
import { genderRestrictionLabel, formatAgeRange } from "@/lib/trip-dates";
import { PriceTag } from "@/components/ui/PriceTag";
import { AvailabilityDateNotice } from "@/components/AvailabilityDateNotice";
import { UrgencyBadge } from "@/components/ui/UrgencyBadge";
import { TripGallery, type GalleryItem } from "@/components/trip/TripGallery";
import { DatePoll } from "@/components/trip/DatePoll";
import { PlanTogether } from "@/components/planning/PlanTogether";
import { PeopleAlsoGoing } from "@/components/partners/PeopleAlsoGoing";
import { getTripMediaServer } from "@/lib/trip-media-server";
import { placeholderForDestination } from "@/lib/stock-photos";
import { SITE_URL } from "@/lib/site";

// Real trip ids aren't known at build time — every /trips/[id] request is
// rendered on demand against the live database rather than a fixed set of
// pre-generated mock trip pages.
export const dynamicParams = true;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const trip = await getRealTripDetailServer(id);
  if (!trip) return { title: "Trip not found — GoTogether" };
  const description = (trip.about || `${trip.title} — a trip to ${trip.region} on GoTogether.`).slice(0, 200);
  return {
    title: `${trip.title} — GoTogether`,
    description,
    alternates: { canonical: `/trips/${trip.id}` },
    openGraph: {
      type: "website",
      title: trip.title,
      description,
      url: `/trips/${trip.id}`,
    },
    twitter: { card: "summary_large_image", title: trip.title, description },
  };
}

export default async function TripDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [trip, media] = await Promise.all([getRealTripDetailServer(id), getTripMediaServer(id)]);
  if (!trip) notFound();

  const destinationName = trip.region.replace(/, India$/, "");
  const fallbackSrc = placeholderForDestination(destinationName);
  const gallery: GalleryItem[] = media.length
    ? media.map((m) => ({ src: m.url, alt: m.caption ?? trip.title, type: m.type }))
    : [{ src: trip.imgSrc, alt: trip.region, type: "image" }];

  // Structured data so search engines can show the trip as a rich result.
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "TouristTrip",
    name: trip.title,
    description: trip.about,
    url: `${SITE_URL}/trips/${trip.id}`,
    image: gallery.filter((g) => g.type === "image").map((g) => (g.src.startsWith("http") ? g.src : `${SITE_URL}${g.src}`)),
    touristType: trip.kind === "partner" ? "Group tour" : "Community trip",
    itinerary: { "@type": "Place", name: trip.region },
    ...(trip.kind === "partner" && trip.priceValue
      ? { offers: { "@type": "Offer", price: trip.priceValue, priceCurrency: "INR", availability: "https://schema.org/InStock" } }
      : {}),
  };

  const ageRange = formatAgeRange(trip.minAge ?? null, trip.maxAge ?? null);
  const hasGroupRestriction = !!(trip.genderRestriction && trip.genderRestriction !== "any") || !!ageRange;

  const metaRow: string[] = [];
  if (trip.dates) {
    metaRow.push(
      trip.kind === "partner"
        ? `📅 ${trip.dates}`
        : `📅 ${trip.datesConfirmed ? "" : "When: "}${trip.dates}${trip.duration ? ` · ${trip.duration}` : ""}`
    );
  }
  if (trip.tripType) metaRow.push(`🎒 ${trip.tripType}`);
  if (hasGroupRestriction) {
    const parts = [genderRestrictionLabel(trip.genderRestriction)];
    if (ageRange) parts.push(`Age ${ageRange}`);
    metaRow.push(`👥 ${parts.join(" · ")}`);
  }

  return (
    <>
      <Header activePath="/explore" />
      <main className="flex-1 bg-surface">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
        />
        <div className="mx-auto max-w-(--section-max-width) px-5 pt-6 sm:px-8">
          <TripGallery items={gallery} fallbackSrc={fallbackSrc} />
        </div>

        <div className="mx-auto grid max-w-(--section-max-width) items-start gap-14 px-5 py-8 pb-20 sm:px-8 min-[900px]:grid-cols-[1.9fr_1fr]">
          {/* MAIN CONTENT */}
          <div className="max-w-[640px]">
            <div className="border-b border-border-divider pb-7">
              <div className="mb-1 text-[12.5px] text-text-muted">{trip.region}</div>
              <h1 className="mb-3 font-display text-[28px] leading-tight font-bold tracking-tight">
                {trip.title}
              </h1>
              {(metaRow.length > 0 || trip.deadlineDate) && (
                <div className="mb-2.5 flex flex-wrap items-center gap-4 text-[12.5px] text-text-tertiary">
                  {metaRow.map((m) => (
                    <div key={m}>{m}</div>
                  ))}
                  <UrgencyBadge
                    joinedCount={trip.membersJoined}
                    maxGroupSize={trip.membersMax}
                    deadlineDate={trip.deadlineDate}
                  />
                </div>
              )}
              {trip.kind === "community" && <AvailabilityDateNotice compact />}
              <div className="flex items-center gap-2.5">
                {trip.kind === "partner" && trip.priceValue ? (
                  <PriceTag price={trip.priceValue} originalPrice={trip.originalPriceValue} />
                ) : (
                  trip.budget && (
                    <div className="text-base font-bold text-text-secondary">
                      {trip.budget}{" "}
                      <span className="text-[11px] font-medium text-text-muted">estimated</span>
                    </div>
                  )
                )}
                <span
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[10px] font-bold ${
                    trip.kind === "partner"
                      ? "bg-partner-bg text-partner-fg"
                      : "bg-[oklch(94%_0.002_255)] text-text-tertiary"
                  }`}
                >
                  {trip.kind === "partner" ? "Verified Partner" : "Community Trip"}
                </span>
                <TripStatusChip tripId={trip.id} />
              </div>
              {trip.priceBreakdown && trip.priceBreakdown.length > 0 && (
                <div className="mt-3 flex flex-col gap-1">
                  {trip.priceBreakdown.map((row, i) => (
                    <div key={i} className="flex items-center justify-between text-[12px] text-text-tertiary">
                      <span>{row.label}</span>
                      {row.amount != null && <span className="font-semibold">₹{row.amount.toLocaleString("en-IN")}</span>}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <ConditionalSection title="Organized by">
              <OrganizerCard organizer={trip.organizer} />
            </ConditionalSection>

            <ConditionalSection title="Who's going">
              <MembersSection tripId={trip.id} joined={trip.membersJoined} max={trip.membersMax} members={trip.members} />
            </ConditionalSection>

            {trip.kind === "community" && (
              <ConditionalSection title={trip.datesConfirmed ? "Dates" : "Agree the dates"}>
                <DatePoll
                  tripId={trip.id}
                  windowStart={trip.windowStart ?? null}
                  windowEnd={trip.windowEnd ?? null}
                  durationMin={trip.durationMin ?? null}
                  confirmed={!!trip.datesConfirmed}
                />
              </ConditionalSection>
            )}

            {trip.kind === "community" && trip.organizer.id && (
              <div id="plan" className="scroll-mt-24">
                <ConditionalSection title="Plan together">
                  <PlanTogether tripId={trip.id} organizerId={trip.organizer.id} tripTitle={trip.title} />
                </ConditionalSection>
              </div>
            )}

            <ConditionalSection title="About this trip">
              <p className="text-[13.5px] leading-[1.75] text-text-secondary">
                {trip.about}
              </p>
            </ConditionalSection>

            <ConditionalSection
              title="Safety on GoTogether"
              last={
                !trip.groupPreferences &&
                !trip.itinerary &&
                !(trip.inclusions && trip.inclusions.length > 0) &&
                !(trip.exclusions && trip.exclusions.length > 0) &&
                !(trip.itineraryDays && trip.itineraryDays.length > 0) &&
                !trip.itineraryPdfUrl
              }
            >
              <div className="flex flex-col gap-2.5 text-[12.5px] text-text-secondary">
                <SafetyLine text="Everyone signs in with Google and completes a profile (age and gender) before joining. Look for the ID-verified badge — our team checks government ID by hand." />
                <SafetyLine text="Reviews come only from people who travelled together, and feed each traveller's Trust Score." />
                <SafetyLine text="Report or block anyone from their profile. Badges and scores aren't a background check — chat first and meet in public." />
              </div>
            </ConditionalSection>

            {trip.groupPreferences && (
              <ConditionalSection
                title="Group preferences"
                last={
                  !trip.itinerary &&
                  !(trip.inclusions && trip.inclusions.length > 0) &&
                  !(trip.exclusions && trip.exclusions.length > 0) &&
                  !(trip.itineraryDays && trip.itineraryDays.length > 0) &&
                  !trip.itineraryPdfUrl
                }
              >
                <div className="flex flex-wrap gap-2">
                  {trip.groupPreferences.map((p) => (
                    <span
                      key={p}
                      className="inline-flex items-center gap-1 rounded-md bg-[oklch(96%_0.004_255)] px-2.5 py-1 text-[10px] font-bold text-text-tertiary"
                    >
                      {p}
                    </span>
                  ))}
                </div>
              </ConditionalSection>
            )}

            {trip.itinerary && (
              <ConditionalSection
                title="Itinerary"
                last={
                  !(trip.inclusions && trip.inclusions.length > 0) &&
                  !(trip.exclusions && trip.exclusions.length > 0) &&
                  !(trip.itineraryDays && trip.itineraryDays.length > 0) &&
                  !trip.itineraryPdfUrl
                }
              >
                <div className="flex flex-col gap-3.5">
                  {trip.itinerary.map((day) => (
                    <div key={day.day} className="flex gap-3.5">
                      <div className="w-14 flex-none text-[12.5px] font-bold text-primary">
                        {day.day}
                      </div>
                      <div className="text-[12.5px] text-text-secondary">{day.text}</div>
                    </div>
                  ))}
                </div>
              </ConditionalSection>
            )}

            {((trip.inclusions && trip.inclusions.length > 0) || (trip.exclusions && trip.exclusions.length > 0)) && (
              <ConditionalSection
                title="What's included"
                last={!(trip.itineraryDays && trip.itineraryDays.length > 0) && !trip.itineraryPdfUrl}
              >
                <div className="grid grid-cols-1 gap-5 min-[500px]:grid-cols-2">
                  {trip.inclusions && trip.inclusions.length > 0 && (
                    <div>
                      <div className="mb-2 text-[11px] font-semibold tracking-wide text-text-tertiary uppercase">
                        Included
                      </div>
                      <ul className="flex flex-col gap-1.5">
                        {trip.inclusions.map((item) => (
                          <li key={item} className="flex items-start gap-1.5 text-[12.5px] text-text-secondary">
                            <span className="text-[oklch(45%_0.15_185)]">✓</span>
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {trip.exclusions && trip.exclusions.length > 0 && (
                    <div>
                      <div className="mb-2 text-[11px] font-semibold tracking-wide text-text-tertiary uppercase">
                        Not included
                      </div>
                      <ul className="flex flex-col gap-1.5">
                        {trip.exclusions.map((item) => (
                          <li key={item} className="flex items-start gap-1.5 text-[12.5px] text-text-secondary">
                            <span className="text-text-muted">✕</span>
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </ConditionalSection>
            )}

            {((trip.itineraryDays && trip.itineraryDays.length > 0) || trip.itineraryPdfUrl) && (
              <ConditionalSection title="Detailed itinerary" last>
                {trip.itineraryDays && trip.itineraryDays.length > 0 ? (
                  <ol className="relative ml-3 border-l-2 border-dashed border-[oklch(85%_0.05_255)]">
                    {trip.itineraryDays.map((day, i) => (
                      <li key={i} className="relative pb-6 pl-7 last:pb-0">
                        <span
                          aria-hidden
                          className="absolute top-0 -left-[15px] flex h-7 w-7 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-white ring-4 ring-surface"
                        >
                          {i + 1}
                        </span>
                        <div className="rounded-2xl bg-surface-alt p-4 ring-1 ring-border-divider">
                          <div className="mb-1 flex flex-wrap items-baseline gap-2">
                            <span className="text-[11.5px] font-bold tracking-wide text-primary uppercase">{day.day}</span>
                            {day.title && <span className="font-display text-[14.5px] font-bold text-text-primary">{day.title}</span>}
                          </div>
                          {day.text && <p className="text-[13px] leading-[1.7] text-text-secondary">{day.text}</p>}
                        </div>
                      </li>
                    ))}
                  </ol>
                ) : (
                  trip.itineraryPdfUrl && (
                    <a
                      href={trip.itineraryPdfUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2.5 rounded-xl border border-border-divider px-4 py-3 text-[12.5px] font-semibold text-primary hover:bg-surface-hover"
                    >
                      <span aria-hidden="true" className="text-lg">📄</span>
                      View the full itinerary (PDF)
                    </a>
                  )
                )}
              </ConditionalSection>
            )}
          </div>

          {/* STICKY ACTION PANEL */}
          <TripActionPanelConnected trip={trip} />
        </div>

        <PeopleAlsoGoing destination={destinationName} />

        <div className="mx-auto max-w-(--section-max-width) px-5 pb-8 sm:px-8">
          <Link
            href="/explore"
            className="text-sm font-semibold text-text-secondary hover:text-primary"
          >
            ← Back to Explore
          </Link>
        </div>
      </main>
      <Footer />
    </>
  );
}

function SafetyLine({ text }: { text: string }) {
  return (
    <div className="flex items-start gap-2">
      <span className="text-[oklch(45%_0.15_185)]">✓</span>
      {text}
    </div>
  );
}
