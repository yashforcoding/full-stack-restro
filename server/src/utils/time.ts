import { config } from '../config/env.js';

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

export type TimeSlot = (typeof TIME_SLOTS)[number];

type ISTParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  date: string;
  minutes: number;
};

export function getISTNow(now = new Date()): ISTParts {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: config.restaurantTimeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const lookup = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const year = Number(lookup.year);
  const month = Number(lookup.month);
  const day = Number(lookup.day);
  const hour = Number(lookup.hour === '24' ? '0' : lookup.hour);
  const minute = Number(lookup.minute);

  return {
    year,
    month,
    day,
    hour,
    minute,
    date: `${lookup.year}-${lookup.month}-${lookup.day}`,
    minutes: hour * 60 + minute,
  };
}

export function toMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return (hours ?? 0) * 60 + (minutes ?? 0);
}

export function addDaysToISODate(date: string, days: number): string {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export function isValidISODate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

export function getBookingLimits(now = new Date()) {
  const ist = getISTNow(now);
  return {
    today: ist.date,
    nowMinutes: ist.minutes,
    maxDate: addDaysToISODate(ist.date, config.bookingWindowDays),
  };
}

export function isSlotInPast(date: string, time: string, now = new Date()): boolean {
  const limits = getBookingLimits(now);
  if (date < limits.today) return true;
  if (date > limits.today) return false;
  return toMinutes(time) < limits.nowMinutes + config.minLeadTimeMinutes;
}

export function isDateWithinWindow(date: string, now = new Date()): boolean {
  const limits = getBookingLimits(now);
  return date >= limits.today && date <= limits.maxDate;
}

export function formatDisplayDate(date: string): string {
  const parsed = new Date(`${date}T12:00:00Z`);
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parsed);
}

export function getNextSevenDays(now = new Date()): string[] {
  const today = getISTNow(now).date;
  return Array.from({ length: 7 }, (_, index) => addDaysToISODate(today, index));
}
