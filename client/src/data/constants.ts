export const RESTAURANT = {
  name: 'EMBER & SPICE',
  shortName: 'Ember & Spice',
  tagline: 'Wood-Fired Kitchen & Bar',
  phoneDisplay: '+91 22 4000 2014',
  phoneHref: 'tel:+912240002014',
  email: 'reserve@emberandspice.in',
  addressLine1: '14 Pali Hill Road, Bandra West',
  addressLine2: 'Mumbai, Maharashtra 400050',
  mapsUrl:
    'https://www.google.com/maps/search/?api=1&query=Pali+Hill+Road+Bandra+West+Mumbai',
  hours: [
    { days: 'Lunch · Daily', service: '12:00 — 15:00' },
    { days: 'Dinner · Daily', service: '18:00 — 23:00' },
    { days: 'Last seating', service: '22:30' },
  ],
  social: {
    instagram: 'https://www.instagram.com/',
    facebook: 'https://www.facebook.com/',
  },
} as const;

export const NAV_LINKS = [
  { label: 'Our Story', href: '#story', id: 'story' },
  { label: 'Menu', href: '#menu', id: 'menu' },
  { label: 'Gallery', href: '#gallery', id: 'gallery' },
  { label: 'The Chef', href: '#chef', id: 'chef' },
] as const;

export const TIME_SLOTS = [
  '12:00',
  '12:30',
  '13:00',
  '13:30',
  '14:00',
  '14:30',
  '18:00',
  '18:30',
  '19:00',
  '19:30',
  '20:00',
  '20:30',
  '21:00',
  '21:30',
  '22:00',
  '22:30',
] as const;

export const MAX_GUESTS = 12;
export const BOOKING_WINDOW_DAYS = 90;
export const RESTAURANT_TIME_ZONE = 'Asia/Kolkata';

export const MARQUEE_ITEMS = [
  'Live-fire cooking',
  'Seasonal Indian produce',
  'Hand-rolled pasta',
  'Wood-fired oven',
  'Small-batch natural wine',
  '28 seats, one hearth',
] as const;

export function formatTimeLabel(time: string): string {
  const [hoursRaw, minutes] = time.split(':');
  const hours = Number(hoursRaw);
  const suffix = hours >= 12 ? 'PM' : 'AM';
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour12}:${minutes} ${suffix}`;
}

export function getIndiaToday(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: RESTAURANT_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function addDaysToISODate(date: string, days: number): string {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export function getMaxBookingDate(): string {
  return addDaysToISODate(getIndiaToday(), BOOKING_WINDOW_DAYS);
}

export function formatDateLong(date: string): string {
  if (!date) return '';
  const parsed = new Date(`${date}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return date;
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parsed);
}

export function formatDateShort(date: string): string {
  if (!date) return '';
  const parsed = new Date(`${date}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return date;
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parsed);
}

export function formatINR(value: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value);
}
