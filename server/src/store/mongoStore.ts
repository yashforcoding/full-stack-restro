import mongoose from 'mongoose';
import { config } from '../config/env.js';
import { Admin } from '../models/Admin.js';
import { Reservation } from '../models/Reservation.js';
import { generateReference } from '../utils/reference.js';
import { getISTNow, getNextSevenDays, TIME_SLOTS } from '../utils/time.js';
import type {
  AdminRecord,
  AdminWithPassword,
  AvailabilitySlot,
  CreateAdminInput,
  CreateReservationInput,
  DataStore,
  DayLoad,
  PaginatedReservations,
  ReservationListFilters,
  ReservationRecord,
  ReservationStats,
  ReservationStatus,
} from './types.js';

type LeanRecord = Record<string, any>;

function mapReservation(doc: LeanRecord): ReservationRecord {
  return {
    id: String(doc._id),
    reference: String(doc.reference),
    name: String(doc.name),
    email: String(doc.email),
    phone: String(doc.phone),
    date: String(doc.date),
    time: String(doc.time),
    guests: Number(doc.guests),
    specialRequests: String(doc.specialRequests ?? ''),
    status: doc.status as ReservationStatus,
    createdAt: new Date(doc.createdAt).toISOString(),
    updatedAt: new Date(doc.updatedAt).toISOString(),
  };
}

function mapAdmin(doc: LeanRecord): AdminRecord {
  return {
    id: String(doc._id),
    name: String(doc.name),
    email: String(doc.email),
    role: 'admin',
    lastLoginAt: doc.lastLoginAt ? new Date(doc.lastLoginAt).toISOString() : null,
    createdAt: new Date(doc.createdAt).toISOString(),
  };
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function dayLabel(date: string) {
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    timeZone: 'UTC',
  }).format(new Date(`${date}T12:00:00Z`));
}

export class MongoStore implements DataStore {
  readonly mode = 'mongodb' as const;

  async createReservation(input: CreateReservationInput): Promise<ReservationRecord> {
    for (let attempt = 0; attempt < 6; attempt += 1) {
      try {
        const created = await Reservation.create({
          reference: generateReference(),
          ...input,
          status: 'pending',
        });
        return mapReservation(created.toObject() as LeanRecord);
      } catch (error) {
        if ((error as { code?: number }).code === 11000) continue;
        throw error;
      }
    }

    throw new Error('Unable to allocate a unique reservation reference.');
  }

  async listReservations(
    filters: ReservationListFilters,
  ): Promise<PaginatedReservations> {
    const query: Record<string, unknown> = {};
    if (filters.status !== 'all') query.status = filters.status;
    if (filters.date) query.date = filters.date;
    if (filters.search?.trim()) {
      const expression = new RegExp(escapeRegex(filters.search.trim()), 'i');
      query.$or = [
        { name: expression },
        { email: expression },
        { phone: expression },
        { reference: expression },
      ];
    }

    const skip = (filters.page - 1) * filters.limit;
    const [docs, total] = await Promise.all([
      Reservation.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(filters.limit)
        .lean(),
      Reservation.countDocuments(query),
    ]);

    return {
      items: docs.map((doc) => mapReservation(doc as LeanRecord)),
      total,
      page: filters.page,
      pages: Math.max(1, Math.ceil(total / filters.limit)),
      limit: filters.limit,
    };
  }

  async getAvailability(date: string): Promise<AvailabilitySlot[]> {
    const counts = await Reservation.aggregate<{ _id: string; count: number }>([
      {
        $match: {
          date,
          status: { $in: ['pending', 'confirmed'] },
        },
      },
      { $group: { _id: '$time', count: { $sum: 1 } } },
    ]);
    const countByTime = new Map(counts.map((item) => [item._id, item.count]));

    return TIME_SLOTS.map((time) => {
      const remaining = Math.max(
        0,
        config.slotCapacity - (countByTime.get(time) ?? 0),
      );
      return { time, available: remaining > 0, remaining };
    });
  }

