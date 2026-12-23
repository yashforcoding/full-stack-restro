export type ReservationStatus = 'pending' | 'confirmed' | 'rejected';
export type ReservationStatusFilter = ReservationStatus | 'all';

export const CUSTOMER_TAGS = [
  'Regular',
  'VIP',
  'New Customer',
  'Special Occasion',
] as const;
export type CustomerTag = (typeof CUSTOMER_TAGS)[number];

export const RESERVATION_ATTENDANCE_VALUES = [
  'unrecorded',
  'visited',
  'no_show',
] as const;
export type ReservationAttendance = (typeof RESERVATION_ATTENDANCE_VALUES)[number];

export type ClaimStatus = 'pending' | 'approved' | 'rejected';
export type CustomerSegment =
  | 'new'
  | 'regular'
  | 'vip'
  | 'inactive'
  | 'celebration';
export type CustomerTypeFilter = 'all' | 'new' | 'returning';
export type CustomerSort = 'recent' | 'latest_reservation' | 'name';

export interface CustomerSummary {
  id: string;
  name: string;
  email: string;
  phone: string;
  profilePhoto: string | null;
  tags: CustomerTag[];
}

/** The only reservation fields a guest may see without admin access. */
export interface PublicReservationStatus {
  reference: string;
  date: string;
  time: string;
  guests: number;
  status: ReservationStatus;
}

export interface TrackingReservationLookup {
  /** Internal only: used to sign a tracking token, never sent to the guest. */
  id: string;
  reservation: PublicReservationStatus;
}

export interface ReservationStatusTransition {
  reservation: ReservationRecord;
  previousStatus: ReservationStatus;
  changed: boolean;
}

export interface ReservationRecord {
  id: string;
  reference: string;
  customerId: string | null;
  name: string;
  email: string;
  phone: string;
  date: string;
  time: string;
  guests: number;
  specialRequests: string;
  status: ReservationStatus;
  attendance: ReservationAttendance;
  createdAt: string;
  updatedAt: string;
  /** Linked CRM account summary for admin surfaces (never exposed publicly). */
  customer?: CustomerSummary | null;
}

/** The reservation fields a signed-in customer may see for their own bookings. */
export interface CustomerReservationRecord {
  id: string;
  reference: string;
  date: string;
  time: string;
  guests: number;
  specialRequests: string;
  status: ReservationStatus;
  createdAt: string;
  updatedAt: string;
}

export interface AdminRecord {
  id: string;
  name: string;
  email: string;
  role: 'admin';
  lastLoginAt: string | null;
  createdAt: string;
}

export interface AdminWithPassword extends AdminRecord {
  passwordHash: string;
}

export interface CustomerRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  profilePhoto: string | null;
  dateOfBirth: string | null;
  anniversary: string | null;
  dietaryPreferences: string;
  foodAllergies: string;
  favouriteCuisine: string;
  preferredSeating: string;
  adminNotes: string;
  tags: CustomerTag[];
  personalizationConsent: boolean;
  personalizationConsentAt: string | null;
  anonymizedAt: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerWithPassword extends CustomerRecord {
  passwordHash: string;
}

export interface CreateCustomerInput {
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
}

export interface UpdateCustomerProfileInput {
  profilePhoto?: string | null;
  dateOfBirth?: string | null;
  anniversary?: string | null;
  dietaryPreferences?: string;
  foodAllergies?: string;
  favouriteCuisine?: string;
  preferredSeating?: string;
  personalizationConsent?: boolean;
}

export interface AdminUpdateCustomerInput extends UpdateCustomerProfileInput {
  adminNotes?: string;
  tags?: CustomerTag[];
}

export interface CustomerMetrics {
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
}

export interface CustomerListItem extends CustomerRecord {
  metrics: CustomerMetrics;
  segments: CustomerSegment[];
}

export interface ReservationClaimRecord {
  id: string;
  reservationId: string;
  reference: string;
  customerId: string;
  status: ClaimStatus;
  createdAt: string;
  reviewedAt: string | null;
  reviewedByAdminId: string | null;
  reservation: {
    id: string;
    reference: string;
    date: string;
    time: string;
    guests: number;
    status: ReservationStatus;
    customerId: string | null;
  } | null;
  customer?: {
    id: string;
    name: string;
    email: string;
    phone: string;
    tags: CustomerTag[];
  } | null;
}

export interface CustomerProfile extends CustomerListItem {
  reservations: ReservationRecord[];
  claims: ReservationClaimRecord[];
}

export interface CustomerListFilters {
  search?: string;
  name?: string;
  email?: string;
  phone?: string;
  tag: CustomerTag | 'all';
  type: CustomerTypeFilter;
  registeredFrom?: string;
  registeredTo?: string;
  sort: CustomerSort;
  page: number;
  limit: number;
}

export interface PaginatedCustomers {
  items: CustomerListItem[];
  total: number;
  page: number;
  pages: number;
  limit: number;
}

export interface CrmRegistrationTrendPoint {
  month: string;
  label: string;
  count: number;
}

export interface CrmReservationTrendPoint {
  month: string;
  label: string;
  total: number;
  confirmed: number;
  pending: number;
  rejected: number;
}

export interface CrmUpcomingCelebration {
  customerId: string;
  name: string;
  email: string;
  phone: string;
  type: 'birthday' | 'anniversary';
  date: string;
  inDays: number;
}

