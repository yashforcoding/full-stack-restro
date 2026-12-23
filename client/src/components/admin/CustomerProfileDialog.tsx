import { motion } from 'framer-motion';
import {
  AlertCircle,
  CalendarDays,
  Check,
  Clock,
  Loader2,
  Mail,
  Phone,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
  UserRound,
  X,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  formatDateShort,
  formatTimeLabel,
} from '../../data/constants';
import {
  api,
  ApiError,
  CUSTOMER_TAGS,
  type AdminCustomerUpdatePayload,
  type CustomerProfile,
  type CustomerTag,
  type Reservation,
  type ReservationAttendance,
  type ReservationStatus,
} from '../../lib/api';
import {
  ATTENDANCE_LABELS,
  SEGMENT_META,
  TAG_META,
  birthdayOrdinal,
  initials,
} from '../../lib/crm';
import { fileToProfilePhoto } from '../../lib/image';
import { cn, isAbortError } from '../../lib/utils';

const STATUS_BADGE: Record<ReservationStatus, string> = {
  pending: 'border-gold/35 bg-gold/[0.08] text-gold',
  confirmed: 'border-sage/45 bg-sage/[0.12] text-[#B4C29A]',
  rejected: 'border-error/35 bg-error/[0.09] text-error',
};

const STATUS_LABEL: Record<ReservationStatus, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  rejected: 'Declined',
};

interface ProfileFormState {
  profilePhoto: string | null;
  dateOfBirth: string;
  anniversary: string;
  dietaryPreferences: string;
  foodAllergies: string;
  favouriteCuisine: string;
  preferredSeating: string;
  adminNotes: string;
  personalizationConsent: boolean;
}

function formFromProfile(profile: CustomerProfile): ProfileFormState {
  return {
    profilePhoto: profile.profilePhoto,
    dateOfBirth: profile.dateOfBirth ?? '',
    anniversary: profile.anniversary ?? '',
    dietaryPreferences: profile.dietaryPreferences,
    foodAllergies: profile.foodAllergies,
    favouriteCuisine: profile.favouriteCuisine,
    preferredSeating: profile.preferredSeating,
    adminNotes: profile.adminNotes,
    personalizationConsent: profile.personalizationConsent,
  };
}

interface CustomerProfileDialogProps {
  customerId: string;
  reduceMotion: boolean;
  onClose: () => void;
  onChanged: () => void;
  showToast: (tone: 'success' | 'error', message: string) => void;
}

