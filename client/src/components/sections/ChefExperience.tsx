import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Flame, Leaf, Wine } from 'lucide-react';
import { Eyebrow } from '../ui/Eyebrow';
import { Reveal } from '../ui/Reveal';

const CREDOS = [
  {
    icon: Flame,
    title: 'One hearth, no gas',
    copy: 'Every plate meets live fire, embers or clay.',
  },
  {
    icon: Leaf,
    title: 'Farm-led & waste-free',
    copy: 'Trim, peel and stalk become stocks, ferments and desserts.',
  },
  {
    icon: Wine,
    title: 'Small-grower wine',
    copy: 'Low-intervention bottles chosen to sit beside smoke.',
  },
];

export function ChefExperience() {
  const reduceMotion = useReducedMotion();

  return (
    <section
      id="chef"
      aria-labelledby="chef-title"
      className="relative scroll-mt-20 overflow-hidden bg-ink section-pad"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-40 top-1/2 h-[42rem] w-[42rem] -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(197,107,61,0.14)_0%,transparent_66%)]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-6 left-4 select-none font-serif text-[18vw] font-light leading-none text-cream/[0.025] lg:left-10"
      >
        04
      </span>

      <div className="container-shell relative">
        <div className="grid items-center gap-16 lg:grid-cols-12 lg:gap-12 xl:gap-20">
          {/* Portrait */}
          <div className="lg:col-span-5">
            <Reveal y={36}>
              <div className="relative mx-auto max-w-[500px] lg:mx-0">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-5 -right-5 h-full w-full border border-copper/35"
                />

                <div className="relative overflow-hidden bg-espresso">
                  <motion.img
                    src="/images/chef-portrait.webp"
                    alt="Chef Aarav Mehra plating a dish beneath copper heat lamps in the Ember & Spice kitchen"
                    loading="lazy"
                    decoding="async"
                    width={1000}
                    height={1250}
                    initial={reduceMotion ? false : { scale: 1.08 }}
                    whileInView={{ scale: 1 }}
                    viewport={{ once: true, margin: '-10% 0px' }}
                    transition={{ duration: 1.6, ease: [0.22, 1, 0.36, 1] }}
                    className="aspect-[4/5] w-full object-cover"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink via-ink/15 to-ink/10"
                  />
                  <div className="absolute bottom-6 left-6 right-6 sm:bottom-8 sm:left-8 sm:right-8">
                    <p className="text-[9px] font-medium uppercase tracking-ultra text-gold">
                      Executive Chef &amp; Founder
                    </p>
                    <p className="mt-2 font-serif text-4xl font-light leading-none text-cream sm:text-[2.75rem]">
                      Aarav Mehra
                    </p>
                  </div>
                </div>

                <div className="absolute -left-4 top-8 hidden flex-col border border-white/10 bg-ink/95 px-4 py-4 shadow-[0_20px_50px_rgba(0,0,0,0.45)] backdrop-blur-sm sm:flex lg:-left-7">
                  <span className="font-serif text-3xl font-light leading-none text-gold">18</span>
                  <span className="mt-2 text-[8px] font-medium uppercase leading-[1.6] tracking-ultra text-smoke">
                    Years at
                    <br />
                    the hearth
                  </span>
                </div>
              </div>
            </Reveal>
          </div>

          {/* Philosophy */}
          <div className="lg:col-span-7 lg:pl-4 xl:pl-8">
            <Reveal>
              <Eyebrow>04 — The hands behind the fire</Eyebrow>
            </Reveal>

            <Reveal delay={0.08}>
              <h2
                id="chef-title"
                className="mt-6 text-[clamp(2.5rem,4.9vw,4.8rem)] font-light uppercase leading-[0.95] tracking-[-0.02em] text-cream"
              >
                Fire is not a technique.
                <span className="block italic normal-case text-gold">
                  It is a conversation.
                </span>
              </h2>
            </Reveal>

            <Reveal delay={0.14}>
              <p className="mt-8 max-w-2xl font-serif text-[1.4rem] font-light italic leading-[1.5] text-cream/85 sm:text-[1.6rem]">
                Chef Aarav Mehra cooks the way his grandmother did in a small Konkan kitchen —
                instinctively, generously, with one eye always on the flame.
              </p>
            </Reveal>

            <Reveal delay={0.2}>
              <div className="mt-6 grid max-w-3xl gap-5 text-[15px] font-light leading-[1.85] text-cream/65 sm:grid-cols-2 sm:gap-8">
                <p>
                  Trained in the kitchens of San Sebastián and London, Aarav returned to Mumbai
                  with a singular obsession: to build a restaurant around live fire and Indian
                  memory. At Ember &amp; Spice he works without gas, coaxing smoke, char and
                  sweetness from wood, embers and clay.
                </p>
                <p>
                  His cooking is precise but never stiff. He sources from forty small farms and
                  fishing families along the Konkan coast, changing the menu each morning around
                  what arrives at the back door. The result is food that feels both deeply
                  familiar and quietly new.
                </p>
              </div>
            </Reveal>

            <Reveal delay={0.26}>
              <div className="mt-10 grid gap-6 border-y border-white/10 py-7 sm:grid-cols-3 sm:gap-5">
                {CREDOS.map((credo) => {
                  const Icon = credo.icon;
                  return (
                    <div key={credo.title} className="flex gap-4 sm:flex-col sm:gap-3">
                      <Icon
                        className="mt-0.5 h-5 w-5 shrink-0 text-copper sm:mt-0"
                        strokeWidth={1.4}
                        aria-hidden="true"
                      />
                      <div>
                        <h3 className="font-serif text-xl font-medium leading-tight text-cream">
                          {credo.title}
                        </h3>
                        <p className="mt-1.5 text-[12.5px] font-light leading-relaxed text-smoke">
                          {credo.copy}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Reveal>

            <Reveal delay={0.32}>
              <div className="mt-8 flex flex-col gap-7 sm:flex-row sm:items-end sm:justify-between">
                <blockquote className="max-w-md border-l border-copper/60 pl-5">
                  <p className="font-serif text-[1.6rem] font-light italic leading-[1.3] text-cream/85">
                    “The best meals are not eaten. They are remembered.”
                  </p>
                  <footer className="mt-3 text-[9px] font-medium uppercase tracking-ultra text-smoke">
                    Aarav Mehra · Executive Chef
                  </footer>
                </blockquote>

                <div className="flex shrink-0 flex-col items-start gap-3 sm:items-end">
                  <a
                    href="#reserve"
                    className="group inline-flex items-center gap-3 text-[10.5px] font-medium uppercase tracking-wider2 text-gold transition-colors hover:text-cream"
                  >
                    <span className="link-underline pb-1">Reserve the chef’s counter</span>
                    <ArrowRight
                      className="h-4 w-4 transition-transform duration-500 ease-luxe group-hover:translate-x-1.5"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                  </a>
                  <p className="text-[11px] font-light tracking-wide text-smoke">
                    Six seats face the fire · Tasting menu only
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
