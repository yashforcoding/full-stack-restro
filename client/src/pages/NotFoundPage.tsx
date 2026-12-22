import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { FlameMark } from '../components/ui/Logo';
import { usePageTitle } from '../hooks/usePageTitle';

export function NotFoundPage() {
  usePageTitle('Page Not Found — Ember & Spice');

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-ink px-6 py-20 text-center">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-[34rem] w-[34rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(197,107,61,0.16)_0%,transparent_68%)]"
      />
      <div className="relative">
        <FlameMark className="mx-auto h-12 w-auto" />
        <p className="eyebrow mt-8">404 — Off the menu</p>
        <h1 className="mt-6 font-serif text-[clamp(3rem,9vw,7rem)] font-light uppercase leading-[0.9] tracking-[-0.02em] text-cream">
          This table
          <span className="block italic normal-case text-gold">doesn’t exist.</span>
        </h1>
        <p className="mx-auto mt-6 max-w-md text-[15px] font-light leading-relaxed text-cream/60">
          The page you were looking for has moved on to another service. Let us guide you back
          to the dining room.
        </p>
        <Link to="/" className="btn-primary group mt-9">
          <ArrowLeft
            className="h-4 w-4 transition-transform duration-500 ease-luxe group-hover:-translate-x-1"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          Return home
        </Link>
      </div>
    </main>
  );
}
