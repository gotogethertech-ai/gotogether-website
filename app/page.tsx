import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { AccentButton } from "@/components/ui/Button";
import { PastTripCard } from "@/components/ui/PastTripCard";
import { TripTypesSection } from "@/components/TripTypesSection";
import { AvailabilityDateNotice } from "@/components/AvailabilityDateNotice";
import { HeroSection } from "@/components/home/HeroSection";
import { PartnerMarquee } from "@/components/home/PartnerMarquee";
import { SectionHeading } from "@/components/home/SectionHeading";
import { Carousel } from "@/components/home/Carousel";
import { TripShowcaseCard } from "@/components/home/TripShowcaseCard";
import { DestinationMosaic, type MosaicDestination } from "@/components/home/DestinationMosaic";
import { HowItWorks } from "@/components/home/HowItWorks";
import { ClicksShowcase } from "@/components/home/ClicksShowcase";
import { SafetySection } from "@/components/home/SafetySection";
import { TestimonialCarousel } from "@/components/home/TestimonialCarousel";
import { CtaBand } from "@/components/home/CtaBand";
import { Reveal } from "@/components/home/Reveal";
import { PartnersTeaser } from "@/components/home/PartnersTeaser";
import { MyTripsPlanning } from "@/components/planning/MyTripsPlanning";
import { getActiveDestinations } from "@/lib/destinations-server";
import { getPublishedTestimonials } from "@/lib/testimonials-server";
import { getRecentCompletedTrips } from "@/lib/real-past-trips";
import { getSiteSetting } from "@/lib/site-settings-server";
import {
  getHomeStats,
  getHomeTrips,
  getRecentClicks,
  getPartnerCompanies,
  destinationCover,
} from "@/lib/home-data-server";
import { getOpenTravelPlansPreview } from "@/lib/travel-plans-server";
import { PHOTOS } from "@/lib/stock-photos";

// Below these counts a section stays hidden rather than showing a sparse,
// unconvincing rail (no fake filler — every card on this page is real).
const MIN_PAST_TRIPS_TO_SHOW = 3;
const MIN_RAIL = 2;
const MIN_CLICKS = 4;
const MIN_PARTNER_LOGOS = 3;

