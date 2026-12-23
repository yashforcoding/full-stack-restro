import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Database,
  Inbox,
  Loader2,
  LogOut,
  Mail,
  Phone,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { Link } from 'react-router-dom';
import { CrmPanel } from '../../components/admin/CrmPanel';
import { Logo } from '../../components/ui/Logo';
import { useAuth } from '../../context/AuthContext';
import {
  formatDateLong,
  formatDateShort,
  formatTimeLabel,
  getIndiaToday,
} from '../../data/constants';
import { usePageTitle } from '../../hooks/usePageTitle';
import { ATTENDANCE_LABELS } from '../../lib/crm';
import {
  api,
  ApiError,
  type PaginatedReservations,
  type Reservation,
  type ReservationAttendance,
  type ReservationStats,
  type ReservationStatus,
} from '../../lib/api';
import { cn, isAbortError } from '../../lib/utils';

const PAGE_SIZE = 10;

type Tab = 'overview' | 'reservations' | 'crm';
type StatusFilter = 'all' | ReservationStatus;
type StoreKind = 'mongodb' | 'memory' | null;
type ToastTone = 'success' | 'error';

interface ToastState {
  id: number;
  tone: ToastTone;
  message: string;
}

interface Filters {
  status: StatusFilter;
  date: string;
  search: string;
}

const STATUS_META: Record<
  ReservationStatus,
  { label: string; badge: string; dot: string; done: string }
> = {
  pending: {
    label: 'Pending',
    badge: 'border-gold/35 bg-gold/[0.08] text-gold',
    dot: 'bg-gold',
    done: 'moved back to pending',
  },
  confirmed: {
    label: 'Confirmed',
    badge: 'border-sage/50 bg-sage/[0.14] text-[#B4C29A]',
    dot: 'bg-sage',
    done: 'confirmed for the table',
  },
  rejected: {
    label: 'Declined',
    badge: 'border-error/35 bg-error/[0.09] text-error',
    dot: 'bg-error',
    done: 'declined',
  },
};

const STATUS_FILTERS: Array<{ value: StatusFilter; label: string }> = [
  { value: 'all', label: 'All requests' },
  { value: 'pending', label: 'Pending' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'rejected', label: 'Declined' },
];

type ActionTone = 'primary' | 'danger' | 'neutral';

interface StatusAction {
  status: ReservationStatus;
  label: string;
  tone: ActionTone;
}

const STATUS_ACTIONS: Record<ReservationStatus, StatusAction[]> = {
  pending: [
    { status: 'confirmed', label: 'Confirm', tone: 'primary' },
    { status: 'rejected', label: 'Decline', tone: 'danger' },
  ],
  confirmed: [
    { status: 'pending', label: 'Reopen', tone: 'neutral' },
    { status: 'rejected', label: 'Decline', tone: 'danger' },
  ],
  rejected: [
    { status: 'pending', label: 'Reopen', tone: 'neutral' },
    { status: 'confirmed', label: 'Confirm', tone: 'primary' },
  ],
};

const ACTION_TONE_CLASSES: Record<ActionTone, string> = {
  primary: 'border-copper bg-copper text-ink hover:bg-[#d47a4b]',
  danger: 'border-error/35 text-error hover:border-error hover:bg-error/10',
  neutral: 'border-white/15 text-cream/65 hover:border-white/35 hover:text-cream',
};

function getISTGreeting(): string {
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      hourCycle: 'h23',
    }).format(new Date()),
  );
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function timeAgo(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const diffMinutes = Math.round((Date.now() - date.getTime()) / 60000);
  if (diffMinutes < 1) return 'just now';
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const hours = Math.round(diffMinutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatDateShort(iso.slice(0, 10));
}

function getPageNumbers(current: number, total: number): Array<number | 'gap'> {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);
  const wanted = new Set<number>([1, total, current, current - 1, current + 1]);
  const sorted = [...wanted].filter((page) => page >= 1 && page <= total).sort((a, b) => a - b);
  const output: Array<number | 'gap'> = [];
  sorted.forEach((page, index) => {
    if (index > 0 && page - sorted[index - 1] > 1) output.push('gap');
    output.push(page);
  });
  return output;
}

function StatusBadge({ status, className }: { status: ReservationStatus; className?: string }) {
  const meta = STATUS_META[status];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 whitespace-nowrap border px-2.5 py-1 text-[9px] font-medium uppercase tracking-wider2',
        meta.badge,
        className,
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', meta.dot)} aria-hidden="true" />
      {meta.label}
    </span>
  );
}

function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse bg-white/[0.06]', className)} aria-hidden="true" />;
}

