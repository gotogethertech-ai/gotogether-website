import { Suspense } from "react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { ExploreClient } from "./ExploreClient";
import { unstable_cache } from "next/cache";
import { createPublicServerClient } from "@/lib/supabase/public-server";
import { fetchLiveTrips } from "@/lib/real-explore-shared";

// Cached server copy of the live trip list (60s) so Explore paints with
// results immediately instead of waiting for the browser to fetch them.
const getExploreTripsCached = unstable_cache(
  async () => {
    try {
      return await fetchLiveTrips(createPublicServerClient());
    } catch {
      return [];
    }
  },
  ["explore-trips"],
  { revalidate: 60 }
);

export const metadata = {
  title: "Explore Trips — GoTogether",
  description:
    "Search real trips already being planned from Delhi NCR, filter by budget, dates, trip type and more, and find your next travel companions.",
};

export default async function ExplorePage() {
  const initialTrips = await getExploreTripsCached();
  return (
    <>
      <Header activePath="/explore" />
      <main className="flex-1">
        <Suspense fallback={null}>
          <ExploreClient initialTrips={initialTrips} />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