export function CustomerProfileDialog({
  customerId,
  reduceMotion,
  onClose,
  onChanged,
  showToast,
}: CustomerProfileDialogProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<ProfileFormState | null>(null);
  const [saving, setSaving] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [tagsBusy, setTagsBusy] = useState<CustomerTag | null>(null);
  const [attendanceBusyId, setAttendanceBusyId] = useState<string | null>(null);
  const [eraseChoice, setEraseChoice] = useState<'anonymize' | 'delete' | null>(null);
  const [eraseBusy, setEraseBusy] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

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

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    api
      .adminCrmCustomer(customerId, controller.signal)
      .then((result) => {
        setProfile(result.profile);
        setForm(formFromProfile(result.profile));
      })
      .catch((err: unknown) => {
        if (isAbortError(err)) return;
        if (err instanceof ApiError && err.status === 401) return;
        setError(
          err instanceof Error ? err.message : 'We could not load this customer.',
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [customerId, reloadKey]);

  const refreshProfileSilent = useCallback(async () => {
    try {
      const result = await api.adminCrmCustomer(customerId);
      setProfile(result.profile);
    } catch {
      // The next explicit refresh will surface any error.
    }
  }, [customerId]);

  const handlePhoto = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setPhotoBusy(true);
    try {
      const dataUrl = await fileToProfilePhoto(file);
      setForm((previous) =>
        previous ? { ...previous, profilePhoto: dataUrl } : previous,
      );
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'That image could not be processed.',
      );
    } finally {
      setPhotoBusy(false);
    }
  };

  const toggleTag = async (tag: CustomerTag) => {
    if (!profile || tagsBusy) return;
    const nextTags = profile.tags.includes(tag)
      ? profile.tags.filter((item) => item !== tag)
      : [...profile.tags, tag];
    setTagsBusy(tag);
    try {
      const result = await api.adminUpdateCustomerTags(profile.id, nextTags);
      setProfile(result.profile);
      showToast(
        'success',
        result.profile.tags.includes(tag)
          ? `Tagged ${result.profile.name.split(' ')[0]} as ${tag}.`
          : `Removed the ${tag} tag.`,
      );
      onChanged();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return;
      showToast(
        'error',
        err instanceof Error ? err.message : 'That tag could not be updated.',
      );
    } finally {
      setTagsBusy(null);
    }
  };

  const handleSave = async () => {
    if (!profile || !form) return;
    setSaving(true);
    try {
      const payload: AdminCustomerUpdatePayload = {
        profilePhoto: form.profilePhoto,
        dateOfBirth: form.dateOfBirth || null,
        anniversary: form.anniversary || null,
        dietaryPreferences: form.dietaryPreferences.trim(),
        foodAllergies: form.foodAllergies.trim(),
        favouriteCuisine: form.favouriteCuisine.trim(),
        preferredSeating: form.preferredSeating.trim(),
        adminNotes: form.adminNotes.trim(),
      };
      if (form.personalizationConsent !== profile.personalizationConsent) {
        payload.personalizationConsent = form.personalizationConsent;
      }
      const result = await api.adminUpdateCustomer(profile.id, payload);
      setProfile(result.profile);
      setForm(formFromProfile(result.profile));
      showToast('success', `${result.profile.name}'s profile has been saved.`);
      onChanged();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return;
      showToast(
        'error',
        err instanceof Error ? err.message : 'The profile could not be saved.',
      );
    } finally {
      setSaving(false);
    }
  };

  const updateAttendance = async (
    reservation: Reservation,
    attendance: ReservationAttendance,
  ) => {
    if (reservation.attendance === attendance) return;
    setAttendanceBusyId(reservation.id);
    try {
      await api.adminUpdateAttendance(reservation.id, attendance);
      await refreshProfileSilent();
      showToast(
        'success',
        `${reservation.reference} marked ${ATTENDANCE_LABELS[attendance].toLowerCase()}.`,
      );
      onChanged();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return;
      showToast(
        'error',
        err instanceof Error ? err.message : 'Attendance could not be updated.',
      );
    } finally {
      setAttendanceBusyId(null);
    }
  };

  const handleErase = async () => {
    if (!profile || !eraseChoice) return;
    setEraseBusy(true);
    try {
      await api.adminEraseCustomer(profile.id, eraseChoice);
      showToast(
        'success',
        eraseChoice === 'delete'
          ? `${profile.name} was deleted. Reservation records were retained, unlinked.`
          : `${profile.name} was anonymized. Reservation records were retained, unlinked.`,
      );
      onChanged();
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return;
      showToast(
        'error',
        err instanceof Error ? err.message : 'The account could not be erased.',
      );
      setEraseBusy(false);
    }
  };

  const specialRequests = profile
    ? profile.reservations.filter((reservation) => reservation.specialRequests)
    : [];

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="customer-dialog-title"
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
        className="relative max-h-[94svh] w-full max-w-4xl overflow-y-auto border border-white/12 bg-[#100D0A] shadow-[0_40px_120px_rgba(0,0,0,0.7)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-white/10 bg-[#100D0A]/95 px-5 py-4 backdrop-blur sm:px-7">
          <p className="eyebrow">Guest CRM · Profile</p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setReloadKey((value) => value + 1)}
              disabled={loading}
              aria-label="Reload customer profile"
              className="flex h-10 w-10 items-center justify-center border border-white/15 text-cream/70 transition-colors hover:border-gold hover:text-gold disabled:opacity-50"
            >
              <RefreshCw
                className={cn('h-4 w-4', loading && 'animate-spin')}
                strokeWidth={1.5}
                aria-hidden="true"
              />
            </button>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label="Close customer profile"
              className="flex h-10 w-10 items-center justify-center border border-white/15 text-cream/70 transition-colors hover:border-gold hover:text-gold"
            >
              <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>
        </div>

        {loading && !profile ? (
          <div className="space-y-5 px-5 py-8 sm:px-7">
            <div className="flex items-center gap-4">
              <div className="h-20 w-20 animate-pulse rounded-full bg-white/[0.06]" />
              <div className="flex-1 space-y-2.5">
                <div className="h-7 w-56 animate-pulse bg-white/[0.06]" />
                <div className="h-3 w-72 animate-pulse bg-white/[0.06]" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[0, 1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="h-24 animate-pulse border border-white/10 bg-white/[0.03]"
                />
              ))}
            </div>
            <div className="h-64 animate-pulse border border-white/10 bg-white/[0.03]" />
          </div>
        ) : error && !profile ? (
          <div className="flex flex-col items-start gap-4 px-5 py-12 sm:px-7">
            <p className="flex items-start gap-3 text-[13px] font-light text-error">
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              {error}
            </p>
            <button
              type="button"
              onClick={() => setReloadKey((value) => value + 1)}
              className="border border-error/40 px-4 py-2 text-[9.5px] font-medium uppercase tracking-wider2 text-error transition-colors hover:bg-error/10"
            >
              Try again
            </button>
          </div>
        ) : profile && form ? (
          <div className="px-5 pb-9 pt-6 sm:px-7 sm:pb-10">
            {error && (
              <div
                role="alert"
                className="mb-5 border border-error/35 bg-error/[0.07] px-4 py-3 text-[12.5px] font-light text-error"
              >
                {error}
              </div>
            )}

            {/* Identity */}
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex min-w-0 gap-4 sm:gap-5">
                <div className="relative shrink-0">
                  <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border border-gold/35 bg-espresso font-serif text-2xl text-gold">
                    {form.profilePhoto ? (
                      <img
                        src={form.profilePhoto}
                        alt={`${profile.name} profile`}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      initials(profile.name)
                    )}
                  </div>
                  {photoBusy && (
                    <span className="absolute inset-0 flex items-center justify-center rounded-full bg-ink/70">
                      <Loader2
                        className="h-4 w-4 animate-spin text-gold"
                        aria-hidden="true"
                      />
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <h2
                    id="customer-dialog-title"
                    className="font-serif text-[2rem] font-light leading-tight text-cream sm:text-[2.35rem]"
                  >
                    {profile.name}
                  </h2>
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] font-light text-smoke">
                    <a
                      href={`mailto:${profile.email}`}
                      className="inline-flex min-w-0 items-center gap-2 break-all transition-colors hover:text-gold"
                    >
                      <Mail className="h-3.5 w-3.5 shrink-0 text-copper" strokeWidth={1.5} aria-hidden="true" />
                      {profile.email}
                    </a>
                    <a
                      href={`tel:${profile.phone}`}
                      className="inline-flex items-center gap-2 transition-colors hover:text-gold"
                    >
                      <Phone className="h-3.5 w-3.5 shrink-0 text-copper" strokeWidth={1.5} aria-hidden="true" />
                      {profile.phone}
                    </a>
                  </div>
                  <p className="mt-2 text-[10.5px] font-light tracking-wide text-smoke/70">
                    Registered {formatDateShort(profile.createdAt.slice(0, 10))}
                    {profile.personalizationConsent
                      ? ` · Preferences consented ${profile.personalizationConsentAt ? formatDateShort(profile.personalizationConsentAt.slice(0, 10)) : ''}`
                      : ' · Preferences consent not recorded'}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {profile.segments.length === 0 ? (
                      <span className="text-[10px] font-light text-smoke/50">
                        No derived segments yet
                      </span>
                    ) : (
                      profile.segments.map((segment) => (
                        <span
                          key={segment}
                          className={cn(
                            'inline-flex border px-2 py-0.5 text-[8.5px] font-medium uppercase tracking-wider2',
                            SEGMENT_META[segment].badge,
                          )}
                        >
                          {SEGMENT_META[segment].label}
                        </span>
                      ))
                    )}
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap gap-2">
                <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 border border-gold/35 px-3.5 text-[9px] font-medium uppercase tracking-wider2 text-gold transition-colors hover:bg-gold/10">
                  <Upload className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  {form.profilePhoto ? 'Change photo' : 'Add photo'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    onChange={(event) => void handlePhoto(event)}
                    disabled={photoBusy}
                  />
                </label>
                {form.profilePhoto && (
                  <button
                    type="button"
                    onClick={() =>
                      setForm((previous) =>
                        previous ? { ...previous, profilePhoto: null } : previous,
                      )
                    }
                    className="inline-flex min-h-[40px] items-center border border-white/15 px-3.5 text-[9px] font-medium uppercase tracking-wider2 text-cream/65 transition-colors hover:border-error hover:text-error"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>

            {/* Metrics */}
            <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                {
                  label: 'Total reservations',
                  value: profile.metrics.totalReservations,
                  hint: 'Linked bookings across all statuses',
                },
                {
                  label: 'Confirmed',
                  value: profile.metrics.confirmedReservations,
                  hint: 'Approved, not yet proof of visit',
                },
                {
                  label: 'Pending',
                  value: profile.metrics.pendingReservations,
                  hint: 'Awaiting a decision',
                },
                {
                  label: 'Declined',
                  value: profile.metrics.rejectedReservations,
                  hint: 'Rejected requests',
                },
                {
                  label: 'Visited',
                  value: profile.metrics.visitedReservations,
                  hint: 'Explicitly marked visited',
                },
                {
                  label: 'No-shows',
                  value: profile.metrics.noShowReservations,
                  hint: 'Explicitly marked no-show',
                },
                {
                  label: 'Upcoming',
                  value: profile.metrics.upcomingReservations,
                  hint: 'Non-declined bookings ahead',
                },
                {
                  label: 'Most recent booking',
                  value: profile.metrics.latestReservationDate
                    ? formatDateShort(profile.metrics.latestReservationDate)
                    : '—',
                  hint: 'Latest non-declined reservation date',
                  small: true,
                },
              ].map((metric) => (
                <div key={metric.label} className="border border-white/10 bg-ink/40 px-4 py-3.5">
                  <p className="text-[8.5px] font-medium uppercase tracking-ultra text-smoke">
                    {metric.label}
                  </p>
                  <p
                    className={cn(
                      'mt-2 font-serif font-light leading-none text-cream',
                      metric.small ? 'text-[1.15rem]' : 'text-[2rem] tabular-nums',
                    )}
                  >
                    {metric.value}
                  </p>
                  <p className="mt-2 text-[10px] font-light leading-snug text-smoke/65">
                    {metric.hint}
                  </p>
                </div>
              ))}
            </div>
            <p className="mt-3 flex items-start gap-2.5 text-[11px] font-light leading-relaxed text-smoke">
              <ShieldCheck
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold/75"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              Confirmed bookings are never counted as visits. Mark attendance from the
              reservation history below after each service.
              {profile.metrics.lastVisitDate
                ? ` Last visited ${formatDateShort(profile.metrics.lastVisitDate)}.`
                : ''}
            </p>

            {/* Tags */}
            <section className="mt-8 border-t border-white/10 pt-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="eyebrow">Manual tags</p>
                  <h3 className="mt-2 font-serif text-2xl font-light text-cream">
                    Guest tags
                  </h3>
                </div>
                <p className="text-[10px] font-light tracking-wide text-smoke/65">
                  Private labels · click to add or remove
                </p>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {CUSTOMER_TAGS.map((tag) => {
                  const active = profile.tags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => void toggleTag(tag)}
                      disabled={tagsBusy !== null}
                      aria-pressed={active}
                      className={cn(
                        'inline-flex min-h-[36px] items-center gap-2 border px-3.5 text-[9.5px] font-medium uppercase tracking-wider2 transition-colors duration-300 disabled:cursor-wait disabled:opacity-55',
                        active
                          ? TAG_META[tag].active
                          : 'border-white/15 text-cream/55 hover:border-white/35 hover:text-cream',
                      )}
                    >
                      {tagsBusy === tag ? (
                        <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                      ) : active ? (
                        <Check className="h-3 w-3" strokeWidth={1.8} aria-hidden="true" />
                      ) : null}
                      {tag}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Preferences and admin notes */}
            <section className="mt-8 border-t border-white/10 pt-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="eyebrow">Guest preferences</p>
                  <h3 className="mt-2 font-serif text-2xl font-light text-cream">
                    Personal details &amp; notes
                  </h3>
                </div>
                <p className="text-[10px] font-light tracking-wide text-smoke/65">
                  Store only what the guest has voluntarily shared
                </p>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="crm-dob" className="field-label">
                    Birthday (date of birth)
                  </label>
                  <input
                    id="crm-dob"
                    type="date"
                    value={form.dateOfBirth}
                    onChange={(event) =>
                      setForm((previous) =>
                        previous ? { ...previous, dateOfBirth: event.target.value } : previous,
                      )
                    }
                    className="admin-input"
                  />
                  <p className="mt-1 text-[10px] font-light text-smoke/55">
                    {form.dateOfBirth
                      ? `Birthday: ${birthdayOrdinal(form.dateOfBirth)}`
                      : 'Not provided'}
                  </p>
                </div>
                <div>
                  <label htmlFor="crm-anniversary" className="field-label">
                    Anniversary
                  </label>
                  <input
                    id="crm-anniversary"
                    type="date"
                    value={form.anniversary}
                    onChange={(event) =>
                      setForm((previous) =>
                        previous ? { ...previous, anniversary: event.target.value } : previous,
                      )
                    }
                    className="admin-input"
                  />
                  <p className="mt-1 text-[10px] font-light text-smoke/55">
                    {form.anniversary
                      ? `Anniversary: ${birthdayOrdinal(form.anniversary)}`
                      : 'Not provided'}
                  </p>
                </div>
                <div>
                  <label htmlFor="crm-seating" className="field-label">
                    Preferred seating
                  </label>
                  <input
                    id="crm-seating"
                    type="text"
                    value={form.preferredSeating}
                    onChange={(event) =>
                      setForm((previous) =>
                        previous ? { ...previous, preferredSeating: event.target.value } : previous,
                      )
                    }
                    maxLength={120}
                    placeholder="e.g. Quiet corner, window table"
                    className="admin-input"
                  />
                </div>
                <div>
                  <label htmlFor="crm-cuisine" className="field-label">
                    Favourite cuisine
                  </label>
                  <input
                    id="crm-cuisine"
                    type="text"
                    value={form.favouriteCuisine}
                    onChange={(event) =>
                      setForm((previous) =>
                        previous ? { ...previous, favouriteCuisine: event.target.value } : previous,
                      )
                    }
                    maxLength={80}
                    placeholder="Voluntarily shared preference"
                    className="admin-input"
                  />
                </div>
                <div>
                  <label htmlFor="crm-dietary" className="field-label">
                    Dietary preferences
                  </label>
                  <textarea
                    id="crm-dietary"
                    rows={2}
                    value={form.dietaryPreferences}
                    onChange={(event) =>
                      setForm((previous) =>
                        previous ? { ...previous, dietaryPreferences: event.target.value } : previous,
                      )
                    }
                    maxLength={300}
                    placeholder="e.g. Vegetarian, Jain"
                    className="admin-input h-auto min-h-[74px] py-3"
                  />
                </div>
                <div>
                  <label htmlFor="crm-allergies" className="field-label">
                    Food allergies
                  </label>
                  <textarea
                    id="crm-allergies"
                    rows={2}
                    value={form.foodAllergies}
                    onChange={(event) =>
                      setForm((previous) =>
                        previous ? { ...previous, foodAllergies: event.target.value } : previous,
                      )
                    }
                    maxLength={300}
                    placeholder="e.g. Tree nuts, shellfish"
                    className="admin-input h-auto min-h-[74px] py-3"
                  />
                </div>
              </div>

              <label className="mt-5 flex cursor-pointer items-start gap-3 border border-white/10 bg-ink/35 px-4 py-3.5">
                <input
                  type="checkbox"
                  checked={form.personalizationConsent}
                  onChange={(event) =>
                    setForm((previous) =>
                      previous
                        ? { ...previous, personalizationConsent: event.target.checked }
                        : previous,
                    )
                  }
                  className="mt-0.5 h-4 w-4 accent-[#c56b3d]"
                />
                <span>
                  <span className="block text-[12px] font-light text-cream/85">
                    Guest has consented to voluntary preference storage
                  </span>
                  <span className="mt-1 block text-[10.5px] font-light leading-relaxed text-smoke/65">
                    Turning this off clears birthday, anniversary and preference fields on
                    save. Notes and tags remain internal CRM labels.
                  </span>
                </span>
              </label>

              <div className="mt-5">
                <label htmlFor="crm-notes" className="field-label">
                  Internal admin notes · private to admins
                </label>
                <textarea
                  id="crm-notes"
                  rows={4}
                  value={form.adminNotes}
                  onChange={(event) =>
                    setForm((previous) =>
                      previous ? { ...previous, adminNotes: event.target.value } : previous,
                    )
                  }
                  maxLength={1000}
                  placeholder="Allergies called ahead, celebration details, seating nuances…"
                  className="admin-input h-auto min-h-[110px] py-3"
                />
                <p className="mt-1.5 text-[10px] font-light text-smoke/55">
                  Never shown on public pages or customer-facing APIs.
                </p>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave()}
                  className="inline-flex min-h-[44px] items-center gap-2 border border-copper bg-copper px-5 text-[9.5px] font-medium uppercase tracking-wider2 text-ink transition-colors hover:bg-[#d47a4b] disabled:cursor-wait disabled:opacity-55"
                >
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Check className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
                  )}
                  Save profile
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setForm(formFromProfile(profile))}
                  className="inline-flex min-h-[44px] items-center gap-2 border border-white/15 px-4 text-[9.5px] font-medium uppercase tracking-wider2 text-cream/65 transition-colors hover:border-gold hover:text-gold disabled:opacity-50"
                >
                  Reset changes
                </button>
              </div>
            </section>

            {/* Previous special requests */}
            <section className="mt-8 border-t border-white/10 pt-6">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="font-serif text-2xl font-light text-cream">
                  Previous special requests
                </h3>
                <span className="text-[10px] font-light text-smoke/65">
                  {specialRequests.length} on record
                </span>
              </div>
              {specialRequests.length === 0 ? (
                <p className="mt-3 text-[12px] font-light italic text-smoke/60">
                  No special requests have been recorded on linked reservations.
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {specialRequests.slice(0, 4).map((reservation) => (
                    <li
                      key={reservation.id}
                      className="flex flex-col gap-1 border-l border-copper/50 pl-3 text-[12px] font-light text-cream/70 sm:flex-row sm:items-baseline sm:gap-3"
                    >
                      <span className="shrink-0 text-[9.5px] uppercase tracking-wider2 text-gold/65">
                        {formatDateShort(reservation.date)} · {reservation.reference}
                      </span>
                      <span className="italic">“{reservation.specialRequests}”</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Reservation history */}
            <section className="mt-8 border-t border-white/10 pt-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="eyebrow">Linked history</p>
                  <h3 className="mt-2 font-serif text-2xl font-light text-cream">
                    Reservation history
                  </h3>
                </div>
                <p className="text-[10px] font-light tracking-wide text-smoke/65">
                  Guest bookings are linked only by account booking or approved claim
                </p>
              </div>

              {profile.reservations.length === 0 ? (
                <div className="mt-4 border border-dashed border-white/15 bg-ink/30 px-5 py-8 text-center">
                  <UserRound className="mx-auto h-5 w-5 text-gold/70" strokeWidth={1.5} aria-hidden="true" />
                  <p className="mt-3 font-serif text-xl font-light text-cream">
                    No linked reservations yet.
                  </p>
                  <p className="mt-1.5 text-[12px] font-light text-smoke">
                    Existing guest bookings are never auto-attached. Review claim requests in
                    the CRM overview to link an eligible reservation after verification.
                  </p>
                </div>
              ) : (
                <ul className="mt-4 space-y-3">
                  {profile.reservations.map((reservation) => {
                    const busy = attendanceBusyId === reservation.id;
                    return (
                      <li
                        key={reservation.id}
                        className="border border-white/10 bg-ink/35 px-4 py-4 sm:px-5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2.5">
                              <span className="font-serif text-[1.2rem] font-medium text-cream">
                                {formatDateShort(reservation.date)}
                              </span>
                              <span className="inline-flex items-center gap-1.5 text-[11px] font-light text-smoke">
                                <Clock className="h-3 w-3 text-copper" strokeWidth={1.5} aria-hidden="true" />
                                {formatTimeLabel(reservation.time)}
                              </span>
                              <span className="text-[11px] font-light text-smoke">
                                · {reservation.guests}{' '}
                                {reservation.guests === 1 ? 'guest' : 'guests'}
                              </span>
                            </div>
                            <p className="mt-1 flex flex-wrap items-center gap-x-2.5 text-[10px] font-light tracking-wide text-smoke/70">
                              <span className="font-medium tracking-wider2 text-gold/70">
                                {reservation.reference}
                              </span>
                              <span className="text-white/20" aria-hidden="true">
                                ·
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <CalendarDays className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                                Requested {formatDateShort(reservation.createdAt.slice(0, 10))}
                              </span>
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={cn(
                                'inline-flex items-center border px-2.5 py-1 text-[9px] font-medium uppercase tracking-wider2',
                                STATUS_BADGE[reservation.status],
                              )}
                            >
                              {STATUS_LABEL[reservation.status]}
                            </span>
                            <label className="inline-flex items-center gap-2 text-[9px] font-medium uppercase tracking-wider2 text-smoke">
                              <span className="sr-only">
                                Attendance for {reservation.reference}
                              </span>
                              <select
                                value={reservation.attendance}
                                disabled={busy}
                                onChange={(event) =>
                                  void updateAttendance(
                                    reservation,
                                    event.target.value as ReservationAttendance,
                                  )
                                }
                                className="admin-input select-arrow h-9 w-[142px] text-[11px]"
                              >
                                {(
                                  ['unrecorded', 'visited', 'no_show'] as ReservationAttendance[]
                                ).map((value) => (
                                  <option key={value} value={value}>
                                    {ATTENDANCE_LABELS[value]}
                                  </option>
                                ))}
                              </select>
                              {busy && (
                                <Loader2 className="h-3.5 w-3.5 animate-spin text-gold" aria-hidden="true" />
                              )}
                            </label>
                          </div>
                        </div>
                        {reservation.specialRequests ? (
                          <p className="mt-3 border-l border-copper/45 pl-3 text-[12px] font-light italic leading-relaxed text-cream/65">
                            “{reservation.specialRequests}”
                          </p>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              )}

              {profile.claims.length > 0 && (
                <div className="mt-6">
                  <p className="text-[9px] font-medium uppercase tracking-ultra text-smoke">
                    Claim requests
                  </p>
                  <ul className="mt-2.5 space-y-2">
                    {profile.claims.map((claim) => (
                      <li
                        key={claim.id}
                        className="flex flex-wrap items-center justify-between gap-2 border border-white/[0.08] px-3.5 py-2.5 text-[11.5px] font-light text-cream/70"
                      >
                        <span>
                          <span className="font-medium tracking-wider2 text-gold/70">
                            {claim.reference}
                          </span>{' '}
                          · submitted {formatDateShort(claim.createdAt.slice(0, 10))}
                        </span>
                        <span
                          className={cn(
                            'inline-flex border px-2 py-0.5 text-[8.5px] font-medium uppercase tracking-wider2',
                            claim.status === 'pending'
                              ? 'border-gold/35 text-gold'
                              : claim.status === 'approved'
                                ? 'border-sage/45 text-[#B4C29A]'
                                : 'border-error/35 text-error',
                          )}
                        >
                          {claim.status}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>

            {/* Privacy / retention */}
            <section className="mt-8 border-t border-white/10 pt-6">
              <p className="eyebrow">Privacy &amp; retention</p>
              <h3 className="mt-2 font-serif text-2xl font-light text-cream">
                Erase this customer account
              </h3>
              <p className="mt-2 max-w-2xl text-[12px] font-light leading-relaxed text-smoke">
                Anonymizing clears all personal fields, notes and tags while keeping an
                unlinked placeholder record. Deleting removes the account entirely. In both
                cases reservation records are retained for service history but detached from
                the account.
              </p>
              <div className="mt-4 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => setEraseChoice('anonymize')}
                  disabled={eraseBusy}
                  className="inline-flex min-h-[42px] items-center gap-2 border border-gold/35 px-4 text-[9.5px] font-medium uppercase tracking-wider2 text-gold transition-colors hover:bg-gold/10 disabled:opacity-50"
                >
                  Anonymize account
                </button>
                <button
                  type="button"
                  onClick={() => setEraseChoice('delete')}
                  disabled={eraseBusy}
                  className="inline-flex min-h-[42px] items-center gap-2 border border-error/35 px-4 text-[9.5px] font-medium uppercase tracking-wider2 text-error transition-colors hover:bg-error/10 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  Delete account
                </button>
              </div>

              {eraseChoice && (
                <div
                  role="alertdialog"
                  aria-label="Confirm account erasure"
                  className="mt-4 border border-error/35 bg-error/[0.06] px-4 py-4"
                >
                  <p className="text-[12.5px] font-light leading-relaxed text-cream/80">
                    {eraseChoice === 'delete'
                      ? `Permanently delete ${profile.name}'s account, notes, tags and claims? This cannot be undone.`
                      : `Anonymize ${profile.name}'s account? Personal details, preferences, notes and tags will be irreversibly cleared.`}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={() => void handleErase()}
                      disabled={eraseBusy}
                      className="inline-flex min-h-[40px] items-center gap-2 border border-error bg-error/90 px-4 text-[9.5px] font-medium uppercase tracking-wider2 text-ink transition-colors hover:bg-error disabled:cursor-wait disabled:opacity-55"
                    >
                      {eraseBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : eraseChoice === 'delete' ? (
                        <XCircle className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
                      ) : (
                        <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
                      )}
                      Confirm {eraseChoice === 'delete' ? 'deletion' : 'anonymization'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEraseChoice(null)}
                      disabled={eraseBusy}
                      className="inline-flex min-h-[40px] items-center border border-white/15 px-4 text-[9.5px] font-medium uppercase tracking-wider2 text-cream/65 transition-colors hover:border-white/35 hover:text-cream disabled:opacity-50"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </section>
          </div>
        ) : null}
      </motion.div>
    </motion.div>
  );
}