export function AdminDashboard() {
  usePageTitle('Reservation Desk — Ember & Spice');
  const { admin, logout } = useAuth();
  const reduceMotion = useReducedMotion();
  const today = getIndiaToday();

  const [tab, setTab] = useState<Tab>('overview');
  const [dataVersion, setDataVersion] = useState(0);
  const [loggingOut, setLoggingOut] = useState(false);

  // Stats + health
  const [stats, setStats] = useState<ReservationStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState<string | null>(null);
  const [storeKind, setStoreKind] = useState<StoreKind>(null);
  const [storeOnline, setStoreOnline] = useState(true);

  // Today's service list (overview)
  const [todayItems, setTodayItems] = useState<Reservation[]>([]);
  const [todayLoading, setTodayLoading] = useState(true);
  const [todayError, setTodayError] = useState<string | null>(null);

  // Reservation list tab
  const [filters, setFilters] = useState<Filters>({ status: 'all', date: '', search: '' });
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [listData, setListData] = useState<PaginatedReservations | null>(null);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  // Mutations, details, toast
  const [updatingIds, setUpdatingIds] = useState<Set<string>>(new Set());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [crmCustomerId, setCrmCustomerId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const selected = useMemo(() => {
    if (!selectedId) return null;
    if (listData?.items.some((item) => item.id === selectedId)) {
      return listData.items.find((item) => item.id === selectedId) ?? null;
    }
    return todayItems.find((item) => item.id === selectedId) ?? null;
  }, [selectedId, listData, todayItems]);

  const showToast = useCallback((tone: ToastTone, message: string) => {
    setToast({ id: Date.now(), tone, message });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Health badge — tells staff whether they are on MongoDB or the dev memory store.
  useEffect(() => {
    const controller = new AbortController();
    api
      .health(controller.signal)
      .then((result) => {
        setStoreKind(result.database);
        setStoreOnline(true);
      })
      .catch(() => {
        if (!controller.signal.aborted) setStoreOnline(false);
      });
    return () => controller.abort();
  }, []);

  // Overview stats
  useEffect(() => {
    const controller = new AbortController();
    setStatsLoading(true);
    api
      .adminStats(controller.signal)
      .then((result) => {
        setStats(result.stats);
        setStatsError(null);
      })
      .catch((error: unknown) => {
        if (isAbortError(error)) return;
        if (error instanceof ApiError && error.status === 401) return;
        setStatsError(
          error instanceof Error ? error.message : 'We could not load the overview.',
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setStatsLoading(false);
      });
    return () => controller.abort();
  }, [dataVersion]);

  // Today's service
  useEffect(() => {
    const controller = new AbortController();
    setTodayLoading(true);
    api
      .adminReservations(
        { date: today, status: 'all', page: 1, limit: 50 },
        controller.signal,
      )
      .then((result) => {
        const sorted = [...result.items].sort((a, b) => a.time.localeCompare(b.time));
        setTodayItems(sorted);
        setTodayError(null);
      })
      .catch((error: unknown) => {
        if (isAbortError(error)) return;
        if (error instanceof ApiError && error.status === 401) return;
        setTodayError(
          error instanceof Error ? error.message : 'We could not load today’s service.',
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setTodayLoading(false);
      });
    return () => controller.abort();
  }, [dataVersion, today]);

  // Debounce search
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(filters.search), 320);
    return () => window.clearTimeout(timer);
  }, [filters.search]);

  // Reservations table
  useEffect(() => {
    if (tab !== 'reservations') return;
    const controller = new AbortController();
    setListLoading(true);
    api
      .adminReservations(
        {
          status: filters.status,
          date: filters.date || undefined,
          search: debouncedSearch.trim() || undefined,
          page,
          limit: PAGE_SIZE,
        },
        controller.signal,
      )
      .then((result) => {
        setListData(result);
        setListError(null);
        if (page > result.pages) setPage(result.pages);
      })
      .catch((error: unknown) => {
        if (isAbortError(error)) return;
        if (error instanceof ApiError && error.status === 401) return;
        setListError(
          error instanceof Error ? error.message : 'We could not load reservations.',
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setListLoading(false);
      });
    return () => controller.abort();
  }, [tab, filters.status, filters.date, debouncedSearch, page, dataVersion]);

  const refresh = useCallback(() => {
    setDataVersion((value) => value + 1);
  }, []);

  const updateStatus = useCallback(
    async (reservation: Reservation, status: ReservationStatus) => {
      if (reservation.status === status) return;
      setUpdatingIds((previous) => new Set(previous).add(reservation.id));
      try {
        const result = await api.adminUpdateStatus(reservation.id, status);
        setTodayItems((items) =>
          items.map((item) => (item.id === result.reservation.id ? result.reservation : item)),
        );
        setListData((data) =>
          data
            ? {
                ...data,
                items: data.items.map((item) =>
                  item.id === result.reservation.id ? result.reservation : item,
                ),
              }
            : data,
        );
        showToast(
          'success',
          `${result.reservation.reference} · ${result.reservation.name.split(' ')[0]} ${STATUS_META[status].done}.`,
        );
        setDataVersion((value) => value + 1);
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return;
        showToast(
          'error',
          error instanceof Error
            ? error.message
            : 'That status could not be updated. Please try again.',
        );
      } finally {
        setUpdatingIds((previous) => {
          const next = new Set(previous);
          next.delete(reservation.id);
          return next;
        });
      }
    },
    [showToast],
  );

  const updateAttendance = useCallback(
    async (reservation: Reservation, attendance: ReservationAttendance) => {
      if (reservation.attendance === attendance) return;
      setUpdatingIds((previous) => new Set(previous).add(reservation.id));
      try {
        const result = await api.adminUpdateAttendance(reservation.id, attendance);
        setTodayItems((items) =>
          items.map((item) => (item.id === result.reservation.id ? result.reservation : item)),
        );
        setListData((data) =>
          data
            ? {
                ...data,
                items: data.items.map((item) =>
                  item.id === result.reservation.id ? result.reservation : item,
                ),
              }
            : data,
        );
        showToast(
          'success',
          `${result.reservation.reference} attendance marked ${ATTENDANCE_LABELS[attendance].toLowerCase()}.`,
        );
        setDataVersion((value) => value + 1);
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return;
        showToast(
          'error',
          error instanceof Error
            ? error.message
            : 'Attendance could not be updated. Please try again.',
        );
      } finally {
        setUpdatingIds((previous) => {
          const next = new Set(previous);
          next.delete(reservation.id);
          return next;
        });
      }
    },
    [showToast],
  );

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  };

  const hasActiveFilters =
    filters.status !== 'all' || Boolean(filters.date) || Boolean(filters.search);

  const clearFilters = () => {
    setFilters({ status: 'all', date: '', search: '' });
    setDebouncedSearch('');
    setPage(1);
  };

  const openReservations = (statusFilter: StatusFilter = 'all') => {
    setFilters((previous) => ({ ...previous, status: statusFilter }));
    setPage(1);
    setTab('reservations');
  };

  const openCustomerFromReservation = useCallback((customerId: string) => {
    setSelectedId(null);
    setCrmCustomerId(customerId);
    setTab('crm');
  }, []);

  const handleOpenCustomerHandled = useCallback(() => {
    setCrmCustomerId(null);
  }, []);

  // Stats panel relies on list preview only when we already fetched; use a small dedicated
  // fetch of pending requests for the overview so quick actions work before opening the tab.
  const [pendingItems, setPendingItems] = useState<Reservation[]>([]);
  const [pendingLoading, setPendingLoading] = useState(true);
  const [pendingError, setPendingError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setPendingLoading(true);
    api
      .adminReservations(
        { status: 'pending', page: 1, limit: 5 },
        controller.signal,
      )
      .then((result) => {
        setPendingItems(result.items);
        setPendingError(null);
      })
      .catch((error: unknown) => {
        if (isAbortError(error)) return;
        if (error instanceof ApiError && error.status === 401) return;
        setPendingError(
          error instanceof Error ? error.message : 'We could not load the pending queue.',
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setPendingLoading(false);
      });
    return () => controller.abort();
  }, [dataVersion]);

  const maxDayLoad = Math.max(
    4,
    ...(stats?.byDay ?? []).map((day) => day.confirmed + day.pending),
  );

  const greeting = getISTGreeting();

  return (
    <div className="relative min-h-screen bg-ink text-cream">
      {/* Ambient warmth */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -left-52 top-24 h-[36rem] w-[36rem] rounded-full bg-[radial-gradient(circle,rgba(197,107,61,0.11)_0%,transparent_68%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -right-52 bottom-0 h-[32rem] w-[32rem] rounded-full bg-[radial-gradient(circle,rgba(200,164,106,0.07)_0%,transparent_70%)]"
      />

      {/* Desk header */}
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-ink/85 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] w-full max-w-[1420px] items-center justify-between gap-4 px-5 sm:px-8 lg:px-10">
          <div className="flex min-w-0 items-center gap-4 lg:gap-6">
            <Link
              to="/"
              aria-label="Ember & Spice — back to website"
              className="shrink-0 transition-opacity hover:opacity-85"
            >
              <Logo showTagline={false} />
            </Link>
            <span className="hidden h-7 w-px bg-white/10 sm:block" aria-hidden="true" />
            <div className="hidden sm:block">
              <p className="text-[9px] font-medium uppercase tracking-ultra text-gold">
                Reservation desk
              </p>
              <p className="mt-0.5 hidden text-[11px] font-light tracking-wide text-smoke lg:block">
                {formatDateLong(today)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-4">
            <span
              className={cn(
                'hidden items-center gap-2 border px-2.5 py-1.5 text-[9px] font-medium uppercase tracking-wider2 md:inline-flex',
                storeOnline && storeKind === 'mongodb' &&
                  'border-sage/40 text-[#B4C29A]',
                storeOnline && storeKind === 'memory' && 'border-gold/35 text-gold',
                (!storeOnline || storeKind === null) &&
                  'border-error/35 text-error',
              )}
              title={
                storeKind === 'memory'
                  ? 'Development fallback: reservations live in server memory and reset on restart. Add MONGODB_URI to persist them.'
                  : storeKind === 'mongodb'
                    ? 'Connected to MongoDB'
                    : 'Checking data store'
              }
            >
              <Database className="h-3 w-3" strokeWidth={1.6} aria-hidden="true" />
              {!storeOnline
                ? 'Store unreachable'
                : storeKind === 'mongodb'
                  ? 'MongoDB live'
                  : storeKind === 'memory'
                    ? 'Dev memory store'
                    : 'Connecting'}
            </span>

            <div className="hidden text-right lg:block">
              <p className="max-w-[180px] truncate text-[12px] font-normal text-cream/90">
                {admin?.name}
              </p>
              <p className="max-w-[180px] truncate text-[10px] font-light tracking-wide text-smoke">
                {admin?.email}
              </p>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="inline-flex h-10 items-center gap-2 border border-white/15 px-3.5 text-[9.5px] font-medium uppercase tracking-wider2 text-cream/75 transition-colors duration-300 hover:border-gold hover:text-gold disabled:opacity-60 sm:px-4"
            >
              {loggingOut ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <LogOut className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              )}
              <span className="hidden xs:inline">Sign out</span>
              <span className="xs:hidden">Exit</span>
            </button>
          </div>
        </div>
      </header>

      <main className="relative mx-auto w-full max-w-[1420px] px-5 pb-24 pt-8 sm:px-8 sm:pt-10 lg:px-10">
        {/* Page intro */}
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="eyebrow">
              {greeting}
              {admin?.name ? `, ${admin.name}` : ''}
            </p>
            <h1 className="mt-4 text-[clamp(2.4rem,5vw,4rem)] font-light uppercase leading-[0.95] tracking-[-0.02em] text-cream">
              The evening,
              <span className="italic normal-case text-gold"> at a glance.</span>
            </h1>
            <p className="mt-4 max-w-xl text-sm font-light leading-relaxed text-cream/60">
              Review new requests, confirm tables and keep the dining room in rhythm. Pending
              requests hold their slot until you decide.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/"
              className="group inline-flex h-11 items-center gap-2.5 border border-white/12 px-4 text-[10px] font-medium uppercase tracking-wider2 text-cream/65 transition-colors duration-300 hover:border-white/30 hover:text-cream"
            >
              <ArrowLeft
                className="h-3.5 w-3.5 transition-transform duration-500 ease-luxe group-hover:-translate-x-1"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              View website
            </Link>
            <button
              type="button"
              onClick={refresh}
              className="group inline-flex h-11 items-center gap-2.5 border border-gold/40 px-4 text-[10px] font-medium uppercase tracking-wider2 text-gold transition-colors duration-300 hover:bg-gold/10"
            >
              <RefreshCw
                className={cn(
                  'h-3.5 w-3.5 transition-transform duration-500 ease-luxe group-hover:rotate-180',
                  (statsLoading || listLoading) && 'animate-spin',
                )}
                strokeWidth={1.5}
                aria-hidden="true"
              />
              Refresh
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="mt-9 flex items-end justify-between gap-4 border-b border-white/10">
          <div role="tablist" aria-label="Reservation desk sections" className="flex gap-7 sm:gap-10">
            {(
              [
                { id: 'overview', label: 'Overview' },
                { id: 'reservations', label: 'All reservations' },
                { id: 'crm', label: 'Guest CRM' },
              ] as Array<{ id: Tab; label: string }>
            ).map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  id={`tab-${item.id}`}
                  aria-selected={active}
                  aria-controls={`panel-${item.id}`}
                  onClick={() => setTab(item.id)}
                  className={cn(
                    'relative flex items-center gap-2.5 pb-4 text-[10.5px] font-medium uppercase tracking-wider2 transition-colors duration-300',
                    active ? 'text-gold' : 'text-cream/50 hover:text-cream',
                  )}
                >
                  {item.label}
                  {item.id === 'reservations' && stats && (
                    <span
                      className={cn(
                        'inline-flex min-w-[22px] items-center justify-center px-1.5 py-0.5 text-[9px] tabular-nums tracking-normal',
                        active ? 'bg-gold/15 text-gold' : 'bg-white/[0.07] text-cream/55',
                      )}
                    >
                      {stats.total}
                    </span>
                  )}
                  {item.id === 'overview' && stats && stats.pending > 0 && (
                    <span className="inline-flex min-w-[22px] items-center justify-center bg-copper px-1.5 py-0.5 text-[9px] font-medium tabular-nums tracking-normal text-ink">
                      {stats.pending}
                    </span>
                  )}
                  {active && (
                    <motion.span
                      layoutId="admin-tab-underline"
                      className="absolute inset-x-0 bottom-0 h-px bg-gold"
                      transition={{ type: 'spring', stiffness: 420, damping: 38 }}
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
          <p className="hidden pb-4 text-[9px] font-medium uppercase tracking-ultra text-smoke/70 sm:block">
            {stats
              ? `${stats.total} total · ${stats.pending} pending`
              : 'Syncing reservation book'}
          </p>
        </div>

        {/* ---------------- OVERVIEW ---------------- */}
        {tab === 'overview' && (
          <section
            id="panel-overview"
            role="tabpanel"
            aria-labelledby="tab-overview"
            className="mt-8 sm:mt-10"
          >
            {statsError && (
              <div
                role="alert"
                className="mb-6 flex flex-col gap-3 border border-error/35 bg-error/[0.07] px-4 py-3.5 text-[13px] font-light text-error sm:flex-row sm:items-center sm:justify-between"
              >
                <span className="flex items-start gap-3">
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  {statsError}
                </span>
                <button
                  type="button"
                  onClick={refresh}
                  className="self-start border border-error/40 px-3 py-1.5 text-[9.5px] font-medium uppercase tracking-wider2 transition-colors hover:bg-error/10 sm:self-auto"
                >
                  Try again
                </button>
              </div>
            )}

            {/* Stat cards */}
            <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
              {[
                {
                  label: 'Total requests',
                  value: stats?.total,
                  caption: 'All-time reservation book',
                  icon: Inbox,
                  accent: 'text-gold',
                },
                {
                  label: 'Awaiting reply',
                  value: stats?.pending,
                  caption:
                    stats && stats.pending > 0
                      ? 'Need a personal confirmation'
                      : 'Inbox is clear',
                  icon: Clock,
                  accent: 'text-gold',
                  highlight: Boolean(stats && stats.pending > 0),
                },
                {
                  label: 'Confirmed tables',
                  value: stats?.confirmed,
                  caption: stats ? `${stats.todayConfirmed} confirmed today` : '—',
                  icon: CheckCircle2,
                  accent: 'text-copper',
                },
                {
                  label: 'Upcoming guests',
                  value: stats?.upcomingGuests,
                  caption: 'Confirmed covers ahead',
                  icon: Users,
                  accent: 'text-copper',
                },
              ].map((card) => {
                const Icon = card.icon;
                return (
                  <div
                    key={card.label}
                    className={cn(
                      'relative overflow-hidden border bg-[#100D0A]/80 p-5 sm:p-6',
                      card.highlight ? 'border-copper/45' : 'border-white/10',
                    )}
                  >
                    {card.highlight && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-copper to-transparent"
                      />
                    )}
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-[9px] font-medium uppercase tracking-ultra text-smoke">
                        {card.label}
                      </p>
                      <Icon
                        className={cn('h-4 w-4 shrink-0', card.accent)}
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                    </div>
                    {statsLoading && !stats ? (
                      <>
                        <Skeleton className="mt-5 h-11 w-20" />
                        <Skeleton className="mt-3 h-3 w-32" />
                      </>
                    ) : (
                      <>
                        <p className="mt-4 font-serif text-[2.8rem] font-light leading-none tabular-nums text-cream sm:text-[3.4rem]">
                          {card.value ?? '—'}
                        </p>
                        <p className="mt-3 text-[11.5px] font-light leading-snug tracking-wide text-smoke">
                          {card.caption}
                        </p>
                      </>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-6 grid gap-6 lg:grid-cols-12">
              {/* Left column */}
              <div className="space-y-6 lg:col-span-7">
                {/* Pending queue */}
                <div className="border border-white/10 bg-[#100D0A]/80">
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 px-5 py-5 sm:px-7">
                    <div>
                      <p className="eyebrow">Needs your attention</p>
                      <h2 className="mt-2.5 text-[1.8rem] font-light leading-none text-cream">
                        Pending queue
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => openReservations('pending')}
                      className="group inline-flex items-center gap-2 text-[10px] font-medium uppercase tracking-wider2 text-gold transition-colors hover:text-cream"
                    >
                      View all
                      <ArrowRight
                        className="h-3.5 w-3.5 transition-transform duration-500 ease-luxe group-hover:translate-x-1"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                    </button>
                  </div>

                  {pendingError ? (
                    <div className="flex flex-col items-start gap-3 px-5 py-8 text-[13px] font-light text-error sm:px-7">
                      <span className="flex items-start gap-3">
                        <AlertCircle
                          className="mt-0.5 h-4 w-4 shrink-0"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                        {pendingError}
                      </span>
                      <button
                        type="button"
                        onClick={refresh}
                        className="border border-error/40 px-3 py-1.5 text-[9.5px] font-medium uppercase tracking-wider2 transition-colors hover:bg-error/10"
                      >
                        Try again
                      </button>
                    </div>
                  ) : pendingLoading && pendingItems.length === 0 ? (
                    <div className="space-y-5 px-5 py-7 sm:px-7">
                      {[0, 1, 2].map((item) => (
                        <div key={item} className="flex items-center justify-between gap-6">
                          <div className="flex-1 space-y-2.5">
                            <Skeleton className="h-4 w-40" />
                            <Skeleton className="h-3 w-56" />
                          </div>
                          <Skeleton className="h-8 w-32" />
                        </div>
                      ))}
                    </div>
                  ) : pendingItems.length === 0 ? (
                    <div className="flex flex-col items-start gap-3 px-5 py-10 sm:flex-row sm:items-center sm:px-7">
                      <span className="flex h-11 w-11 items-center justify-center border border-sage/40 text-[#B4C29A]">
                        <Check className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
                      </span>
                      <div>
                        <p className="font-serif text-2xl font-light text-cream">
                          Every request has an answer.
                        </p>
                        <p className="mt-1 text-[12.5px] font-light text-smoke">
                          New reservation requests will appear here the moment they arrive.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <ul className="divide-y divide-white/[0.07]">
                      {pendingItems.map((reservation) => {
                        const busy = updatingIds.has(reservation.id);
                        return (
                          <li
                            key={reservation.id}
                            className="flex flex-col gap-4 px-5 py-5 transition-colors hover:bg-white/[0.018] sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-7"
                          >
                            <button
                              type="button"
                              onClick={() => setSelectedId(reservation.id)}
                              className="group min-w-0 flex-1 text-left"
                            >
                              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                                <span className="font-serif text-[1.4rem] font-medium leading-tight text-cream transition-colors group-hover:text-gold">
                                  {reservation.name}
                                </span>
                                <span className="text-[9px] font-medium uppercase tracking-wider2 text-gold/70">
                                  {reservation.reference}
                                </span>
                              </div>
                              <p className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] font-light text-smoke">
                                <CalendarDays
                                  className="h-3.5 w-3.5 text-copper"
                                  strokeWidth={1.5}
                                  aria-hidden="true"
                                />
                                {formatDateShort(reservation.date)}
                                <span className="text-white/20" aria-hidden="true">
                                  /
                                </span>
                                {formatTimeLabel(reservation.time)}
                                <span className="text-white/20" aria-hidden="true">
                                  /
                                </span>
                                {reservation.guests}{' '}
                                {reservation.guests === 1 ? 'guest' : 'guests'}
                                <span className="text-white/20" aria-hidden="true">
                                  /
                                </span>
                                {timeAgo(reservation.createdAt)}
                              </p>
                              {reservation.specialRequests && (
                                <p className="mt-1.5 max-w-md truncate text-[12px] font-light italic text-cream/50">
                                  “{reservation.specialRequests}”
                                </p>
                              )}
                            </button>
                            <div className="flex shrink-0 items-center gap-2">
                              {STATUS_ACTIONS.pending.map((action) => (
                                <button
                                  key={action.status}
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void updateStatus(reservation, action.status)}
                                  className={cn(
                                    'inline-flex min-h-[40px] items-center gap-2 border px-3.5 text-[9.5px] font-medium uppercase tracking-wider2 transition-colors duration-300 disabled:cursor-wait disabled:opacity-55 sm:min-h-[36px]',
                                    ACTION_TONE_CLASSES[action.tone],
                                  )}
                                >
                                  {busy ? (
                                    <Loader2
                                      className="h-3.5 w-3.5 animate-spin"
                                      aria-hidden="true"
                                    />
                                  ) : action.status === 'confirmed' ? (
                                    <Check
                                      className="h-3.5 w-3.5"
                                      strokeWidth={1.8}
                                      aria-hidden="true"
                                    />
                                  ) : (
                                    <X
                                      className="h-3.5 w-3.5"
                                      strokeWidth={1.8}
                                      aria-hidden="true"
                                    />
                                  )}
                                  {action.label}
                                </button>
                              ))}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                {/* Today's service */}
                <div className="border border-white/10 bg-[#100D0A]/80">
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 px-5 py-5 sm:px-7">
                    <div>
                      <p className="eyebrow">Tonight’s seating</p>
                      <h2 className="mt-2.5 text-[1.8rem] font-light leading-none text-cream">
                        Today’s service
                      </h2>
                    </div>
                    <div className="text-right">
                      <p className="text-[9px] font-medium uppercase tracking-ultra text-smoke">
                        Confirmed covers
                      </p>
                      <p className="mt-1 font-serif text-2xl font-light leading-none text-gold">
                        {stats?.todayConfirmed ?? 0}
                        <span className="ml-1.5 font-sans text-[11px] font-light tracking-wide text-smoke">
                          tables
                        </span>
                      </p>
                    </div>
                  </div>

                  {todayError ? (
                    <div className="flex items-start gap-3 px-5 py-7 text-[13px] font-light text-error sm:px-7">
                      <AlertCircle
                        className="mt-0.5 h-4 w-4 shrink-0"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                      {todayError}
                    </div>
                  ) : todayLoading && todayItems.length === 0 ? (
                    <div className="space-y-4 px-5 py-6 sm:px-7">
                      {[0, 1, 2].map((item) => (
                        <div key={item} className="flex items-center gap-4">
                          <Skeleton className="h-4 w-14" />
                          <div className="flex-1 space-y-2">
                            <Skeleton className="h-4 w-36" />
                            <Skeleton className="h-3 w-24" />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : todayItems.length === 0 ? (
                    <div className="px-5 py-9 sm:px-7">
                      <p className="font-serif text-2xl font-light text-cream">
                        The room is still quiet today.
                      </p>
                      <p className="mt-1.5 text-[12.5px] font-light leading-relaxed text-smoke">
                        No reservations are booked for {formatDateShort(today)} yet. Confirm a
                        pending request or check the full reservation book.
                      </p>
                      <button
                        type="button"
                        onClick={() => openReservations('all')}
                        className="mt-5 inline-flex items-center gap-2 text-[10px] font-medium uppercase tracking-wider2 text-gold transition-colors hover:text-cream"
                      >
                        Open reservation book
                        <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                      </button>
                    </div>
                  ) : (
                    <ul className="divide-y divide-white/[0.07]">
                      {todayItems.map((reservation) => {
                        const busy = updatingIds.has(reservation.id);
                        const inactive = reservation.status === 'rejected';
                        return (
                          <li
                            key={reservation.id}
                            className={cn(
                              'flex flex-wrap items-center gap-x-5 gap-y-3 px-5 py-4 sm:flex-nowrap sm:px-7',
                              inactive && 'opacity-50',
                            )}
                          >
                            <span className="w-16 shrink-0 font-serif text-[1.15rem] font-medium tabular-nums text-gold">
                              {formatTimeLabel(reservation.time)}
                            </span>
                            <button
                              type="button"
                              onClick={() => setSelectedId(reservation.id)}
                              className="group min-w-0 flex-1 text-left"
                            >
                              <p className="truncate font-serif text-[1.25rem] font-medium leading-tight text-cream transition-colors group-hover:text-gold">
                                {reservation.name}
                              </p>
                              <p className="mt-0.5 truncate text-[11.5px] font-light text-smoke">
                                {reservation.guests}{' '}
                                {reservation.guests === 1 ? 'guest' : 'guests'} ·{' '}
                                {reservation.reference}
                              </p>
                            </button>
                            <div className="flex shrink-0 items-center gap-2.5">
                              <StatusBadge status={reservation.status} />
                              {reservation.status === 'pending' && (
                                <>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void updateStatus(reservation, 'confirmed')}
                                    aria-label={`Confirm ${reservation.name}`}
                                    className="inline-flex h-9 w-9 items-center justify-center border border-copper bg-copper text-ink transition-colors hover:bg-[#d47a4b] disabled:opacity-55"
                                  >
                                    {busy ? (
                                      <Loader2
                                        className="h-3.5 w-3.5 animate-spin"
                                        aria-hidden="true"
                                      />
                                    ) : (
                                      <Check
                                        className="h-3.5 w-3.5"
                                        strokeWidth={1.8}
                                        aria-hidden="true"
                                      />
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void updateStatus(reservation, 'rejected')}
                                    aria-label={`Decline ${reservation.name}`}
                                    className="inline-flex h-9 w-9 items-center justify-center border border-error/35 text-error transition-colors hover:border-error hover:bg-error/10 disabled:opacity-55"
                                  >
                                    <X
                                      className="h-3.5 w-3.5"
                                      strokeWidth={1.8}
                                      aria-hidden="true"
                                    />
                                  </button>
                                </>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>

              {/* Right column */}
              <div className="space-y-6 lg:col-span-5">
                {/* Seven day cover */}
                <div className="border border-white/10 bg-[#100D0A]/80">
                  <div className="border-b border-white/10 px-5 py-5 sm:px-7">
                    <p className="eyebrow">The week ahead</p>
                    <h2 className="mt-2.5 text-[1.8rem] font-light leading-none text-cream">
                      Seven-day cover
                    </h2>
                  </div>

                  <div className="px-5 pb-6 pt-7 sm:px-7">
                    {statsLoading && !stats ? (
                      <div className="flex h-56 items-end gap-3">
                        {[45, 70, 35, 90, 60, 100, 50].map((height, index) => (
                          <div
                            key={index}
                            className="flex-1 animate-pulse bg-white/[0.06]"
                            style={{ height: `${height}%` }}
                            aria-hidden="true"
                          />
                        ))}
                      </div>
                    ) : (
                      <>
                        <div
                          className="flex h-56 items-end gap-2 sm:gap-3"
                          role="img"
                          aria-label="Reservations by day for the next seven days"
                        >
                          {(stats?.byDay ?? []).map((day) => {
                            const total = day.confirmed + day.pending;
                            const confirmedHeight = (day.confirmed / maxDayLoad) * 100;
                            const pendingHeight = (day.pending / maxDayLoad) * 100;
                            const isToday = day.date === today;
                            return (
                              <div
                                key={day.date}
                                className="flex h-full flex-1 flex-col items-center justify-end gap-2.5"
                                title={`${day.label} ${day.date}: ${day.confirmed} confirmed, ${day.pending} pending (${day.confirmedGuests} confirmed guests)`}
                              >
                                <span
                                  className={cn(
                                    'font-sans text-[11px] font-normal tabular-nums',
                                    total > 0 ? 'text-cream/85' : 'text-smoke/40',
                                  )}
                                >
                                  {total}
                                </span>
                                <div className="flex w-full max-w-[38px] flex-1 flex-col justify-end gap-[3px] border-b border-white/15 pb-px">
                                  {pendingHeight > 0 && (
                                    <div
                                      className="w-full border border-dashed border-gold/55 bg-gold/[0.16]"
                                      style={{ height: `${Math.max(pendingHeight, 5)}%` }}
                                    />
                                  )}
                                  {confirmedHeight > 0 && (
                                    <div
                                      className="w-full bg-gradient-to-t from-clay via-copper to-[#dc8b5c]"
                                      style={{ height: `${Math.max(confirmedHeight, 5)}%` }}
                                    />
                                  )}
                                  {total === 0 && (
                                    <div className="h-px w-full bg-white/10" aria-hidden="true" />
                                  )}
                                </div>
                                <div className="text-center">
                                  <p
                                    className={cn(
                                      'text-[9px] font-medium uppercase tracking-wider2',
                                      isToday ? 'text-gold' : 'text-smoke',
                                    )}
                                  >
                                    {day.label}
                                  </p>
                                  <p className="mt-0.5 text-[9px] tabular-nums tracking-wide text-smoke/50">
                                    {day.date.slice(8, 10)}/{day.date.slice(5, 7)}
                                  </p>
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-white/[0.08] pt-5">
                          <span className="inline-flex items-center gap-2.5 text-[10px] font-light uppercase tracking-wider2 text-smoke">
                            <span
                              className="h-2.5 w-2.5 bg-gradient-to-t from-clay to-[#dc8b5c]"
                              aria-hidden="true"
                            />
                            Confirmed
                          </span>
                          <span className="inline-flex items-center gap-2.5 text-[10px] font-light uppercase tracking-wider2 text-smoke">
                            <span
                              className="h-2.5 w-2.5 border border-dashed border-gold/60 bg-gold/20"
                              aria-hidden="true"
                            />
                            Pending
                          </span>
                          <span className="ml-auto text-[10px] font-light tracking-wide text-smoke/70">
                            Tables per evening
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* Desk guide */}
                <div className="relative overflow-hidden border border-gold/20 bg-[linear-gradient(140deg,rgba(197,107,61,0.14)_0%,rgba(16,13,10,0.9)_46%,rgba(8,7,6,0.92)_100%)] px-5 py-6 sm:px-7 sm:py-7">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-copper/15 blur-[70px]"
                  />
                  <div className="relative">
                    <div className="flex items-center gap-3">
                      <ShieldCheck
                        className="h-4 w-4 text-gold"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                      <p className="eyebrow">How the desk works</p>
                    </div>
                    <ul className="mt-5 space-y-4">
                      {[
                        {
                          n: '01',
                          text: 'Pending requests hold their table for up to 90 minutes — confirm promptly during service.',
                        },
                        {
                          n: '02',
                          text: 'Confirming locks the table for the party and marks them as expected in the dining room.',
                        },
                        {
                          n: '03',
                          text: 'Declining releases the table immediately for another booking that evening.',
                        },
                      ].map((item) => (
                        <li key={item.n} className="flex gap-4">
                          <span className="mt-0.5 font-serif text-sm italic text-copper">
                            {item.n}
                          </span>
                          <p className="text-[12.5px] font-light leading-relaxed text-cream/65">
                            {item.text}
                          </p>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-6 flex items-start gap-2.5 border-t border-white/10 pt-5 text-[11px] font-light leading-relaxed text-smoke">
                      <Database
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold/80"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                      {storeKind === 'memory'
                        ? 'Development mode: the in-memory store resets when the server restarts. Add MONGODB_URI for persistent records.'
                        : 'Reservations are stored persistently and every status change is recorded with a timestamp.'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ---------------- ALL RESERVATIONS ---------------- */}
        {tab === 'reservations' && (
          <section
            id="panel-reservations"
            role="tabpanel"
            aria-labelledby="tab-reservations"
            className="mt-8 sm:mt-10"
          >
            {/* Filters */}
            <form
              onSubmit={(event: FormEvent) => event.preventDefault()}
              className="border border-white/10 bg-[#100D0A]/80 p-4 sm:p-5"
              aria-label="Filter reservations"
            >
              <div className="grid gap-3 lg:grid-cols-12">
                <div className="relative lg:col-span-5">
                  <label htmlFor="filter-search" className="sr-only">
                    Search by guest name, email, phone or reference
                  </label>
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-smoke"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  <input
                    id="filter-search"
                    type="search"
                    value={filters.search}
                    onChange={(event) => {
                      setFilters((previous) => ({
                        ...previous,
                        search: event.target.value,
                      }));
                      setPage(1);
                    }}
                    placeholder="Search guest, email, phone or ref…"
                    className="admin-input pl-10"
                  />
                </div>

                <div className="lg:col-span-3">
                  <label htmlFor="filter-status" className="sr-only">
                    Filter by status
                  </label>
                  <select
                    id="filter-status"
                    value={filters.status}
                    onChange={(event) => {
                      setFilters((previous) => ({
                        ...previous,
                        status: event.target.value as StatusFilter,
                      }));
                      setPage(1);
                    }}
                    className="admin-input select-arrow h-11"
                  >
                    {STATUS_FILTERS.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="lg:col-span-3">
                  <label htmlFor="filter-date" className="sr-only">
                    Filter by date
                  </label>
                  <input
                    id="filter-date"
                    type="date"
                    value={filters.date}
                    onChange={(event) => {
                      setFilters((previous) => ({
                        ...previous,
                        date: event.target.value,
                      }));
                      setPage(1);
                    }}
                    className="admin-input"
                  />
                </div>

                <div className="lg:col-span-1">
                  <button
                    type="button"
                    onClick={clearFilters}
                    disabled={!hasActiveFilters}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 border border-white/15 px-3 text-[9.5px] font-medium uppercase tracking-wider2 text-cream/70 transition-colors duration-300 hover:border-gold hover:text-gold disabled:cursor-not-allowed disabled:opacity-35 lg:w-full"
                    aria-label="Clear all filters"
                  >
                    <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                    <span className="lg:hidden xl:inline">Reset</span>
                  </button>
                </div>
              </div>

              {hasActiveFilters && (
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/[0.07] pt-4">
                  <span className="mr-1 text-[9px] font-medium uppercase tracking-ultra text-smoke/70">
                    Active
                  </span>
                  {filters.status !== 'all' && (
                    <button
                      type="button"
                      onClick={() => {
                        setFilters((previous) => ({ ...previous, status: 'all' }));
                        setPage(1);
                      }}
                      className="inline-flex items-center gap-2 border border-gold/35 bg-gold/[0.07] px-2.5 py-1 text-[10px] font-light tracking-wide text-gold transition-colors hover:bg-gold/15"
                    >
                      {STATUS_META[filters.status].label}
                      <X className="h-3 w-3" strokeWidth={1.6} aria-hidden="true" />
                    </button>
                  )}
                  {filters.date && (
                    <button
                      type="button"
                      onClick={() => {
                        setFilters((previous) => ({ ...previous, date: '' }));
                        setPage(1);
                      }}
                      className="inline-flex items-center gap-2 border border-gold/35 bg-gold/[0.07] px-2.5 py-1 text-[10px] font-light tracking-wide text-gold transition-colors hover:bg-gold/15"
                    >
                      {formatDateShort(filters.date)}
                      <X className="h-3 w-3" strokeWidth={1.6} aria-hidden="true" />
                    </button>
                  )}
                  {filters.search && (
                    <button
                      type="button"
                      onClick={() => {
                        setFilters((previous) => ({ ...previous, search: '' }));
                        setPage(1);
                      }}
                      className="inline-flex items-center gap-2 border border-gold/35 bg-gold/[0.07] px-2.5 py-1 text-[10px] font-light tracking-wide text-gold transition-colors hover:bg-gold/15"
                    >
                      “{filters.search}”
                      <X className="h-3 w-3" strokeWidth={1.6} aria-hidden="true" />
                    </button>
                  )}
                </div>
              )}
            </form>

            {/* Summary line */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              <p className="text-[11px] font-light tracking-wide text-smoke" aria-live="polite">
                {listLoading && !listData ? (
                  'Loading reservations…'
                ) : listData ? (
                  listData.total === 0 ? (
                    'No reservations match these filters'
                  ) : (
                    <>
                      Showing{' '}
                      <span className="text-cream/85">
                        {(listData.page - 1) * listData.limit + 1}–
                        {Math.min(listData.page * listData.limit, listData.total)}
                      </span>{' '}
                      of <span className="text-cream/85">{listData.total}</span>{' '}
                      {listData.total === 1 ? 'request' : 'requests'}
                    </>
                  )
                ) : (
                  ''
                )}
              </p>
              {(stats?.pending ?? 0) > 0 && filters.status !== 'pending' && (
                <button
                  type="button"
                  onClick={() => {
                    setFilters((previous) => ({ ...previous, status: 'pending' }));
                    setPage(1);
                  }}
                  className="inline-flex items-center gap-2 text-[10px] font-medium uppercase tracking-wider2 text-gold transition-colors hover:text-cream"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-copper" aria-hidden="true" />
                  {stats?.pending} awaiting reply
                </button>
              )}
            </div>

            {/* Error */}
            {listError && (
              <div
                role="alert"
                className="mt-5 flex flex-col gap-3 border border-error/35 bg-error/[0.07] px-4 py-3.5 text-[13px] font-light text-error sm:flex-row sm:items-center sm:justify-between"
              >
                <span className="flex items-start gap-3">
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  {listError}
                </span>
                <button
                  type="button"
                  onClick={refresh}
                  className="self-start border border-error/40 px-3 py-1.5 text-[9.5px] font-medium uppercase tracking-wider2 transition-colors hover:bg-error/10 sm:self-auto"
                >
                  Try again
                </button>
              </div>
            )}

            {/* Content */}
            <div className="mt-4">
              {listError && !listData ? null : listLoading && !listData ? (
                <div className="border border-white/10 bg-[#100D0A]/70">
                  {[0, 1, 2, 3, 4].map((row) => (
                    <div
                      key={row}
                      className="flex items-center justify-between gap-6 border-b border-white/[0.06] px-6 py-6 last:border-b-0"
                    >
                      <div className="flex-1 space-y-2.5">
                        <Skeleton className="h-4 w-44" />
                        <Skeleton className="h-3 w-56" />
                      </div>
                      <Skeleton className="h-3 w-24" />
                      <Skeleton className="h-7 w-24" />
                    </div>
                  ))}
                </div>
              ) : !listData || listData.total === 0 ? (
                <div className="flex flex-col items-center justify-center border border-dashed border-white/15 bg-[#100D0A]/50 px-6 py-20 text-center">
                  <span className="flex h-14 w-14 items-center justify-center rounded-full border border-gold/30 text-gold">
                    {hasActiveFilters ? (
                      <Search className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
                    ) : (
                      <Inbox className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
                    )}
                  </span>
                  <h2 className="mt-6 font-serif text-3xl font-light text-cream">
                    {hasActiveFilters ? 'No tables match.' : 'The book is open.'}
                  </h2>
                  <p className="mt-2 max-w-sm text-sm font-light leading-relaxed text-smoke">
                    {hasActiveFilters
                      ? 'Try a different date, status or spelling — or clear the filters to see every request.'
                      : 'When guests request a table on the website, their requests will appear here.'}
                  </p>
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="btn-outline group mt-7 min-h-[44px] px-5 py-2.5 text-[10px]"
                    >
                      <RotateCcw
                        className="h-3.5 w-3.5 transition-transform duration-500 ease-luxe group-hover:-rotate-45"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                      Clear filters
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {/* Desktop table */}
                  <div
                    className={cn(
                      'hidden overflow-x-auto border border-white/10 bg-[#100D0A]/70 transition-opacity lg:block',
                      listLoading && 'opacity-60',
                    )}
                  >
                    <table className="w-full min-w-[980px] border-collapse text-left">
                      <caption className="sr-only">
                        All reservation requests, sorted by most recently received
                      </caption>
                      <thead>
                        <tr className="border-b border-white/10">
                          {['Guest', 'Date & time', 'Party', 'Requests', 'Status', 'Actions'].map(
                            (heading) => (
                              <th
                                key={heading}
                                scope="col"
                                className={cn(
                                  'px-5 py-4 text-[9px] font-medium uppercase tracking-ultra text-smoke first:pl-6 last:pr-6',
                                  heading === 'Actions' && 'text-right',
                                )}
                              >
                                {heading}
                              </th>
                            ),
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {listData.items.map((reservation) => {
                          const busy = updatingIds.has(reservation.id);
                          const dimmed = reservation.status === 'rejected';
                          return (
                            <tr
                              key={reservation.id}
                              className={cn(
                                'border-b border-white/[0.06] transition-colors last:border-b-0 hover:bg-white/[0.025]',
                                dimmed && 'opacity-65',
                              )}
                            >
                              <td className="px-5 py-4 pl-6 align-middle">
                                <button
                                  type="button"
                                  onClick={() => setSelectedId(reservation.id)}
                                  className="group block max-w-[230px] text-left"
                                >
                                  <span className="block truncate font-serif text-[1.22rem] font-medium leading-tight text-cream transition-colors group-hover:text-gold">
                                    {reservation.name}
                                  </span>
                                  <span className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10.5px] font-light tracking-wide text-smoke">
                                    <span className="font-medium tracking-wider2 text-gold/70">
                                      {reservation.reference}
                                    </span>
                                    <span className="text-white/20" aria-hidden="true">
                                      ·
                                    </span>
                                    <span>Requested {timeAgo(reservation.createdAt)}</span>
                                  </span>
                                  <span className="mt-1 block truncate text-[11px] font-light text-smoke/70">
                                    {reservation.email}
                                  </span>
                                </button>
                                {reservation.customer && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openCustomerFromReservation(reservation.customer!.id)
                                    }
                                    className="mt-1.5 inline-flex items-center gap-1.5 border border-gold/30 bg-gold/[0.05] px-2 py-1 text-[8.5px] font-medium uppercase tracking-wider2 text-gold transition-colors hover:bg-gold/15"
                                  >
                                    CRM · {reservation.customer.name}
                                    <ArrowRight className="h-3 w-3" strokeWidth={1.6} aria-hidden="true" />
                                  </button>
                                )}
                              </td>
                              <td className="whitespace-nowrap px-5 py-4 align-middle">
                                <span className="block text-[13px] font-normal tracking-wide text-cream/90">
                                  {formatDateShort(reservation.date)}
                                </span>
                                <span className="mt-1 block text-[11px] font-light tracking-wide text-smoke">
                                  {formatTimeLabel(reservation.time)}
                                </span>
                              </td>
                              <td className="whitespace-nowrap px-5 py-4 align-middle">
                                <span className="inline-flex items-center gap-2 text-[13px] font-light text-cream/85">
                                  <Users
                                    className="h-3.5 w-3.5 text-copper"
                                    strokeWidth={1.5}
                                    aria-hidden="true"
                                  />
                                  {reservation.guests}
                                </span>
                              </td>
                              <td className="px-5 py-4 align-middle">
                                {reservation.specialRequests ? (
                                  <p
                                    className="max-w-[200px] truncate text-[12px] font-light italic text-cream/55"
                                    title={reservation.specialRequests}
                                  >
                                    {reservation.specialRequests}
                                  </p>
                                ) : (
                                  <span className="text-[12px] font-light text-smoke/40">
                                    —
                                  </span>
                                )}
                              </td>
                              <td className="whitespace-nowrap px-5 py-4 align-middle">
                                <StatusBadge status={reservation.status} />
                              </td>
                              <td className="px-5 py-4 pr-6 align-middle">
                                <div className="flex items-center justify-end gap-2">
                                  {STATUS_ACTIONS[reservation.status].map((action) => (
                                    <button
                                      key={action.status}
                                      type="button"
                                      disabled={busy}
                                      onClick={() =>
                                        void updateStatus(reservation, action.status)
                                      }
                                      className={cn(
                                        'inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap border px-3 text-[9px] font-medium uppercase tracking-wider2 transition-colors duration-300 disabled:cursor-wait disabled:opacity-50',
                                        ACTION_TONE_CLASSES[action.tone],
                                      )}
                                    >
                                      {busy ? (
                                        <Loader2
                                          className="h-3 w-3 animate-spin"
                                          aria-hidden="true"
                                        />
                                      ) : action.status === 'confirmed' ? (
                                        <Check
                                          className="h-3 w-3"
                                          strokeWidth={1.8}
                                          aria-hidden="true"
                                        />
                                      ) : action.status === 'rejected' ? (
                                        <X
                                          className="h-3 w-3"
                                          strokeWidth={1.8}
                                          aria-hidden="true"
                                        />
                                      ) : (
                                        <RotateCcw
                                          className="h-3 w-3"
                                          strokeWidth={1.8}
                                          aria-hidden="true"
                                        />
                                      )}
                                      {action.label}
                                    </button>
                                  ))}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile / tablet cards */}
                  <ul
                    className={cn(
                      'space-y-3 transition-opacity lg:hidden',
                      listLoading && 'opacity-60',
                    )}
                  >
                    {listData.items.map((reservation) => {
                      const busy = updatingIds.has(reservation.id);
                      const dimmed = reservation.status === 'rejected';
                      return (
                        <li
                          key={reservation.id}
                          className={cn(
                            'border border-white/10 bg-[#100D0A]/80 p-4 sm:p-5',
                            dimmed && 'opacity-70',
                          )}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <button
                              type="button"
                              onClick={() => setSelectedId(reservation.id)}
                              className="group min-w-0 text-left"
                            >
                              <span className="block truncate font-serif text-[1.35rem] font-medium leading-tight text-cream transition-colors group-hover:text-gold">
                                {reservation.name}
                              </span>
                              <span className="mt-1 block text-[10px] font-medium uppercase tracking-wider2 text-gold/75">
                                {reservation.reference}
                              </span>
                            </button>
                            <StatusBadge status={reservation.status} />
                          </div>

                          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-y border-white/[0.07] py-3.5">
                            <div>
                              <dt className="text-[9px] font-medium uppercase tracking-ultra text-smoke/70">
                                Date
                              </dt>
                              <dd className="mt-1 text-[13px] font-light text-cream/85">
                                {formatDateShort(reservation.date)}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-[9px] font-medium uppercase tracking-ultra text-smoke/70">
                                Time &amp; party
                              </dt>
                              <dd className="mt-1 text-[13px] font-light text-cream/85">
                                {formatTimeLabel(reservation.time)} · {reservation.guests}{' '}
                                {reservation.guests === 1 ? 'guest' : 'guests'}
                              </dd>
                            </div>
                            <div className="col-span-2">
                              <dt className="text-[9px] font-medium uppercase tracking-ultra text-smoke/70">
                                Contact
                              </dt>
                              <dd className="mt-1 space-y-0.5 text-[12.5px] font-light text-cream/75">
                                <a
                                  href={`mailto:${reservation.email}`}
                                  className="block break-all transition-colors hover:text-gold"
                                >
                                  {reservation.email}
                                </a>
                                <a
                                  href={`tel:${reservation.phone}`}
                                  className="block transition-colors hover:text-gold"
                                >
                                  {reservation.phone}
                                </a>
                              </dd>
                            </div>
                          </dl>

                          {reservation.specialRequests && (
                            <p className="mt-3.5 border-l border-copper/50 pl-3 text-[12.5px] font-light italic leading-relaxed text-cream/60">
                              {reservation.specialRequests}
                            </p>
                          )}

                          {reservation.customer && (
                            <button
                              type="button"
                              onClick={() =>
                                openCustomerFromReservation(reservation.customer!.id)
                              }
                              className="mt-3.5 inline-flex items-center gap-2 border border-gold/30 bg-gold/[0.05] px-3 py-1.5 text-[9px] font-medium uppercase tracking-wider2 text-gold transition-colors hover:bg-gold/15"
                            >
                              CRM profile · {reservation.customer.name}
                              <ArrowRight className="h-3 w-3" strokeWidth={1.6} aria-hidden="true" />
                            </button>
                          )}

                          <div className="mt-4 flex flex-wrap items-center gap-2">
                            {STATUS_ACTIONS[reservation.status].map((action) => (
                              <button
                                key={action.status}
                                type="button"
                                disabled={busy}
                                onClick={() => void updateStatus(reservation, action.status)}
                                className={cn(
                                  'inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 whitespace-nowrap border px-3.5 text-[9.5px] font-medium uppercase tracking-wider2 transition-colors duration-300 disabled:cursor-wait disabled:opacity-50',
                                  ACTION_TONE_CLASSES[action.tone],
                                )}
                              >
                                {busy ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                                ) : action.status === 'confirmed' ? (
                                  <Check className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
                                ) : action.status === 'rejected' ? (
                                  <X className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
                                ) : (
                                  <RotateCcw
                                    className="h-3.5 w-3.5"
                                    strokeWidth={1.8}
                                    aria-hidden="true"
                                  />
                                )}
                                {action.label}
                              </button>
                            ))}
                            <button
                              type="button"
                              onClick={() => setSelectedId(reservation.id)}
                              className="inline-flex min-h-[42px] items-center justify-center border border-white/15 px-4 text-[9.5px] font-medium uppercase tracking-wider2 text-cream/70 transition-colors hover:border-gold hover:text-gold"
                            >
                              Details
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>

                  {/* Pagination */}
                  {listData.pages > 1 && (
                    <nav
                      aria-label="Reservation pages"
                      className="mt-7 flex flex-col items-center justify-between gap-4 sm:flex-row"
                    >
                      <p className="text-[11px] font-light tracking-wide text-smoke">
                        Page <span className="text-cream/85">{listData.page}</span> of{' '}
                        <span className="text-cream/85">{listData.pages}</span>
                      </p>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPage((value) => Math.max(1, value - 1))}
                          disabled={listData.page <= 1 || listLoading}
                          aria-label="Previous page"
                          className="inline-flex h-10 w-10 items-center justify-center border border-white/15 text-cream/70 transition-colors hover:border-gold hover:text-gold disabled:cursor-not-allowed disabled:opacity-30"
                        >
                          <ChevronLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                        </button>

                        {getPageNumbers(listData.page, listData.pages).map((item, index) =>
                          item === 'gap' ? (
                            <span
                              key={`gap-${index}`}
                              className="px-1.5 text-sm text-smoke/50"
                              aria-hidden="true"
                            >
                              …
                            </span>
                          ) : (
                            <button
                              key={item}
                              type="button"
                              onClick={() => setPage(item)}
                              disabled={listLoading}
                              aria-label={`Page ${item}`}
                              aria-current={item === listData.page ? 'page' : undefined}
                              className={cn(
                                'h-10 min-w-[40px] border px-2 text-[11px] font-medium tabular-nums tracking-wide transition-colors duration-300',
                                item === listData.page
                                  ? 'border-copper bg-copper text-ink'
                                  : 'border-white/15 text-cream/65 hover:border-gold hover:text-gold',
                              )}
                            >
                              {item}
                            </button>
                          ),
                        )}

                        <button
                          type="button"
                          onClick={() =>
                            setPage((value) => Math.min(listData.pages, value + 1))
                          }
                          disabled={listData.page >= listData.pages || listLoading}
                          aria-label="Next page"
                          className="inline-flex h-10 w-10 items-center justify-center border border-white/15 text-cream/70 transition-colors hover:border-gold hover:text-gold disabled:cursor-not-allowed disabled:opacity-30"
                        >
                          <ChevronRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                        </button>
                      </div>
                    </nav>
                  )}
                </>
              )}
            </div>
          </section>
        )}

        {/* ---------------- GUEST CRM ---------------- */}
        {tab === 'crm' && (
          <CrmPanel
            dataVersion={dataVersion}
            refresh={refresh}
            showToast={showToast}
            openCustomerId={crmCustomerId}
            onOpenCustomerHandled={handleOpenCustomerHandled}
          />
        )}
      </main>

      {/* Reservation detail dialog */}
      <AnimatePresence>
        {selected && (
          <DetailDialog
            reservation={selected}
            busy={updatingIds.has(selected.id)}
            reduceMotion={Boolean(reduceMotion)}
            onClose={() => setSelectedId(null)}
            onUpdate={(status) => void updateStatus(selected, status)}
            onOpenCustomer={openCustomerFromReservation}
            onAttendanceChange={(reservation, attendance) =>
              void updateAttendance(reservation, attendance)
            }
          />
        )}
      </AnimatePresence>

      {/* Toast */}
      <div
        className="pointer-events-none fixed inset-x-4 bottom-5 z-[120] flex justify-center sm:inset-x-auto sm:bottom-7 sm:right-7 sm:justify-end"
        aria-live="polite"
        aria-atomic="true"
      >
        <AnimatePresence>
          {toast && (
            <motion.div
              key={toast.id}
              role={toast.tone === 'error' ? 'alert' : 'status'}
              initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.98 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className={cn(
                'pointer-events-auto flex w-full max-w-md items-start gap-3 border bg-[#120F0C] px-4 py-3.5 text-[13px] font-light leading-relaxed shadow-[0_24px_60px_rgba(0,0,0,0.55)] sm:w-auto sm:min-w-[300px]',
                toast.tone === 'success'
                  ? 'border-sage/45 text-cream'
                  : 'border-error/45 text-error',
              )}
            >
              {toast.tone === 'success' ? (
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#B4C29A]"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
              ) : (
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
              )}
              <span className="flex-1">{toast.message}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Dismiss notification"
                className="ml-1 flex h-6 w-6 shrink-0 items-center justify-center text-smoke transition-colors hover:text-cream"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                              Reservation detail                            */
/* -------------------------------------------------------------------------- */

interface DetailDialogProps {
  reservation: Reservation;
  busy: boolean;
  reduceMotion: boolean;
  onClose: () => void;
  onUpdate: (status: ReservationStatus) => void;
  onOpenCustomer: (customerId: string) => void;
  onAttendanceChange: (
    reservation: Reservation,
    attendance: ReservationAttendance,
  ) => void;
}

function DetailDialog({
  reservation,
  busy,
  reduceMotion,
  onClose,
  onUpdate,
  onOpenCustomer,
  onAttendanceChange,
}: DetailDialogProps) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const timer = window.setTimeout(() => closeRef.current?.focus(), 60);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const meta = STATUS_META[reservation.status];

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reservation-dialog-title"
      initial={reduceMotion ? { opacity: 1 } : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={reduceMotion ? { opacity: 0 } : { opacity: 0 }}
      transition={{ duration: 0.25 }}
      className="fixed inset-0 z-[100] flex items-end justify-center bg-ink/80 p-0 backdrop-blur-md sm:items-center sm:p-6"
      onClick={onClose}
    >
      <motion.div
        initial={reduceMotion ? false : { opacity: 0, y: 28, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.985 }}
        transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
        className="relative max-h-[92svh] w-full max-w-xl overflow-y-auto border border-white/12 bg-[#100D0A] shadow-[0_40px_120px_rgba(0,0,0,0.7)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-white/10 bg-[#100D0A]/95 px-5 py-4 backdrop-blur sm:px-7">
          <p className="eyebrow">Reservation · {reservation.reference}</p>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close reservation details"
            className="flex h-10 w-10 items-center justify-center border border-white/15 text-cream/70 transition-colors hover:border-gold hover:text-gold"
          >
            <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        <div className="px-5 pb-7 pt-6 sm:px-7 sm:pb-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <h2
                id="reservation-dialog-title"
                className="font-serif text-[2.15rem] font-light leading-[1.05] text-cream sm:text-[2.5rem]"
              >
                {reservation.name}
              </h2>
              <p className="mt-2 text-[11px] font-light tracking-wide text-smoke">
                Requested {timeAgo(reservation.createdAt)} · updated {timeAgo(reservation.updatedAt)}
              </p>
            </div>
            <StatusBadge status={reservation.status} className="mt-1" />
          </div>

          <div className="mt-7 grid grid-cols-3 gap-4 border-y border-white/10 py-5">
            <div>
              <p className="text-[9px] font-medium uppercase tracking-ultra text-smoke">Date</p>
              <p className="mt-2 text-[13.5px] font-light leading-snug text-cream/90">
                {formatDateShort(reservation.date)}
              </p>
            </div>
            <div>
              <p className="text-[9px] font-medium uppercase tracking-ultra text-smoke">Time</p>
              <p className="mt-2 text-[13.5px] font-light leading-snug text-cream/90">
                {formatTimeLabel(reservation.time)}
              </p>
            </div>
            <div>
              <p className="text-[9px] font-medium uppercase tracking-ultra text-smoke">Party</p>
              <p className="mt-2 text-[13.5px] font-light leading-snug text-cream/90">
                {reservation.guests} {reservation.guests === 1 ? 'guest' : 'guests'}
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <a
              href={`mailto:${reservation.email}`}
              className="group flex items-center gap-3 border border-white/10 px-3.5 py-3 text-[13px] font-light text-cream/80 transition-colors hover:border-gold/50 hover:text-gold"
            >
              <Mail className="h-4 w-4 shrink-0 text-copper" strokeWidth={1.5} aria-hidden="true" />
              <span className="min-w-0 truncate">{reservation.email}</span>
            </a>
            <a
              href={`tel:${reservation.phone}`}
              className="group flex items-center gap-3 border border-white/10 px-3.5 py-3 text-[13px] font-light text-cream/80 transition-colors hover:border-gold/50 hover:text-gold"
            >
              <Phone className="h-4 w-4 shrink-0 text-copper" strokeWidth={1.5} aria-hidden="true" />
              <span className="min-w-0 truncate">{reservation.phone}</span>
            </a>
          </div>

          {reservation.customer && (
            <button
              type="button"
              onClick={() => onOpenCustomer(reservation.customer!.id)}
              className="mt-4 flex w-full items-center justify-between gap-3 border border-gold/30 bg-gold/[0.05] px-4 py-3 text-left transition-colors hover:bg-gold/10"
            >
              <span className="min-w-0">
                <span className="block text-[8.5px] font-medium uppercase tracking-ultra text-smoke">
                  Linked guest CRM profile
                </span>
                <span className="mt-1 block truncate font-serif text-[1.2rem] font-medium text-cream">
                  {reservation.customer.name}
                </span>
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-gold" strokeWidth={1.6} aria-hidden="true" />
            </button>
          )}

          <div className="mt-6 rounded-none border border-white/10 bg-ink/35 px-4 py-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[9px] font-medium uppercase tracking-ultra text-smoke">
                  Attendance
                </p>
                <p className="mt-1 text-[11px] font-light text-smoke/70">
                  Confirmed never implies visited — record actual attendance after service.
                </p>
              </div>
              <select
                value={reservation.attendance}
                disabled={busy}
                onChange={(event) =>
                  onAttendanceChange(
                    reservation,
                    event.target.value as ReservationAttendance,
                  )
                }
                className="admin-input select-arrow h-10 w-[160px] text-[11.5px]"
                aria-label="Reservation attendance"
              >
                <option value="unrecorded">Not recorded</option>
                <option value="visited">Visited</option>
                <option value="no_show">No-show</option>
              </select>
            </div>
          </div>

          <div className="mt-6">
            <p className="text-[9px] font-medium uppercase tracking-ultra text-smoke">
              Special requests
            </p>
            {reservation.specialRequests ? (
              <p className="mt-2.5 border-l border-copper/55 pl-4 font-serif text-[1.3rem] font-light italic leading-[1.45] text-cream/85">
                “{reservation.specialRequests}”
              </p>
            ) : (
              <p className="mt-2.5 text-[13px] font-light italic text-smoke/60">
                No special requests were noted.
              </p>
            )}
          </div>

          <div className="mt-8 border-t border-white/10 pt-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <p className="text-[9px] font-medium uppercase tracking-ultra text-smoke">
                Update status
              </p>
              <p className="text-[10px] font-light tracking-wide text-smoke/60">{meta.done}</p>
            </div>
            <div className="flex flex-col gap-2.5 sm:flex-row">
              {STATUS_ACTIONS[reservation.status].map((action) => (
                <button
                  key={action.status}
                  type="button"
                  disabled={busy}
                  onClick={() => onUpdate(action.status)}
                  className={cn(
                    'inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 border px-4 text-[10px] font-medium uppercase tracking-wider2 transition-colors duration-300 disabled:cursor-wait disabled:opacity-55',
                    ACTION_TONE_CLASSES[action.tone],
                  )}
                >
                  {busy ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : action.status === 'confirmed' ? (
                    <Check className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
                  ) : action.status === 'rejected' ? (
                    <XCircle className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                  ) : (
                    <RotateCcw className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                  )}
                  {action.label === 'Confirm'
                    ? 'Confirm reservation'
                    : action.label === 'Decline'
                      ? 'Decline request'
                      : 'Reopen request'}
                </button>
              ))}
            </div>
            <p className="mt-4 flex items-start gap-2.5 text-[11.5px] font-light leading-relaxed text-smoke">
              <ShieldCheck
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold/75"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              {reservation.status === 'pending'
                ? 'This request is currently holding a table. Confirm or decline it so the guest receives a clear answer.'
                : reservation.status === 'confirmed'
                  ? 'This table is confirmed. Declining releases the table immediately; reopening returns it to the pending queue.'
                  : 'This request was declined and its table has been released. Reopen it to place it back in the pending queue.'}
            </p>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
