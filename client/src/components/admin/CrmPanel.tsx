import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Gift,
  Loader2,
  Mail,
  Phone,
  Repeat,
  RotateCcw,
  Search,
  ShieldCheck,
  Star,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { formatDateShort, formatTimeLabel } from '../../data/constants';
import {
  api,
  ApiError,
  CUSTOMER_TAGS,
  type CustomerListItem,
  type CustomerListParams,
  type CustomerSort,
  type CustomerTag,
  type CustomerTypeFilter,
  type CrmOverview,
  type PaginatedCustomers,
  type ReservationClaim,
} from '../../lib/api';
import {
  SEGMENT_META,
  TAG_META,
  initials,
} from '../../lib/crm';
import { cn, isAbortError } from '../../lib/utils';
import { CustomerProfileDialog } from './CustomerProfileDialog';
import {
  NewVsReturningChart,
  RegistrationTrendChart,
  ReservationTrendChart,
  SegmentationBars,
} from './CrmCharts';

const PAGE_SIZE = 10;

interface CrmPanelProps {
  dataVersion: number;
  refresh: () => void;
  showToast: (tone: 'success' | 'error', message: string) => void;
  openCustomerId: string | null;
  onOpenCustomerHandled: () => void;
}

interface CrmFilters {
  search: string;
  tag: CustomerTag | 'all';
  type: CustomerTypeFilter;
  registeredFrom: string;
  registeredTo: string;
  sort: CustomerSort;
}

const DEFAULT_FILTERS: CrmFilters = {
  search: '',
  tag: 'all',
  type: 'all',
  registeredFrom: '',
  registeredTo: '',
  sort: 'recent',
};

function getPageNumbers(current: number, total: number): Array<number | 'gap'> {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);
  const wanted = new Set<number>([1, total, current, current - 1, current + 1]);
  const sorted = [...wanted]
    .filter((page) => page >= 1 && page <= total)
    .sort((a, b) => a - b);
  const output: Array<number | 'gap'> = [];
  sorted.forEach((page, index) => {
    if (index > 0 && page - sorted[index - 1]! > 1) output.push('gap');
    output.push(page);
  });
  return output;
}

function CardSkeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn('animate-pulse bg-white/[0.06]', className)}
      aria-hidden="true"
    />
  );
}

function CustomerAvatar({
  customer,
  size = 'md',
}: {
  customer: Pick<CustomerListItem, 'name' | 'profilePhoto'>;
  size?: 'sm' | 'md';
}) {
  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-gold/30 bg-espresso font-serif text-gold',
        size === 'sm' ? 'h-9 w-9 text-[12px]' : 'h-11 w-11 text-sm',
      )}
    >
      {customer.profilePhoto ? (
        <img
          src={customer.profilePhoto}
          alt=""
          className="h-full w-full object-cover"
        />
      ) : (
        initials(customer.name)
      )}
    </span>
  );
}

function customerParams(
  filters: CrmFilters,
  debouncedSearch: string,
  page: number,
): CustomerListParams {
  return {
    search: debouncedSearch.trim() || undefined,
    tag: filters.tag,
    type: filters.type,
    registeredFrom: filters.registeredFrom || undefined,
    registeredTo: filters.registeredTo || undefined,
    sort: filters.sort,
    page,
    limit: PAGE_SIZE,
  };
}

