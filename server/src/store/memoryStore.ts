import { randomUUID } from 'node:crypto';
import { config } from '../config/env.js';
import { generateReference } from '../utils/reference.js';
import {
  getISTNow,
  getNextSevenDays,
  toMinutes,
  TIME_SLOTS,
} from '../utils/time.js';
import type {
  AdminRecord,
  AdminWithPassword,
  AvailabilitySlot,
  CreateAdminInput,
  CreateReservationInput,
  DataStore,
  PaginatedReservations,
  ReservationListFilters,
  ReservationRecord,
  ReservationStats,
  ReservationStatus,
} from './types.js';

type MemoryAdmin = AdminRecord & { passwordHash: string };
type MemoryReservation = ReservationRecord;

function nowISO() {
  return new Date().toISOString();
}

export class MemoryStore implements DataStore {
  readonly mode = 'memory' as const;
  private reservations: MemoryReservation[] = [];
  private admins: MemoryAdmin[] = [];

  async createReservation(input: CreateReservationInput): Promise<ReservationRecord> {
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const reference = generateReference();
      if (this.reservations.some((item) => item.reference === reference)) continue;

      const timestamp = nowISO();
      const record: ReservationRecord = {
        id: randomUUID(),
        reference,
        ...input,
        status: 'pending',
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      this.reservations.push(record);
      return { ...record };
    }

    throw new Error('Unable to allocate a unique reservation reference.');
  }

  async listReservations(
    filters: ReservationListFilters,
  ): Promise<PaginatedReservations> {
    const search = filters.search?.trim().toLowerCase();
    const filtered = this.reservations
      .filter((item) => filters.status === 'all' || item.status === filters.status)
      .filter((item) => !filters.date || item.date === filters.date)
      .filter((item) => {
        if (!search) return true;
        return [item.name, item.email, item.phone, item.reference]
          .join(' ')
          .toLowerCase()
          .includes(search);
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const total = filtered.length;
    const pages = Math.max(1, Math.ceil(total / filters.limit));
    const start = (filters.page - 1) * filters.limit;

    return {
      items: filtered.slice(start, start + filters.limit).map((item) => ({ ...item })),
      total,
      page: filters.page,
      pages,
      limit: filters.limit,
    };
  }

  async getAvailability(date: string): Promise<AvailabilitySlot[]> {
    return TIME_SLOTS.map((time) => {
      const active = this.reservations.filter(
        (item) =>
          item.date === date &&
          item.time === time &&
          (item.status === 'pending' || item.status === 'confirmed'),
      ).length;
      const remaining = Math.max(0, config.slotCapacity - active);
      return { time, available: remaining > 0, remaining };
    });
  }

  async updateReservationStatus(
    id: string,
    status: ReservationStatus,
  ): Promise<ReservationRecord | null> {
    const record = this.reservations.find((item) => item.id === id);
    if (!record) return null;
    record.status = status;
    record.updatedAt = nowISO();
    return { ...record };
  }

  async getStats(): Promise<ReservationStats> {
    const today = getISTNow().date;
    const days = getNextSevenDays();

    const counts = { pending: 0, confirmed: 0, rejected: 0 };
    let todayTotal = 0;
    let todayConfirmed = 0;
    let upcomingGuests = 0;

    for (const item of this.reservations) {
      counts[item.status] += 1;
      if (item.date === today) {
        todayTotal += 1;
        if (item.status === 'confirmed') todayConfirmed += 1;
      }
      if (item.status === 'confirmed' && item.date >= today) {
        upcomingGuests += item.guests;
      }
    }

    const byDay = days.map((date) => {
      const dayItems = this.reservations.filter(
        (item) =>
          item.date === date &&
          (item.status === 'pending' || item.status === 'confirmed'),
      );
      return {
        date,
        label: new Intl.DateTimeFormat('en-IN', {
          weekday: 'short',
          timeZone: 'UTC',
        }).format(new Date(`${date}T12:00:00Z`)),
        confirmed: dayItems.filter((item) => item.status === 'confirmed').length,
        pending: dayItems.filter((item) => item.status === 'pending').length,
        confirmedGuests: dayItems
          .filter((item) => item.status === 'confirmed')
          .reduce((sum, item) => sum + item.guests, 0),
      };
    });

    return {
      total: this.reservations.length,
      pending: counts.pending,
      confirmed: counts.confirmed,
      rejected: counts.rejected,
      todayTotal,
      todayConfirmed,
      upcomingGuests,
      byDay,
    };
  }

  async findAdminByEmail(email: string): Promise<AdminWithPassword | null> {
    const admin = this.admins.find(
      (item) => item.email.toLowerCase() === email.trim().toLowerCase(),
    );
    return admin ? { ...admin } : null;
  }

  async findAdminById(id: string): Promise<AdminRecord | null> {
    const admin = this.admins.find((item) => item.id === id);
    if (!admin) return null;
    const { passwordHash: _passwordHash, ...safe } = admin;
    return { ...safe };
  }

  async createAdmin(input: CreateAdminInput): Promise<AdminRecord> {
    const email = input.email.trim().toLowerCase();
    if (this.admins.some((item) => item.email === email)) {
      throw new Error('An administrator with that email already exists.');
    }
    const admin: MemoryAdmin = {
      id: randomUUID(),
      name: input.name,
      email,
      role: 'admin',
      passwordHash: input.passwordHash,
      lastLoginAt: null,
      createdAt: nowISO(),
    };
    this.admins.push(admin);
    const { passwordHash: _passwordHash, ...safe } = admin;
    return { ...safe };
  }

  async updateAdminLastLogin(id: string): Promise<void> {
    const admin = this.admins.find((item) => item.id === id);
    if (admin) admin.lastLoginAt = nowISO();
  }

  async close(): Promise<void> {
    // Nothing to close for the in-memory adapter.
  }
}

export function getSortMinutes(time: string): number {
  return toMinutes(time);
}
