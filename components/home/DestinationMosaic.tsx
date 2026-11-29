import Link from "next/link";
import { SmartImage } from "@/components/ui/SmartImage";
import { Reveal } from "@/components/home/Reveal";
import { placeholderForDestination } from "@/lib/stock-photos";

export type MosaicDestination = {
  id: string;
  name: string;
  slug: string;
  tagline: string | null;
  image: string;
  liveTrips: number;
};

// Bento layout for up to 7 tiles on desktop: one hero tile + mixed sizes.
const SPANS = [
  "md:col-span-2 md:row-span-2",
  "md:col-span-1 md:row-span-1",
  "md:col-span-1 md:row-span-1",
  "md:col-span-1 md:row-span-2",
  "md:col-span-1 md:row-span-1",
  "md:col-span-2 md:row-span-1",
  "md:col-span-1 md:row-span-1",
];

/** Magazine-style destination grid with live trip counts. */
export function DestinationMosaic({ destinations }: { destinations: MosaicDestination[] }) {
  const items = destinations.slice(0, 7);
  return (
    <div className="grid auto-rows-[180px] grid-cols-2 gap-3 sm:gap-4 md:auto-rows-[200px] md:grid-cols-4">
      {items.map((d, i) => (
        <Reveal
          key={d.id}
          delay={i * 70}
          scale
          className={`${SPANS[i] ?? ""} ${i === 0 ? "col-span-2 row-span-2" : ""} relative`}
        >
          <Link
            href={`/destinations/${d.slug}`}
            className="group relative block h-full w-full overflow-hidden rounded-[22px] bg-surface-hover"
          >
            <SmartImage
              src={d.image}
              alt={d.name}
              fill
              sizes={i === 0 ? "(min-width: 768px) 50vw, 100vw" : "(min-width: 768px) 25vw, 50vw"}
              fallbackSrc={placeholderForDestination(d.name)}
              className="object-cover transition-transform duration-[900ms] ease-out group-hover:scale-110"
            />
            <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_40%,oklch(10%_0.03_255/0.8)_100%)] transition-opacity group-hover:opacity-90" />
            <div className="absolute right-4 bottom-4 left-4 text-white">
              <h3 className={`font-display font-bold leading-tight drop-shadow ${i === 0 ? "text-[30px]" : "text-[19px]"}`}>
                {d.name}
              </h3>
              {i === 0 && d.tagline && <p className="mt-1 line-clamp-2 max-w-[420px] text-[13.5px] text-white/85">{d.tagline}</p>}
              <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-white/20 px-2.5 py-1 text-[11.5px] font-semibold backdrop-blur-md">
                {d.liveTrips > 0 ? (
                  <>
                    <span className="h-1.5 w-1.5 rounded-full bg-[oklch(80%_0.18_145)]" />
                    {d.liveTrips} trip{d.liveTrips === 1 ? "" : "s"} open
                  </>
                ) : (
                  <>Plan the first trip &rarr;</>
                )}
              </p>
            </div>
          </Link>
        </Reveal>
      ))}
    </div>
  );
}
