import mongoose from 'mongoose';
import { config } from '../config/env.js';
import { Admin } from '../models/Admin.js';
import { Customer } from '../models/Customer.js';
import { Reservation } from '../models/Reservation.js';
import { ReservationClaim } from '../models/ReservationClaim.js';
import {
  buildCustomerListItem,
  computeCustomerMetrics,
  deriveCustomerSegments,
  getCrmToday,
  getUpcomingCelebrations,
  isRepeatCustomer,
  isReturningCustomer,
  matchesCustomerType,
  recentMonthBuckets,
  toISTMonthKey,
} from '../utils/crm.js';
import { phoneNumbersMatch } from '../utils/phone.js';
import { generateReference } from '../utils/reference.js';
import {
  addDaysToISODate,
  getISTNow,
  getNextSevenDays,
  TIME_SLOTS,
} from '../utils/time.js';
import { DuplicateCustomerEmailError } from './types.js';
import type {
  AdminRecord,
  AdminUpdateCustomerInput,
  AdminWithPassword,
  AvailabilitySlot,
  CreateAdminInput,
  CreateCustomerInput,
  CreateReservationInput,
  CustomerListItem,
  CustomerListFilters,
  CustomerMetrics,
  CustomerProfile,
  CustomerRecord,
  CustomerReservationRecord,
  CustomerSegment,
  CustomerSummary,
  CustomerWithPassword,
  CrmOverview,
  DataStore,
  DayLoad,
  EraseCustomerResult,
  PaginatedCustomers,
  PaginatedReservations,
  PublicReservationStatus,
  RequestReservationClaimInput,
  RequestReservationClaimResult,
  ReservationAttendance,
  ReservationClaimRecord,
  ReservationListFilters,
  ReservationRecord,
  ReservationStats,
  ReservationStatus,
  ReservationStatusTransition,
  ReviewReservationClaimResult,
  TrackingReservationLookup,
  UpdateCustomerProfileInput,
} from './types.js';

type LeanRecord = Record<string, any>;

function mapReservation(doc: LeanRecord): ReservationRecord {
  return {
    id: String(doc._id),
    reference: String(doc.reference),
    customerId: doc.customerId ? String(doc.customerId) : null,
    name: String(doc.name),
    email: String(doc.email),
    phone: String(doc.phone),
    date: String(doc.date),
    time: String(doc.time),
    guests: Number(doc.guests),
    specialRequests: String(doc.specialRequests ?? ''),
    status: doc.status as ReservationStatus,
    attendance: (doc.attendance as ReservationAttendance) ?? 'unrecorded',
    createdAt: new Date(doc.createdAt).toISOString(),
    updatedAt: new Date(doc.updatedAt).toISOString(),
  };
}

function mapPublicStatus(doc: LeanRecord): PublicReservationStatus {
  return {
    reference: String(doc.reference),
    date: String(doc.date),
    time: String(doc.time),
    guests: Number(doc.guests),
    status: doc.status as ReservationStatus,
  };
}

