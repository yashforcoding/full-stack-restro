import { FlameMark } from './Logo';

export function BrandLoader({ label = 'Loading' }: { label?: string }) {
  return (
    <div
      className="flex min-h-screen flex-col items-center justify-center gap-5 bg-ink px-6 text-center"
      role="status"
      aria-live="polite"
    >
      <FlameMark className="h-10 w-auto animate-soft-pulse" />
      <p className="font-serif text-xl font-light italic text-cream/75">{label}…</p>
      <span className="sr-only">{label}</span>
    </div>
  );
}
