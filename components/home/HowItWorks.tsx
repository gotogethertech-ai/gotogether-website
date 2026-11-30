import { SmartImage } from "@/components/ui/SmartImage";
import { Reveal } from "@/components/home/Reveal";
import { SectionHeading } from "@/components/home/SectionHeading";
import { PHOTOS } from "@/lib/stock-photos";

const STEPS = [
  {
    n: "01",
    title: "Find your trip — or your people",
    body: "Browse trips already being planned, or post where you want to go and see who else is heading there around the same dates.",
    photo: PHOTOS.trailMountain,
    color: "oklch(62% 0.17 255)",
  },
  {
    n: "02",
    title: "Chat before you commit",
    body: "Check profiles, ID badges and reviews. Once you're accepted, plan budget, stays and plans together in the trip's group chat.",
    photo: PHOTOS.friendsSelfieTent,
    color: "oklch(62% 0.12 185)",
  },
  {
    n: "03",
    title: "Travel together, make memories",
    body: "Go. Then share your Clicks, review your co-travellers, and watch your travel map grow trip after trip.",
    photo: PHOTOS.campValley,
    color: "oklch(68% 0.17 45)",
  },
];

/** Three photo-led steps joined by a route line that draws in on scroll. */
export function HowItWorks() {
  return (
    <section className="relative overflow-hidden bg-surface-alt py-20">
      <div className="mx-auto max-w-(--section-max-width) px-5 sm:px-8">
        <SectionHeading
          eyebrow="How it works"
          title={<>Travel with people,<br className="hidden sm:block" /> not just a booking</>}
          align="center"
        />

        <Reveal className="relative">
          {/* Dotted travel route connecting the three steps (desktop). */}
          <svg
            aria-hidden
            className="pointer-events-none absolute top-[110px] left-0 hidden h-[60px] w-full md:block"
            viewBox="0 0 1200 60"
            preserveAspectRatio="none"
          >
            <path
              d="M120 40 C 320 -10, 480 70, 600 30 S 900 -10, 1080 40"
              fill="none"
              stroke="oklch(70% 0.1 255)"
              strokeWidth="2.5"
              className="draw-line"
              pathLength={1000}
            />
          </svg>

          <ol className="relative grid gap-10 md:grid-cols-3 md:gap-8">
            {STEPS.map((s, i) => (
              <Reveal as="li" key={s.n} delay={150 + i * 180} className="text-center">
                <div className="relative mx-auto mb-6 h-[220px] w-full max-w-[320px]">
                  <div className="absolute inset-0 overflow-hidden rounded-[28px] shadow-[0_20px_40px_-20px_oklch(20%_0.04_255/0.45)]">
                    <SmartImage
                      src={s.photo.src}
                      alt={s.photo.alt}
                      fill
                      sizes="320px"
                      className="object-cover transition-transform duration-700 hover:scale-105"
                    />
                  </div>
                  <span
                    className="absolute -bottom-5 left-1/2 flex h-12 w-12 -translate-x-1/2 items-center justify-center rounded-full font-display text-[15px] font-bold text-white ring-4 ring-surface-alt"
                    style={{ background: s.color }}
                  >
                    {s.n}
                  </span>
                </div>
                <h3 className="mt-8 mb-2 font-display text-[19px] font-bold">{s.title}</h3>
                <p className="mx-auto max-w-[320px] text-[14px] leading-relaxed text-text-tertiary">{s.body}</p>
              </Reveal>
            ))}
          </ol>
        </Reveal>
      </div>
    </section>
  );
}
