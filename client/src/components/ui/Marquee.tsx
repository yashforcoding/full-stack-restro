import { MARQUEE_ITEMS } from '../../data/constants';

export function Marquee() {
  const items = [...MARQUEE_ITEMS, ...MARQUEE_ITEMS];

  return (
    <div
      className="relative overflow-hidden border-y border-white/[0.07] bg-coal py-5"
      aria-label="The Ember & Spice philosophy"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-coal to-transparent sm:w-32"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-coal to-transparent sm:w-32"
      />
      <div className="flex w-max animate-marquee hover:[animation-play-state:paused]">
        {[0, 1].map((copy) => (
          <div key={copy} className="flex shrink-0 items-center" aria-hidden={copy === 1}>
            {items.map((item, index) => (
              <span
                key={`${copy}-${item}-${index}`}
                className="flex items-center gap-8 whitespace-nowrap px-8 font-serif text-base italic tracking-wide text-cream/60 sm:text-lg"
              >
                {item}
                <span className="inline-block h-1 w-1 rotate-45 bg-copper" />
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
