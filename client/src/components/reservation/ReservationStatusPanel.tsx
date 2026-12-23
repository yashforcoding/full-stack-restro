import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Phone,
  RefreshCw,
  RotateCcw,
  WifiOff,
  XCircle,
} from 'lucide-react';
import {
  formatDateLong,
  formatTimeLabel,
  RESTAURANT,
} from '../../data/constants';
import {
  TRACKING_POLL_INTERVAL_MS,
  useReservationTracking,
} from '../../hooks/useReservationTracking';
import type {
  ReservationStatus,
  ReservationStatusSnapshot,
} from '../../lib/api';
import { cn } from '../../lib/utils';

interface ReservationStatusPanelProps {
  reservation: ReservationStatusSnapshot;
  token: string;
  /** First name from the creation response; omitted in lookup results. */
  guestName?: string;
  onReset: () => void;
  resetLabel?: string;
  onVerifyAgain: () => void;
}

const STATUS_META: Record<
  ReservationStatus,
  {
    label: string;
    eyebrow: string;
    headingLead: string;
    headingAccent: string;
    icon: typeof Clock;
    iconBox: string;
    badge: string;
    dot: string;
    detail: string;
    note: string;
  }
> = {
  pending: {
    label: 'Pending',
    eyebrow: 'Request received',
    headingLead: 'Your table is',
    headingAccent: 'pencilled in.',
    icon: Clock,
    iconBox: 'border-gold/45 bg-gold/[0.05] text-gold',
    badge: 'border-gold/35 bg-gold/[0.08] text-gold',
    dot: 'bg-gold',
    detail:
      'Our reservations team is reviewing your request. This page will update as soon as your table is confirmed or if we are unable to host it.',
    note: 'Your request is awaiting confirmation and no payment has been taken. If your plans change, simply call us.',
  },
  confirmed: {
    label: 'Confirmed',
    eyebrow: 'Reservation confirmed',
    headingLead: 'Your table is',
    headingAccent: 'confirmed.',
    icon: CheckCircle2,
    iconBox: 'border-sage/55 bg-sage/[0.10] text-[#B4C29A]',
    badge: 'border-sage/50 bg-sage/[0.14] text-[#B4C29A]',
    dot: 'bg-sage',
    detail:
      'We are delighted to welcome you to the dining room. Your table is reserved, and we look forward to an evening by the fire.',
    note: 'We hold tables for 15 minutes. If your plans change, please let us know so we can offer your table to another guest.',
  },
  rejected: {
    label: 'Unable to confirm',
    eyebrow: 'Reservation update',
    headingLead: 'We could not confirm',
    headingAccent: 'this table.',
    icon: XCircle,
    iconBox: 'border-error/45 bg-error/[0.07] text-error',
    badge: 'border-error/40 bg-error/[0.08] text-error',
    dot: 'bg-error',
    detail:
      'We are sorry that we cannot host this reservation. Our reservations team would be glad to help you find another evening or seating.',
    note: 'This table has been released. Please call us and we will do our best to welcome you on another date.',
  },
};

function formatClock(timestamp: number): string {
  return new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(new Date(timestamp));
}

