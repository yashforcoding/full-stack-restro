import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { Eyebrow } from '../ui/Eyebrow';
import { FlameMark } from '../ui/Logo';
import { Reveal } from '../ui/Reveal';

const PILLARS = [
  { number: '01', title: 'Live fire', copy: 'One hearth. No shortcuts.' },
  { number: '02', title: 'Radical seasonality', copy: 'The menu follows the market.' },
  { number: '03', title: 'Quiet hospitality', copy: 'Twenty-eight seats. Never rushed.' },
];

export function BrandStory() {
  const reduceMotion = useReducedMotion();

  return (
    <section
      id="story"
      aria-labelledby="story-title"
      className="relative scroll-mt-20 overflow-hidden bg-coal section-pad"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-40 top-10 h-[38rem] w-[38rem] rounded-full bg-[radial-gradient(circle,rgba(197,107,61,0.12)_0%,transparent_68%)]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-4 top-8 select-none font-serif text-[18vw] font-light leading-none text-cream/[0.025] lg:right-12 lg:top-12"
      >
        01
      </span>

      <div className="container-shell relative">
        <div className="grid items-center gap-20 lg:grid-cols-12 lg:gap-10 xl:gap-16">
          {/* Editorial image composition */}
          <div className="lg:col-span-6">
            <Reveal y={36}>
              <div className="relative mx-auto max-w-[540px] lg:mx-0">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -left-4 -top-4 h-full w-full border border-gold/25 sm:-left-6 sm:-top-6"
                />

                <div className="relative overflow-hidden bg-espresso">
                  <motion.img
                    src="/images/story-main.webp"
                    alt="Glazed, fire-grilled ribs sliced on a wooden board with heirloom tomatoes, house pickles and fries"
                    loading="lazy"
                    decoding="async"
                    width={1100}
                    height={1375}
                    initial={reduceMotion ? false : { scale: 1.09 }}
                    whileInView={{ scale: 1 }}
                    viewport={{ once: true, margin: '-10% 0px' }}
                    transition={{ duration: 1.6, ease: [0.22, 1, 0.36, 1] }}
                    className="aspect-[4/5] w-full object-cover"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/70 via-transparent to-ink/10"
                  />
                  <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4 sm:bottom-7 sm:left-7 sm:right-7">
                    <p className="text-[9px] font-medium uppercase tracking-ultra text-cream/70">
                      The hearth room · 19:42
                    </p>
                    <span className="font-serif text-lg font-light italic text-gold">
                      Est. 2014
                    </span>
                  </div>
                </div>

                <motion.div
                  initial={reduceMotion ? false : { opacity: 0, y: 26 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-10% 0px' }}
                  transition={{ duration: 1, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute -bottom-10 -right-3 w-[44%] border-[6px] border-coal shadow-[0_24px_60px_rgba(0,0,0,0.55)] sm:-right-6 lg:-right-10"
                >
                  <img
                    src="/images/story-inset.webp"
                    alt="A pizza blistering beside glowing embers inside the wood-fired oven"
                    loading="lazy"
                    decoding="async"
                    width={800}
                    height={600}
                    className="aspect-[4/3] w-full object-cover"
                  />
                </motion.div>

                <div className="absolute -top-10 right-6 hidden h-24 w-24 items-center justify-center rounded-full border border-gold/35 bg-coal/95 shadow-[0_10px_40px_rgba(0,0,0,0.4)] backdrop-blur-sm sm:flex lg:-right-7 lg:top-10">
                  <svg
                    viewBox="0 0 100 100"
                    className="absolute inset-0 h-full w-full animate-spin-slow"
                    aria-hidden="true"
                  >
                    <defs>
                      <path
                        id="story-seal-path"
                        d="M 50,50 m -37,0 a 37,37 0 1,1 74,0 a 37,37 0 1,1 -74,0"
                      />
                    </defs>
                    <text
                      fill="currentColor"
                      className="fill-gold/90"
                      style={{ fontSize: '8.3px', letterSpacing: '0.2em', fontWeight: 500 }}
                    >
                      <textPath href="#story-seal-path" startOffset="0%">
                        WOOD FIRED · SEASONAL · SINCE 2014 ·
                      </textPath>
                    </text>
                  </svg>
                  <FlameMark className="h-7 w-auto" />
                </div>
              </div>
            </Reveal>
          </div>

          {/* Story copy */}
          <div className="lg:col-span-6 lg:pl-6 xl:pl-12">
            <Reveal>
              <Eyebrow>01 — Our philosophy</Eyebrow>
            </Reveal>

            <Reveal delay={0.08}>
              <h2
                id="story-title"
                aria-label="Crafted by fire. Inspired by nature."
                className="mt-6 text-[clamp(2.55rem,5.2vw,5.1rem)] font-light uppercase leading-[0.95] tracking-[-0.02em] text-cream"
              >
                Crafted by fire.
                <span className="block italic text-gold">Inspired by nature.</span>
              </h2>
            </Reveal>

            <Reveal delay={0.14}>
              <p className="mt-8 max-w-xl font-serif text-[1.4rem] font-light italic leading-[1.45] text-cream/90 sm:text-[1.65rem]">
                “Fire is our first ingredient. Everything else follows.”
              </p>
            </Reveal>

            <Reveal delay={0.2}>
              <div className="mt-6 max-w-xl space-y-5 text-[15px] font-light leading-[1.85] text-cream/65">
                <p>
                  Ember &amp; Spice began with a single question: what happens when a dish is
                  stripped back to its most elemental? Our answer is fire — live, unhurried and
                  quietly primal. Every morning we lay the hearth with seasoned mango wood and
                  let the embers write the day’s menu.
                </p>
                <p>
                  Around that fire, a kitchen takes shape from small farms, coastal fishermen
                  and foragers within a day’s drive of Mumbai. Nothing arrives frozen, very
                  little is done by machine, and every plate leaves the pass with a trace of
                  smoke.
                </p>
              </div>
            </Reveal>

            <Reveal delay={0.26}>
              <div className="mt-10 grid grid-cols-1 gap-x-6 gap-y-5 border-y border-white/10 py-6 xs:grid-cols-3">
                {PILLARS.map((pillar) => (
                  <div key={pillar.number}>
                    <span className="font-serif text-sm italic text-copper">
                      {pillar.number}
                    </span>
                    <h3 className="mt-1.5 font-serif text-xl font-medium leading-tight text-cream">
                      {pillar.title}
                    </h3>
                    <p className="mt-1.5 text-[12.5px] font-light leading-relaxed text-smoke">
                      {pillar.copy}
                    </p>
                  </div>
                ))}
              </div>
            </Reveal>

            <Reveal delay={0.32}>
              <div className="mt-8 flex flex-wrap items-center justify-between gap-6">
                <a
                  href="#chef"
                  className="group inline-flex items-center gap-3 text-[10.5px] font-medium uppercase tracking-wider2 text-gold transition-colors hover:text-cream"
                >
                  <span className="link-underline pb-1">Meet the chef</span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-500 ease-luxe group-hover:translate-x-1.5"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                </a>
                <div className="text-right">
                  <p className="font-serif text-2xl font-light italic text-cream/90">
                    Aarav Mehra
                  </p>
                  <p className="mt-1 text-[9px] uppercase tracking-ultra text-smoke">
                    Founder &amp; Executive Chef
                  </p>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}
