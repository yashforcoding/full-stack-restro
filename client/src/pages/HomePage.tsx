import { useEffect } from 'react';
import { BrandStory } from '../components/sections/BrandStory';
import { ChefExperience } from '../components/sections/ChefExperience';
import { Gallery } from '../components/sections/Gallery';
import { Hero } from '../components/sections/Hero';
import { Reservation } from '../components/sections/Reservation';
import { SignatureMenu } from '../components/sections/SignatureMenu';
import { Footer } from '../components/layout/Footer';
import { Navbar } from '../components/layout/Navbar';
import { Marquee } from '../components/ui/Marquee';
import { usePageTitle } from '../hooks/usePageTitle';

export function HomePage() {
  usePageTitle('EMBER & SPICE — Wood-Fired Fine Dining in Mumbai');

  useEffect(() => {
    if (window.location.hash) return;
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, []);

  return (
    <div className="relative min-h-screen overflow-x-clip bg-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[120] focus:bg-gold focus:px-4 focus:py-3 focus:text-xs focus:font-medium focus:uppercase focus:tracking-wider2 focus:text-ink"
      >
        Skip to content
      </a>
      <Navbar />
      <main id="main-content">
        <Hero />
        <Marquee />
        <BrandStory />
        <SignatureMenu />
        <Gallery />
        <ChefExperience />
        <Reservation />
      </main>
      <Footer />
    </div>
  );
}
