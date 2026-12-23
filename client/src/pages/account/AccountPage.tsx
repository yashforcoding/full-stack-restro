import {
  AlertCircle,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  Loader2,
  LogOut,
  Mail,
  Phone,
  RefreshCw,
  UserRound,
  Users,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ClaimReservationsCard } from '../../components/account/ClaimReservationsCard';
import { ProfilePreferencesCard } from '../../components/account/ProfilePreferencesCard';
import { Footer } from '../../components/layout/Footer';
import { Navbar } from '../../components/layout/Navbar';
import { useCustomerAuth } from '../../context/CustomerAuthContext';
import {
  formatDateLong,
  formatDateShort,
  formatTimeLabel,
  RESTAURANT,
} from '../../data/constants';
import { usePageTitle } from '../../hooks/usePageTitle';
import {
  api,
  ApiError,
  type CustomerReservation,
  type ReservationStatus,
} from '../../lib/api';
import { cn, isAbortError } from '../../lib/utils';

type Filter = 'all' | ReservationStatus;

const STATUS_META: Record<
  ReservationStatus,
  {
    label: string;
    badge: string;
    dot: string;
    icon: typeof Clock;
    note: string;
  }
> = {
  pending: {
    label: 'Pending',
    badge: 'border-gold/35 bg-gold/[0.08] text-gold',
    dot: 'bg-gold',
    icon: Clock,
    note: 'Awaiting confirmation from our reservations team.',
  },
  confirmed: {
    label: 'Confirmed',
    badge: 'border-sage/50 bg-sage/[0.14] text-[#B4C29A]',
    dot: 'bg-sage',
    icon: CheckCircle2,
    note: 'Your table is confirmed and held for you.',
  },
  rejected: {
    label: 'Rejected',
    badge: 'border-error/40 bg-error/[0.08] text-error',
    dot: 'bg-error',
    icon: XCircle,
    note: 'We could not confirm this table. Please call us to rebook.',
  },
};

const FILTERS: Array<{ value: Filter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'rejected', label: 'Rejected' },
];

function StatusBadge({
  status,
  className,
}: {
  status: ReservationStatus;
  className?: string;
}) {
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
  return (
    <div
      className={cn('animate-pulse bg-white/[0.06]', className)}
      aria-hidden="true"
    />
  );
}

function getInitials(name: string): string {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
  return initials || 'G';
}

