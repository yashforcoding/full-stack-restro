import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Flame } from 'lucide-react';
import { useState } from 'react';
import {
  DISHES,
  MENU_FILTERS,
  TASTING_MENU,
  type MenuFilter,
} from '../../data/menu';
import { formatINR } from '../../data/constants';
import { cn } from '../../lib/utils';
import { Eyebrow } from '../ui/Eyebrow';
import { Reveal } from '../ui/Reveal';

export function SignatureMenu() {
  const [filter, setFilter] = useState<MenuFilter>('All');
  const reduceMotion = useReducedMotion();

  const filteredDishes =
    filter === 'All' ? DISHES : DISHES.filter((dish) => dish.category === filter);

  return (
    <section
      id="menu"
      aria-labelledby="menu-title"
      className="relative scroll-mt-20 overflow-hidden bg-ink section-pad"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-52 top-24 h-[34rem] w-[34rem] rounded-full bg-[radial-gradient(circle,rgba(197,107,61,0.11)_0%,transparent_68%)]"
      />

      <div className="container-shell relative">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <Reveal>
              <Eyebrow>02 — The signature menu</Eyebrow>
            </Reveal>
            <Reveal delay={0.08}>
              <h2
                id="menu-title"
                className="mt-6 max-w-3xl text-[clamp(2.55rem,5.4vw,5.3rem)] font-light uppercase leading-[0.93] tracking-[-0.02em] text-cream"
              >
                Signatures
                <span className="block italic normal-case text-gold">from the fire.</span>
              </h2>
            </Reveal>
          </div>
          <Reveal delay={0.14} className="max-w-md lg:pb-2">
            <p className="text-[15px] font-light leading-[1.85] text-cream/65">
              Six plates that tell our story. Each one begins over live coals and ends with a
              quiet flourish — meant to be shared, lingered over and remembered.
            </p>
          </Reveal>
        </div>

        {/* Category filters */}
        <Reveal delay={0.18}>
          <div className="mt-10 flex flex-col gap-5 border-y border-white/10 py-5 sm:flex-row sm:items-center sm:justify-between">
            <div
              role="group"
              aria-label="Filter menu by course"
              className="flex flex-wrap gap-2.5"
            >
              {MENU_FILTERS.map((item) => {
                const active = filter === item;
                return (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setFilter(item)}
                    className={cn(
                      'relative min-h-[42px] overflow-hidden border px-5 py-2.5 text-[10px] font-medium uppercase tracking-wider2 transition-colors duration-300',
                      active
                        ? 'border-copper text-ink'
                        : 'border-white/15 text-cream/60 hover:border-white/35 hover:text-cream',
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="menu-filter-active"
                        className="absolute inset-0 bg-copper"
                        transition={{ type: 'spring', stiffness: 380, damping: 34 }}
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10">{item}</span>
                  </button>
                );
              })}
            </div>
            <p
              className="text-[9.5px] font-medium uppercase tracking-ultra text-smoke"
              aria-live="polite"
            >
              {filteredDishes.length} {filteredDishes.length === 1 ? 'creation' : 'creations'}
              <span className="mx-2 text-copper">/</span>
              {filter === 'All' ? 'All courses' : filter}
            </p>
          </div>
        </Reveal>

        {/* Dish grid */}
        <motion.div
          layout={!reduceMotion}
          className="mt-10 grid grid-cols-1 gap-x-6 gap-y-14 sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-8 lg:gap-y-16"
        >
          <AnimatePresence mode="popLayout" initial={false}>
            {filteredDishes.map((dish) => {
              const dishNumber = DISHES.findIndex((item) => item.id === dish.id) + 1;
              return (
                <motion.article
                  key={dish.id}
                  layout={!reduceMotion}
                  initial={reduceMotion ? false : { opacity: 0, y: 26 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={
                    reduceMotion
                      ? { opacity: 0 }
                      : { opacity: 0, scale: 0.97, transition: { duration: 0.22 } }
                  }
                  transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                  className="group flex flex-col"
                >
                  <div className="relative aspect-[4/5] overflow-hidden bg-espresso">
                    <img
                      src={dish.image}
                      alt={dish.alt}
                      loading="lazy"
                      decoding="async"
                      width={800}
                      height={1000}
                      className="h-full w-full object-cover transition-transform duration-[1300ms] ease-luxe group-hover:scale-[1.06]"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-ink/90 via-ink/5 to-ink/25 transition-opacity duration-700 group-hover:from-ink/95"
                    />

                    {dish.note && (
                      <span className="absolute left-4 top-4 bg-ink/60 px-3 py-1.5 text-[8.5px] font-medium uppercase tracking-wider2 text-gold backdrop-blur-md">
                        {dish.note}
                      </span>
                    )}

                    <div className="absolute inset-x-5 bottom-5 flex items-end justify-between gap-3">
                      <span className="text-[9px] font-medium uppercase tracking-ultra text-cream/80">
                        {dish.category}
                      </span>
                      <span className="font-sans text-[15px] font-normal tracking-wide text-cream">
                        {formatINR(dish.price)}
                      </span>
                    </div>

                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-px origin-left scale-x-0 bg-gold transition-transform duration-700 ease-luxe group-hover:scale-x-100"
                    />
                  </div>

                  <div className="flex flex-1 flex-col pt-5">
                    <div className="flex items-baseline justify-between gap-4">
                      <h3 className="font-serif text-[1.75rem] font-medium leading-none text-cream transition-colors duration-500 group-hover:text-gold">
                        {dish.name}
                      </h3>
                      <span className="shrink-0 font-serif text-sm italic text-cream/30">
                        0{dishNumber}
                      </span>
                    </div>
                    <p className="mt-3.5 max-w-[30rem] flex-1 text-[13.5px] font-light leading-[1.8] text-cream/60">
                      {dish.description}
                    </p>
                    <div className="mt-5 flex items-center justify-between border-t border-white/[0.08] pt-4">
                      <span className="inline-flex items-center gap-2 text-[9px] font-medium uppercase tracking-wider2 text-smoke">
                        <span
                          className="flex h-3.5 w-3.5 items-center justify-center border border-sage/70"
                          aria-hidden="true"
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-sage" />
                        </span>
                        {dish.vegetarian ? 'Vegetarian' : 'Signature'}
                      </span>
                      <span className="text-[9px] uppercase tracking-ultra text-smoke/70">
                        Price in INR
                      </span>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </motion.div>

        {/* Tasting menu invitation */}
        <Reveal delay={0.1}>
          <div className="relative mt-20 overflow-hidden border border-white/10 bg-[linear-gradient(120deg,rgba(197,107,61,0.16)_0%,rgba(20,17,13,0.65)_42%,rgba(8,7,6,0.4)_100%)] px-6 py-9 sm:px-10 sm:py-11 lg:mt-24">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-copper/15 blur-[80px]"
            />
            <div className="relative grid gap-8 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-6">
                <div className="flex items-center gap-3">
                  <Flame className="h-4 w-4 text-copper" strokeWidth={1.5} aria-hidden="true" />
                  <p className="eyebrow">The full journey</p>
                </div>
                <h3 className="mt-4 font-serif text-4xl font-light leading-none text-cream sm:text-5xl">
                  {TASTING_MENU.name}
                  <span className="font-light italic text-gold"> — seven courses</span>
                </h3>
                <p className="mt-4 max-w-xl text-sm font-light leading-[1.8] text-cream/60">
                  {TASTING_MENU.description}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-x-10 gap-y-5 lg:col-span-3 lg:justify-center">
                <div>
                  <p className="text-[9px] uppercase tracking-ultra text-smoke">Per guest</p>
                  <p className="mt-2 font-serif text-4xl font-light text-cream">
                    {formatINR(TASTING_MENU.price)}
                  </p>
                </div>
                <div className="hidden h-12 w-px bg-white/10 sm:block lg:hidden xl:block" />
                <div>
                  <p className="text-[9px] uppercase tracking-ultra text-smoke">Wine pairing</p>
                  <p className="mt-2 font-serif text-2xl font-light text-cream/85">
                    +{formatINR(TASTING_MENU.pairing)}
                  </p>
                </div>
              </div>
              <div className="lg:col-span-3 lg:justify-self-end">
                <a href="#reserve" className="btn-outline group w-full sm:w-auto">
                  Reserve the experience
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-500 ease-luxe group-hover:translate-x-1"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                </a>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
