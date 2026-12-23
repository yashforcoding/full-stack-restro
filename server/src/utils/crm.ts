import {
  addDaysToISODate,
  getISTNow,
} from './time.js';
import type {
  CustomerListItem,
  CustomerMetrics,
  CustomerRecord,
  CustomerSegment,
  CrmUpcomingCelebration,
  ReservationAttendance,
  ReservationRecord,
  ReservationStatus,
} from '../store/types.js';

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface CrmReservationLike {
  status: ReservationStatus;
  date: string;
  time: string;
  attendance?: ReservationAttendance | string;
  createdAt?: string;
}

function timestamp(value: string): number {
  const time = Date.parse(value);
  return Number.isNaN(time) ? 0 : time;
}

/** Convert an ISO timestamp to the restaurant's local calendar date. */
export function toISTDate(isoTimestamp: string): string {
  const time = Date.parse(isoTimestamp);
  if (Number.isNaN(time)) return isoTimestamp.slice(0, 10);
  return new Date(time + IST_OFFSET_MS).toISOString().slice(0, 10);
}

/** Convert an ISO timestamp to the restaurant's local YYYY-MM month key. */
export function toISTMonthKey(isoTimestamp: string): string {
  return toISTDate(isoTimestamp).slice(0, 7);
}

export function computeCustomerMetrics(
  reservations: CrmReservationLike[],
  today: string,
): CustomerMetrics {
  let pendingReservations = 0;
  let confirmedReservations = 0;
  let rejectedReservations = 0;
  let nonRejectedReservations = 0;
  let visitedReservations = 0;
  let noShowReservations = 0;
  let upcomingReservations = 0;
  let latestReservationDate: string | null = null;
  let nextReservationDate: string | null = null;
  let nextReservationTime: string | null = null;
  let lastVisitDate: string | null = null;

  for (const item of reservations) {
    if (item.status === 'pending') pendingReservations += 1;
    if (item.status === 'confirmed') confirmedReservations += 1;
    if (item.status === 'rejected') rejectedReservations += 1;
    if (item.status !== 'rejected') {
      nonRejectedReservations += 1;
      if (!latestReservationDate || item.date > latestReservationDate) {
        latestReservationDate = item.date;
      }
      if (item.date >= today) {
        upcomingReservations += 1;
        if (
          !nextReservationDate ||
          item.date < nextReservationDate ||
          (item.date === nextReservationDate &&
            (!nextReservationTime || item.time < nextReservationTime))
        ) {
          nextReservationDate = item.date;
          nextReservationTime = item.time;
        }
      }
    }
    if (item.attendance === 'visited') {
      visitedReservations += 1;
      if (!lastVisitDate || item.date > lastVisitDate) {
        lastVisitDate = item.date;
      }
    }
    if (item.attendance === 'no_show') noShowReservations += 1;
  }

  return {
    totalReservations: reservations.length,
    pendingReservations,
    confirmedReservations,
    rejectedReservations,
    nonRejectedReservations,
    visitedReservations,
    noShowReservations,
    upcomingReservations,
    latestReservationDate,
    nextReservationDate,
    lastVisitDate,
  };
}

/** Next calendar occurrence of a month/day date, within the next 12 months. */
export function nextOccurrence(isoDate: string, today: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return null;
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const todayYear = Number(today.slice(0, 4));
  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');

  const build = (year: number) => {
    const candidate = `${year}-${mm}-${dd}`;
    const parsed = new Date(`${candidate}T12:00:00Z`);
    if (
      Number.isNaN(parsed.getTime()) ||
      parsed.toISOString().slice(0, 10) !== candidate
    ) {
      // 29 February in a non-leap year is observed on 28 February.
      if (month === 2 && day === 29) return `${year}-02-28`;
      return null;
    }
    return candidate;
  };

  let candidate = build(todayYear);
  if (!candidate) return null;
  if (candidate < today) candidate = build(todayYear + 1);
  return candidate;
}

function daysBetween(from: string, to: string): number {
  const fromTime = Date.parse(`${from}T12:00:00Z`);
  const toTime = Date.parse(`${to}T12:00:00Z`);
  if (Number.isNaN(fromTime) || Number.isNaN(toTime)) return Number.POSITIVE_INFINITY;
  return Math.round((toTime - fromTime) / DAY_MS);
}

