import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Footer } from '../layout/Footer';
import { Navbar } from '../layout/Navbar';
import { Eyebrow } from '../ui/Eyebrow';
import { Logo } from '../ui/Logo';

interface AuthShellProps {
  image: string;
  imageAlt: string;
  eyebrow: string;
  title: string;
  titleAccent: string;
  description: string;
  asideTitle: string;
  asideTitleAccent: string;
  asideText: string;
  children: ReactNode;
}

export function AuthShell({
  image,
  imageAlt,
  eyebrow,
  title,
  titleAccent,
  description,
  asideTitle,
  asideTitleAccent,
  asideText,
  children,
}: AuthShellProps) {
  return (
    <div className="relative min-h-screen overflow-x-clip bg-ink">
      <Navbar />
      <main className="relative pb-24 pt-[112px] sm:pt-[128px] lg:pt-[148px]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-24 h-[30rem] w-[50rem] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(197,107,61,0.12)_0%,transparent_70%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-40 bottom-0 h-[26rem] w-[26rem] rounded-full bg-[radial-gradient(circle,rgba(200,164,106,0.08)_0%,transparent_70%)]"
        />

        <div className="container-shell relative">
          <div className="mx-auto grid max-w-[1120px] overflow-hidden border border-white/10 bg-[#100D0A]/85 lg:grid-cols-12">
            <aside className="relative hidden min-h-[660px] overflow-hidden lg:col-span-5 lg:block">
              <img
                src={image}
                alt={imageAlt}
                className="absolute inset-0 h-full w-full object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-[linear-gradient(180deg,rgba(8,7,6,0.78)_0%,rgba(8,7,6,0.28)_38%,rgba(8,7,6,0.65)_70%,rgba(8,7,6,0.97)_100%)]"
              />
              <div className="relative flex h-full flex-col justify-between p-9 xl:p-11">
                <Link to="/" aria-label="Ember & Spice — home" className="w-fit">
                  <Logo showTagline={false} />
                </Link>
                <div>
                  <p className="eyebrow">Ember &amp; Spice</p>
                  <p className="mt-5 font-serif text-[clamp(2.2rem,3vw,2.9rem)] font-light leading-[1.05] text-cream">
                    {asideTitle}
                    <span className="block italic text-gold">{asideTitleAccent}</span>
                  </p>
                  <p className="mt-5 max-w-xs text-[13px] font-light leading-[1.85] text-cream/60">
                    {asideText}
                  </p>
                </div>
              </div>
            </aside>

            <section className="col-span-12 px-6 py-10 sm:px-10 sm:py-14 lg:col-span-7 lg:px-12 xl:px-16">
              <Eyebrow>{eyebrow}</Eyebrow>
              <h1 className="mt-5 text-[clamp(2.3rem,4.4vw,3.5rem)] font-light uppercase leading-[0.98] tracking-[-0.02em] text-cream">
                {title}
                <span className="block italic normal-case text-gold">{titleAccent}</span>
              </h1>
              <p className="mt-5 max-w-lg text-[15px] font-light leading-[1.8] text-cream/60">
                {description}
              </p>
              <div className="mt-8">{children}</div>
            </section>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
