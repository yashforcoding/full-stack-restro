export type ReservationStatus = 'pending' | 'confirmed' | 'rejected';
export type ReservationAttendance = 'unrecorded' | 'visited' | 'no_show';

export type CustomerTag = 'Regular' | 'VIP' | 'New Customer' | 'Special Occasion';
export type CustomerSegment = 'new' | 'regular' | 'vip' | 'inactive' | 'celebration';
export type CustomerTypeFilter = 'all' | 'new' | 'returning';
export type CustomerSort = 'recent' | 'latest_reservation' | 'name';

export const CUSTOMER_TAGS: CustomerTag[] = [
  'Regular',
  'VIP',
  'New Customer',
  'Special Occasion',
];

export interface CustomerSummary {
  id: string;
  name: string;
  email: string;
  phone: string;
  profilePhoto: string | null;
  tags: CustomerTag[];
}

export interface Reservation {
  id: string;
  reference: string;
  customerId?: string | null;
  name: string;
  email: string;
  phone: string;
  date: string;
  time: string;
  guests: number;
  specialRequests: string;
  status: ReservationStatus;
  attendance: ReservationAttendance;
  customer?: CustomerSummary | null;
  createdAt: string;
  updatedAt: string;
}

export interface Customer {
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
  personalizationConsent: boolean;
  personalizationConsentAt: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerProfileUpdatePayload {
  profilePhoto?: string | null;
  dateOfBirth?: string | null;
  anniversary?: string | null;
  dietaryPreferences?: string;
  foodAllergies?: string;
  favouriteCuisine?: string;
  preferredSeating?: string;
  personalizationConsent?: boolean;
}

export interface AdminCustomerUpdatePayload extends CustomerProfileUpdatePayload {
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

export interface CustomerListItem extends Customer {
  adminNotes: string;
  tags: CustomerTag[];
  metrics: CustomerMetrics;
  segments: CustomerSegment[];
}

export interface ReservationClaim {
  id: string;
  reservationId: string;
  reference: string;
  customerId: string;
  status: 'pending' | 'approved' | 'rejected';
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
  reservations: Reservation[];
  claims: ReservationClaim[];
}

export interface PaginatedCustomers {
  items: CustomerListItem[];
  total: number;
  page: number;
  pages: number;
  limit: number;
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
  registrationTrend: Array<{ month: string; label: string; count: number }>;
  reservationTrend: Array<{
    month: string;
    label: string;
    total: number;
    confirmed: number;
    pending: number;
    rejected: number;
  }>;
  recentCustomers: CustomerListItem[];
  upcomingCelebrations: Array<{
    customerId: string;
    name: string;
    email: string;
    phone: string;
    type: 'birthday' | 'anniversary';
    date: string;
    inDays: number;
  }>;
  pendingClaims: ReservationClaim[];
}

export interface CustomerListParams {
  search?: string;
  name?: string;
  email?: string;
  phone?: string;
  tag?: CustomerTag | 'all';
  type?: CustomerTypeFilter;
  registeredFrom?: string;
  registeredTo?: string;
  sort?: CustomerSort;
  page?: number;
  limit?: number;
}

export interface CustomerReservationClaimPayload {
  reference: string;
  phone: string;
}

export interface EraseCustomerResult {
  mode: 'anonymize' | 'delete';
  customerId: string;
  reservationsDetached: number;
  claimsDeleted: number;
}

export interface CustomerReservation {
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

export interface CustomerRegisterPayload {
  name: string;
  email: string;
  phone: string;
  password: string;
}

/** The only reservation fields returned to a customer-facing endpoint. */
export interface ReservationStatusSnapshot {
  reference: string;
  date: string;
  time: string;
  guests: number;
  status: ReservationStatus;
}

export interface ReservationConfirmation extends ReservationStatusSnapshot {
  name: string;
}

export interface ReservationLookupPayload {
  reference: string;
  phone: string;
}

export type AdminNotificationOutcome = 'sent' | 'failed' | 'skipped';

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: 'admin';
}

export interface AvailabilitySlot {
  time: string;
  available: boolean;
  remaining: number;
  reason: 'past' | 'full' | null;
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

export interface PaginatedReservations {
  items: Reservation[];
  total: number;
  page: number;
  pages: number;
  limit: number;
}

export interface ReservationPayload {
  name: string;
  phone: string;
  email: string;
  date: string;
  time: string;
  guests: number;
  specialRequests?: string;
  website?: string;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  errors?: Record<string, string[]>;