  async updateReservationStatus(
    id: string,
    status: ReservationStatus,
  ): Promise<ReservationRecord | null> {
    if (!mongoose.isValidObjectId(id)) return null;
    try {
      const doc = await Reservation.findByIdAndUpdate(
        id,
        { $set: { status } },
        { new: true, runValidators: true },
      ).lean();
      return doc ? mapReservation(doc as LeanRecord) : null;
    } catch {
      return null;
    }
  }

  async getStats(): Promise<ReservationStats> {
    const today = getISTNow().date;
    const days = getNextSevenDays();

    const [
      total,
      pending,
      confirmed,
      rejected,
      upcomingGuestsAgg,
      todayTotal,
      todayConfirmed,
      byDayRaw,
    ] = await Promise.all([
      Reservation.countDocuments(),
      Reservation.countDocuments({ status: 'pending' }),
      Reservation.countDocuments({ status: 'confirmed' }),
      Reservation.countDocuments({ status: 'rejected' }),
      Reservation.aggregate<{ _id: null; guests: number }>([
        { $match: { status: 'confirmed', date: { $gte: today } } },
        { $group: { _id: null, guests: { $sum: '$guests' } } },
      ]),
      Reservation.countDocuments({ date: today }),
      Reservation.countDocuments({ date: today, status: 'confirmed' }),
      Reservation.aggregate<{
        _id: { date: string; status: ReservationStatus };
        count: number;
        guests: number;
      }>([
        {
          $match: {
            date: { $in: days },
            status: { $in: ['pending', 'confirmed'] },
          },
        },
        {
          $group: {
            _id: { date: '$date', status: '$status' },
            count: { $sum: 1 },
            guests: { $sum: '$guests' },
          },
        },
      ]),
    ]);

    const byDay: DayLoad[] = days.map((date) => {
      const confirmedRow = byDayRaw.find(
        (item) => item._id.date === date && item._id.status === 'confirmed',
      );
      const pendingRow = byDayRaw.find(
        (item) => item._id.date === date && item._id.status === 'pending',
      );
      return {
        date,
        label: dayLabel(date),
        confirmed: confirmedRow?.count ?? 0,
        pending: pendingRow?.count ?? 0,
        confirmedGuests: confirmedRow?.guests ?? 0,
      };
    });

    return {
      total,
      pending,
      confirmed,
      rejected,
      todayTotal,
      todayConfirmed,
      upcomingGuests: upcomingGuestsAgg[0]?.guests ?? 0,
      byDay,
    };
  }

  async findAdminByEmail(email: string): Promise<AdminWithPassword | null> {
    const doc = await Admin.findOne({ email: email.trim().toLowerCase() })
      .select('+passwordHash')
      .lean();
    if (!doc) return null;
    return {
      ...mapAdmin(doc as LeanRecord),
      passwordHash: String((doc as LeanRecord).passwordHash),
    };
  }

  async findAdminById(id: string): Promise<AdminRecord | null> {
    if (!mongoose.isValidObjectId(id)) return null;
    const doc = await Admin.findById(id).lean();
    return doc ? mapAdmin(doc as LeanRecord) : null;
  }

  async createAdmin(input: CreateAdminInput): Promise<AdminRecord> {
    const doc = await Admin.create({
      name: input.name,
      email: input.email.trim().toLowerCase(),
      passwordHash: input.passwordHash,
      role: 'admin',
    });
    return mapAdmin(doc.toObject() as LeanRecord);
  }

  async updateAdminLastLogin(id: string): Promise<void> {
    if (!mongoose.isValidObjectId(id)) return;
    await Admin.findByIdAndUpdate(id, { $set: { lastLoginAt: new Date() } });
  }

  async close(): Promise<void> {
    await mongoose.disconnect();
  }
}
