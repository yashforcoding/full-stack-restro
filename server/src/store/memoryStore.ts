import { randomUUID } from 'node:crypto';
import { config } from '../config/env.js';
import {
  buildCustomerListItem,
  computeCustomerMetrics,
  deriveCustomerSegments,
  getCrmToday,
  getUpcomingCelebrations,
  isRepeatCustomer,
  isReturningCustomer,
  isWithinRegistrationRange,
  matchesCustomerType,
  recentMonthBuckets,
  reservationSortNewestFirst,
  toISTMonthKey,
} from '../utils/crm.js';
import { phoneNumbersMatch } from '../utils/phone.js';
import { generateReference } from '../utils/reference.js';
import {
  getISTNow,
  getNextSevenDays,
  toMinutes,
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
  CustomerProfile,
  CustomerRecord,
  CustomerReservationRecord,
  CustomerSegment,
  CustomerSummary,
  CustomerWithPassword,
  DataStore,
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

type MemoryAdmin = AdminRecord & { passwordHash: string };
type MemoryCustomer = CustomerRecord & { passwordHash: string };
type MemoryReservation = ReservationRecord;

interface MemoryClaim {
  id: string;
  reservationId: string;
  reference: string;
  customerId: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  updatedAt: string;
  reviewedAt: string | null;
  reviewedByAdminId: string | null;
}

function nowISO() {
  return new Date().toISOString();
}

function toPublicStatus(record: ReservationRecord): PublicReservationStatus {
  return {
    reference: record.reference,
    date: record.date,
    time: record.time,
    guests: record.guests,
    status: record.status,
  };
}

function toSafeCustomer(customer: MemoryCustomer): CustomerRecord {
  return {
    id: customer.id,
    name: customer.name,
    email: customer.email,
    phone: customer.phone,
    profilePhoto: customer.profilePhoto,
    dateOfBirth: customer.dateOfBirth,
    anniversary: customer.anniversary,
    dietaryPreferences: customer.dietaryPreferences,
    foodAllergies: customer.foodAllergies,
    favouriteCuisine: customer.favouriteCuisine,
    preferredSeating: customer.preferredSeating,
    adminNotes: customer.adminNotes,
    tags: [...customer.tags],
    personalizationConsent: customer.personalizationConsent,
    personalizationConsentAt: customer.personalizationConsentAt,
    anonymizedAt: customer.anonymizedAt,
    lastLoginAt: customer.lastLoginAt,
    createdAt: customer.createdAt,
    updatedAt: customer.updatedAt,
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

function toCustomerReservation(record: ReservationRecord): CustomerReservationRecord {
  return {
    id: record.id,
    reference: record.reference,
    date: record.date,
    time: record.time,
    guests: record.guests,
    specialRequests: record.specialRequests,
    status: record.status,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

export class MemoryStore implements DataStore {
  readonly mode = 'memory' as const;
  private reservations: MemoryReservation[] = [];
  private admins: MemoryAdmin[] = [];
  private customers: MemoryCustomer[] = [];
  private claims: MemoryClaim[] = [];

  async createReservation(input: CreateReservationInput): Promise<ReservationRecord> {
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const reference = generateReference();
      if (this.reservations.some((item) => item.reference === reference)) continue;

      const timestamp = nowISO();
      const record: ReservationRecord = {
        id: randomUUID(),
        reference,
        ...input,
        customerId: input.customerId ?? null,
        status: 'pending',
        attendance: 'unrecorded',
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      this.reservations.push(record);
      return this.enrichReservation(record);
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
      items: filtered
        .slice(start, start + filters.limit)
        .map((item) => this.enrichReservation(item)),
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
  ): Promise<ReservationStatusTransition | null> {
    const record = this.reservations.find((item) => item.id === id);
    if (!record) return null;

    const previousStatus = record.status;
    if (previousStatus === status) {
      return {
        reservation: this.enrichReservation(record),
        previousStatus,
        changed: false,
      };
    }

    record.status = status;
    record.updatedAt = nowISO();
    return {
      reservation: this.enrichReservation(record),
      previousStatus,
      changed: true,
    };
  }

  async updateReservationAttendance(
    id: string,
    attendance: ReservationAttendance,
  ): Promise<ReservationRecord | null> {
    const record = this.reservations.find((item) => item.id === id);
    if (!record) return null;
    record.attendance = attendance;
    record.updatedAt = nowISO();
    return this.enrichReservation(record);
  }

  async findReservationForTracking(
    reference: string,
    phone: string,
  ): Promise<TrackingReservationLookup | null> {
    const wantedReference = reference.trim().toUpperCase();
    const record = this.reservations.find(
      (item) => item.reference === wantedReference,
    );
    if (!record || !phoneNumbersMatch(record.phone, phone)) return null;
    return {
      id: record.id,
      reservation: toPublicStatus(record),
    };
  }

  async getReservationForTracking(
    id: string,
    reference: string,
  ): Promise<PublicReservationStatus | null> {
    const wantedReference = reference.trim().toUpperCase();
    const record = this.reservations.find(
      (item) => item.id === id && item.reference === wantedReference,
    );
    return record ? toPublicStatus(record) : null;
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

  async findCustomerByEmail(email: string): Promise<CustomerWithPassword | null> {
    const normalized = email.trim().toLowerCase();
    const customer = this.customers.find((item) => item.email === normalized);
    if (!customer) return null;
    return { ...toSafeCustomer(customer), passwordHash: customer.passwordHash };
  }

  async findCustomerById(id: string): Promise<CustomerRecord | null> {
    const customer = this.customers.find((item) => item.id === id);
    if (!customer) return null;
    return toSafeCustomer(customer);
  }

  async createCustomer(input: CreateCustomerInput): Promise<CustomerRecord> {
    const email = input.email.trim().toLowerCase();
    if (this.customers.some((item) => item.email === email)) {
      throw new DuplicateCustomerEmailError();
    }
    const timestamp = nowISO();
    const customer: MemoryCustomer = {
      id: randomUUID(),
      name: input.name,
      email,
      phone: input.phone,
      passwordHash: input.passwordHash,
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
      anonymizedAt: null,
      lastLoginAt: null,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    this.customers.push(customer);
    return toSafeCustomer(customer);
  }

  async updateCustomerLastLogin(id: string): Promise<void> {
    const customer = this.customers.find((item) => item.id === id);
    if (customer) {
      customer.lastLoginAt = nowISO();
      customer.updatedAt = nowISO();
    }
  }

  async updateCustomerProfile(
    id: string,
    input: UpdateCustomerProfileInput,
  ): Promise<CustomerRecord | null> {
    const customer = this.customers.find((item) => item.id === id);
    if (!customer) return null;
    this.applyProfileUpdate(customer, input);
    return toSafeCustomer(customer);
  }

  async updateCustomerCrm(
    id: string,
    input: AdminUpdateCustomerInput,
  ): Promise<CustomerRecord | null> {
    const customer = this.customers.find((item) => item.id === id);
    if (!customer) return null;
    this.applyProfileUpdate(customer, input);
    if (input.adminNotes !== undefined) customer.adminNotes = input.adminNotes;
    if (input.tags !== undefined) customer.tags = [...new Set(input.tags)];
    customer.updatedAt = nowISO();
    return toSafeCustomer(customer);
  }

  private applyProfileUpdate(
    customer: MemoryCustomer,
    input: UpdateCustomerProfileInput,
  ) {
    const timestamp = nowISO();
    if (input.profilePhoto !== undefined) customer.profilePhoto = input.profilePhoto;
    if (input.dateOfBirth !== undefined) customer.dateOfBirth = input.dateOfBirth;
    if (input.anniversary !== undefined) customer.anniversary = input.anniversary;
    if (input.dietaryPreferences !== undefined) {
      customer.dietaryPreferences = input.dietaryPreferences;
    }
    if (input.foodAllergies !== undefined) customer.foodAllergies = input.foodAllergies;
    if (input.favouriteCuisine !== undefined) {
      customer.favouriteCuisine = input.favouriteCuisine;
    }
    if (input.preferredSeating !== undefined) {
      customer.preferredSeating = input.preferredSeating;
    }
    if (input.personalizationConsent !== undefined) {
      customer.personalizationConsent = input.personalizationConsent;
      customer.personalizationConsentAt = input.personalizationConsent
        ? timestamp
        : null;
      if (!input.personalizationConsent) {
        // Withdrawing consent clears the voluntary personalisation fields.
        customer.profilePhoto = null;
        customer.dateOfBirth = null;
        customer.anniversary = null;
        customer.dietaryPreferences = '';
        customer.foodAllergies = '';
        customer.favouriteCuisine = '';
        customer.preferredSeating = '';
      }
    }
    customer.updatedAt = timestamp;
  }

  async listCustomerReservations(
    customerId: string,
  ): Promise<CustomerReservationRecord[]> {
    return this.reservations
      .filter((item) => item.customerId === customerId)
      .sort(reservationSortNewestFirst)
      .map(toCustomerReservation);
  }

  async listCustomers(filters: CustomerListFilters): Promise<PaginatedCustomers> {
    const today = getCrmToday();
    const search = filters.search?.trim().toLowerCase();
    const name = filters.name?.trim().toLowerCase();
    const email = filters.email?.trim().toLowerCase();
    const phone = filters.phone?.trim().toLowerCase();

    const items = this.customers
      .filter((customer) => customer.anonymizedAt === null)
      .filter((customer) => {
        if (search) {
          const haystack = `${customer.name} ${customer.email} ${customer.phone}`.toLowerCase();
          if (!haystack.includes(search)) return false;
        }
        if (name && !customer.name.toLowerCase().includes(name)) return false;
        if (email && !customer.email.toLowerCase().includes(email)) return false;
        if (phone && !customer.phone.toLowerCase().includes(phone)) return false;
        if (filters.tag !== 'all' && !customer.tags.includes(filters.tag)) {
          return false;
        }
        return isWithinRegistrationRange(
          customer.createdAt,
          filters.registeredFrom,
          filters.registeredTo,
        );
      })
      .map((customer) =>
        buildCustomerListItem(
          toSafeCustomer(customer),
          this.reservationsOf(customer.id),
          today,
        ),
      )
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
    const customer = this.customers.find((item) => item.id === id);
    if (!customer) return null;
    const today = getCrmToday();
    const safe = toSafeCustomer(customer);
    const reservations = this.reservations
      .filter((item) => item.customerId === id)
      .sort(reservationSortNewestFirst)
      .map((item) => ({ ...item }));

    const metrics = computeCustomerMetrics(reservations, today);
    return {
      ...safe,
      metrics,
      segments: deriveCustomerSegments(safe, metrics, today),
      reservations,
      claims: this.claimsForCustomer(id),
    };
  }

  async getCrmOverview() {
    const today = getCrmToday();
    const monthKey = today.slice(0, 7);
    const activeCustomers = this.customers.filter(
      (customer) => customer.anonymizedAt === null,
    );

    const items: CustomerListItem[] = activeCustomers.map((customer) =>
      buildCustomerListItem(
        toSafeCustomer(customer),
        this.reservationsOf(customer.id),
        today,
      ),
    );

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

    const buckets = recentMonthBuckets(today);
    const registrationCounts = new Map<string, number>();
    for (const customer of activeCustomers) {
      const key = toISTMonthKey(customer.createdAt);
      registrationCounts.set(key, (registrationCounts.get(key) ?? 0) + 1);
    }

    const reservationCounts = new Map<
      string,
      { total: number; confirmed: number; pending: number; rejected: number }
    >();
    for (const reservation of this.reservations) {
      const key = reservation.date.slice(0, 7);
      const current = reservationCounts.get(key) ?? {
        total: 0,
        confirmed: 0,
        pending: 0,
        rejected: 0,
      };
      current.total += 1;
      current[reservation.status] += 1;
      reservationCounts.set(key, current);
    }

    const celebrations = activeCustomers
      .flatMap((customer) =>
        getUpcomingCelebrations(toSafeCustomer(customer), today),
      )
      .sort((a, b) => a.inDays - b.inDays);

    return {
      totals: {
        totalCustomers: activeCustomers.length,
        newCustomersThisMonth: activeCustomers.filter(
          (customer) => toISTMonthKey(customer.createdAt) === monthKey,
        ).length,
        repeatCustomers: items.filter((item) => isRepeatCustomer(item.metrics)).length,
        vipCustomers: activeCustomers.filter((customer) =>
          customer.tags.includes('VIP'),
        ).length,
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
        const counts = reservationCounts.get(bucket.month);
        return {
          month: bucket.month,
          label: bucket.label,
          total: counts?.total ?? 0,
          confirmed: counts?.confirmed ?? 0,
          pending: counts?.pending ?? 0,
          rejected: counts?.rejected ?? 0,
        };
      }),
      recentCustomers: [...items]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 5),
      upcomingCelebrations: celebrations,
      pendingClaims: this.pendingClaims(),
    };
  }

  async eraseCustomer(
    id: string,
    mode: 'anonymize' | 'delete',
  ): Promise<EraseCustomerResult | null> {
    const index = this.customers.findIndex((item) => item.id === id);
    if (index === -1) return null;

    const timestamp = nowISO();
    let reservationsDetached = 0;
    for (const reservation of this.reservations) {
      if (reservation.customerId === id) {
        reservation.customerId = null;
        reservation.updatedAt = timestamp;
        reservationsDetached += 1;
      }
    }

    const claimsBefore = this.claims.length;
    this.claims = this.claims.filter((claim) => claim.customerId !== id);
    const claimsDeleted = claimsBefore - this.claims.length;

    if (mode === 'delete') {
      this.customers.splice(index, 1);
    } else {
      const customer = this.customers[index];
      customer.name = 'Deleted guest';
      customer.email = `anonymized+${id}@deleted.local`;
      customer.phone = 'redacted';
      customer.passwordHash = `!anonymized-${randomUUID()}`;
      customer.profilePhoto = null;
      customer.dateOfBirth = null;
      customer.anniversary = null;
      customer.dietaryPreferences = '';
      customer.foodAllergies = '';
      customer.favouriteCuisine = '';
      customer.preferredSeating = '';
      customer.adminNotes = '';
      customer.tags = [];
      customer.personalizationConsent = false;
      customer.personalizationConsentAt = null;
      customer.lastLoginAt = null;
      customer.anonymizedAt = timestamp;
      customer.updatedAt = timestamp;
    }

    return { mode, customerId: id, reservationsDetached, claimsDeleted };
  }

  async requestReservationClaim(
    input: RequestReservationClaimInput,
  ): Promise<RequestReservationClaimResult> {
    const reference = input.reference.trim().toUpperCase();
    const reservation = this.reservations.find((item) => item.reference === reference);
    if (!reservation || !phoneNumbersMatch(reservation.phone, input.phone)) {
      return { ok: false, reason: 'reservation_not_found' };
    }
    if (reservation.customerId) {
      return { ok: false, reason: 'already_linked' };
    }
    if (reservation.status === 'rejected') {
      return { ok: false, reason: 'not_eligible' };
    }

    const existingPending = this.claims.find(
      (claim) =>
        claim.reservationId === reservation.id && claim.status === 'pending',
    );
    if (existingPending) {
      return {
        ok: false,
        reason:
          existingPending.customerId === input.customer.id
            ? 'duplicate_claim'
            : 'not_eligible',
      };
    }

    const timestamp = nowISO();
    const claim: MemoryClaim = {
      id: randomUUID(),
      reservationId: reservation.id,
      reference,
      customerId: input.customer.id,
      status: 'pending',
      createdAt: timestamp,
      updatedAt: timestamp,
      reviewedAt: null,
      reviewedByAdminId: null,
    };
    this.claims.push(claim);
    return { ok: true, claim: this.toClaimRecord(claim) };
  }

  async listCustomerClaims(customerId: string): Promise<ReservationClaimRecord[]> {
    return this.claimsForCustomer(customerId);
  }

  async listPendingClaims(): Promise<ReservationClaimRecord[]> {
    return this.pendingClaims();
  }

  async reviewReservationClaim(
    claimId: string,
    decision: 'approve' | 'reject',
    adminId: string,
  ): Promise<ReviewReservationClaimResult> {
    const claim = this.claims.find((item) => item.id === claimId);
    if (!claim) return { ok: false, reason: 'not_found' };
    if (claim.status !== 'pending') {
      return { ok: false, reason: 'already_reviewed' };
    }

    const timestamp = nowISO();
    const reservation = this.reservations.find(
      (item) => item.id === claim.reservationId,
    );

    if (decision === 'approve') {
      if (!reservation || reservation.customerId || reservation.status === 'rejected') {
        return { ok: false, reason: 'reservation_unavailable' };
      }
      reservation.customerId = claim.customerId;
      reservation.updatedAt = timestamp;
    }

    claim.status = decision === 'approve' ? 'approved' : 'rejected';
    claim.reviewedAt = timestamp;
    claim.reviewedByAdminId = adminId;
    claim.updatedAt = timestamp;

    if (decision === 'approve') {
      for (const other of this.claims) {
        if (
          other.id !== claim.id &&
          other.reservationId === claim.reservationId &&
          other.status === 'pending'
        ) {
          other.status = 'rejected';
          other.reviewedAt = timestamp;
          other.reviewedByAdminId = adminId;
          other.updatedAt = timestamp;
        }
      }
    }

    return {
      ok: true,
      claim: this.toClaimRecord(claim),
      reservation: reservation ? this.enrichReservation(reservation) : null,
    };
  }

  async close(): Promise<void> {
    // Nothing to close for the in-memory adapter.
  }

  private reservationsOf(customerId: string) {
    return this.reservations.filter((item) => item.customerId === customerId);
  }

  private enrichReservation(record: ReservationRecord): ReservationRecord {
    const customer = record.customerId
      ? this.customers.find((item) => item.id === record.customerId)
      : undefined;
    return {
      ...record,
      customer: customer ? toCustomerSummary(toSafeCustomer(customer)) : null,
    };
  }

  private claimsForCustomer(customerId: string): ReservationClaimRecord[] {
    return this.claims
      .filter((claim) => claim.customerId === customerId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((claim) => this.toClaimRecord(claim));
  }

  private pendingClaims(): ReservationClaimRecord[] {
    return this.claims
      .filter((claim) => claim.status === 'pending')
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((claim) => this.toClaimRecord(claim));
  }

  private toClaimRecord(claim: MemoryClaim): ReservationClaimRecord {
    const reservation = this.reservations.find(
      (item) => item.id === claim.reservationId,
    );
    const customer = this.customers.find((item) => item.id === claim.customerId);
    return {
      id: claim.id,
      reservationId: claim.reservationId,
      reference: claim.reference,
      customerId: claim.customerId,
      status: claim.status,
      createdAt: claim.createdAt,
      reviewedAt: claim.reviewedAt,
      reviewedByAdminId: claim.reviewedByAdminId,
      reservation: reservation
        ? {
            id: reservation.id,
            reference: reservation.reference,
            date: reservation.date,
            time: reservation.time,
            guests: reservation.guests,
            status: reservation.status,
            customerId: reservation.customerId,
          }
        : null,
      customer: customer
        ? {
            id: customer.id,
            name: customer.name,
            email: customer.email,
            phone: customer.phone,
            tags: [...customer.tags],
          }
        : null,
    };
  }
}

export function getSortMinutes(time: string): number {
  return toMinutes(time);
}
