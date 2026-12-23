export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

export const LUXE_EASE = [0.22, 1, 0.36, 1] as const;

export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

export function scrollToSection(id: string) {
  const element = document.getElementById(id);
  if (!element) {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    return;
  }
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  element.scrollIntoView({
    behavior: prefersReduced ? 'auto' : 'smooth',
    block: 'start',
  });
}
