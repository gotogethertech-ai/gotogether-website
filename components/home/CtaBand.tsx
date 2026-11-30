import Link from "next/link";
import { SmartImage } from "@/components/ui/SmartImage";
import { Reveal } from "@/components/home/Reveal";
import { PHOTOS } from "@/lib/stock-photos";

/** Closing call-to-action over a campfire photo. */
export function CtaBand() {
  return (
    <section className="mx-auto max-w-(--section-max-width) px-5 py-16 sm:px-8">
      <Reveal scale className="relative isolate overflow-hidden rounded-[32px] px-6 py-16 text-center text-white sm:px-12 sm:py-20">
        <SmartImage
          src={PHOTOS.campfireThree.src}
          alt=""
          fill
          sizes="(min-width: 1200px) 1200px, 100vw"
          className="-z-10 object-cover"
          fallbackSrc="/placeholders/scenic.svg"
        />
        <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(135deg,oklch(25%_0.08_265/0.88),oklch(30%_0.1_30/0.7))]" />
        <h2 className="mx-auto max-w-[680px] font-display text-[32px] leading-[1.1] font-bold tracking-tight sm:text-[44px]">
          Your next trip is better with people.
        </h2>
        <p className="mx-auto mt-4 max-w-[540px] text-[15.5px] leading-relaxed text-white/85">
          Publish a trip in under two minutes, or tell travellers where you want to go and let them find you.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            href="/create-trip"
            className="rounded-full bg-accent px-7 py-3.5 text-[15px] font-bold text-white shadow-[0_12px_30px_-10px_oklch(68%_0.17_45/0.7)] transition-transform hover:scale-[1.03]"
          >
            + Create a trip
          </Link>
          <Link
            href="/travel-partners/new"
            className="rounded-full bg-white/15 px-7 py-3.5 text-[15px] font-bold text-white ring-1 ring-white/40 backdrop-blur-md transition-colors hover:bg-white/25"
          >
            Post where you want to go
          </Link>
        </div>
      </Reveal>
    </section>
  );
}
