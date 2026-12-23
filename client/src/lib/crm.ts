import type {
  CustomerSegment,
  CustomerTag,
  ReservationAttendance,
} from './api';

export const SEGMENT_META: Record<
  CustomerSegment,
  { label: string; badge: string }
> = {
  new: {
    label: 'New',
    badge: 'border-gold/35 bg-gold/[0.08] text-gold',
  },
  regular: {
    label: 'Regular',
    badge: 'border-sage/45 bg-sage/[0.12] text-[#B4C29A]',
  },
  vip: {
    label: 'VIP',
    badge: 'border-copper/50 bg-copper/[0.14] text-[#E5A27D]',
  },
  inactive: {
    label: 'Inactive',
    badge: 'border-white/15 bg-white/[0.04] text-smoke',
  },
  celebration: {
    label: 'Celebration',
    badge: 'border-[#C8A46A]/35 bg-[#C8A46A]/[0.08] text-[#E0C79B]',
  },
};

export const SEGMENT_ORDER: CustomerSegment[] = [
  'new',
  'regular',
  'vip',
  'inactive',
  'celebration',
];

export const TAG_META: Record<CustomerTag, { badge: string; active: string }> = {
  Regular: {
    badge: 'border-sage/45 bg-sage/[0.12] text-[#B4C29A]',
    active: 'border-sage bg-sage/25 text-[#D2DFBC]',
  },
  VIP: {
    badge: 'border-copper/50 bg-copper/[0.14] text-[#E5A27D]',
    active: 'border-copper bg-copper/25 text-[#F2C3A7]',
  },
  'New Customer': {
    badge: 'border-gold/35 bg-gold/[0.08] text-gold',
    active: 'border-gold bg-gold/20 text-gold',
  },
  'Special Occasion': {
    badge: 'border-[#C8A46A]/35 bg-[#C8A46A]/[0.08] text-[#E0C79B]',
    active: 'border-[#C8A46A] bg-[#C8A46A]/20 text-[#EAD5B2]',
  },
};

export const ATTENDANCE_LABELS: Record<ReservationAttendance, string> = {
  unrecorded: 'Not recorded',
  visited: 'Visited',
  no_show: 'No-show',
};

export function initials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);
  if (parts.length === 0) return '?';
  return parts.map((part) => part[0]?.toUpperCase() ?? '').join('');
}

export function birthdayOrdinal(isoDate: string | null): string {
  if (!isoDate) return '—';
  const parsed = new Date(`${isoDate}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(parsed);
}
