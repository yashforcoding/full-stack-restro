import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { GALLERY_ITEMS } from '../../data/gallery';
import { Eyebrow } from '../ui/Eyebrow';
import { Reveal } from '../ui/Reveal';

export function Gallery() {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const reduceMotion = useReducedMotion();

  const activeItem = activeIndex !== null ? GALLERY_ITEMS[activeIndex] : null;

  const close = useCallback(() => setActiveIndex(null), []);
  const showPrevious = useCallback(() => {
    setActiveIndex((current) =>
      current === null
        ? null
        : (current - 1 + GALLERY_ITEMS.length) % GALLERY_ITEMS.length,
    );
  }, []);
  const showNext = useCallback(() => {
    setActiveIndex((current) =>
      current === null ? null : (current + 1) % GALLERY_ITEMS.length,
    );
  }, []);

  useEffect(() => {
    if (activeIndex === null) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => closeButtonRef.current?.focus(), 60);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
      if (event.key === 'ArrowLeft') showPrevious();
      if (event.key === 'ArrowRight') showNext();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
      window.clearTimeout(focusTimer);
    };
  }, [activeIndex, close, showNext, showPrevious]);

  return (
    <section
      id="gallery"
      aria-labelledby="gallery-title"
      className="relative scroll-mt-20 overflow-hidden bg-coal section-pad"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-40 top-1/3 h-[32rem] w-[32rem] rounded-full bg-[radial-gradient(circle,rgba(200,164,106,0.09)_0%,transparent_70%)]"
      />

      <div className="container-shell relative">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <Reveal>
              <Eyebrow>03 — Moments at the table</Eyebrow>
            </Reveal>
            <Reveal delay={0.08}>
              <h2
                id="gallery-title"
                className="mt-6 max-w-3xl text-[clamp(2.55rem,5.4vw,5.3rem)] font-light uppercase leading-[0.93] tracking-[-0.02em] text-cream"
              >
                A feast for
                <span className="block italic normal-case text-gold">the senses.</span>
              </h2>
            </Reveal>
          </div>
          <Reveal delay={0.14} className="max-w-md lg:pb-2">
            <p className="text-[15px] font-light leading-[1.85] text-cream/65">
              Step inside a regular evening at Ember &amp; Spice — the glow of the hearth,
              the hush of the dining room and the small, cinematic details in between.
            </p>
            <p className="mt-5 flex items-center gap-2.5 text-[9px] font-medium uppercase tracking-ultra text-smoke">
              <Maximize2 className="h-3.5 w-3.5 text-gold" strokeWidth={1.5} aria-hidden="true" />
              Select an image to view full screen
            </p>
          </Reveal>
        </div>

        {/* Editorial masonry */}
        <div className="mt-12 columns-1 gap-4 sm:columns-2 lg:mt-16 lg:columns-3 lg:gap-5">
          {GALLERY_ITEMS.map((item, index) => (
            <motion.div
              key={item.id}
              initial={reduceMotion ? false : { opacity: 0, y: 26 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-5% 0px -5% 0px' }}
              transition={{ duration: 0.8, delay: (index % 3) * 0.07, ease: [0.22, 1, 0.36, 1] }}
              className="mb-4 break-inside-avoid lg:mb-5"
            >
              <button
                type="button"
                onClick={() => setActiveIndex(index)}
                aria-label={`Open image: ${item.title} — ${item.category}`}
                className="group relative block w-full overflow-hidden bg-espresso text-left"
              >
                <img
                  src={item.image}
                  alt={item.alt}
                  loading="lazy"
                  decoding="async"
                  className={`w-full object-cover transition-transform duration-[1500ms] ease-luxe group-hover:scale-[1.055] ${item.aspectClass}`}
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-ink/90 via-ink/10 to-ink/5 opacity-80 transition-opacity duration-700 group-hover:opacity-95"
                />

                <span className="absolute left-4 top-4 bg-ink/35 px-2.5 py-1.5 text-[8.5px] font-medium uppercase tracking-wider2 text-cream/80 backdrop-blur-sm sm:left-5 sm:top-5">
                  {item.category}
                </span>
                <span
                  aria-hidden="true"
                  className="absolute right-4 top-4 flex h-9 w-9 translate-y-1 items-center justify-center border border-white/25 bg-ink/30 text-cream opacity-0 backdrop-blur-sm transition-all duration-500 ease-luxe group-hover:translate-y-0 group-hover:opacity-100 sm:right-5 sm:top-5"
                >
                  <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                </span>

                <div className="absolute inset-x-5 bottom-5 sm:inset-x-6 sm:bottom-6">
                  <div className="flex items-end justify-between gap-4">
                    <h3 className="font-serif text-[1.65rem] font-light leading-none text-cream sm:text-[1.85rem]">
                      {item.title}
                    </h3>
                    <span className="shrink-0 font-serif text-xs italic text-cream/40">
                      0{index + 1}
                    </span>
                  </div>
                  <p className="mt-2 max-w-sm text-xs font-light leading-relaxed text-cream/0 transition-colors duration-500 group-hover:text-cream/65">
                    {item.caption}
                  </p>
                </div>
              </button>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Accessible lightbox */}
      <AnimatePresence>
        {activeItem && activeIndex !== null && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={`${activeItem.title} — image ${activeIndex + 1} of ${GALLERY_ITEMS.length}`}
            initial={reduceMotion ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduceMotion ? { opacity: 1 } : { opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="fixed inset-0 z-[100] flex flex-col bg-ink/[0.97] backdrop-blur-xl"
            onClick={close}
          >
            <div
              className="flex items-center justify-between px-5 py-5 sm:px-8"
              onClick={(event) => event.stopPropagation()}
            >
              <p className="eyebrow">
                Gallery
                <span className="ml-3 tracking-wider2 text-cream/35">
                  {String(activeIndex + 1).padStart(2, '0')} /{' '}
                  {String(GALLERY_ITEMS.length).padStart(2, '0')}
                </span>
              </p>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={close}
                aria-label="Close gallery"
                className="flex h-11 w-11 items-center justify-center border border-white/15 text-cream transition-colors hover:border-gold hover:text-gold"
              >
                <X className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>

            <div
              className="relative flex min-h-0 flex-1 items-center justify-center px-4 pb-5 sm:px-20"
              onClick={(event) => event.stopPropagation()}
            >
              <button
                type="button"
                onClick={showPrevious}
                aria-label="Previous image"
                className="absolute left-2 z-10 flex h-11 w-11 items-center justify-center border border-white/15 bg-ink/50 text-cream transition-colors hover:border-gold hover:text-gold sm:left-6"
              >
                <ChevronLeft className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
              </button>

              <motion.figure
                key={activeItem.id}
                initial={reduceMotion ? false : { opacity: 0, scale: 0.985 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className="flex min-h-0 max-w-5xl flex-col items-center"
              >
                <img
                  src={activeItem.image}
                  alt={activeItem.alt}
                  className="max-h-[64vh] w-auto max-w-full object-contain shadow-[0_30px_90px_rgba(0,0,0,0.6)] sm:max-h-[68vh]"
                />
                <figcaption className="mt-5 max-w-2xl text-center sm:mt-7">
                  <p className="eyebrow">{activeItem.category}</p>
                  <p className="mt-2 font-serif text-2xl font-light text-cream sm:text-3xl">
                    {activeItem.title}
                  </p>
                  <p className="mt-2 text-sm font-light leading-relaxed text-cream/60">
                    {activeItem.caption}
                  </p>
                </figcaption>
              </motion.figure>

              <button
                type="button"
                onClick={showNext}
                aria-label="Next image"
                className="absolute right-2 z-10 flex h-11 w-11 items-center justify-center border border-white/15 bg-ink/50 text-cream transition-colors hover:border-gold hover:text-gold sm:right-6"
              >
                <ChevronRight className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