  constructor(
    message: string,
    status = 0,
    code?: string,
    errors?: Record<string, string[]>,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.errors = errors;
  }
}

type RequestOptions = Omit<RequestInit, 'body'> & { body?: unknown };

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, headers, ...rest } = options;
  let response: Response;

  try {
    response = await fetch(`/api${path}`, {
      credentials: 'include',
      ...rest,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(headers ?? {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError(
      'We could not reach the restaurant service. Please check your connection and try again.',
      0,
      'network_error',
    );
  }

  let payload: {
    success?: boolean;
    message?: string;
    code?: string;
    errors?: Record<string, string[]>;
    data?: T;
  } | null = null;

  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok || !payload?.success) {
    if (
      response.status === 401 &&
      path.startsWith('/admin') &&
      !path.startsWith('/admin/login')
    ) {
      window.dispatchEvent(new CustomEvent('es:auth-expired'));
    } else if (
      response.status === 401 &&
      path.startsWith('/customer') &&
      !path.startsWith('/customer/login') &&
      !path.startsWith('/customer/register') &&
      !path.startsWith('/customer/session')
    ) {
      window.dispatchEvent(new CustomEvent('es:customer-auth-expired'));
    }

    throw new ApiError(
      payload?.message || 'Something went wrong. Please try again.',
      response.status,
      payload?.code,
      payload?.errors,
    );
  }

  return payload.data as T;
}

export const api = {
  health(signal?: AbortSignal) {
    return request<{ status: string; database: 'mongodb' | 'memory'; timestamp: string }>(
      '/health',
      { signal },
    );
  },

  availability(date: string, signal?: AbortSignal) {
    const params = new URLSearchParams({ date });
    return request<{ date: string; slots: AvailabilitySlot[]; bookingWindowDays: number }>(
      `/reservations/availability?${params.toString()}`,
      { signal },
    );
  },

  createReservation(payload: ReservationPayload, signal?: AbortSignal) {
    return request<{ reservation: ReservationConfirmation; trackingToken: string }>(
      '/reservations',
      {
        method: 'POST',
        body: payload,
        signal,
      },
    );
  },

  lookupReservation(payload: ReservationLookupPayload, signal?: AbortSignal) {
    return request<{
      reservation: ReservationStatusSnapshot;
      trackingToken: string;
    }>('/reservations/lookup', {
      method: 'POST',
      body: payload,
      signal,
    });
  },

  reservationStatus(token: string, signal?: AbortSignal) {
    return request<{ reservation: ReservationStatusSnapshot }>('/reservations/status', {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
      signal,
    });
  },

  customerRegister(payload: CustomerRegisterPayload) {
    return request<{ customer: Customer }>('/customer/register', {
      method: 'POST',
      body: payload,
    });
  },

  customerLogin(email: string, password: string) {
    return request<{ customer: Customer }>('/customer/login', {
      method: 'POST',
      body: { email, password },
    });
  },

  customerLogout() {
    return request<{ message: string }>('/customer/logout', { method: 'POST' });
  },

  customerSession(signal?: AbortSignal) {
    return request<{ customer: Customer | null }>('/customer/session', {
      cache: 'no-store',
      signal,
    });
  },

  customerMe(signal?: AbortSignal) {
    return request<{ customer: Customer }>('/customer/me', {
      cache: 'no-store',
      signal,
    });
  },

  customerUpdateProfile(payload: CustomerProfileUpdatePayload) {
    return request<{ customer: Customer; message?: string }>('/customer/me', {
      method: 'PATCH',
      body: payload,
    });
  },

  customerReservations(signal?: AbortSignal) {
    return request<{ reservations: CustomerReservation[] }>(
      '/customer/reservations',
      { cache: 'no-store', signal },
    );
  },

  customerClaims(signal?: AbortSignal) {
    return request<{ claims: ReservationClaim[] }>('/customer/claims', {
      cache: 'no-store',
      signal,
    });
  },

  customerClaimReservation(payload: CustomerReservationClaimPayload) {
    return request<{ claim: ReservationClaim; message?: string }>(
      '/customer/claims',
      { method: 'POST', body: payload },
    );
  },

  adminLogin(email: string, password: string) {
    return request<{ admin: AdminUser }>('/admin/login', {
      method: 'POST',
      body: { email, password },
    });
  },

  adminLogout() {
    return request<{ message: string }>('/admin/logout', { method: 'POST' });
  },

  adminMe(signal?: AbortSignal) {
    return request<{ admin: AdminUser }>('/admin/me', { signal });
  },

  adminStats(signal?: AbortSignal) {
    return request<{ stats: ReservationStats }>('/admin/stats', { signal });
  },

  adminReservations(
    params: {
      status?: 'all' | ReservationStatus;
      date?: string;
      search?: string;
      page?: number;
      limit?: number;
    },
    signal?: AbortSignal,
  ) {
    const query = new URLSearchParams();
    if (params.status) query.set('status', params.status);
    if (params.date) query.set('date', params.date);
    if (params.search) query.set('search', params.search);
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    return request<PaginatedReservations>(`/admin/reservations?${query.toString()}`, {
      signal,
    });
  },

  adminUpdateStatus(id: string, status: ReservationStatus) {
    return request<{
      reservation: Reservation;
      changed: boolean;
      notification: AdminNotificationOutcome;
    }>(`/admin/reservations/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: { status },
    });
  },

  adminUpdateAttendance(id: string, attendance: ReservationAttendance) {
    return request<{ reservation: Reservation }>(
      `/admin/reservations/${encodeURIComponent(id)}/attendance`,
      { method: 'PATCH', body: { attendance } },
    );
  },

  adminCrmOverview(signal?: AbortSignal) {
    return request<{ overview: CrmOverview }>('/admin/crm/overview', {
      cache: 'no-store',
      signal,
    });
  },

  adminCrmCustomers(params: CustomerListParams, signal?: AbortSignal) {
    const query = new URLSearchParams();
    if (params.search) query.set('search', params.search);
    if (params.name) query.set('name', params.name);
    if (params.email) query.set('email', params.email);
    if (params.phone) query.set('phone', params.phone);
    if (params.tag && params.tag !== 'all') query.set('tag', params.tag);
    if (params.type && params.type !== 'all') query.set('type', params.type);
    if (params.registeredFrom) query.set('registeredFrom', params.registeredFrom);
    if (params.registeredTo) query.set('registeredTo', params.registeredTo);
    if (params.sort) query.set('sort', params.sort);
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    return request<PaginatedCustomers>(
      `/admin/crm/customers?${query.toString()}`,
      { cache: 'no-store', signal },
    );
  },

  adminCrmCustomer(id: string, signal?: AbortSignal) {
    return request<{ profile: CustomerProfile }>(
      `/admin/crm/customers/${encodeURIComponent(id)}`,
      { cache: 'no-store', signal },
    );
  },

  adminUpdateCustomer(id: string, payload: AdminCustomerUpdatePayload) {
    return request<{ profile: CustomerProfile }>(
      `/admin/crm/customers/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: payload },
    );
  },

  adminUpdateCustomerTags(id: string, tags: CustomerTag[]) {
    return request<{ profile: CustomerProfile }>(
      `/admin/crm/customers/${encodeURIComponent(id)}/tags`,
      { method: 'PATCH', body: { tags } },
    );
  },

  adminEraseCustomer(id: string, mode: 'anonymize' | 'delete') {
    return request<{ result: EraseCustomerResult; message?: string }>(
      `/admin/crm/customers/${encodeURIComponent(id)}/erase`,
      { method: 'POST', body: { mode } },
    );
  },

  adminReviewClaim(id: string, decision: 'approve' | 'reject') {
    return request<{
      claim: ReservationClaim;
      reservation: Reservation | null;
    }>(`/admin/crm/claims/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: { decision },
    });
  },
};
