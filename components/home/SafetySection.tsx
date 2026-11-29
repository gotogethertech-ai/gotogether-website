import Link from "next/link";
import { SmartImage } from "@/components/ui/SmartImage";
import { Reveal } from "@/components/home/Reveal";
import { SectionHeading } from "@/components/home/SectionHeading";
import { PHOTOS } from "@/lib/stock-photos";

const LAYERS = [
  {
    icon: "🔐",
    title: "Real accounts",
    body: "Everyone signs in with a Google account and completes a profile with age and gender before joining or hosting a trip.",
  },
  {
    icon: "🪪",
    title: "ID verification badge",
    body: "Travellers can submit a government ID. Our team reviews it by hand and adds an ID-verified badge — documents are never shown publicly.",
  },
  {
    icon: "⭐",
    title: "Reviews after every trip",
    body: "Only people who actually travelled together can review each other, so feedback comes from real co-travellers.",
  },
  {
    icon: "📈",
    title: "Trust Score from trip history",
    body: "Built from reviews, completed trips and cancellations — with a clear breakdown on every profile. New members show “New traveller” until they have history.",
  },
  {
    icon: "👩",
    title: "Group preferences",
    body: "Hosts can set women-only or men-only groups and an age range, so you can pick trips where you'll feel comfortable.",
  },
  {
    icon: "🚩",
    title: "Report, block & real humans",
    body: "Report a profile, trip or post in two taps. A moderation team reviews every report, and WhatsApp support is one tap away.",
  },
];

/**
 * Trust & safety — explains the actual layers (all of which exist in the
 * product), with an explicit "not a safety guarantee" note. Replaces the
 * old section's illustrative 9.2 score card, which used invented numbers.
 */
export function SafetySection() {
  return (
    <section className="relative overflow-hidden bg-[oklch(20%_0.03_255)] py-20 text-white">
      <div aria-hidden className="pointer-events-none absolute -bottom-40 -left-40 h-[420px] w-[420px] rounded-full bg-[oklch(52%_0.18_255/0.35)] blur-3xl" />
      <div className="relative mx-auto grid max-w-(--section-max-width) items-start gap-12 px-5 sm:px-8 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <SectionHeading
            tone="dark"
            eyebrow="Trust & safety"
            title="Know who you're travelling with — before you go"
            body="Travelling with new people takes trust. Here's exactly how GoTogether helps you decide, with nothing overstated."
          />
          <Reveal scale className="relative hidden aspect-[4/3.2] overflow-hidden rounded-[28px] lg:block">
            <SmartImage src={PHOTOS.summitSolo.src} alt={PHOTOS.summitSolo.alt} fill sizes="480px" className="object-cover" />
            <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_50%,oklch(12%_0.03_255/0.7))]" />
            <div className="absolute bottom-5 left-5 rounded-2xl bg-white/95 p-4 text-text-primary shadow-xl backdrop-blur">
              <p className="mb-2 text-[11px] font-bold tracking-wide text-text-muted uppercase">What you see on a profile</p>
              <ul className="space-y-1.5 text-[13px] font-semibold">
                <li className="flex items-center gap-2"><span className="text-trust-fg">✓</span> Google account</li>
                <li className="flex items-center gap-2"><span className="text-trust-fg">✓</span> ID verified by our team</li>
                <li className="flex items-center gap-2"><span className="text-[oklch(70%_0.15_80)]">★</span> Reviews from co-travellers</li>
                <li className="flex items-center gap-2"><span className="text-primary">◎</span> Trust Score with breakdown</li>
              </ul>
            </div>
          </Reveal>
        </div>

        <div>
          <ul className="grid gap-4 sm:grid-cols-2">
            {LAYERS.map((l, i) => (
              <Reveal
                as="li"
                key={l.title}
                delay={i * 80}
                className="rounded-[20px] bg-white/[0.06] p-5 ring-1 ring-white/10 transition-colors hover:bg-white/[0.1]"
              >
                <span aria-hidden className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-[20px]">
                  {l.icon}
                </span>
                <h3 className="mb-1.5 font-display text-[16px] font-bold">{l.title}</h3>
                <p className="text-[13.5px] leading-relaxed text-white/70">{l.body}</p>
              </Reveal>
            ))}
          </ul>

          <Reveal className="mt-6 rounded-[20px] border border-[oklch(80%_0.12_70/0.4)] bg-[oklch(80%_0.12_70/0.08)] p-5">
            <p className="text-[13.5px] leading-relaxed text-white/85">
              <strong className="text-white">Please note:</strong> badges and Trust Scores reflect what members have
              shared and how past trips went on GoTogether. They are <strong className="text-white">not a background check
              or a safety guarantee</strong>. Chat first, meet in public, share your plans with family, and trust your
              instincts.
            </p>
            <Link href="/trust-safety" className="mt-3 inline-flex items-center gap-1 text-[13.5px] font-bold text-[oklch(85%_0.12_70)] hover:underline">
              Read our safety tips &rarr;
            </Link>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