export function ReservationStatusPanel({
  reservation: initial,
  token,
  guestName,
  onReset,
  resetLabel = 'Make another request',
  onVerifyAgain,
}: ReservationStatusPanelProps) {
  const reduceMotion = useReducedMotion();
  const { reservation, problem, lastCheckedAt, isLive, retryNow } =
    useReservationTracking({ initial, token });
  const meta = STATUS_META[reservation.status];
  const StatusIcon = meta.icon;
  const firstName = guestName?.trim().split(/\s+/)[0];
  const isExpired = problem === 'expired';

  return (
    <div>
      <div role="status" aria-live="polite" aria-atomic="true">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={reservation.status}
            initial={reduceMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div
                className={cn(
                  'flex h-14 w-14 shrink-0 items-center justify-center rounded-full border',
                  meta.iconBox,
                )}
              >
                <StatusIcon className="h-6 w-6" strokeWidth={1.5} aria-hidden="true" />
              </div>
              <span
                className={cn(
                  'inline-flex items-center gap-2 border px-3 py-1.5 text-[9.5px] font-medium uppercase tracking-wider2',
                  meta.badge,
                )}
              >
                <span className={cn('h-1.5 w-1.5 rounded-full', meta.dot)} aria-hidden="true" />
                {meta.label}
              </span>
            </div>

            <p className="eyebrow mt-6">{meta.eyebrow}</p>
            <h3 className="mt-4 max-w-lg text-[clamp(2.1rem,4vw,3.2rem)] font-light leading-[1.02] text-cream">
              {meta.headingLead}{' '}
              <span
                className={cn(
                  'italic',
                  reservation.status === 'confirmed'
                    ? 'text-[#B4C29A]'
                    : reservation.status === 'rejected'
                      ? 'text-error'
                      : 'text-gold',
                )}
              >
                {meta.headingAccent}
              </span>
            </h3>
            <p className="mt-5 max-w-xl text-sm font-light leading-[1.85] text-cream/65">
              {firstName ? `Thank you, ${firstName}. ` : ''}
              {meta.detail}
            </p>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Live connection strip */}
      <div className="mt-6 border-y border-white/10 py-4">
        {problem === 'expired' ? (
          <div className="flex flex-col gap-3 text-[12.5px] font-light leading-relaxed text-cream/70 sm:flex-row sm:items-center sm:justify-between">
            <span className="flex items-start gap-3">
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-gold"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              This tracking session has expired. Verify your reference and phone number again to
              resume live updates.
            </span>
            <button
              type="button"
              onClick={onVerifyAgain}
              className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-2 border border-gold/45 px-3.5 text-[9.5px] font-medium uppercase tracking-wider2 text-gold transition-colors hover:bg-gold/10"
            >
              <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              Verify again
            </button>
          </div>
        ) : problem === 'offline' || problem === 'rate_limited' ? (
          <div className="flex flex-col gap-3 text-[12.5px] font-light leading-relaxed text-cream/70 sm:flex-row sm:items-center sm:justify-between">
            <span className="flex items-start gap-3">
              {problem === 'rate_limited' ? (
                <Clock
                  className="mt-0.5 h-4 w-4 shrink-0 text-gold"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
              ) : (
                <WifiOff
                  className="mt-0.5 h-4 w-4 shrink-0 text-gold"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
              )}
              {problem === 'rate_limited'
                ? 'Live updates are paused briefly. We will check again shortly — the status above is the last confirmed update.'
                : 'Live updates are temporarily unavailable. We will keep trying — the status above is the last confirmed update.'}
            </span>
            {problem === 'offline' && (
              <button
                type="button"
                onClick={retryNow}
                className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-2 border border-white/20 px-3.5 text-[9.5px] font-medium uppercase tracking-wider2 text-cream/75 transition-colors hover:border-gold hover:text-gold"
              >
                <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                Try now
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1.5 text-[11px] font-light tracking-wide text-smoke">
            <span className="inline-flex items-center gap-2.5">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                {isLive && !reduceMotion && (
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sage opacity-50" />
                )}
                <span
                  className={cn(
                    'relative inline-flex h-2 w-2 rounded-full',
                    isLive ? 'bg-sage' : 'bg-smoke',
                  )}
                />
              </span>
              {isLive ? 'Live status' : 'Status updates paused'} · refreshes every{' '}
              {Math.round(TRACKING_POLL_INTERVAL_MS / 1000)} seconds
            </span>
            <span className="tabular-nums text-smoke/70" aria-hidden="true">
              {lastCheckedAt ? `Last checked ${formatClock(lastCheckedAt)}` : 'Connecting…'}
            </span>
          </div>
        )}
      </div>

      <dl className="mt-2 grid grid-cols-2 gap-x-6 gap-y-6 py-6 sm:grid-cols-4">
        <div className="col-span-2 sm:col-span-1">
          <dt className="text-[9px] font-medium uppercase tracking-ultra text-smoke">
            Reference
          </dt>
          <dd className="mt-2 font-serif text-2xl font-light text-gold">
            {reservation.reference}
          </dd>
        </div>
        <div className="col-span-2 sm:col-span-1">
          <dt className="text-[9px] font-medium uppercase tracking-ultra text-smoke">Date</dt>
          <dd className="mt-2 text-sm font-light leading-snug text-cream">
            {formatDateLong(reservation.date)}
          </dd>
        </div>
        <div>
          <dt className="text-[9px] font-medium uppercase tracking-ultra text-smoke">Time</dt>
          <dd className="mt-2 text-sm font-light text-cream">
            {formatTimeLabel(reservation.time)}
          </dd>
        </div>
        <div>
          <dt className="text-[9px] font-medium uppercase tracking-ultra text-smoke">Guests</dt>
          <dd className="mt-2 text-sm font-light text-cream">
            {reservation.guests} {reservation.guests === 1 ? 'guest' : 'guests'}
          </dd>
        </div>
      </dl>

      <div className="flex items-start gap-3 border-t border-white/10 pt-6 text-[13px] font-light leading-relaxed text-cream/60">
        {reservation.status === 'rejected' ? (
          <Phone
            className="mt-0.5 h-4 w-4 shrink-0 text-copper"
            strokeWidth={1.5}
            aria-hidden="true"
          />
        ) : (
          <Clock
            className="mt-0.5 h-4 w-4 shrink-0 text-copper"
            strokeWidth={1.5}
            aria-hidden="true"
          />
        )}
        <p>
          {meta.note}{' '}
          <a
            href={RESTAURANT.phoneHref}
            className="text-gold underline decoration-gold/40 underline-offset-4 transition-colors hover:text-cream"
          >
            {RESTAURANT.phoneDisplay}
          </a>
          .
        </p>
      </div>

      <button
        type="button"
        onClick={onReset}
        className="btn-outline group mt-8 w-full sm:w-auto"
      >
        <RotateCcw
          className="h-4 w-4 transition-transform duration-500 ease-luxe group-hover:-rotate-45"
          strokeWidth={1.5}
          aria-hidden="true"
        />
        {resetLabel}
      </button>
    </div>
  );
}
