export type ReservationStatus = 'pending' | 'confirmed' | 'rejected';
export type ReservationStatusFilter = ReservationStatus | 'all';

export interface ReservationRecord {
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

export interface CreateReservationInput {
  name: string;
  email: string;
  phone: string;
  date: string;
  time: string;
  guests: number;
  specialRequests: string;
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
  ): Promise<ReservationRecord | null>;
  getStats(): Promise<ReservationStats>;
  findAdminByEmail(email: string): Promise<AdminWithPassword | null>;
  findAdminById(id: string): Promise<AdminRecord | null>;
  createAdmin(input: CreateAdminInput): Promise<AdminRecord>;
  updateAdminLastLogin(id: string): Promise<void>;
  close(): Promise<void>;
}
