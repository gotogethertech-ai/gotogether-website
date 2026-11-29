import { Header } from "@/components/Header";

/** Shimmering placeholders shown by route-level loading.tsx files. */
export function CardGridSkeleton({ count = 6, hero = true }: { count?: number; hero?: boolean }) {
  return (
    <>
      <Header />
      <div aria-busy="true" aria-label="Loading" className="flex-1">
        {hero && <div className="skeleton h-[180px] w-full" />}
        <div className="mx-auto max-w-(--section-max-width) px-5 py-8 sm:px-8">
          <div className="skeleton mb-6 h-10 w-[320px] max-w-full rounded-full" />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: count }).map((_, i) => (
              <div key={i} className="overflow-hidden rounded-[22px] ring-1 ring-border">
                <div className="skeleton aspect-[4/3]" />
                <div className="space-y-2.5 p-4">
                  <div className="skeleton h-4 w-3/4 rounded" />
                  <div className="skeleton h-3 w-1/2 rounded" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

export function DetailSkeleton() {
  return (
    <>
      <Header />
      <div
        aria-busy="true"
        aria-label="Loading"
        className="mx-auto w-full max-w-(--section-max-width) flex-1 px-5 pt-6 sm:px-8"
      >
        <div className="skeleton h-[260px] rounded-[24px] sm:h-[420px]" />
        <div className="grid gap-14 py-8 min-[900px]:grid-cols-[1.9fr_1fr]">
          <div className="space-y-3">
            <div className="skeleton h-4 w-32 rounded" />
            <div className="skeleton h-8 w-4/5 rounded" />
            <div className="skeleton h-4 w-2/3 rounded" />
            <div className="skeleton mt-6 h-24 w-full rounded-2xl" />
            <div className="skeleton h-24 w-full rounded-2xl" />
          </div>
          <div className="skeleton hidden h-[280px] rounded-[18px] min-[900px]:block" />
        </div>
      </div>
    </>
  );
}