function mapCustomerReservation(doc: LeanRecord): CustomerReservationRecord {
  return {
    id: String(doc._id),
    reference: String(doc.reference),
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

function mapCustomer(doc: LeanRecord): CustomerRecord {
  return {
    id: String(doc._id),
    name: String(doc.name),
    email: String(doc.email),
    phone: String(doc.phone),
    profilePhoto: doc.profilePhoto ? String(doc.profilePhoto) : null,
    dateOfBirth: doc.dateOfBirth ? String(doc.dateOfBirth) : null,
    anniversary: doc.anniversary ? String(doc.anniversary) : null,
    dietaryPreferences: String(doc.dietaryPreferences ?? ''),
    foodAllergies: String(doc.foodAllergies ?? ''),
    favouriteCuisine: String(doc.favouriteCuisine ?? ''),
    preferredSeating: String(doc.preferredSeating ?? ''),
    adminNotes: String(doc.adminNotes ?? ''),
    tags: Array.isArray(doc.tags) ? (doc.tags as CustomerRecord['tags']) : [],
    personalizationConsent: Boolean(doc.personalizationConsent),
    personalizationConsentAt: doc.personalizationConsentAt
      ? new Date(doc.personalizationConsentAt).toISOString()
      : null,
    anonymizedAt: doc.anonymizedAt ? new Date(doc.anonymizedAt).toISOString() : null,
    lastLoginAt: doc.lastLoginAt ? new Date(doc.lastLoginAt).toISOString() : null,
    createdAt: new Date(doc.createdAt).toISOString(),
    updatedAt: new Date(doc.updatedAt).toISOString(),
  };
}

function toCustomerSummary(customer: CustomerRecord): CustomerSummary {
  return {
    id: customer.id,
    name: customer.name,
    email: customer.email,
    phone: customer.phone,
    profilePhoto: customer.profilePhoto,
    tags: [...customer.tags],
  };
}

function summaryFromDoc(doc: LeanRecord): CustomerSummary {
  return {
    id: String(doc._id),
    name: String(doc.name),
    email: String(doc.email),
    phone: String(doc.phone),
    profilePhoto: doc.profilePhoto ? String(doc.profilePhoto) : null,
    tags: Array.isArray(doc.tags) ? (doc.tags as CustomerSummary['tags']) : [],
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

function validObjectIds(ids: string[]) {
  return ids
    .filter((id) => mongoose.isValidObjectId(id))
    .map((id) => new mongoose.Types.ObjectId(id));
}

const EMPTY_DATE_MAX = '0000-00-00';
const EMPTY_DATE_MIN = '9999-12-31';

function cleanMaxDate(value: unknown): string | null {
  if (!value || String(value) === EMPTY_DATE_MAX) return null;
  return String(value);
}

function cleanMinDate(value: unknown): string | null {
  if (!value || String(value) === EMPTY_DATE_MIN) return null;
  return String(value);
}

export class MongoStore implements DataStore {
  readonly mode = 'mongodb' as const;

  async createReservation(input: CreateReservationInput): Promise<ReservationRecord> {
    for (let attempt = 0; attempt < 6; attempt += 1) {
      try {
        const created = await Reservation.create({
          reference: generateReference(),
          ...input,
          customerId: input.customerId ?? null,
          status: 'pending',
          attendance: 'unrecorded',
        });
        const records = await this.enrichReservations([
          mapReservation(created.toObject() as LeanRecord),
        ]);
        return records[0]!;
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

    const items = await this.enrichReservations(
      docs.map((doc) => mapReservation(doc as LeanRecord)),
    );

    return {
      items,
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
  ): Promise<ReservationStatusTransition | null> {
    if (!mongoose.isValidObjectId(id)) return null;

    // Conditional write: only one concurrent request can move a reservation
    // out of its current status, so duplicate clicks cannot trigger duplicate
    // emails. `returnDocument: 'before'` gives us the previous status safely.
    const now = new Date();
    const before = await Reservation.findOneAndUpdate(
      { _id: id, status: { $ne: status } },
      { $set: { status, updatedAt: now } },
      { returnDocument: 'before', runValidators: true, timestamps: false },
    ).lean();

    if (before) {
      const previous = mapReservation(before as LeanRecord);
      const [reservation] = await this.enrichReservations([
        {
          ...previous,
          status,
          updatedAt: now.toISOString(),
        },
      ]);
      return {
        reservation: reservation!,
        previousStatus: previous.status,
        changed: true,
      };
    }

    const current = await Reservation.findById(id).lean();
    if (!current) return null;

    const [reservation] = await this.enrichReservations([
      mapReservation(current as LeanRecord),
    ]);
    return {
      reservation: reservation!,
      previousStatus: reservation!.status,
      changed: false,
    };
  }

  async updateReservationAttendance(
    id: string,
    attendance: ReservationAttendance,
  ): Promise<ReservationRecord | null> {
    if (!mongoose.isValidObjectId(id)) return null;
    const doc = await Reservation.findByIdAndUpdate(
      id,
      { $set: { attendance, updatedAt: new Date() } },
      { returnDocument: 'after', runValidators: true, timestamps: false },
    ).lean();
    if (!doc) return null;
    const [record] = await this.enrichReservations([
      mapReservation(doc as LeanRecord),
    ]);
    return record!;
  }

  async findReservationForTracking(
    reference: string,
    phone: string,
  ): Promise<TrackingReservationLookup | null> {
    const doc = await Reservation.findOne({
      reference: reference.trim().toUpperCase(),
    })
      .select('reference phone date time guests status')
      .lean();

    if (!doc) return null;
    if (!phoneNumbersMatch(String(doc.phone), phone)) return null;
    return {
      id: String(doc._id),
      reservation: mapPublicStatus(doc as LeanRecord),
    };
  }

  async getReservationForTracking(
    id: string,
    reference: string,
  ): Promise<PublicReservationStatus | null> {
    if (!mongoose.isValidObjectId(id)) return null;
    const doc = await Reservation.findOne({
      _id: id,
      reference: reference.trim().toUpperCase(),
    })
      .select('reference date time guests status')
      .lean();
    return doc ? mapPublicStatus(doc as LeanRecord) : null;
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

  async findCustomerByEmail(email: string): Promise<CustomerWithPassword | null> {
    const doc = await Customer.findOne({ email: email.trim().toLowerCase() })
      .select('+passwordHash')
      .lean();
    if (!doc) return null;
    return {
      ...mapCustomer(doc as LeanRecord),
      passwordHash: String((doc as LeanRecord).passwordHash),
    };
  }

  async findCustomerById(id: string): Promise<CustomerRecord | null> {
    if (!mongoose.isValidObjectId(id)) return null;
    const doc = await Customer.findById(id).lean();
    return doc ? mapCustomer(doc as LeanRecord) : null;
  }

  async createCustomer(input: CreateCustomerInput): Promise<CustomerRecord> {
    try {
      const doc = await Customer.create({
        name: input.name,
        email: input.email.trim().toLowerCase(),
        phone: input.phone,
        passwordHash: input.passwordHash,
      });
      return mapCustomer(doc.toObject() as LeanRecord);
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        throw new DuplicateCustomerEmailError();
      }
      throw error;
    }
  }

  async updateCustomerLastLogin(id: string): Promise<void> {
    if (!mongoose.isValidObjectId(id)) return;
    await Customer.findByIdAndUpdate(id, { $set: { lastLoginAt: new Date() } });
  }

  private buildProfileUpdate(input: UpdateCustomerProfileInput): Record<string, unknown> {
    const update: Record<string, unknown> = {};
    if (input.profilePhoto !== undefined) update.profilePhoto = input.profilePhoto;
    if (input.dateOfBirth !== undefined) update.dateOfBirth = input.dateOfBirth;
    if (input.anniversary !== undefined) update.anniversary = input.anniversary;
    if (input.dietaryPreferences !== undefined) {
      update.dietaryPreferences = input.dietaryPreferences;
    }
    if (input.foodAllergies !== undefined) update.foodAllergies = input.foodAllergies;
    if (input.favouriteCuisine !== undefined) {
      update.favouriteCuisine = input.favouriteCuisine;
    }
    if (input.preferredSeating !== undefined) {
      update.preferredSeating = input.preferredSeating;
    }
    if (input.personalizationConsent !== undefined) {
      update.personalizationConsent = input.personalizationConsent;
      update.personalizationConsentAt = input.personalizationConsent
        ? new Date()
        : null;
      if (!input.personalizationConsent) {
        update.profilePhoto = null;
        update.dateOfBirth = null;
        update.anniversary = null;
        update.dietaryPreferences = '';
        update.foodAllergies = '';
        update.favouriteCuisine = '';
        update.preferredSeating = '';
      }
    }
    return update;
  }

  async updateCustomerProfile(
    id: string,
    input: UpdateCustomerProfileInput,
  ): Promise<CustomerRecord | null> {
    if (!mongoose.isValidObjectId(id)) return null;
    const update = this.buildProfileUpdate(input);
    const doc = await Customer.findOneAndUpdate(
      { _id: id, anonymizedAt: null },
      { $set: update },
      { returnDocument: 'after', runValidators: true },
    ).lean();
    return doc ? mapCustomer(doc as LeanRecord) : null;
  }

  async updateCustomerCrm(
    id: string,
    input: AdminUpdateCustomerInput,
  ): Promise<CustomerRecord | null> {
    if (!mongoose.isValidObjectId(id)) return null;
    const update = this.buildProfileUpdate(input);
    if (input.adminNotes !== undefined) update.adminNotes = input.adminNotes;
    if (input.tags !== undefined) update.tags = [...new Set(input.tags)];
    const doc = await Customer.findOneAndUpdate(
      { _id: id, anonymizedAt: null },
      { $set: update },
      { returnDocument: 'after', runValidators: true },
    ).lean();
    return doc ? mapCustomer(doc as LeanRecord) : null;
  }

  async listCustomerReservations(
    customerId: string,
  ): Promise<CustomerReservationRecord[]> {
    if (!mongoose.isValidObjectId(customerId)) return [];
    const docs = await Reservation.find({ customerId })
      .sort({ date: -1, time: -1 })
      .select('reference date time guests specialRequests status createdAt updatedAt')
      .lean();
    return docs.map((doc) => mapCustomerReservation(doc as LeanRecord));
  }

  async listCustomers(filters: CustomerListFilters): Promise<PaginatedCustomers> {
    const today = getCrmToday();
    const query: Record<string, unknown> = { anonymizedAt: null };

    if (filters.search?.trim()) {
      const expression = new RegExp(escapeRegex(filters.search.trim()), 'i');
      query.$or = [
        { name: expression },
        { email: expression },
        { phone: expression },
      ];
    }
    if (filters.name?.trim()) {
      query.name = new RegExp(escapeRegex(filters.name.trim()), 'i');
    }
    if (filters.email?.trim()) {
      query.email = new RegExp(escapeRegex(filters.email.trim()), 'i');
    }
    if (filters.phone?.trim()) {
      query.phone = new RegExp(escapeRegex(filters.phone.trim()), 'i');
    }
    if (filters.tag !== 'all') query.tags = filters.tag;

    if (filters.registeredFrom || filters.registeredTo) {
      const range: Record<string, Date> = {};
      if (filters.registeredFrom) {
        range.$gte = new Date(`${filters.registeredFrom}T00:00:00+05:30`);
      }
      if (filters.registeredTo) {
        const nextDay = addDaysToISODate(filters.registeredTo, 1);
        range.$lt = new Date(`${nextDay}T00:00:00+05:30`);
      }
      query.createdAt = range;
    }

    const docs = await Customer.find(query).lean();
    const ids = docs.map((doc) => String(doc._id));
    const metricsById = await this.aggregateMetricsByCustomer(ids, today);

    const items: CustomerListItem[] = docs
      .map((doc) => {
        const customer = mapCustomer(doc as LeanRecord);
        const metrics =
          metricsById.get(customer.id) ?? computeCustomerMetrics([], today);
        return {
          ...customer,
          metrics,
          segments: deriveCustomerSegments(customer, metrics, today),
        };
      })
      .filter((item) => matchesCustomerType(item, filters.type));

    items.sort((a, b) => {
      if (filters.sort === 'name') return a.name.localeCompare(b.name);
      if (filters.sort === 'latest_reservation') {
        const aDate = a.metrics.latestReservationDate ?? '';
        const bDate = b.metrics.latestReservationDate ?? '';
        const order = bDate.localeCompare(aDate);
        return order !== 0 ? order : b.createdAt.localeCompare(a.createdAt);
      }
      return b.createdAt.localeCompare(a.createdAt);
    });

    const total = items.length;
    const pages = Math.max(1, Math.ceil(total / filters.limit));
    const start = (filters.page - 1) * filters.limit;

    return {
      items: items.slice(start, start + filters.limit),
      total,
      page: filters.page,
      pages,
      limit: filters.limit,
    };
  }

  async getCustomerProfile(id: string): Promise<CustomerProfile | null> {
    if (!mongoose.isValidObjectId(id)) return null;
    const doc = await Customer.findById(id).lean();
    if (!doc) return null;
    const customer = mapCustomer(doc as LeanRecord);
    const today = getCrmToday();

    const reservationDocs = await Reservation.find({ customerId: id })
      .sort({ date: -1, time: -1 })
      .lean();
    const reservations = reservationDocs.map((item) =>
      mapReservation(item as LeanRecord),
    );
    const metrics = computeCustomerMetrics(reservations, today);

    return {
      ...customer,
      metrics,
      segments: deriveCustomerSegments(customer, metrics, today),
      reservations,
      claims: await this.listCustomerClaims(id),
    };
  }

  async getCrmOverview(): Promise<CrmOverview> {
    const today = getCrmToday();
    const monthKey = today.slice(0, 7);
    const buckets = recentMonthBuckets(today);

    const [docs, metricsById, trendRows, pendingClaimDocs] = await Promise.all([
      Customer.find({ anonymizedAt: null }).lean(),
      this.aggregateMetricsAll(today),
      Reservation.aggregate<{
        _id: string;
        total: number;
        confirmed: number;
        pending: number;
        rejected: number;
      }>([
        {
          $match: {
            date: {
              $gte: `${buckets[0]!.month}-01`,
              $lte: `${buckets[buckets.length - 1]!.month}-31`,
            },
          },
        },
        {
          $group: {
            _id: { $substrCP: ['$date', 0, 7] },
            total: { $sum: 1 },
            confirmed: {
              $sum: { $cond: [{ $eq: ['$status', 'confirmed'] }, 1, 0] },
            },
            pending: { $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] } },
            rejected: { $sum: { $cond: [{ $eq: ['$status', 'rejected'] }, 1, 0] } },
          },
        },
      ]),
      ReservationClaim.find({ status: 'pending' })
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    const customers = docs.map((doc) => mapCustomer(doc as LeanRecord));
    const items: CustomerListItem[] = customers.map((customer) => {
      const metrics =
        metricsById.get(customer.id) ?? computeCustomerMetrics([], today);
      return {
        ...customer,
        metrics,
        segments: deriveCustomerSegments(customer, metrics, today),
      };
    });

    const segments: Record<CustomerSegment, number> = {
      new: 0,
      regular: 0,
      vip: 0,
      inactive: 0,
      celebration: 0,
    };
    for (const item of items) {
      for (const segment of item.segments) segments[segment] += 1;
    }

    const registrationCounts = new Map<string, number>();
    for (const customer of customers) {
      const key = toISTMonthKey(customer.createdAt);
      registrationCounts.set(key, (registrationCounts.get(key) ?? 0) + 1);
    }
    const trendMap = new Map(trendRows.map((row) => [row._id, row]));

    const celebrations = customers
      .flatMap((customer) => getUpcomingCelebrations(customer, today))
      .sort((a, b) => a.inDays - b.inDays);

    return {
      totals: {
        totalCustomers: customers.length,
        newCustomersThisMonth: customers.filter(
          (customer) => toISTMonthKey(customer.createdAt) === monthKey,
        ).length,
        repeatCustomers: items.filter((item) => isRepeatCustomer(item.metrics)).length,
        vipCustomers: customers.filter((customer) => customer.tags.includes('VIP'))
          .length,
        upcomingReservationCustomers: items.filter(
          (item) => item.metrics.upcomingReservations > 0,
        ).length,
      },
      newVsReturning: {
        newCustomers: items.filter((item) => !isReturningCustomer(item.metrics)).length,
        returningCustomers: items.filter((item) => isReturningCustomer(item.metrics))
          .length,
      },
      segments,
      registrationTrend: buckets.map((bucket) => ({
        month: bucket.month,
        label: bucket.label,
        count: registrationCounts.get(bucket.month) ?? 0,
      })),
      reservationTrend: buckets.map((bucket) => {
        const row = trendMap.get(bucket.month);
        return {
          month: bucket.month,
          label: bucket.label,
          total: row?.total ?? 0,
          confirmed: row?.confirmed ?? 0,
          pending: row?.pending ?? 0,
          rejected: row?.rejected ?? 0,
        };
      }),
      recentCustomers: [...items]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 5),
      upcomingCelebrations: celebrations,
      pendingClaims: await this.mapClaimDocs(pendingClaimDocs as LeanRecord[]),
    };
  }

  async eraseCustomer(
    id: string,
    mode: 'anonymize' | 'delete',
  ): Promise<EraseCustomerResult | null> {
    if (!mongoose.isValidObjectId(id)) return null;
    const existing = await Customer.findById(id).lean();
    if (!existing) return null;

    const now = new Date();
    const reservationsResult = await Reservation.updateMany(
      { customerId: id },
      { $set: { customerId: null, updatedAt: now } },
    );
    const claimsResult = await ReservationClaim.deleteMany({ customerId: id });

    if (mode === 'delete') {
      await Customer.findByIdAndDelete(id);
    } else {
      await Customer.findByIdAndUpdate(
        id,
        {
          $set: {
            name: 'Deleted guest',
            email: `anonymized+${id}@deleted.local`,
            phone: 'redacted',
            passwordHash: `!anonymized-${new mongoose.Types.ObjectId()}`,
            profilePhoto: null,
            dateOfBirth: null,
            anniversary: null,
            dietaryPreferences: '',
            foodAllergies: '',
            favouriteCuisine: '',
            preferredSeating: '',
            adminNotes: '',
            tags: [],
            personalizationConsent: false,
            personalizationConsentAt: null,
            lastLoginAt: null,
            anonymizedAt: now,
          },
        },
        { runValidators: true },
      );
    }

    return {
      mode,
      customerId: id,
      reservationsDetached: reservationsResult.modifiedCount ?? 0,
      claimsDeleted: claimsResult.deletedCount ?? 0,
    };
  }

  async requestReservationClaim(
    input: RequestReservationClaimInput,
  ): Promise<RequestReservationClaimResult> {
    const reference = input.reference.trim().toUpperCase();
    const reservation = await Reservation.findOne({ reference })
      .select('reference phone customerId status')
      .lean();
    if (!reservation || !phoneNumbersMatch(String(reservation.phone), input.phone)) {
      return { ok: false, reason: 'reservation_not_found' };
    }
    if ((reservation as LeanRecord).customerId) {
      return { ok: false, reason: 'already_linked' };
    }
    if (reservation.status === 'rejected') {
      return { ok: false, reason: 'not_eligible' };
    }

    const existingPending = await ReservationClaim.findOne({
      reservationId: reservation._id,
      status: 'pending',
    }).lean();
    if (existingPending) {
      return {
        ok: false,
        reason:
          String(existingPending.customerId) === input.customer.id
            ? 'duplicate_claim'
            : 'not_eligible',
      };
    }

    try {
      const created = await ReservationClaim.create({
        reservationId: reservation._id,
        reference,
        customerId: input.customer.id,
        status: 'pending',
      });
      const records = await this.mapClaimDocs([
        created.toObject() as LeanRecord,
      ]);
      return { ok: true, claim: records[0]! };
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        return { ok: false, reason: 'duplicate_claim' };
      }
      throw error;
    }
  }

  async listCustomerClaims(customerId: string): Promise<ReservationClaimRecord[]> {
    if (!mongoose.isValidObjectId(customerId)) return [];
    const docs = await ReservationClaim.find({ customerId })
      .sort({ createdAt: -1 })
      .lean();
    return this.mapClaimDocs(docs as LeanRecord[]);
  }

  async listPendingClaims(): Promise<ReservationClaimRecord[]> {
    const docs = await ReservationClaim.find({ status: 'pending' })
      .sort({ createdAt: -1 })
      .lean();
    return this.mapClaimDocs(docs as LeanRecord[]);
  }

  async reviewReservationClaim(
    claimId: string,
    decision: 'approve' | 'reject',
    adminId: string,
  ): Promise<ReviewReservationClaimResult> {
    if (!mongoose.isValidObjectId(claimId)) return { ok: false, reason: 'not_found' };
    const claim = await ReservationClaim.findById(claimId).lean();
    if (!claim) return { ok: false, reason: 'not_found' };
    if (claim.status !== 'pending') {
      return { ok: false, reason: 'already_reviewed' };
    }

    const now = new Date();
    const updatedClaim = await ReservationClaim.findOneAndUpdate(
      { _id: claimId, status: 'pending' },
      {
        $set: {
          status: decision === 'approve' ? 'approved' : 'rejected',
          reviewedAt: now,
          reviewedByAdminId: adminId,
          updatedAt: now,
        },
      },
      { returnDocument: 'after', runValidators: true, timestamps: false },
    ).lean();

    if (!updatedClaim) {
      const current = await ReservationClaim.findById(claimId).lean();
      return {
        ok: false,
        reason: current ? 'already_reviewed' : 'not_found',
      };
    }

    let linkedReservationDoc: LeanRecord | null = null;
    if (decision === 'approve') {
      const linked = await Reservation.findOneAndUpdate(
        {
          _id: claim.reservationId,
          customerId: null,
          status: { $ne: 'rejected' },
        },
        {
          $set: { customerId: claim.customerId, updatedAt: now },
        },
        { returnDocument: 'after', runValidators: true, timestamps: false },
      ).lean();

      if (!linked) {
        await ReservationClaim.findByIdAndUpdate(claimId, {
          $set: {
            status: 'pending',
            reviewedAt: null,
            reviewedByAdminId: null,
            updatedAt: new Date(),
          },
        });
        return { ok: false, reason: 'reservation_unavailable' };
      }
      linkedReservationDoc = linked as LeanRecord;

      await ReservationClaim.updateMany(
        {
          reservationId: claim.reservationId,
          status: 'pending',
          _id: { $ne: claimId },
        },
        {
          $set: {
            status: 'rejected',
            reviewedAt: now,
            reviewedByAdminId: adminId,
            updatedAt: now,
          },
        },
      );
    } else {
      const reservation = await Reservation.findById(claim.reservationId).lean();
      linkedReservationDoc = reservation ? (reservation as LeanRecord) : null;
    }

    const claims = await this.mapClaimDocs([updatedClaim as LeanRecord]);
    let reservation: ReservationRecord | null = null;
    if (linkedReservationDoc) {
      const [enriched] = await this.enrichReservations([
        mapReservation(linkedReservationDoc),
      ]);
      reservation = enriched ?? null;
    }

    return { ok: true, claim: claims[0]!, reservation };
  }

  async close(): Promise<void> {
    await mongoose.disconnect();
  }

  private async enrichReservations(
    records: ReservationRecord[],
  ): Promise<ReservationRecord[]> {
    if (records.length === 0) return records;
    const ids = [
      ...new Set(
        records
          .map((record) => record.customerId)
          .filter((value): value is string => Boolean(value)),
      ),
    ];
    if (ids.length === 0) {
      return records.map((record) => ({ ...record, customer: null }));
    }

    const objectIds = validObjectIds(ids);
    const docs = await Customer.find({ _id: { $in: objectIds } })
      .select('name email phone profilePhoto tags')
      .lean();
    const summaries = new Map(
      docs.map((doc) => [String((doc as LeanRecord)._id), summaryFromDoc(doc as LeanRecord)]),
    );

    return records.map((record) => ({
      ...record,
      customer: record.customerId
        ? summaries.get(record.customerId) ?? null
        : null,
    }));
  }

  private async aggregateMetricsByCustomer(
    customerIds: string[],
    today: string,
  ): Promise<Map<string, CustomerMetrics>> {
    const result = new Map<string, CustomerMetrics>();
    const objectIds = validObjectIds(customerIds);
    if (objectIds.length === 0) return result;

    const rows = await Reservation.aggregate<{
      _id: unknown;
      totalReservations: number;
      pendingReservations: number;
      confirmedReservations: number;
      rejectedReservations: number;
      nonRejectedReservations: number;
      visitedReservations: number;
      noShowReservations: number;
      upcomingReservations: number;
      latestReservationDate: string | null;
      nextReservationDate: string | null;
      lastVisitDate: string | null;
    }>([
      { $match: { customerId: { $in: objectIds } } },
      {
        $group: {
          _id: '$customerId',
          totalReservations: { $sum: 1 },
          pendingReservations: {
            $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] },
          },
          confirmedReservations: {
            $sum: { $cond: [{ $eq: ['$status', 'confirmed'] }, 1, 0] },
          },
          rejectedReservations: {
            $sum: { $cond: [{ $eq: ['$status', 'rejected'] }, 1, 0] },
          },
          nonRejectedReservations: {
            $sum: { $cond: [{ $ne: ['$status', 'rejected'] }, 1, 0] },
          },
          visitedReservations: {
            $sum: { $cond: [{ $eq: ['$attendance', 'visited'] }, 1, 0] },
          },
          noShowReservations: {
            $sum: { $cond: [{ $eq: ['$attendance', 'no_show'] }, 1, 0] },
          },
          upcomingReservations: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $ne: ['$status', 'rejected'] },
                    { $gte: ['$date', today] },
                  ],
                },
                1,
                0,
              ],
            },
          },
          latestReservationDate: {
            $max: {
              $cond: [
                { $ne: ['$status', 'rejected'] },
                '$date',
                EMPTY_DATE_MAX,
              ],
            },
          },
          nextReservationDate: {
            $min: {
              $cond: [
                {
                  $and: [
                    { $ne: ['$status', 'rejected'] },
                    { $gte: ['$date', today] },
                  ],
                },
                '$date',
                EMPTY_DATE_MIN,
              ],
            },
          },
          lastVisitDate: {
            $max: {
              $cond: [
                { $eq: ['$attendance', 'visited'] },
                '$date',
                EMPTY_DATE_MAX,
              ],
            },
          },
        },
      },
    ]);

    for (const row of rows) {
      result.set(String(row._id), {
        totalReservations: row.totalReservations ?? 0,
        pendingReservations: row.pendingReservations ?? 0,
        confirmedReservations: row.confirmedReservations ?? 0,
        rejectedReservations: row.rejectedReservations ?? 0,
        nonRejectedReservations: row.nonRejectedReservations ?? 0,
        visitedReservations: row.visitedReservations ?? 0,
        noShowReservations: row.noShowReservations ?? 0,
        upcomingReservations: row.upcomingReservations ?? 0,
        latestReservationDate: cleanMaxDate(row.latestReservationDate),
        nextReservationDate: cleanMinDate(row.nextReservationDate),
        lastVisitDate: cleanMaxDate(row.lastVisitDate),
      });
    }

    return result;
  }

  private async aggregateMetricsAll(
    today: string,
  ): Promise<Map<string, CustomerMetrics>> {
    const rows = await Reservation.aggregate<{
      _id: unknown;
      totalReservations: number;
      pendingReservations: number;
      confirmedReservations: number;
      rejectedReservations: number;
      nonRejectedReservations: number;
      visitedReservations: number;
      noShowReservations: number;
      upcomingReservations: number;
      latestReservationDate: string | null;
      nextReservationDate: string | null;
      lastVisitDate: string | null;
    }>([
      { $match: { customerId: { $ne: null } } },
      {
        $group: {
          _id: '$customerId',
          totalReservations: { $sum: 1 },
          pendingReservations: {
            $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] },
          },
          confirmedReservations: {
            $sum: { $cond: [{ $eq: ['$status', 'confirmed'] }, 1, 0] },
          },
          rejectedReservations: {
            $sum: { $cond: [{ $eq: ['$status', 'rejected'] }, 1, 0] },
          },
          nonRejectedReservations: {
            $sum: { $cond: [{ $ne: ['$status', 'rejected'] }, 1, 0] },
          },
          visitedReservations: {
            $sum: { $cond: [{ $eq: ['$attendance', 'visited'] }, 1, 0] },
          },
          noShowReservations: {
            $sum: { $cond: [{ $eq: ['$attendance', 'no_show'] }, 1, 0] },
          },
          upcomingReservations: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $ne: ['$status', 'rejected'] },
                    { $gte: ['$date', today] },
                  ],
                },
                1,
                0,
              ],
            },
          },
          latestReservationDate: {
            $max: {
              $cond: [
                { $ne: ['$status', 'rejected'] },
                '$date',
                EMPTY_DATE_MAX,
              ],
            },
          },
          nextReservationDate: {
            $min: {
              $cond: [
                {
                  $and: [
                    { $ne: ['$status', 'rejected'] },
                    { $gte: ['$date', today] },
                  ],
                },
                '$date',
                EMPTY_DATE_MIN,
              ],
            },
          },
          lastVisitDate: {
            $max: {
              $cond: [
                { $eq: ['$attendance', 'visited'] },
                '$date',
                EMPTY_DATE_MAX,
              ],
            },
          },
        },
      },
    ]);

    const result = new Map<string, CustomerMetrics>();
    for (const row of rows) {
      result.set(String(row._id), {
        totalReservations: row.totalReservations ?? 0,
        pendingReservations: row.pendingReservations ?? 0,
        confirmedReservations: row.confirmedReservations ?? 0,
        rejectedReservations: row.rejectedReservations ?? 0,
        nonRejectedReservations: row.nonRejectedReservations ?? 0,
        visitedReservations: row.visitedReservations ?? 0,
        noShowReservations: row.noShowReservations ?? 0,
        upcomingReservations: row.upcomingReservations ?? 0,
        latestReservationDate: cleanMaxDate(row.latestReservationDate),
        nextReservationDate: cleanMinDate(row.nextReservationDate),
        lastVisitDate: cleanMaxDate(row.lastVisitDate),
      });
    }
    return result;
  }

  private async mapClaimDocs(docs: LeanRecord[]): Promise<ReservationClaimRecord[]> {
    if (docs.length === 0) return [];

    const reservationIds = validObjectIds(
      docs.map((doc) => String(doc.reservationId)),
    );
    const customerIds = validObjectIds(docs.map((doc) => String(doc.customerId)));

    const [reservations, customers] = await Promise.all([
      reservationIds.length
        ? Reservation.find({ _id: { $in: reservationIds } })
            .select('reference date time guests status customerId')
            .lean()
        : Promise.resolve([]),
      customerIds.length
        ? Customer.find({ _id: { $in: customerIds } })
            .select('name email phone tags')
            .lean()
        : Promise.resolve([]),
    ]);

    const reservationMap = new Map(
      reservations.map((doc) => [String((doc as LeanRecord)._id), doc as LeanRecord]),
    );
    const customerMap = new Map(
      customers.map((doc) => [String((doc as LeanRecord)._id), doc as LeanRecord]),
    );

    return docs.map((doc) => {
      const reservationId = String(doc.reservationId);
      const customerId = String(doc.customerId);
      const reservation = reservationMap.get(reservationId);
      const customer = customerMap.get(customerId);
      return {
        id: String(doc._id),
        reservationId,
        reference: String(doc.reference),
        customerId,
        status: doc.status,
        createdAt: new Date(doc.createdAt).toISOString(),
        reviewedAt: doc.reviewedAt ? new Date(doc.reviewedAt).toISOString() : null,
        reviewedByAdminId: doc.reviewedByAdminId
          ? String(doc.reviewedByAdminId)
          : null,
        reservation: reservation
          ? {
              id: reservationId,
              reference: String(reservation.reference),
              date: String(reservation.date),
              time: String(reservation.time),
              guests: Number(reservation.guests),
              status: reservation.status as ReservationStatus,
              customerId: reservation.customerId
                ? String(reservation.customerId)
                : null,
            }
          : null,
        customer: customer
          ? {
              id: customerId,
              name: String(customer.name),
              email: String(customer.email),
              phone: String(customer.phone),
              tags: (Array.isArray(customer.tags)
                ? customer.tags
                : []) as CustomerSummary['tags'],
            }
          : null,
      };
    });
  }
}
