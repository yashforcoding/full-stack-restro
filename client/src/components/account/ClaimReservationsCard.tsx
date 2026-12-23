import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Clock,
  Link2,
  Loader2,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { formatDateShort, formatTimeLabel } from '../../data/constants';
import {
  api,
  ApiError,
  type Customer,
  type ReservationClaim,
} from '../../lib/api';
import { cn, isAbortError } from '../../lib/utils';

const CLAIM_STATUS: Record<
  ReservationClaim['status'],
  { label: string; badge: string; icon: typeof Clock }
> = {
  pending: {
    label: 'Awaiting review',
    badge: 'border-gold/35 bg-gold/[0.08] text-gold',
    icon: Clock,
  },
  approved: {
    label: 'Approved',
    badge: 'border-sage/45 bg-sage/[0.12] text-[#B4C29A]',
    icon: CheckCircle2,
  },
  rejected: {
    label: 'Not approved',
    badge: 'border-error/35 bg-error/[0.08] text-error',
    icon: XCircle,
  },
};

export function ClaimReservationsCard({
  customer,
  onChanged,
}: {
  customer: Customer;
  onChanged: () => void;
}) {
  const [claims, setClaims] = useState<ReservationClaim[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [reference, setReference] = useState('');
  const [phone, setPhone] = useState(customer.phone);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    setPhone(customer.phone);
  }, [customer.phone]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    api
      .customerClaims(controller.signal)
      .then((result) => {
        setClaims(result.claims);
        setLoadError(null);
      })
      .catch((reason: unknown) => {
        if (isAbortError(reason)) return;
        if (reason instanceof ApiError && reason.status === 401) return;
        setLoadError(
          reason instanceof Error
            ? reason.message
            : 'We could not load your claim requests.',
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [reloadKey]);

  const refresh = useCallback(() => setReloadKey((value) => value + 1), []);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    setSuccess(null);
    const cleanedReference = reference.trim().toUpperCase();
    if (!/^ES-[A-Z0-9]{6}$/.test(cleanedReference)) {
      setFormError('Enter a valid reservation reference, like ES-A1B2C3.');
      return;
    }
    if (phone.trim().length < 7) {
      setFormError('Enter the phone number used when the table was booked.');
      return;
    }
    setSubmitting(true);
    try {
      const result = await api.customerClaimReservation({
        reference: cleanedReference,
        phone: phone.trim(),
      });
      setClaims((previous) => [result.claim, ...previous]);
      setReference('');
      setSuccess(
        result.message ??
          'Your reservation claim has been sent for review.',
      );
      onChanged();
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) return;
      const firstFieldError =
        reason instanceof ApiError && reason.errors
          ? Object.values(reason.errors)[0]?.[0]
          : undefined;
      setFormError(
        firstFieldError ??
          (reason instanceof Error
            ? reason.message
            : 'We could not submit your claim.'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      aria-labelledby="claims-title"
      className="relative overflow-hidden border border-white/10 bg-[#100D0A]/85 lg:col-span-7"
    >
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold/60 to-transparent"
      />
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 px-5 py-5 sm:px-7">
        <div>
          <p className="eyebrow">Past guest bookings</p>
          <h2
            id="claims-title"
            className="mt-2.5 font-serif text-[1.85rem] font-light leading-none text-cream"
          >
            Link a previous reservation
          </h2>
          <p className="mt-2.5 max-w-lg text-[12px] font-light leading-relaxed text-smoke">
            Booked as a guest before creating an account? Share the reference and the phone
            used for that booking. Our team verifies and approves each request before it is
            linked — old bookings are never attached automatically.
          </p>
        </div>
        <button
          type="button"
          onClick={refresh}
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

      <div className="grid gap-7 px-5 py-6 sm:px-7 xl:grid-cols-12">
        <form onSubmit={handleSubmit} className="xl:col-span-5">
          <p className="text-[9px] font-medium uppercase tracking-ultra text-smoke">
            Request a link
          </p>
          {formError && (
            <div
              role="alert"
              className="mt-3 flex items-start gap-2.5 border border-error/35 bg-error/[0.07] px-3.5 py-2.5 text-[12px] font-light text-error"
            >
              <AlertCircle
                className="mt-0.5 h-3.5 w-3.5 shrink-0"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              {formError}
            </div>
          )}
          {success && (
            <div
              role="status"
              className="mt-3 flex items-start gap-2.5 border border-sage/45 bg-sage/[0.08] px-3.5 py-2.5 text-[12px] font-light text-[#B4C29A]"
            >
              <CheckCircle2
                className="mt-0.5 h-3.5 w-3.5 shrink-0"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              {success}
            </div>
          )}
          <div className="mt-4 space-y-4">
            <div>
              <label htmlFor="claim-reference" className="field-label">
                Reservation reference
              </label>
              <input
                id="claim-reference"
                type="text"
                value={reference}
                onChange={(event) => setReference(event.target.value.toUpperCase())}
                placeholder="ES-A1B2C3"
                maxLength={9}
                autoComplete="off"
                spellCheck={false}
                className="admin-input uppercase tracking-wider"
              />
            </div>
            <div>
              <label htmlFor="claim-phone" className="field-label">
                Registered phone number
              </label>
              <input
                id="claim-phone"
                type="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="+91 98200 00000"
                maxLength={24}
                autoComplete="tel"
                className="admin-input"
              />
              <p className="mt-1.5 text-[10px] font-light text-smoke/65">
                Must match the phone number on the original booking.
              </p>
            </div>
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="mt-5 inline-flex min-h-[44px] w-full items-center justify-center gap-2 border border-copper bg-copper px-5 text-[9.5px] font-medium uppercase tracking-wider2 text-ink transition-colors hover:bg-[#d47a4b] disabled:cursor-wait disabled:opacity-55 sm:w-auto"
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Link2 className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
            )}
            Submit claim
          </button>
          <p className="mt-4 flex items-start gap-2.5 border-t border-white/10 pt-4 text-[11px] font-light leading-relaxed text-smoke">
            <ShieldCheck
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold/75"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            Only unlinked, non-declined reservations can be claimed. Rejected, pending and
            already-linked records are protected.
          </p>
        </form>

        <div className="xl:col-span-7">
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-[9px] font-medium uppercase tracking-ultra text-smoke">
              Your claim requests
            </p>
            <span className="text-[10px] font-light text-smoke/65">
              {claims.length} {claims.length === 1 ? 'request' : 'requests'}
            </span>
          </div>

          {loadError ? (
            <div
              role="alert"
              className="mt-3 flex flex-col gap-3 border border-error/35 bg-error/[0.07] px-4 py-3.5 text-[12.5px] font-light text-error sm:flex-row sm:items-center sm:justify-between"
            >
              <span className="flex items-start gap-2.5">
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                {loadError}
              </span>
              <button
                type="button"
                onClick={refresh}
                className="self-start border border-error/40 px-3 py-1.5 text-[9.5px] font-medium uppercase tracking-wider2 transition-colors hover:bg-error/10 sm:self-auto"
              >
                Try again
              </button>
            </div>
          ) : loading && claims.length === 0 ? (
            <div className="mt-4 space-y-3">
              {[0, 1].map((item) => (
                <div
                  key={item}
                  className="h-24 animate-pulse border border-white/10 bg-white/[0.03]"
                />
              ))}
            </div>
          ) : claims.length === 0 ? (
            <div className="mt-4 border border-dashed border-white/15 bg-ink/30 px-5 py-8 text-center">
              <p className="font-serif text-xl font-light text-cream">
                No claim requests yet.
              </p>
              <p className="mt-1.5 text-[12px] font-light leading-relaxed text-smoke">
                When you submit a booking reference above, its review status will appear
                here.
              </p>
            </div>
          ) : (
            <ul className="mt-4 space-y-3">
              {claims.map((claim) => {
                const meta = CLAIM_STATUS[claim.status];
                const StatusIcon = meta.icon;
                return (
                  <li
                    key={claim.id}
                    className="border border-white/10 bg-ink/35 px-4 py-4 sm:px-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="font-serif text-[1.3rem] font-medium leading-none text-gold">
                            {claim.reference}
                          </span>
                          <span
                            className={cn(
                              'inline-flex items-center gap-1.5 border px-2 py-0.5 text-[8.5px] font-medium uppercase tracking-wider2',
                              meta.badge,
                            )}
                          >
                            <StatusIcon
                              className="h-3 w-3"
                              strokeWidth={1.5}
                              aria-hidden="true"
                            />
                            {meta.label}
                          </span>
                        </div>
                        {claim.reservation ? (
                          <p className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] font-light text-cream/75">
                            <span className="inline-flex items-center gap-1.5">
                              <CalendarDays
                                className="h-3.5 w-3.5 text-copper"
                                strokeWidth={1.5}
                                aria-hidden="true"
                              />
                              {formatDateShort(claim.reservation.date)}
                            </span>
                            <span>{formatTimeLabel(claim.reservation.time)}</span>
                            <span>
                              {claim.reservation.guests}{' '}
                              {claim.reservation.guests === 1 ? 'guest' : 'guests'}
                            </span>
                          </p>
                        ) : (
                          <p className="mt-2.5 text-[12px] font-light text-smoke/70">
                            Reservation details are no longer available.
                          </p>
                        )}
                        <p className="mt-2 text-[10px] font-light tracking-wide text-smoke/60">
                          Submitted {formatDateShort(claim.createdAt.slice(0, 10))}
                          {claim.reviewedAt
                            ? ` · Reviewed ${formatDateShort(claim.reviewedAt.slice(0, 10))}`
                            : ''}
                        </p>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
