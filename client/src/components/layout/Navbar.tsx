import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowUpRight, UserRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useCustomerAuth } from '../../context/CustomerAuthContext';
import { NAV_LINKS, RESTAURANT } from '../../data/constants';
import { cn } from '../../lib/utils';
import { Logo } from '../ui/Logo';

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('');
  const reduceMotion = useReducedMotion();
  const location = useLocation();
  const { customer } = useCustomerAuth();
  const isHome = location.pathname === '/';

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const sections = NAV_LINKS.map((link) => document.getElementById(link.id)).filter(
      (section): section is HTMLElement => Boolean(section),
    );

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible?.target.id) setActiveSection(visible.target.id);
      },
      { rootMargin: '-38% 0px -52% 0px', threshold: [0, 0.15, 0.35, 0.6] },
    );

    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [isHome]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    const onResize = () => {
      if (window.innerWidth >= 1024) setOpen(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
    };
  }, [open]);

  return (
    <>
      <motion.header
        initial={reduceMotion ? false : { y: -28, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.9, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
        className={cn(
          'fixed inset-x-0 top-0 z-50 transition-[background-color,border-color,box-shadow] duration-500',
          scrolled || open || !isHome
            ? 'glass-dark border-b border-white/[0.08] shadow-[0_12px_40px_rgba(0,0,0,0.28)]'
            : 'border-b border-transparent bg-transparent',
        )}
      >
        <div
          className={cn(
            'container-shell flex items-center justify-between transition-[height] duration-500',
            scrolled || !isHome ? 'h-[70px]' : 'h-[82px] lg:h-[96px]',
          )}
        >
          {isHome ? (
            <a
              href="#top"
              aria-label="Ember & Spice — back to top"
              onClick={() => setOpen(false)}
              className="shrink-0"
            >
              <Logo showTagline={!scrolled} />
            </a>
          ) : (
            <Link
              to="/"
              aria-label="Ember & Spice — home"
              onClick={() => setOpen(false)}
              className="shrink-0"
            >
              <Logo showTagline={false} />
            </Link>
          )}

          <nav aria-label="Primary" className="hidden items-center gap-8 lg:flex xl:gap-10">
            {NAV_LINKS.map((link) => {
              const isActive = isHome && activeSection === link.id;
              return (
                <Link
                  key={link.id}
                  to={`/#${link.id}`}
                  className={cn(
                    'group relative py-2 text-[10.5px] font-medium uppercase tracking-wider2 transition-colors duration-300',
                    isActive ? 'text-gold' : 'text-cream/70 hover:text-cream',
                  )}
                >
                  {link.label}
                  <span
                    aria-hidden="true"
                    className={cn(
                      'absolute -bottom-0.5 left-0 h-px bg-gold transition-all duration-500 ease-luxe',
                      isActive ? 'w-full' : 'w-0 group-hover:w-full',
                    )}
                  />
                </Link>
              );
            })}
          </nav>

          <div className="hidden items-center gap-5 lg:flex xl:gap-6">
            <a
              href={RESTAURANT.phoneHref}
              className="hidden text-[10.5px] font-medium uppercase tracking-wider2 text-cream/60 transition-colors hover:text-gold xl:inline-block"
            >
              {RESTAURANT.phoneDisplay}
            </a>
            <Link
              to={customer ? '/account' : '/account/login'}
              className={cn(
                'inline-flex min-h-[40px] items-center gap-2 text-[10.5px] font-medium uppercase tracking-wider2 transition-colors duration-300',
                customer ? 'text-gold hover:text-cream' : 'text-cream/70 hover:text-gold',
              )}
            >
              <UserRound className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              {customer ? 'Account' : 'Sign in'}
            </Link>
            <Link
              to="/#reserve"
              className="group inline-flex items-center gap-2 border border-gold/55 px-5 py-3 text-[10px] font-medium uppercase tracking-wider2 text-gold transition-colors duration-500 hover:bg-gold hover:text-ink"
            >
              Reserve a table
              <ArrowUpRight
                className="h-3.5 w-3.5 transition-transform duration-500 ease-luxe group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                strokeWidth={1.5}
                aria-hidden="true"
              />
            </Link>
          </div>

          <button
            type="button"
            className="relative flex h-11 w-11 items-center justify-center text-cream lg:hidden"
            aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen((value) => !value)}
          >
            <span className="sr-only">Menu</span>
            <span className="flex h-4 w-6 flex-col justify-between" aria-hidden="true">
              <span
                className={cn(
                  'h-px w-full bg-current transition-transform duration-500 ease-luxe',
                  open && 'translate-y-[7.5px] rotate-45',
                )}
              />
              <span
                className={cn(
                  'h-px w-full bg-current transition-opacity duration-300',
                  open && 'opacity-0',
                )}
              />
              <span
                className={cn(
                  'h-px w-full bg-current transition-transform duration-500 ease-luxe',
                  open && '-translate-y-[7.5px] -rotate-45',
                )}
              />
            </span>
          </button>
        </div>
      </motion.header>

      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-menu"
            role="dialog"
            aria-modal="true"
            aria-label="Site navigation"
            initial={reduceMotion ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduceMotion ? { opacity: 1 } : { opacity: 0 }}
            transition={{ duration: 0.35 }}
            className="fixed inset-0 z-40 flex flex-col overflow-y-auto bg-ink/[0.985] pb-10 pt-24 lg:hidden"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-24 top-24 h-80 w-80 rounded-full bg-copper/15 blur-[110px]"
            />
            <div className="container-shell relative flex flex-1 flex-col">
              <p className="eyebrow mb-8">Explore Ember &amp; Spice</p>

              <nav aria-label="Mobile" className="flex flex-col">
                {NAV_LINKS.map((link, index) => (
                  <motion.div
                    key={link.id}
                    initial={reduceMotion ? false : { opacity: 0, y: 26 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      delay: 0.08 + index * 0.07,
                      duration: 0.7,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                  >
                    <Link
                      to={`/#${link.id}`}
                      onClick={() => setOpen(false)}
                      className="group flex items-baseline justify-between border-b border-white/10 py-5"
                    >
                      <span className="font-serif text-[2.6rem] font-light leading-none tracking-tight text-cream transition-colors duration-300 group-hover:text-gold sm:text-5xl">
                        {link.label}
                      </span>
                      <span className="font-sans text-[10px] tracking-ultra text-smoke">
                        0{index + 1}
                      </span>
                    </Link>
                  </motion.div>
                ))}
              </nav>

              <motion.div
                initial={reduceMotion ? false : { opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                className="mt-9"
              >
                <div className="mb-6 grid gap-3">
                  {customer ? (
                    <Link
                      to="/account"
                      onClick={() => setOpen(false)}
                      className="inline-flex min-h-[48px] items-center justify-between border border-gold/45 px-5 text-[10px] font-medium uppercase tracking-wider2 text-gold transition-colors hover:bg-gold/10"
                    >
                      <span>
                        My account · {customer.name.trim().split(/\s+/)[0]}
                      </span>
                      <UserRound
                        className="h-4 w-4"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                    </Link>
                  ) : (
                    <>
                      <Link
                        to="/account/login"
                        onClick={() => setOpen(false)}
                        className="btn-outline min-h-[48px] w-full py-3.5"
                      >
                        <UserRound
                          className="h-4 w-4"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                        Sign in
                      </Link>
                      <Link
                        to="/account/register"
                        onClick={() => setOpen(false)}
                        className="btn-primary min-h-[48px] w-full py-3.5"
                      >
                        Create account
                        <ArrowUpRight
                          className="h-4 w-4"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                      </Link>
                    </>
                  )}
                </div>

                <Link
                  to="/#reserve"
                  onClick={() => setOpen(false)}
                  className="btn-primary w-full"
                >
                  Reserve a table
                  <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                </Link>
                <div className="mt-7 flex flex-col gap-1.5 text-sm font-light text-smoke">
                  <a href={RESTAURANT.phoneHref} className="transition-colors hover:text-gold">
                    {RESTAURANT.phoneDisplay}
                  </a>
                  <a
                    href={`mailto:${RESTAURANT.email}`}
                    className="transition-colors hover:text-gold"
                  >
                    {RESTAURANT.email}
                  </a>
                  <p className="mt-2 text-xs leading-relaxed tracking-wide text-smoke/75">
                    {RESTAURANT.addressLine1}
                    <br />
                    {RESTAURANT.addressLine2}
                  </p>
                </div>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