export interface CrmOverview {
  totals: {
    totalCustomers: number;
    newCustomersThisMonth: number;
    repeatCustomers: number;
    vipCustomers: number;
    upcomingReservationCustomers: number;
  };
  newVsReturning: {
    newCustomers: number;
    returningCustomers: number;
  };
  segments: Record<CustomerSegment, number>;
  registrationTrend: CrmRegistrationTrendPoint[];
  reservationTrend: CrmReservationTrendPoint[];
  recentCustomers: CustomerListItem[];
  upcomingCelebrations: CrmUpcomingCelebration[];
  pendingClaims: ReservationClaimRecord[];
}

export interface RequestReservationClaimInput {
  reference: string;
  phone: string;
  customer: CustomerRecord;
}

export type RequestReservationClaimResult =
  | { ok: true; claim: ReservationClaimRecord }
  | {
      ok: false;
      reason:
        | 'reservation_not_found'
        | 'already_linked'
        | 'not_eligible'
        | 'duplicate_claim';
    };

export type ReviewReservationClaimResult =
  | {
      ok: true;
      claim: ReservationClaimRecord;
      reservation: ReservationRecord | null;
    }
  | {
      ok: false;
      reason: 'not_found' | 'already_reviewed' | 'reservation_unavailable';
    };

export interface EraseCustomerResult {
  mode: 'anonymize' | 'delete';
  customerId: string;
  reservationsDetached: number;
  claimsDeleted: number;
}

export class DuplicateCustomerEmailError extends Error {
  constructor() {
    super('An account with this email already exists.');
    this.name = 'DuplicateCustomerEmailError';
  }
}

export interface CreateReservationInput {
  name: string;
  email: string;
  phone: string;
  date: string;
  time: string;
  guests: number;
  specialRequests: string;
  /** Set only from an authenticated customer session, never from request input. */
  customerId?: string | null;
}

export interface CreateAdminInput {
  name: string;
  email: string;
  passwordHash: string;
}

export interface ReservationListFilters {
  status: ReservationStatusFilter;
  date?: string;
  search?: string;
  page: number;
  limit: number;
}

export interface PaginatedReservations {
  items: ReservationRecord[];
  total: number;
  page: number;
  pages: number;
  limit: number;
}

export interface AvailabilitySlot {
  time: string;
  available: boolean;
  remaining: number;
}

export interface DayLoad {
  date: string;
  label: string;
  confirmed: number;
  pending: number;
  confirmedGuests: number;
}

export interface ReservationStats {
  total: number;
  pending: number;
  confirmed: number;
  rejected: number;
  todayTotal: number;
  todayConfirmed: number;
  upcomingGuests: number;
  byDay: DayLoad[];
}

export interface DataStore {
  readonly mode: 'mongodb' | 'memory';
  createReservation(input: CreateReservationInput): Promise<ReservationRecord>;
  listReservations(filters: ReservationListFilters): Promise<PaginatedReservations>;
  getAvailability(date: string): Promise<AvailabilitySlot[]>;
  updateReservationStatus(
    id: string,
    status: ReservationStatus,
  ): Promise<ReservationStatusTransition | null>;
  updateReservationAttendance(
    id: string,
    attendance: ReservationAttendance,
  ): Promise<ReservationRecord | null>;
  findReservationForTracking(
    reference: string,
    phone: string,
  ): Promise<TrackingReservationLookup | null>;
  getReservationForTracking(
    id: string,
    reference: string,
  ): Promise<PublicReservationStatus | null>;
  getStats(): Promise<ReservationStats>;
  findAdminByEmail(email: string): Promise<AdminWithPassword | null>;
  findAdminById(id: string): Promise<AdminRecord | null>;
  createAdmin(input: CreateAdminInput): Promise<AdminRecord>;
  updateAdminLastLogin(id: string): Promise<void>;
  findCustomerByEmail(email: string): Promise<CustomerWithPassword | null>;
  findCustomerById(id: string): Promise<CustomerRecord | null>;
  createCustomer(input: CreateCustomerInput): Promise<CustomerRecord>;
  updateCustomerLastLogin(id: string): Promise<void>;
  updateCustomerProfile(
    id: string,
    input: UpdateCustomerProfileInput,
  ): Promise<CustomerRecord | null>;
  updateCustomerCrm(
    id: string,
    input: AdminUpdateCustomerInput,
  ): Promise<CustomerRecord | null>;
  listCustomerReservations(customerId: string): Promise<CustomerReservationRecord[]>;
  listCustomers(filters: CustomerListFilters): Promise<PaginatedCustomers>;
  getCustomerProfile(id: string): Promise<CustomerProfile | null>;
  getCrmOverview(): Promise<CrmOverview>;
  eraseCustomer(id: string, mode: 'anonymize' | 'delete'): Promise<EraseCustomerResult | null>;
  requestReservationClaim(
    input: RequestReservationClaimInput,
  ): Promise<RequestReservationClaimResult>;
  listCustomerClaims(customerId: string): Promise<ReservationClaimRecord[]>;
  listPendingClaims(): Promise<ReservationClaimRecord[]>;
  reviewReservationClaim(
    claimId: string,
    decision: 'approve' | 'reject',
    adminId: string,
  ): Promise<ReviewReservationClaimResult>;
  close(): Promise<void>;
}
