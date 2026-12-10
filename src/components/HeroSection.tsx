import { ArrowDown } from 'lucide-react';

export function HeroSection() {
  return (
    <section
      aria-label="VOXIRE Introduction"
      className="relative flex min-h-[calc(100vh-5.5rem)] flex-col justify-between py-12 sm:py-16 lg:py-20"
    >
      {/* Top Editorial Line */}
      <div className="voxire-hero-tagline flex items-center gap-3 text-xs font-semibold tracking-[0.18em] text-[#766A66] uppercase">
        <span className="h-2 w-2 rounded-full bg-[#E68057]" aria-hidden="true" />
        <span>Accessible PDF Reader &amp; Read-Aloud Companion</span>
      </div>

      {/* Oversized Brand Wordmark & Editorial Copy */}
      <div className="my-auto py-10 sm:py-14">
        <h1 className="voxire-hero-brand text-[clamp(4.25rem,17vw,11.5rem)] leading-[0.88] font-extrabold text-[#A2574F] select-none">
          VOXIRE
        </h1>

        <div className="mt-8 grid gap-6 border-t border-[#BF7587]/35 pt-8 lg:mt-10 lg:grid-cols-12 lg:items-end lg:gap-10">
          <p className="voxire-hero-tagline font-display text-2xl leading-snug font-semibold tracking-tight text-[#211C1D] sm:text-3xl lg:col-span-7 lg:text-[2.5rem]">
            Your documents, now have a voice.
          </p>

          <div className="voxire-hero-support flex flex-col gap-5 lg:col-span-5">
            <p className="text-base leading-relaxed text-[#766A66] sm:text-lg">
              Turn your PDFs into an effortless listening experience. Read less. Listen more.
              Understand better.
            </p>

            <div className="voxire-hero-cta flex flex-wrap items-center gap-4">
              <a
                href="#voxire-upload"
                className="inline-flex min-h-11 items-center gap-2.5 rounded-full bg-[#993A8B] px-6 py-3 text-sm font-semibold text-white shadow-md shadow-[#993A8B]/20 transition hover:bg-[#7D2D71] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#993A8B]"
              >
                <span>Bring your PDF to life</span>
                <ArrowDown className="h-4 w-4" aria-hidden="true" />
              </a>
              <span className="text-xs font-medium text-[#766A66]">
                Local browser processing · No account required
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Subtle Dusk Footer Rule */}
      <div className="voxire-hero-cta flex items-center justify-between border-t border-[#BF7587]/25 pt-5 text-xs text-[#766A66]">
        <span>Desert Dusk Edition</span>
        <span className="inline-flex items-center gap-2">
          <span className="h-1.5 w-8 rounded-full bg-gradient-to-r from-[#E68057] via-[#BF7587] to-[#993A8B]" />
          Scroll to upload
        </span>
      </div>
    </section>
  );
}