export function CrmPanel({
  dataVersion,
  refresh,
  showToast,
  openCustomerId,
  onOpenCustomerHandled,
}: CrmPanelProps) {
  const reduceMotion = useReducedMotion();
  const [overview, setOverview] = useState<CrmOverview | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState<string | null>(null);

  const [filters, setFilters] = useState<CrmFilters>(DEFAULT_FILTERS);
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [customersData, setCustomersData] = useState<PaginatedCustomers | null>(null);
  const [customersLoading, setCustomersLoading] = useState(true);
  const [customersError, setCustomersError] = useState<string | null>(null);

  const [profileId, setProfileId] = useState<string | null>(null);
  const [claimBusyId, setClaimBusyId] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(filters.search), 320);
    return () => window.clearTimeout(timer);
  }, [filters.search]);

  useEffect(() => {
    if (!openCustomerId) return;
    setProfileId(openCustomerId);
    onOpenCustomerHandled();
  }, [openCustomerId, onOpenCustomerHandled]);

  useEffect(() => {
    const controller = new AbortController();
    setOverviewLoading(true);
    api
      .adminCrmOverview(controller.signal)
      .then((result) => {
        setOverview(result.overview);
        setOverviewError(null);
      })
      .catch((error: unknown) => {
        if (isAbortError(error)) return;
        if (error instanceof ApiError && error.status === 401) return;
        setOverviewError(
          error instanceof Error
            ? error.message
            : 'We could not load the CRM overview.',
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setOverviewLoading(false);
      });
    return () => controller.abort();
  }, [dataVersion]);

  useEffect(() => {
    const controller = new AbortController();
    setCustomersLoading(true);
    api
      .adminCrmCustomers(
        customerParams(filters, debouncedSearch, page),
        controller.signal,
      )
      .then((result) => {
        setCustomersData(result);
        setCustomersError(null);
        if (page > result.pages) setPage(result.pages);
      })
      .catch((error: unknown) => {
        if (isAbortError(error)) return;
        if (error instanceof ApiError && error.status === 401) return;
        setCustomersError(
          error instanceof Error
            ? error.message
            : 'We could not load the customer directory.',
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setCustomersLoading(false);
      });
    return () => controller.abort();
  }, [
    filters.tag,
    filters.type,
    filters.registeredFrom,
    filters.registeredTo,
    filters.sort,
    debouncedSearch,
    page,
    dataVersion,
  ]);

  const handleCloseProfile = useCallback(() => setProfileId(null), []);

  const hasActiveFilters =
    Boolean(filters.search) ||
    filters.tag !== 'all' ||
    filters.type !== 'all' ||
    Boolean(filters.registeredFrom) ||
    Boolean(filters.registeredTo) ||
    filters.sort !== 'recent';

  const clearFilters = () => {
    setFilters(DEFAULT_FILTERS);
    setDebouncedSearch('');
    setPage(1);
  };

  const reviewClaim = async (
    claim: ReservationClaim,
    decision: 'approve' | 'reject',
  ) => {
    setClaimBusyId(claim.id);
    try {
      await api.adminReviewClaim(claim.id, decision);
      showToast(
        'success',
        decision === 'approve'
          ? `${claim.customer?.name ?? 'Guest'}'s reservation ${claim.reference} is now linked.`
          : `Claim for ${claim.reference} was rejected.`,
      );
      if (decision === 'approve' && claim.customerId) {
        // Keep the dialog closed; staff can open the linked customer from the directory.
      }
      refresh();
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return;
      showToast(
        'error',
        error instanceof Error
          ? error.message
          : 'That claim could not be reviewed.',
      );
    } finally {
      setClaimBusyId(null);
    }
  };

  const recentCustomers = overview?.recentCustomers ?? [];
  const pendingClaims = overview?.pendingClaims ?? [];
  const celebrations = overview?.upcomingCelebrations ?? [];

  const filterTagOptions = useMemo(
    () => [
      { value: 'all' as const, label: 'All tags' },
      ...CUSTOMER_TAGS.map((tag) => ({ value: tag, label: tag })),
    ],
    [],
  );

  return (
    <section
      id="panel-crm"
      role="tabpanel"
      aria-labelledby="tab-crm"
      className="mt-8 sm:mt-10"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Guest relationship management</p>
          <h2 className="mt-3 font-serif text-[clamp(2rem,4vw,2.8rem)] font-light leading-none text-cream">
            Guest CRM
            <span className="italic normal-case text-gold"> · every relationship.</span>
          </h2>
          <p className="mt-3 max-w-2xl text-[13px] font-light leading-relaxed text-cream/60">
            Registered guests, real reservation history, attendance and preferences — all
            in one private desk. Metrics are derived only from stored accounts and bookings.
          </p>
        </div>
        <p className="flex items-center gap-2 text-[10px] font-light uppercase tracking-wider2 text-smoke">
          <ShieldCheck className="h-3.5 w-3.5 text-gold/80" strokeWidth={1.5} aria-hidden="true" />
          Admin-only data
        </p>
      </div>

      {overviewError && (
        <div
          role="alert"
          className="mt-6 flex flex-col gap-3 border border-error/35 bg-error/[0.07] px-4 py-3.5 text-[13px] font-light text-error sm:flex-row sm:items-center sm:justify-between"
        >
          <span className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            {overviewError}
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

      {/* CRM KPI cards */}
      <div className="mt-7 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        {[
          {
            label: 'Registered guests',
            value: overview?.totals.totalCustomers,
            caption: 'Total customer accounts',
            icon: Users,
            accent: 'text-gold',
          },
          {
            label: 'New this month',
            value: overview?.totals.newCustomersThisMonth,
            caption: 'Registered in the current month',
            icon: UserPlus,
            accent: 'text-gold',
          },
          {
            label: 'Repeat guests',
            value: overview?.totals.repeatCustomers,
            caption: 'Two or more non-declined bookings',
            icon: Repeat,
            accent: 'text-copper',
          },
          {
            label: 'VIP guests',
            value: overview?.totals.vipCustomers,
            caption: 'Manually tagged VIP',
            icon: Star,
            accent: 'text-copper',
          },
          {
            label: 'Upcoming bookings',
            value: overview?.totals.upcomingReservationCustomers,
            caption: 'Guests with a reservation ahead',
            icon: CalendarDays,
            accent: 'text-copper',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="relative overflow-hidden border border-white/10 bg-[#100D0A]/80 p-4 sm:p-5"
            >
              <div className="flex items-center justify-between gap-3">
                <p className="text-[8.5px] font-medium uppercase tracking-ultra text-smoke">
                  {card.label}
                </p>
                <Icon
                  className={cn('h-4 w-4 shrink-0', card.accent)}
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
              </div>
              {overviewLoading && !overview ? (
                <>
                  <CardSkeleton className="mt-4 h-10 w-16" />
                  <CardSkeleton className="mt-3 h-2.5 w-28" />
                </>
              ) : (
                <>
                  <p className="mt-3.5 font-serif text-[2.4rem] font-light leading-none tabular-nums text-cream sm:text-[2.8rem]">
                    {card.value ?? '—'}
                  </p>
                  <p className="mt-2.5 text-[10.5px] font-light leading-snug tracking-wide text-smoke/75">
                    {card.caption}
                  </p>
                </>
              )}
            </div>
          );
        })}
      </div>

      {/* Charts */}
      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <div className="border border-white/10 bg-[#100D0A]/80 p-5 sm:p-6">
          <div className="flex items-baseline justify-between gap-3">
            <div>
              <p className="eyebrow">Growth</p>
              <h3 className="mt-2 font-serif text-2xl font-light text-cream">
                Registration trend
              </h3>
            </div>
            <span className="text-[9px] font-light uppercase tracking-wider2 text-smoke/60">
              Last 6 months
            </span>
          </div>
          <div className="mt-5">
            {overviewLoading && !overview ? (
              <CardSkeleton className="h-44 w-full" />
            ) : overview ? (
              <RegistrationTrendChart data={overview.registrationTrend} />
            ) : null}
          </div>
        </div>

        <div className="border border-white/10 bg-[#100D0A]/80 p-5 sm:p-6">
          <div className="flex items-baseline justify-between gap-3">
            <div>
              <p className="eyebrow">Retention</p>
              <h3 className="mt-2 font-serif text-2xl font-light text-cream">
                New vs returning
              </h3>
            </div>
            <span className="text-[9px] font-light uppercase tracking-wider2 text-smoke/60">
              By booking history
            </span>
          </div>
          <div className="mt-6">
            {overviewLoading && !overview ? (
              <CardSkeleton className="h-40 w-full" />
            ) : overview ? (
              <NewVsReturningChart
                newCustomers={overview.newVsReturning.newCustomers}
                returningCustomers={overview.newVsReturning.returningCustomers}
              />
            ) : null}
          </div>
        </div>

        <div className="border border-white/10 bg-[#100D0A]/80 p-5 sm:p-6">
          <div className="flex items-baseline justify-between gap-3">
            <div>
              <p className="eyebrow">Demand</p>
              <h3 className="mt-2 font-serif text-2xl font-light text-cream">
                Reservation trends
              </h3>
            </div>
            <span className="text-[9px] font-light uppercase tracking-wider2 text-smoke/60">
              By service date
            </span>
          </div>
          <div className="mt-5">
            {overviewLoading && !overview ? (
              <CardSkeleton className="h-44 w-full" />
            ) : overview ? (
              <ReservationTrendChart data={overview.reservationTrend} />
            ) : null}
          </div>
        </div>

        <div className="border border-white/10 bg-[#100D0A]/80 p-5 sm:p-6">
          <div className="flex items-baseline justify-between gap-3">
            <div>
              <p className="eyebrow">Guests</p>
              <h3 className="mt-2 font-serif text-2xl font-light text-cream">
                Segmentation
              </h3>
            </div>
            <span className="text-[9px] font-light uppercase tracking-wider2 text-smoke/60">
              Data-derived + manual
            </span>
          </div>
          <div className="mt-6">
            {overviewLoading && !overview ? (
              <div className="space-y-4">
                {[0, 1, 2, 3, 4].map((item) => (
                  <CardSkeleton key={item} className="h-8 w-full" />
                ))}
              </div>
            ) : overview ? (
              <SegmentationBars
                segments={overview.segments}
                totalCustomers={overview.totals.totalCustomers}
              />
            ) : null}
          </div>
          <p className="mt-5 flex items-start gap-2.5 border-t border-white/[0.08] pt-4 text-[10.5px] font-light leading-relaxed text-smoke/70">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold/70" strokeWidth={1.5} aria-hidden="true" />
            New = joined in last 30 days. Regular = 3+ non-declined bookings or 2+ marked
            visits. VIP = manual tag. Inactive = account older than 90 days with no booking in
            180 days. Celebration = birthday or anniversary in the next 30 days.
          </p>
        </div>
      </div>

      {/* Recent + celebrations + claims */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <div className="border border-white/10 bg-[#100D0A]/80">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 px-5 py-5 sm:px-7">
              <div>
                <p className="eyebrow">Just joined</p>
                <h3 className="mt-2.5 text-[1.7rem] font-light leading-none text-cream">
                  Recent registrations
                </h3>
              </div>
              <span className="text-[10px] font-light uppercase tracking-wider2 text-smoke/65">
                Latest 5 accounts
              </span>
            </div>

            {overviewLoading && !overview ? (
              <div className="space-y-4 px-5 py-6 sm:px-7">
                {[0, 1, 2].map((item) => (
                  <div key={item} className="flex items-center gap-4">
                    <CardSkeleton className="h-10 w-10 rounded-full" />
                    <div className="flex-1 space-y-2">
                      <CardSkeleton className="h-3.5 w-40" />
                      <CardSkeleton className="h-3 w-56" />
                    </div>
                  </div>
                ))}
              </div>
            ) : recentCustomers.length === 0 ? (
              <div className="px-5 py-10 sm:px-7">
                <p className="font-serif text-2xl font-light text-cream">
                  No registered guests yet.
                </p>
                <p className="mt-1.5 text-[12.5px] font-light leading-relaxed text-smoke">
                  When guests create an account on the website, their CRM profile appears
                  here automatically.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-white/[0.07]">
                {recentCustomers.map((customer) => (
                  <li key={customer.id}>
                    <button
                      type="button"
                      onClick={() => setProfileId(customer.id)}
                      className="group flex w-full items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-white/[0.025] sm:px-7"
                    >
                      <CustomerAvatar customer={customer} />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="font-serif text-[1.25rem] font-medium leading-tight text-cream transition-colors group-hover:text-gold">
                            {customer.name}
                          </span>
                          {customer.tags.slice(0, 2).map((tag) => (
                            <span
                              key={tag}
                              className={cn(
                                'inline-flex border px-1.5 py-0.5 text-[8px] font-medium uppercase tracking-wider2',
                                TAG_META[tag].badge,
                              )}
                            >
                              {tag}
                            </span>
                          ))}
                        </span>
                        <span className="mt-1 block truncate text-[11.5px] font-light text-smoke">
                          {customer.email} · joined{' '}
                          {formatDateShort(customer.createdAt.slice(0, 10))}
                        </span>
                      </span>
                      <ArrowRight
                        className="h-4 w-4 shrink-0 text-smoke/50 transition-transform duration-500 ease-luxe group-hover:translate-x-1 group-hover:text-gold"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Claim requests */}
          <div className="border border-white/10 bg-[#100D0A]/80">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 px-5 py-5 sm:px-7">
              <div>
                <p className="eyebrow">Secure linking</p>
                <h3 className="mt-2.5 text-[1.7rem] font-light leading-none text-cream">
                  Reservation claim requests
                </h3>
              </div>
              <span
                className={cn(
                  'inline-flex min-w-[26px] items-center justify-center px-2 py-1 text-[10px] font-medium tabular-nums',
                  pendingClaims.length > 0
                    ? 'bg-copper text-ink'
                    : 'bg-white/[0.06] text-smoke',
                )}
              >
                {pendingClaims.length} pending
              </span>
            </div>

            {overviewLoading && !overview ? (
              <div className="space-y-4 px-5 py-6 sm:px-7">
                {[0, 1].map((item) => (
                  <CardSkeleton key={item} className="h-16 w-full" />
                ))}
              </div>
            ) : pendingClaims.length === 0 ? (
              <div className="px-5 py-8 sm:px-7">
                <p className="font-serif text-xl font-light text-cream">
                  No pending claims.
                </p>
                <p className="mt-1.5 text-[12px] font-light leading-relaxed text-smoke">
                  Signed-in guests can request a past guest booking from their account by
                  verifying the reference and registered phone. Existing guest bookings are
                  never linked automatically.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-white/[0.07]">
                {pendingClaims.map((claim) => {
                  const busy = claimBusyId === claim.id;
                  return (
                    <li
                      key={claim.id}
                      className="flex flex-col gap-4 px-5 py-5 sm:px-7"
                    >
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                          <span className="font-serif text-[1.3rem] font-medium leading-tight text-cream">
                            {claim.customer?.name ?? 'Guest'}
                          </span>
                          <span className="text-[9.5px] font-medium uppercase tracking-wider2 text-gold/70">
                            {claim.reference}
                          </span>
                        </p>
                        <p className="mt-1 text-[11.5px] font-light text-smoke">
                          {claim.customer?.email}
                          {claim.customer?.phone ? ` · ${claim.customer.phone}` : ''}
                        </p>
                        {claim.reservation ? (
                          <p className="mt-2 text-[11.5px] font-light text-cream/70">
                            {formatDateShort(claim.reservation.date)} ·{' '}
                            {formatTimeLabel(claim.reservation.time)} ·{' '}
                            {claim.reservation.guests}{' '}
                            {claim.reservation.guests === 1 ? 'guest' : 'guests'} ·{' '}
                            {claim.reservation.status}
                          </p>
                        ) : (
                          <p className="mt-2 text-[11.5px] font-light text-error/85">
                            The original reservation record is no longer available.
                          </p>
                        )}
                        <p className="mt-1 text-[10px] font-light text-smoke/60">
                          Requested {formatDateShort(claim.createdAt.slice(0, 10))}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={busy || !claim.reservation}
                          onClick={() => void reviewClaim(claim, 'approve')}
                          className="inline-flex min-h-[38px] items-center gap-2 border border-copper bg-copper px-3.5 text-[9px] font-medium uppercase tracking-wider2 text-ink transition-colors hover:bg-[#d47a4b] disabled:cursor-wait disabled:opacity-50"
                        >
                          {busy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Check className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
                          )}
                          Approve &amp; link
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void reviewClaim(claim, 'reject')}
                          className="inline-flex min-h-[38px] items-center gap-2 border border-error/35 px-3.5 text-[9px] font-medium uppercase tracking-wider2 text-error transition-colors hover:bg-error/10 disabled:cursor-wait disabled:opacity-50"
                        >
                          {busy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <X className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
                          )}
                          Reject
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        <div className="space-y-6 lg:col-span-5">
          <div className="border border-white/10 bg-[#100D0A]/80">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 px-5 py-5 sm:px-7">
              <div>
                <p className="eyebrow">Next 30 days</p>
                <h3 className="mt-2.5 text-[1.7rem] font-light leading-none text-cream">
                  Upcoming celebrations
                </h3>
              </div>
              <Gift className="h-4 w-4 text-copper" strokeWidth={1.5} aria-hidden="true" />
            </div>

            {overviewLoading && !overview ? (
              <div className="space-y-4 px-5 py-6 sm:px-7">
                {[0, 1, 2].map((item) => (
                  <CardSkeleton key={item} className="h-12 w-full" />
                ))}
              </div>
            ) : celebrations.length === 0 ? (
              <div className="px-5 py-9 sm:px-7">
                <p className="font-serif text-xl font-light text-cream">
                  No birthdays or anniversaries ahead.
                </p>
                <p className="mt-1.5 text-[12px] font-light leading-relaxed text-smoke">
                  Only guests who voluntarily shared a date appear here.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-white/[0.07]">
                {celebrations.slice(0, 8).map((event) => (
                  <li key={`${event.customerId}-${event.type}`}>
                    <button
                      type="button"
                      onClick={() => setProfileId(event.customerId)}
                      className="group flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors hover:bg-white/[0.025] sm:px-7"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-serif text-[1.15rem] font-medium leading-tight text-cream transition-colors group-hover:text-gold">
                          {event.name}
                        </span>
                        <span className="mt-0.5 block text-[10.5px] font-light text-smoke">
                          {event.type === 'birthday' ? 'Birthday' : 'Anniversary'} ·{' '}
                          {formatDateShort(event.date)}
                        </span>
                      </span>
                      <span className="shrink-0 border border-gold/30 bg-gold/[0.06] px-2 py-1 text-[8.5px] font-medium uppercase tracking-wider2 text-gold">
                        {event.inDays === 0
                          ? 'Today'
                          : event.inDays === 1
                            ? 'Tomorrow'
                            : `in ${event.inDays} days`}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="border border-gold/20 bg-[linear-gradient(140deg,rgba(197,107,61,0.12)_0%,rgba(16,13,10,0.9)_50%,rgba(8,7,6,0.92)_100%)] px-5 py-6 sm:px-7">
            <p className="eyebrow">Good to know</p>
            <ul className="mt-4 space-y-3 text-[12px] font-light leading-relaxed text-cream/65">
              <li className="flex gap-3">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold/75" strokeWidth={1.5} aria-hidden="true" />
                Internal notes, tags and attendance are visible only in this admin portal.
              </li>
              <li className="flex gap-3">
                <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold/75" strokeWidth={1.5} aria-hidden="true" />
                A confirmed booking stays separate from a completed visit until staff marks
                attendance in the profile.
              </li>
              <li className="flex gap-3">
                <Users className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold/75" strokeWidth={1.5} aria-hidden="true" />
                Guest reservations remain untouched — staff link them only through verified
                claim approval.
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Customer directory */}
      <div className="mt-10 border-t border-white/10 pt-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow">Directory</p>
            <h3 className="mt-2.5 font-serif text-[2rem] font-light leading-none text-cream">
              Customer directory
            </h3>
            <p className="mt-2 text-[12.5px] font-light text-smoke">
              Search by name, email or phone; filter by tags, new/returning and registration
              date; sort by latest reservation.
            </p>
          </div>
          {customersData && (
            <p className="text-[11px] font-light tracking-wide text-smoke" aria-live="polite">
              <span className="text-cream/85">{customersData.total}</span>{' '}
              {customersData.total === 1 ? 'guest' : 'guests'}
            </p>
          )}
        </div>

        <form
          onSubmit={(event: FormEvent) => event.preventDefault()}
          className="mt-5 border border-white/10 bg-[#100D0A]/80 p-4 sm:p-5"
          aria-label="Filter customers"
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <label htmlFor="crm-search" className="field-label">
                Search name, email or phone
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-smoke"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <input
                  id="crm-search"
                  type="search"
                  value={filters.search}
                  onChange={(event) => {
                    setFilters((previous) => ({
                      ...previous,
                      search: event.target.value,
                    }));
                    setPage(1);
                  }}
                  placeholder="e.g. Aarav, aarav@… or 98200…"
                  className="admin-input pl-10"
                />
              </div>
            </div>

            <div className="lg:col-span-2">
              <label htmlFor="crm-tag" className="field-label">
                Tag
              </label>
              <select
                id="crm-tag"
                value={filters.tag}
                onChange={(event) => {
                  setFilters((previous) => ({
                    ...previous,
                    tag: event.target.value as CustomerTag | 'all',
                  }));
                  setPage(1);
                }}
                className="admin-input select-arrow"
              >
                {filterTagOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <label htmlFor="crm-type" className="field-label">
                Booking history
              </label>
              <select
                id="crm-type"
                value={filters.type}
                onChange={(event) => {
                  setFilters((previous) => ({
                    ...previous,
                    type: event.target.value as CustomerTypeFilter,
                  }));
                  setPage(1);
                }}
                className="admin-input select-arrow"
              >
                <option value="all">All guests</option>
                <option value="new">No bookings yet</option>
                <option value="returning">Has booked before</option>
              </select>
            </div>

            <div className="lg:col-span-2">
              <label htmlFor="crm-sort" className="field-label">
                Sort
              </label>
              <select
                id="crm-sort"
                value={filters.sort}
                onChange={(event) => {
                  setFilters((previous) => ({
                    ...previous,
                    sort: event.target.value as CustomerSort,
                  }));
                  setPage(1);
                }}
                className="admin-input select-arrow"
              >
                <option value="recent">Latest registered</option>
                <option value="latest_reservation">Latest reservation</option>
                <option value="name">Name A–Z</option>
              </select>
            </div>

            <div className="lg:col-span-2">
              <span className="field-label" aria-hidden="true">
                &nbsp;
              </span>
              <button
                type="button"
                onClick={clearFilters}
                disabled={!hasActiveFilters}
                className="inline-flex h-11 w-full items-center justify-center gap-2 border border-white/15 px-3 text-[9.5px] font-medium uppercase tracking-wider2 text-cream/70 transition-colors duration-300 hover:border-gold hover:text-gold disabled:cursor-not-allowed disabled:opacity-35"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                Reset filters
              </button>
            </div>

            <div className="lg:col-span-3">
              <label htmlFor="crm-registered-from" className="field-label">
                Registered from
              </label>
              <input
                id="crm-registered-from"
                type="date"
                value={filters.registeredFrom}
                max={filters.registeredTo || undefined}
                onChange={(event) => {
                  setFilters((previous) => ({
                    ...previous,
                    registeredFrom: event.target.value,
                  }));
                  setPage(1);
                }}
                className="admin-input"
              />
            </div>

            <div className="lg:col-span-3">
              <label htmlFor="crm-registered-to" className="field-label">
                Registered to
              </label>
              <input
                id="crm-registered-to"
                type="date"
                value={filters.registeredTo}
                min={filters.registeredFrom || undefined}
                onChange={(event) => {
                  setFilters((previous) => ({
                    ...previous,
                    registeredTo: event.target.value,
                  }));
                  setPage(1);
                }}
                className="admin-input"
              />
            </div>

            {hasActiveFilters && (
              <div className="flex flex-wrap items-end gap-2 lg:col-span-6">
                <span className="pb-3 text-[9px] font-medium uppercase tracking-ultra text-smoke/70">
                  Active filters
                </span>
                {filters.tag !== 'all' && (
                  <button
                    type="button"
                    onClick={() => {
                      setFilters((previous) => ({ ...previous, tag: 'all' }));
                      setPage(1);
                    }}
                    className="inline-flex items-center gap-2 border border-gold/35 bg-gold/[0.07] px-2.5 py-1 text-[10px] font-light tracking-wide text-gold transition-colors hover:bg-gold/15"
                  >
                    Tag · {filters.tag}
                    <X className="h-3 w-3" strokeWidth={1.6} aria-hidden="true" />
                  </button>
                )}
                {filters.type !== 'all' && (
                  <button
                    type="button"
                    onClick={() => {
                      setFilters((previous) => ({ ...previous, type: 'all' }));
                      setPage(1);
                    }}
                    className="inline-flex items-center gap-2 border border-gold/35 bg-gold/[0.07] px-2.5 py-1 text-[10px] font-light tracking-wide text-gold transition-colors hover:bg-gold/15"
                  >
                    {filters.type === 'new' ? 'No bookings yet' : 'Has booked before'}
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
                {(filters.registeredFrom || filters.registeredTo) && (
                  <button
                    type="button"
                    onClick={() => {
                      setFilters((previous) => ({
                        ...previous,
                        registeredFrom: '',
                        registeredTo: '',
                      }));
                      setPage(1);
                    }}
                    className="inline-flex items-center gap-2 border border-gold/35 bg-gold/[0.07] px-2.5 py-1 text-[10px] font-light tracking-wide text-gold transition-colors hover:bg-gold/15"
                  >
                    {filters.registeredFrom
                      ? formatDateShort(filters.registeredFrom)
                      : 'Any start'}{' '}
                    →{' '}
                    {filters.registeredTo
                      ? formatDateShort(filters.registeredTo)
                      : 'Any end'}
                    <X className="h-3 w-3" strokeWidth={1.6} aria-hidden="true" />
                  </button>
                )}
              </div>
            )}
          </div>
        </form>

        {customersError && (
          <div
            role="alert"
            className="mt-5 flex flex-col gap-3 border border-error/35 bg-error/[0.07] px-4 py-3.5 text-[13px] font-light text-error sm:flex-row sm:items-center sm:justify-between"
          >
            <span className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
              {customersError}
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

        <div className="mt-4">
          {customersLoading && !customersData ? (
            <div className="border border-white/10 bg-[#100D0A]/70">
              {[0, 1, 2, 3, 4].map((row) => (
                <div
                  key={row}
                  className="flex items-center justify-between gap-6 border-b border-white/[0.06] px-6 py-5 last:border-b-0"
                >
                  <div className="flex items-center gap-4">
                    <CardSkeleton className="h-10 w-10 rounded-full" />
                    <div className="space-y-2">
                      <CardSkeleton className="h-4 w-40" />
                      <CardSkeleton className="h-3 w-52" />
                    </div>
                  </div>
                  <CardSkeleton className="h-7 w-24" />
                </div>
              ))}
            </div>
          ) : !customersData || customersData.total === 0 ? (
            <div className="flex flex-col items-center justify-center border border-dashed border-white/15 bg-[#100D0A]/50 px-6 py-16 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full border border-gold/30 text-gold">
                {hasActiveFilters ? (
                  <Search className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
                ) : (
                  <Users className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
                )}
              </span>
              <h4 className="mt-5 font-serif text-3xl font-light text-cream">
                {hasActiveFilters ? 'No guests match.' : 'No registered guests yet.'}
              </h4>
              <p className="mt-2 max-w-sm text-sm font-light leading-relaxed text-smoke">
                {hasActiveFilters
                  ? 'Try a different spelling, tag or date range — or clear the filters to see every customer account.'
                  : 'Guest accounts created on the website will appear in this directory automatically.'}
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="btn-outline group mt-6 min-h-[44px] px-5 py-2.5 text-[10px]"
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
                  customersLoading && 'opacity-60',
                )}
              >
                <table className="w-full min-w-[980px] border-collapse text-left">
                  <caption className="sr-only">
                    Registered customers with tags, derived segments and reservation metrics
                  </caption>
                  <thead>
                    <tr className="border-b border-white/10">
                      {['Guest', 'Tags', 'Segments', 'Reservations', 'Registered', 'Action'].map(
                        (heading) => (
                          <th
                            key={heading}
                            scope="col"
                            className={cn(
                              'px-5 py-4 text-[9px] font-medium uppercase tracking-ultra text-smoke first:pl-6 last:pr-6',
                              heading === 'Action' && 'text-right',
                            )}
                          >
                            {heading}
                          </th>
                        ),
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {customersData.items.map((customer) => (
                      <tr
                        key={customer.id}
                        className="border-b border-white/[0.06] transition-colors last:border-b-0 hover:bg-white/[0.025]"
                      >
                        <td className="px-5 py-4 pl-6 align-middle">
                          <button
                            type="button"
                            onClick={() => setProfileId(customer.id)}
                            className="group flex max-w-[280px] items-center gap-3.5 text-left"
                          >
                            <CustomerAvatar customer={customer} size="sm" />
                            <span className="min-w-0">
                              <span className="block truncate font-serif text-[1.2rem] font-medium leading-tight text-cream transition-colors group-hover:text-gold">
                                {customer.name}
                              </span>
                              <span className="mt-0.5 block truncate text-[11px] font-light text-smoke">
                                {customer.email}
                              </span>
                              <span className="mt-0.5 block text-[10.5px] font-light text-smoke/65">
                                {customer.phone}
                              </span>
                            </span>
                          </button>
                        </td>
                        <td className="px-5 py-4 align-middle">
                          <div className="flex max-w-[170px] flex-wrap gap-1.5">
                            {customer.tags.length === 0 ? (
                              <span className="text-[11px] font-light text-smoke/40">—</span>
                            ) : (
                              customer.tags.map((tag) => (
                                <span
                                  key={tag}
                                  className={cn(
                                    'inline-flex border px-1.5 py-0.5 text-[8px] font-medium uppercase tracking-wider2',
                                    TAG_META[tag].badge,
                                  )}
                                >
                                  {tag}
                                </span>
                              ))
                            )}
                          </div>
                        </td>
                        <td className="px-5 py-4 align-middle">
                          <div className="flex max-w-[190px] flex-wrap gap-1.5">
                            {customer.segments.length === 0 ? (
                              <span className="text-[11px] font-light text-smoke/40">—</span>
                            ) : (
                              customer.segments.map((segment) => (
                                <span
                                  key={segment}
                                  className={cn(
                                    'inline-flex border px-1.5 py-0.5 text-[8px] font-medium uppercase tracking-wider2',
                                    SEGMENT_META[segment].badge,
                                  )}
                                >
                                  {SEGMENT_META[segment].label}
                                </span>
                              ))
                            )}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 align-middle">
                          <span className="block text-[12.5px] font-light text-cream/85">
                            {customer.metrics.totalReservations}{' '}
                            {customer.metrics.totalReservations === 1 ? 'booking' : 'bookings'}
                          </span>
                          <span className="mt-0.5 block text-[10.5px] font-light text-smoke/70">
                            {customer.metrics.latestReservationDate
                              ? `Latest ${formatDateShort(customer.metrics.latestReservationDate)}`
                              : 'No bookings yet'}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 align-middle">
                          <span className="block text-[12px] font-light text-cream/80">
                            {formatDateShort(customer.createdAt.slice(0, 10))}
                          </span>
                        </td>
                        <td className="px-5 py-4 pr-6 align-middle text-right">
                          <button
                            type="button"
                            onClick={() => setProfileId(customer.id)}
                            className="inline-flex min-h-[34px] items-center gap-2 whitespace-nowrap border border-gold/35 px-3 text-[9px] font-medium uppercase tracking-wider2 text-gold transition-colors hover:bg-gold/10"
                          >
                            View profile
                            <ArrowRight className="h-3 w-3" strokeWidth={1.6} aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile / tablet cards */}
              <ul
                className={cn(
                  'space-y-3 transition-opacity lg:hidden',
                  customersLoading && 'opacity-60',
                )}
              >
                {customersData.items.map((customer) => (
                  <li
                    key={customer.id}
                    className="border border-white/10 bg-[#100D0A]/80 p-4 sm:p-5"
                  >
                    <div className="flex items-start gap-3.5">
                      <CustomerAvatar customer={customer} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-serif text-[1.35rem] font-medium leading-tight text-cream">
                          {customer.name}
                        </p>
                        <div className="mt-1.5 space-y-1 text-[11.5px] font-light text-smoke">
                          <a
                            href={`mailto:${customer.email}`}
                            className="flex items-center gap-2 break-all transition-colors hover:text-gold"
                          >
                            <Mail className="h-3 w-3 shrink-0 text-copper" strokeWidth={1.5} aria-hidden="true" />
                            {customer.email}
                          </a>
                          <a
                            href={`tel:${customer.phone}`}
                            className="flex items-center gap-2 transition-colors hover:text-gold"
                          >
                            <Phone className="h-3 w-3 shrink-0 text-copper" strokeWidth={1.5} aria-hidden="true" />
                            {customer.phone}
                          </a>
                        </div>
                      </div>
                    </div>

                    {(customer.tags.length > 0 || customer.segments.length > 0) && (
                      <div className="mt-3.5 flex flex-wrap gap-1.5">
                        {customer.tags.map((tag) => (
                          <span
                            key={tag}
                            className={cn(
                              'inline-flex border px-1.5 py-0.5 text-[8px] font-medium uppercase tracking-wider2',
                              TAG_META[tag].badge,
                            )}
                          >
                            {tag}
                          </span>
                        ))}
                        {customer.segments.map((segment) => (
                          <span
                            key={segment}
                            className={cn(
                              'inline-flex border px-1.5 py-0.5 text-[8px] font-medium uppercase tracking-wider2',
                              SEGMENT_META[segment].badge,
                            )}
                          >
                            {SEGMENT_META[segment].label}
                          </span>
                        ))}
                      </div>
                    )}

                    <dl className="mt-4 grid grid-cols-3 gap-3 border-y border-white/[0.07] py-3.5">
                      <div>
                        <dt className="text-[8.5px] font-medium uppercase tracking-ultra text-smoke/70">
                          Bookings
                        </dt>
                        <dd className="mt-1 font-serif text-xl font-light tabular-nums text-cream">
                          {customer.metrics.totalReservations}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[8.5px] font-medium uppercase tracking-ultra text-smoke/70">
                          Latest
                        </dt>
                        <dd className="mt-1 text-[11.5px] font-light text-cream/80">
                          {customer.metrics.latestReservationDate
                            ? formatDateShort(customer.metrics.latestReservationDate)
                            : '—'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[8.5px] font-medium uppercase tracking-ultra text-smoke/70">
                          Registered
                        </dt>
                        <dd className="mt-1 text-[11.5px] font-light text-cream/80">
                          {formatDateShort(customer.createdAt.slice(0, 10))}
                        </dd>
                      </div>
                    </dl>

                    <button
                      type="button"
                      onClick={() => setProfileId(customer.id)}
                      className="mt-4 inline-flex min-h-[42px] w-full items-center justify-center gap-2 border border-gold/35 px-4 text-[9.5px] font-medium uppercase tracking-wider2 text-gold transition-colors hover:bg-gold/10"
                    >
                      View CRM profile
                      <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>

              {customersData.pages > 1 && (
                <nav
                  aria-label="Customer pages"
                  className="mt-7 flex flex-col items-center justify-between gap-4 sm:flex-row"
                >
                  <p className="text-[11px] font-light tracking-wide text-smoke">
                    Page <span className="text-cream/85">{customersData.page}</span> of{' '}
                    <span className="text-cream/85">{customersData.pages}</span>
                  </p>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPage((value) => Math.max(1, value - 1))}
                      disabled={customersData.page <= 1 || customersLoading}
                      aria-label="Previous page"
                      className="inline-flex h-10 w-10 items-center justify-center border border-white/15 text-cream/70 transition-colors hover:border-gold hover:text-gold disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      <ChevronLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                    </button>
                    {getPageNumbers(customersData.page, customersData.pages).map(
                      (item, index) =>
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
                            disabled={customersLoading}
                            aria-label={`Page ${item}`}
                            aria-current={item === customersData.page ? 'page' : undefined}
                            className={cn(
                              'h-10 min-w-[40px] border px-2 text-[11px] font-medium tabular-nums tracking-wide transition-colors duration-300',
                              item === customersData.page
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
                        setPage((value) => Math.min(customersData.pages, value + 1))
                      }
                      disabled={
                        customersData.page >= customersData.pages || customersLoading
                      }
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
      </div>

      <AnimatePresence>
        {profileId && (
          <CustomerProfileDialog
            key={profileId}
            customerId={profileId}
            reduceMotion={Boolean(reduceMotion)}
            onClose={handleCloseProfile}
            onChanged={refresh}
            showToast={showToast}
          />
        )}
      </AnimatePresence>
    </section>
  );
}
