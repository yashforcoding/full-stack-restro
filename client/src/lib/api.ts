export type ReservationStatus = 'pending' | 'confirmed' | 'rejected';

export interface Reservation {
  id: string;
  reference: string;
  name: string;
  email: string;
  phone: string;
  date: string;
  time: string;
  guests: number;
  specialRequests: string;
  status: ReservationStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ReservationConfirmation {
  reference: string;
  name: string;
  date: string;
  time: string;
  guests: number;
  status: ReservationStatus;
}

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
    return request<{ reservation: ReservationConfirmation }>('/reservations', {
      method: 'POST',
      body: payload,
      signal,
    });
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
    return request<{ reservation: Reservation }>(
      `/admin/reservations/${encodeURIComponent(id)}/status`,
      { method: 'PATCH', body: { status } },
    );
  },
};