export default async function Home() {
  const [stats, trips, destinations, testimonials, pastTrips, clicks, companies, heroVideo, plans] =
    await Promise.all([
      getHomeStats(),
      getHomeTrips(),
      getActiveDestinations().catch(() => []),
      getPublishedTestimonials().catch(() => []),
      getRecentCompletedTrips().catch(() => []),
      getRecentClicks(10),
      getPartnerCompanies(),
      getSiteSetting("hero_video_url"),
      getOpenTravelPlansPreview(6),
    ]);

  const mosaic: MosaicDestination[] = destinations
    .map((d) => ({
      id: d.id,
      name: d.name,
      slug: d.slug,
      tagline: d.tagline ?? d.description,
      image: destinationCover(d),
      liveTrips: trips.countsByDestination[d.name] ?? 0,
    }))
    .sort((a, b) => b.liveTrips - a.liveTrips);

  return (
    <>
      <Header activePath="/" />
      <main className="flex-1">
        <MyTripsPlanning className="pt-6 pb-2" />
        <HeroSection stats={stats} videoUrl={heroVideo} />

        {companies.length >= MIN_PARTNER_LOGOS && <PartnerMarquee companies={companies} />}

        {/* TRIPS OPEN TO JOIN */}
        <section id="trips" className="mx-auto max-w-(--section-max-width) scroll-mt-20 px-5 pt-20 pb-8 sm:px-8">
          <AvailabilityDateNotice />
          <SectionHeading
            eyebrow="Live right now"
            title="Trips open to join"
            body="Real trips planned by travellers and verified travel companies. Tap one to see the plan, the people going and the price."
            action={{ href: "/explore", label: "View all trips" }}
          />
          {trips.featured.length === 0 ? (
            <Reveal className="rounded-[28px] bg-surface-tint px-6 py-14 text-center">
              <p className="mb-2 font-display text-[20px] font-bold">No open trips right now</p>
              <p className="mx-auto mb-5 max-w-[420px] text-[14px] text-text-tertiary">
                Be the first — publish a trip and we&apos;ll help travellers find it.
              </p>
              <AccentButton href="/create-trip">+ Create a Trip</AccentButton>
            </Reveal>
          ) : (
            <Carousel label="Trips open to join">
              {trips.featured.map((t, i) => (
                <TripShowcaseCard key={t.id} trip={t} priority={i === 0} />
              ))}
            </Carousel>
          )}
        </section>

        {/* LEAVING SOON */}
        {trips.leavingSoon.length >= MIN_RAIL && (
          <section className="mx-auto max-w-(--section-max-width) px-5 py-10 sm:px-8">
            <SectionHeading
              eyebrow="⏳ Leaving soon"
              title="Pack your bags — these leave in the next few weeks"
              action={{ href: "/explore?sort=leaving-soon", label: "See all departures" }}
            />
            <Carousel label="Trips leaving soon">
              {trips.leavingSoon.map((t) => (
                <TripShowcaseCard key={t.id} trip={t} />
              ))}
            </Carousel>
          </section>
        )}

        {/* DESTINATIONS */}
        {mosaic.length > 0 && (
          <section className="mx-auto max-w-(--section-max-width) px-5 py-16 sm:px-8">
            <SectionHeading
              eyebrow="Where travellers are headed"
              title="Pick a place. We'll find you the people."
              action={{ href: "/destinations", label: "All destinations" }}
            />
            <DestinationMosaic destinations={mosaic} />
          </section>
        )}

        <HowItWorks />

        {/* WEEKEND TRIPS */}
        {trips.weekend.length >= MIN_RAIL && (
          <section className="mx-auto max-w-(--section-max-width) px-5 py-16 sm:px-8">
            <SectionHeading
              eyebrow="Short on leave?"
              title="Weekend trips from Delhi NCR"
              body="Three days or less — leave Friday night, back for Monday."
              action={{ href: "/explore", label: "Browse all" }}
            />
            <Carousel label="Weekend trips">
              {trips.weekend.map((t) => (
                <TripShowcaseCard key={t.id} trip={t} />
              ))}
            </Carousel>
          </section>
        )}

        <PartnersTeaser plans={plans} />

        <TripTypesSection />

        {/* VERIFIED PARTNER TRIPS */}
        {trips.partners.length > 0 && (
          <section className="mx-auto max-w-(--section-max-width) px-5 py-16 sm:px-8">
            <SectionHeading
              eyebrow="Verified partner trips"
              title="Fixed price. Confirmed departure. Run by pros."
              body="Trips organised by travel companies our team has verified."
              action={{ href: "/travel-companies", label: "Are you a travel company?" }}
            />
            <Carousel label="Verified partner trips">
              {trips.partners.map((t) => (
                <TripShowcaseCard key={t.id} trip={t} />
              ))}
            </Carousel>
          </section>
        )}

        {clicks.length >= MIN_CLICKS && <ClicksShowcase clicks={clicks} />}

        <SafetySection />

        {/* PAST TRIPS */}
        {pastTrips.length >= MIN_PAST_TRIPS_TO_SHOW && (
          <section className="mx-auto max-w-(--section-max-width) px-5 py-16 sm:px-8">
            <SectionHeading
              eyebrow="Proof it works"
              title="Trips that already happened on GoTogether"
              body="Real trips, wrapped up by real organisers."
            />
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {pastTrips.map((trip, i) => (
                <Reveal key={trip.id} delay={i * 60}>
                  <PastTripCard trip={trip} />
                </Reveal>
              ))}
            </div>
          </section>
        )}

        <TestimonialCarousel
          testimonials={testimonials}
          backdrops={[PHOTOS.pangong, PHOTOS.kashmirShikara, PHOTOS.goaPalms, PHOTOS.spitiVillage]}
        />

        <CtaBand />
      </main>
      <Footer />
    </>
  );
}