export function AccountPage() {
  usePageTitle('My Account — Ember & Spice');
  const { customer, logout, updateCustomer } = useCustomerAuth();
  const navigate = useNavigate();

  const [reservations, setReservations] = useState<CustomerReservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [filter, setFilter] = useState<Filter>('all');
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);

    api
      .customerReservations(controller.signal)
      .then((result) => {
        setReservations(result.reservations);
        setError(null);
      })
      .catch((reason: unknown) => {
        if (isAbortError(reason)) return;
        if (reason instanceof ApiError && reason.status === 401) return;
        setError(
          reason instanceof Error
            ? reason.message
            : 'We could not load your reservations right now.',
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [refreshKey]);

  const counts = useMemo(
    () => ({
      all: reservations.length,
      pending: reservations.filter((item) => item.status === 'pending').length,
      confirmed: reservations.filter((item) => item.status === 'confirmed').length,
      rejected: reservations.filter((item) => item.status === 'rejected').length,
    }),
    [reservations],
  );

  const visible = useMemo(
    () =>
      filter === 'all'
        ? reservations
        : reservations.filter((item) => item.status === filter),
    [reservations, filter],
  );

  if (!customer) return null;

  const firstName = customer.name.trim().split(/\s+/)[0] || 'Guest';
  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      navigate('/account/login', { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-x-clip bg-ink">
      <Navbar />

      <main className="relative pb-24 pt-[112px] sm:pt-[124px] lg:pt-[140px]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-40 top-24 h-[32rem] w-[32rem] rounded-full bg-[radial-gradient(circle,rgba(197,107,61,0.13)_0%,transparent_68%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-40 bottom-0 h-[30rem] w-[30rem] rounded-full bg-[radial-gradient(circle,rgba(200,164,106,0.08)_0%,transparent_70%)]"
        />

        <div className="container-shell relative">
          {/* Intro */}
          <div className="flex flex-col gap-7 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="eyebrow">My Account · Ember &amp; Spice</p>
              <h1 className="mt-5 text-[clamp(2.5rem,5vw,4.2rem)] font-light uppercase leading-[0.95] tracking-[-0.02em] text-cream">
                Welcome back,
                <span className="block italic normal-case text-gold">
                  {firstName}.
                </span>
              </h1>
              <p className="mt-5 max-w-xl text-[15px] font-light leading-[1.8] text-cream/60">
                Your profile and every reservation linked to your account — from the first
                request to the final confirmation.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/#reserve"
                className="btn-primary group min-h-[46px] px-5 py-3 text-[10px]"
              >
                Reserve a table
                <ArrowUpRight
                  className="h-3.5 w-3.5 transition-transform duration-500 ease-luxe group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 border border-white/15 px-5 text-[10px] font-medium uppercase tracking-wider2 text-cream/75 transition-colors duration-300 hover:border-gold hover:text-gold disabled:cursor-wait disabled:opacity-60"
              >
                {loggingOut ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <LogOut className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                )}
                Sign out
              </button>
            </div>
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-12 lg:gap-8">
            {/* Profile */}
            <aside className="lg:col-span-4">
              <section
                aria-labelledby="profile-title"
                className="relative overflow-hidden border border-white/10 bg-[#100D0A]/85"
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-copper/70 to-transparent"
                />
                <div className="p-6 sm:p-7">
                  <p className="eyebrow">Your profile</p>
                  <div className="mt-6 flex items-center gap-4">
                    <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-gold/45 bg-gold/[0.06] font-serif text-2xl font-light text-gold">
                      {customer.profilePhoto ? (
                        <img
                          src={customer.profilePhoto}
                          alt={`${customer.name} profile`}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        getInitials(customer.name)
                      )}
                    </span>
                    <div className="min-w-0">
                      <h2
                        id="profile-title"
                        className="truncate font-serif text-[1.75rem] font-light leading-tight text-cream"
                      >
                        {customer.name}
                      </h2>
                      <p className="mt-1 text-[10px] font-medium uppercase tracking-ultra text-smoke">
                        Ember &amp; Spice guest
                      </p>
                    </div>
                  </div>

                  <dl className="mt-7 space-y-5 border-t border-white/10 pt-6">
                    <div className="flex items-start gap-3.5">
                      <Mail
                        className="mt-0.5 h-4 w-4 shrink-0 text-copper"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <dt className="text-[9px] font-medium uppercase tracking-ultra text-smoke">
                          Email
                        </dt>
                        <dd className="mt-1 break-all text-[13.5px] font-light text-cream/90">
                          {customer.email}
                        </dd>
                      </div>
                    </div>
                    <div className="flex items-start gap-3.5">
                      <Phone
                        className="mt-0.5 h-4 w-4 shrink-0 text-copper"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <dt className="text-[9px] font-medium uppercase tracking-ultra text-smoke">
                          Phone
                        </dt>
                        <dd className="mt-1 text-[13.5px] font-light text-cream/90">
                          {customer.phone}
                        </dd>
                      </div>
                    </div>
                    <div className="flex items-start gap-3.5">
                      <CalendarDays
                        className="mt-0.5 h-4 w-4 shrink-0 text-copper"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <dt className="text-[9px] font-medium uppercase tracking-ultra text-smoke">
                          Member since
                        </dt>
                        <dd className="mt-1 text-[13.5px] font-light text-cream/90">
                          {formatDateShort(customer.createdAt.slice(0, 10))}
                        </dd>
                      </div>
                    </div>
                  </dl>

                  <div className="mt-7 flex items-start gap-3 border-t border-white/10 pt-5 text-[12px] font-light leading-relaxed text-smoke">
                    <UserRound
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold/75"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                    <p>
                      Reservations are linked automatically when you book while signed in.
                    </p>
                  </div>
                </div>
              </section>
            </aside>

            {/* Reservations */}
            <section
              aria-labelledby="reservations-title"
              className="border border-white/10 bg-[#100D0A]/85 lg:col-span-8"
            >
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 px-5 py-5 sm:px-7">
                <div>
                  <p className="eyebrow">Your reservation book</p>
                  <h2
                    id="reservations-title"
                    className="mt-2.5 font-serif text-[1.85rem] font-light leading-none text-cream"
                  >
                    Evenings with us
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setRefreshKey((value) => value + 1)}
                  disabled={loading}
                  className="group inline-flex min-h-[40px] items-center gap-2 border border-gold/40 px-3.5 text-[9.5px] font-medium uppercase tracking-wider2 text-gold transition-colors duration-300 hover:bg-gold/10 disabled:opacity-60"
                >
                  <RefreshCw
                    className={cn(
                      'h-3.5 w-3.5 transition-transform duration-500 ease-luxe group-hover:rotate-180',
                      loading && 'animate-spin',
                    )}
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  Refresh
                </button>
              </div>

              {/* Summary */}
              <div className="grid grid-cols-2 border-b border-white/10 sm:grid-cols-4">
                {[
                  { label: 'Total', value: counts.all, accent: 'text-cream' },
                  { label: 'Pending', value: counts.pending, accent: 'text-gold' },
                  {
                    label: 'Confirmed',
                    value: counts.confirmed,
                    accent: 'text-[#B4C29A]',
                  },
                  { label: 'Rejected', value: counts.rejected, accent: 'text-error' },
                ].map((item, index) => (
                  <div
                    key={item.label}
                    className={cn(
                      'px-5 py-5 sm:px-6',
                      index % 2 === 0 && 'border-r border-white/[0.07]',
                      index < 2 && 'border-b border-white/[0.07] sm:border-b-0',
                      index === 1 && 'sm:border-r',
                      index === 2 && 'sm:border-r',
                    )}
                  >
                    <p className="text-[9px] font-medium uppercase tracking-ultra text-smoke">
                      {item.label}
                    </p>
                    {loading && reservations.length === 0 ? (
                      <Skeleton className="mt-3 h-8 w-10" />
                    ) : (
                      <p
                        className={cn(
                          'mt-2 font-serif text-[2rem] font-light leading-none tabular-nums',
                          item.accent,
                        )}
                      >
                        {item.value}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              {/* Filters */}
              <div className="flex flex-wrap items-center gap-2 border-b border-white/10 px-5 py-4 sm:px-7">
                {FILTERS.map((item) => {
                  const active = filter === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setFilter(item.value)}
                      className={cn(
                        'inline-flex min-h-[36px] items-center gap-2 border px-3.5 text-[9.5px] font-medium uppercase tracking-wider2 transition-colors duration-300',
                        active
                          ? 'border-gold/60 bg-gold/10 text-gold'
                          : 'border-white/10 text-cream/55 hover:border-white/25 hover:text-cream',
                      )}
                    >
                      {item.label}
                      <span
                        className={cn(
                          'tabular-nums tracking-normal',
                          active ? 'text-gold/80' : 'text-smoke/60',
                        )}
                      >
                        {counts[item.value]}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* List */}
              {error ? (
                <div
                  role="alert"
                  className="m-5 flex flex-col gap-3 border border-error/35 bg-error/[0.07] px-4 py-3.5 text-[13px] font-light text-error sm:m-7 sm:flex-row sm:items-center sm:justify-between"
                >
                  <span className="flex items-start gap-3">
                    <AlertCircle
                      className="mt-0.5 h-4 w-4 shrink-0"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                    {error}
                  </span>
                  <button
                    type="button"
                    onClick={() => setRefreshKey((value) => value + 1)}
                    className="self-start border border-error/40 px-3 py-1.5 text-[9.5px] font-medium uppercase tracking-wider2 transition-colors hover:bg-error/10 sm:self-auto"
                  >
                    Try again
                  </button>
                </div>
              ) : loading && reservations.length === 0 ? (
                <div className="space-y-6 px-5 py-7 sm:px-7">
                  {[0, 1, 2].map((item) => (
                    <div key={item} className="space-y-3">
                      <div className="flex items-center justify-between gap-4">
                        <Skeleton className="h-6 w-32" />
                        <Skeleton className="h-6 w-20" />
                      </div>
                      <Skeleton className="h-3.5 w-64 max-w-full" />
                      <Skeleton className="h-3 w-40" />
                    </div>
                  ))}
                </div>
              ) : visible.length === 0 ? (
                <div className="px-5 py-12 sm:px-7 sm:py-14">
                  {reservations.length === 0 ? (
                    <>
                      <p className="font-serif text-[1.8rem] font-light leading-tight text-cream">
                        No evenings on the books yet.
                      </p>
                      <p className="mt-2 max-w-md text-[13px] font-light leading-relaxed text-smoke">
                        When you request a table while signed in, it will appear here with its
                        reference and live status.
                      </p>
                      <Link
                        to="/#reserve"
                        className="btn-primary group mt-6 min-h-[46px] px-5 py-3 text-[10px]"
                      >
                        Reserve a table
                        <ArrowUpRight
                          className="h-3.5 w-3.5 transition-transform duration-500 ease-luxe group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                      </Link>
                    </>
                  ) : (
                    <>
                      <p className="font-serif text-[1.6rem] font-light leading-tight text-cream">
                        No {filter} reservations.
                      </p>
                      <p className="mt-2 text-[13px] font-light text-smoke">
                        Choose another status to see the rest of your reservation book.
                      </p>
                      <button
                        type="button"
                        onClick={() => setFilter('all')}
                        className="mt-5 inline-flex min-h-[40px] items-center gap-2 border border-gold/45 px-4 text-[9.5px] font-medium uppercase tracking-wider2 text-gold transition-colors hover:bg-gold/10"
                      >
                        Show all reservations
                      </button>
                    </>
                  )}
                </div>
              ) : (
                <ul className="divide-y divide-white/[0.07]">
                  {visible.map((reservation) => {
                    const meta = STATUS_META[reservation.status];
                    const StatusIcon = meta.icon;
                    return (
                      <li
                        key={reservation.id}
                        className="px-5 py-6 transition-colors hover:bg-white/[0.018] sm:px-7"
                      >
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                              <span className="font-serif text-[1.55rem] font-medium leading-none text-gold">
                                {reservation.reference}
                              </span>
                              <StatusBadge status={reservation.status} />
                            </div>

                            <dl className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3 text-[13px] font-light text-cream/85">
                              <div className="inline-flex items-center gap-2">
                                <CalendarDays
                                  className="h-4 w-4 shrink-0 text-copper"
                                  strokeWidth={1.5}
                                  aria-hidden="true"
                                />
                                <dt className="sr-only">Date</dt>
                                <dd>{formatDateLong(reservation.date)}</dd>
                              </div>
                              <div className="inline-flex items-center gap-2">
                                <Clock
                                  className="h-4 w-4 shrink-0 text-copper"
                                  strokeWidth={1.5}
                                  aria-hidden="true"
                                />
                                <dt className="sr-only">Time</dt>
                                <dd>{formatTimeLabel(reservation.time)}</dd>
                              </div>
                              <div className="inline-flex items-center gap-2">
                                <Users
                                  className="h-4 w-4 shrink-0 text-copper"
                                  strokeWidth={1.5}
                                  aria-hidden="true"
                                />
                                <dt className="sr-only">Guests</dt>
                                <dd>
                                  {reservation.guests}{' '}
                                  {reservation.guests === 1 ? 'guest' : 'guests'}
                                </dd>
                              </div>
                            </dl>

                            <p className="mt-3 flex items-start gap-2 text-[12px] font-light leading-relaxed text-smoke">
                              <StatusIcon
                                className="mt-0.5 h-3.5 w-3.5 shrink-0"
                                strokeWidth={1.5}
                                aria-hidden="true"
                              />
                              {meta.note}
                            </p>

                            {reservation.specialRequests && (
                              <p className="mt-2.5 max-w-xl text-[12.5px] font-light italic leading-relaxed text-cream/50">
                                “{reservation.specialRequests}”
                              </p>
                            )}
                          </div>

                          <p className="shrink-0 text-[9px] font-medium uppercase tracking-wider2 text-smoke/60">
                            Requested {formatDateShort(reservation.createdAt.slice(0, 10))}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              <div className="flex flex-col gap-3 border-t border-white/10 px-5 py-5 text-[12px] font-light leading-relaxed text-smoke sm:flex-row sm:items-center sm:justify-between sm:px-7">
                <p>
                  Plans changed? Call us on{' '}
                  <a
                    href={RESTAURANT.phoneHref}
                    className="text-gold underline decoration-gold/40 underline-offset-4 transition-colors hover:text-cream"
                  >
                    {RESTAURANT.phoneDisplay}
                  </a>{' '}
                  and we will help.
                </p>
                <p className="text-[10px] uppercase tracking-wider2 text-smoke/60">
                  Updates appear live
                </p>
              </div>
            </section>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-12 lg:gap-8">
            <ProfilePreferencesCard customer={customer} onUpdated={updateCustomer} />
            <ClaimReservationsCard
              customer={customer}
              onChanged={() => setRefreshKey((value) => value + 1)}
            />
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
