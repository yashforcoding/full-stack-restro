import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'framer-motion';
import { ArrowDown, ArrowUpRight } from 'lucide-react';
import { useRef } from 'react';
import { scrollToSection } from '../../lib/utils';

const EASE = [0.22, 1, 0.36, 1] as const;

export function Hero() {
  const sectionRef = useRef<HTMLElement>(null);
  const reduceMotion = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  });

  const imageY = useTransform(scrollYProgress, [0, 1], ['0%', reduceMotion ? '0%' : '16%']);
  const contentY = useTransform(scrollYProgress, [0, 1], ['0%', reduceMotion ? '0%' : '22%']);
  const contentOpacity = useTransform(
    scrollYProgress,
    [0, 0.72],
    [1, reduceMotion ? 1 : 0],
  );

  const lineParent = {
    hidden: {},
    visible: {
      transition: { staggerChildren: 0.11, delayChildren: 0.5 },
    },
  };

  const lineChild = {
    hidden: { y: '112%' },
    visible: {
      y: '0%',
      transition: { duration: 1.15, ease: EASE },
    },
  };

  const fadeUp = {
    hidden: { opacity: 0, y: 22 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.95, ease: EASE },
    },
  };

  return (
    <section
      id="top"
      ref={sectionRef}
      aria-labelledby="hero-title"
      className="relative isolate flex min-h-[100svh] flex-col overflow-hidden bg-ink"
    >
      {/* Cinematic backdrop */}
      <motion.div
        className="absolute inset-0 -z-20 will-change-transform"
        style={reduceMotion ? undefined : { y: imageY }}
      >
        <motion.img
          src="/images/hero.webp"
          alt="Fire-grilled steak sliced on a dark wooden board, glistening with resting juices"
          fetchPriority="high"
          decoding="async"
          initial={reduceMotion ? false : { scale: 1.09 }}
          animate={{ scale: 1 }}
          transition={{ duration: 2.2, ease: EASE }}
          className="h-full w-full object-cover object-[68%_center] sm:object-center"
        />
      </motion.div>

      {/* Atmospheric overlays */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(8,7,6,0.95)_0%,rgba(8,7,6,0.82)_26%,rgba(8,7,6,0.42)_58%,rgba(8,7,6,0.12)_82%,rgba(8,7,6,0.34)_100%)]"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(8,7,6,0.7)_0%,rgba(8,7,6,0.06)_24%,rgba(8,7,6,0.12)_58%,rgba(8,7,6,0.95)_100%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-40 -left-32 -z-10 h-[34rem] w-[34rem] rounded-full bg-[radial-gradient(circle,rgba(197,107,61,0.28)_0%,rgba(197,107,61,0.06)_45%,transparent_72%)] blur-2xl"
      />

      <motion.div
        className="container-shell relative flex flex-1 flex-col justify-end pb-12 pt-32 sm:pb-16 sm:pt-36 lg:pb-14 lg:pt-40"
        style={reduceMotion ? undefined : { y: contentY, opacity: contentOpacity }}
      >
        <div className="max-w-[940px]">
          <motion.div
            variants={fadeUp}
            initial={reduceMotion ? false : 'hidden'}
            animate="visible"
            transition={{ delay: 0.28 }}
            className="flex items-center gap-4"
          >
            <span className="h-px w-8 bg-gold/70 sm:w-12" aria-hidden="true" />
            <p className="text-[9.5px] font-medium uppercase tracking-ultra text-gold sm:text-[11px]">
              Wood-fired kitchen · Est. 2014 · Mumbai
            </p>
          </motion.div>

          <h1
            id="hero-title"
            aria-label="Where fire meets flavour"
            className="mt-6 font-serif text-[clamp(2.75rem,12.2vw,9.25rem)] font-light uppercase leading-[0.84] tracking-[-0.025em] text-cream text-shadow-deep sm:mt-7"
          >
            <motion.span
              className="block overflow-hidden pb-[0.06em]"
              variants={lineParent}
              initial={reduceMotion ? false : 'hidden'}
              animate="visible"
            >
              <motion.span className="block" variants={lineChild}>
                Where Fire
              </motion.span>
            </motion.span>
            <motion.span
              className="mt-1 block overflow-hidden pb-[0.1em] sm:mt-2"
              variants={lineParent}
              initial={reduceMotion ? false : 'hidden'}
              animate="visible"
              transition={{ delayChildren: 0.63, staggerChildren: 0.11 }}
            >
              <motion.span
                className="flex flex-wrap items-baseline gap-x-[0.2em]"
                variants={lineChild}
              >
                <span className="font-light italic normal-case tracking-[-0.03em] text-gold">
                  meets
                </span>
                <span>Flavour</span>
              </motion.span>
            </motion.span>
          </h1>

          <motion.p
            variants={fadeUp}
            initial={reduceMotion ? false : 'hidden'}
            animate="visible"
            transition={{ delay: 1.02, duration: 0.95, ease: EASE }}
            className="mt-7 max-w-[32rem] text-[15px] font-light leading-[1.8] tracking-[0.01em] text-cream/80 sm:text-[17px]"
          >
            An unforgettable dining experience shaped by fire, flavour and craftsmanship.
          </motion.p>

          <motion.div
            variants={fadeUp}
            initial={reduceMotion ? false : 'hidden'}
            animate="visible"
            transition={{ delay: 1.16, duration: 0.95, ease: EASE }}
            className="mt-9 flex flex-col gap-3.5 xs:flex-row xs:items-center sm:mt-10 sm:gap-4"
          >
            <a href="#menu" className="btn-primary group">
              Explore our menu
              <ArrowDown
                className="h-4 w-4 transition-transform duration-500 ease-luxe group-hover:translate-y-1"
                strokeWidth={1.5}
                aria-hidden="true"
              />
            </a>
            <a href="#reserve" className="btn-outline group">
              Reserve a table
              <ArrowUpRight
                className="h-4 w-4 transition-transform duration-500 ease-luxe group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                strokeWidth={1.5}
                aria-hidden="true"
              />
            </a>
          </motion.div>
        </div>

        <motion.div
          initial={reduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.6, duration: 1.2 }}
          className="mt-12 flex items-end justify-between gap-6 border-t border-white/10 pt-5 sm:mt-16"
        >
          <button
            type="button"
            onClick={() => scrollToSection('story')}
            className="group flex items-center gap-4 text-left"
            aria-label="Scroll to our story"
          >
            <span
              aria-hidden="true"
              className="relative block h-11 w-px overflow-hidden bg-cream/20"
            >
              <span className="absolute inset-0 origin-top animate-scroll-pulse bg-gold" />
            </span>
            <span className="text-[9px] font-medium uppercase tracking-ultra text-cream/55 transition-colors duration-300 group-hover:text-gold sm:text-[10px]">
              Scroll to discover
            </span>
          </button>

          <div className="hidden items-end gap-8 text-right sm:flex lg:gap-12">
            <div>
              <p className="text-[9px] uppercase tracking-ultra text-smoke">Find us</p>
              <p className="mt-2 font-serif text-lg font-light text-cream/90">
                Bandra West, Mumbai
              </p>
            </div>
            <span className="mb-1 hidden h-9 w-px bg-white/15 md:block" aria-hidden="true" />
            <div className="hidden md:block">
              <p className="text-[9px] uppercase tracking-ultra text-smoke">Dinner service</p>
              <p className="mt-2 font-serif text-lg font-light text-cream/90">
                Nightly from 18:00
              </p>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </section>
  );
}