export function getUpcomingCelebrations(
  customer: Pick<
    CustomerRecord,
    'id' | 'name' | 'email' | 'phone' | 'dateOfBirth' | 'anniversary'
  >,
  today: string,
  windowDays = 30,
): CrmUpcomingCelebration[] {
  const events: CrmUpcomingCelebration[] = [];

  const add = (type: 'birthday' | 'anniversary', source: string | null) => {
    if (!source) return;
    const date = nextOccurrence(source, today);
    if (!date) return;
    const inDays = daysBetween(today, date);
    if (inDays < 0 || inDays > windowDays) return;
    events.push({
      customerId: customer.id,
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      type,
      date,
      inDays,
    });
  };

  add('birthday', customer.dateOfBirth);
  add('anniversary', customer.anniversary);

  return events.sort((a, b) => a.inDays - b.inDays);
}

export function deriveCustomerSegments(
  customer: Pick<CustomerRecord, 'createdAt' | 'tags' | 'dateOfBirth' | 'anniversary'> &
    Partial<Pick<CustomerRecord, 'id' | 'name' | 'email' | 'phone'>>,
  metrics: CustomerMetrics,
  today: string,
): CustomerSegment[] {
  const segments: CustomerSegment[] = [];
  const registeredOn = toISTDate(customer.createdAt);

  if (registeredOn >= addDaysToISODate(today, -30)) {
    segments.push('new');
  }

  if (metrics.nonRejectedReservations >= 3 || metrics.visitedReservations >= 2) {
    segments.push('regular');
  }

  if (customer.tags.includes('VIP')) {
    segments.push('vip');
  }

  const accountAgeCutoff = addDaysToISODate(today, -90);
  const activityCutoff = addDaysToISODate(today, -180);
  const isInactive =
    registeredOn <= accountAgeCutoff &&
    (metrics.latestReservationDate === null ||
      metrics.latestReservationDate < activityCutoff);
  if (isInactive) segments.push('inactive');

  const celebration = getUpcomingCelebrations(
    {
      id: customer.id ?? '',
      name: customer.name ?? '',
      email: customer.email ?? '',
      phone: customer.phone ?? '',
      dateOfBirth: customer.dateOfBirth,
      anniversary: customer.anniversary,
    },
    today,
  );
  if (celebration.length > 0) segments.push('celebration');

  return segments;
}

export function buildCustomerListItem(
  customer: CustomerRecord,
  reservations: CrmReservationLike[],
  today: string,
): CustomerListItem {
  const metrics = computeCustomerMetrics(reservations, today);
  return {
    ...customer,
    metrics,
    segments: deriveCustomerSegments(customer, metrics, today),
  };
}

export function isReturningCustomer(metrics: CustomerMetrics): boolean {
  return metrics.nonRejectedReservations >= 1;
}

export function isRepeatCustomer(metrics: CustomerMetrics): boolean {
  return metrics.nonRejectedReservations >= 2;
}

export function matchesCustomerType(
  item: Pick<CustomerListItem, 'metrics'>,
  type: 'all' | 'new' | 'returning',
): boolean {
  if (type === 'all') return true;
  const returning = isReturningCustomer(item.metrics);
  return type === 'returning' ? returning : !returning;
}

export interface CrmMonthBucket {
  month: string;
  label: string;
}

export function recentMonthBuckets(today: string, count = 6): CrmMonthBucket[] {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  const buckets: CrmMonthBucket[] = [];

  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const date = new Date(Date.UTC(year, month - 1 - offset, 1));
    const key = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
    const label = new Intl.DateTimeFormat('en-IN', {
      month: 'short',
      year: '2-digit',
      timeZone: 'UTC',
    }).format(date);
    buckets.push({ month: key, label });
  }

  return buckets;
}

export function getCrmToday(now = new Date()): string {
  return getISTNow(now).date;
}

export function isWithinRegistrationRange(
  createdAt: string,
  registeredFrom?: string,
  registeredTo?: string,
): boolean {
  const date = toISTDate(createdAt);
  if (registeredFrom && date < registeredFrom) return false;
  if (registeredTo && date > registeredTo) return false;
  return true;
}

export function registrationTimestamp(isoTimestamp: string): number {
  return timestamp(isoTimestamp);
}

export function reservationSortNewestFirst(
  a: Pick<ReservationRecord, 'date' | 'time'>,
  b: Pick<ReservationRecord, 'date' | 'time'>,
): number {
  const dateOrder = b.date.localeCompare(a.date);
  return dateOrder !== 0 ? dateOrder : b.time.localeCompare(a.time);
}
