import { ArrowUp, Facebook, Instagram, Lock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { NAV_LINKS, RESTAURANT } from '../../data/constants';
import { scrollToSection } from '../../lib/utils';
import { Logo } from '../ui/Logo';

const FOOTER_LINKS = [
  ...NAV_LINKS,
  { label: 'Reservations', href: '#reserve', id: 'reserve' },
];

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="relative overflow-hidden border-t border-white/[0.08] bg-ink">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-56 left-1/2 h-[34rem] w-[54rem] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(197,107,61,0.12)_0%,transparent_70%)]"
      />

      <div className="container-shell relative">
        <div className="grid gap-12 py-16 sm:grid-cols-2 lg:grid-cols-12 lg:gap-8 lg:py-20">
          <div className="sm:col-span-2 lg:col-span-5">
            <Link to="/" aria-label="Ember & Spice — back to top" className="inline-block">
              <Logo showTagline={false} />
            </Link>
            <p className="mt-6 max-w-sm font-serif text-[1.55rem] font-light italic leading-[1.35] text-cream/75">
              Fire, flavour and a little theatre — served nightly in Bandra West.
            </p>
            <div className="mt-7 flex items-center gap-3">
              <a
                href={RESTAURANT.social.instagram}
                target="_blank"
                rel="noreferrer"
                aria-label="Ember & Spice on Instagram"
                className="flex h-11 w-11 items-center justify-center border border-white/15 text-cream/70 transition-colors duration-300 hover:border-gold hover:text-gold"
              >
                <Instagram className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              </a>
              <a
                href={RESTAURANT.social.facebook}
                target="_blank"
                rel="noreferrer"
                aria-label="Ember & Spice on Facebook"
                className="flex h-11 w-11 items-center justify-center border border-white/15 text-cream/70 transition-colors duration-300 hover:border-gold hover:text-gold"
              >
                <Facebook className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="lg:col-span-2 lg:pl-4">
            <h2 className="eyebrow">Explore</h2>
            <ul className="mt-5 space-y-3">
              {FOOTER_LINKS.map((link) => (
                <li key={link.id}>
                  <Link
                    to={`/${link.href}`}
                    className="link-underline pb-0.5 text-sm font-light text-cream/65 transition-colors hover:text-cream"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-2">
            <h2 className="eyebrow">Visit</h2>
            <address className="mt-5 space-y-3 text-sm font-light not-italic leading-relaxed text-cream/65">
              <p>
                <a
                  href={RESTAURANT.mapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="link-underline pb-0.5 transition-colors hover:text-cream"
                >
                  {RESTAURANT.addressLine1}
                  <br />
                  {RESTAURANT.addressLine2}
                </a>
              </p>
              <p>
                <a
                  href={RESTAURANT.phoneHref}
                  className="link-underline pb-0.5 transition-colors hover:text-cream"
                >
                  {RESTAURANT.phoneDisplay}
                </a>
              </p>
              <p>
                <a
                  href={`mailto:${RESTAURANT.email}`}
                  className="link-underline pb-0.5 transition-colors hover:text-cream"
                >
                  {RESTAURANT.email}
                </a>
              </p>
            </address>
          </div>

          <div className="lg:col-span-3">
            <h2 className="eyebrow">Hours</h2>
            <dl className="mt-5 space-y-4 text-sm font-light">
              {RESTAURANT.hours.map((entry) => (
                <div key={entry.days}>
                  <dt className="text-cream/80">{entry.days}</dt>
                  <dd className="mt-1 text-[13px] tracking-wide text-smoke">{entry.service}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-5 text-[12px] font-light leading-relaxed text-smoke/75">
              Smart elegant attire, please. We hold tables for 15 minutes.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-5 border-t border-white/10 py-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[11px] font-light tracking-wide text-smoke">
            © {year} {RESTAURANT.name}. All rights reserved.
          </p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link
              to="/admin"
              className="inline-flex items-center gap-2 text-[10px] font-medium uppercase tracking-wider2 text-smoke transition-colors hover:text-gold"
            >
              <Lock className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
              Staff portal
            </Link>
            <button
              type="button"
              onClick={() => scrollToSection('top')}
              className="group inline-flex items-center gap-2 text-[10px] font-medium uppercase tracking-wider2 text-smoke transition-colors hover:text-gold"
            >
              Back to top
              <ArrowUp
                className="h-3.5 w-3.5 transition-transform duration-500 ease-luxe group-hover:-translate-y-1"
                strokeWidth={1.5}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>
      </div>

      <div aria-hidden="true" className="relative select-none overflow-hidden">
        <p className="whitespace-nowrap bg-gradient-to-b from-cream/[0.09] to-cream/[0.01] bg-clip-text text-center font-serif text-[13.1vw] font-medium uppercase leading-[0.72] tracking-[-0.035em] text-transparent">
          Ember &amp; Spice
        </p>
      </div>
    </footer>
  );
}
