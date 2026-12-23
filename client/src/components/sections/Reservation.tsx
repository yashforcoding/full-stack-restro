import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  Clock,
  Loader2,
  Mail,
  MapPin,
  Phone,
  RotateCcw,
  UserRound,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { useCustomerAuth } from '../../context/CustomerAuthContext';
import {
  formatDateLong,
  formatTimeLabel,
  getIndiaToday,
  getMaxBookingDate,
  MAX_GUESTS,
  RESTAURANT,
  TIME_SLOTS,
} from '../../data/constants';
import {
  api,
  ApiError,
  type AvailabilitySlot,
  type ReservationConfirmation,
} from '../../lib/api';
import { isAbortError } from '../../lib/utils';
import { Eyebrow } from '../ui/Eyebrow';
import { Reveal } from '../ui/Reveal';

interface ReservationFormValues {
  name: string;
  phone: string;
  email: string;
  date: string;
  time: string;
  guests: number;
  specialRequests: string;
  website: string;
}

type AvailabilityStatus = 'idle' | 'loading' | 'ready' | 'error';

const DEFAULT_VALUES: ReservationFormValues = {
  name: '',
  phone: '',
  email: '',
  date: '',
  time: '',
  guests: 2,
  specialRequests: '',
  website: '',
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_PATTERN = /^[+()\-\s0-9]+$/;

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-2 text-[12px] font-light leading-snug text-error">
      {message}
    </p>
  );
}

export function Reservation() {
  const [confirmation, setConfirmation] = useState<ReservationConfirmation | null>(null);
  const [slots, setSlots] = useState<AvailabilitySlot[] | null>(null);
  const [availabilityStatus, setAvailabilityStatus] =
    useState<AvailabilityStatus>('idle');
  const [availabilityRefreshKey, setAvailabilityRefreshKey] = useState(0);
  const reduceMotion = useReducedMotion();
  const { customer } = useCustomerAuth();

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    clearErrors,
    reset,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<ReservationFormValues>({
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: DEFAULT_VALUES,
  });

  const watchedDate = watch('date');
  const watchedTime = watch('time');
  const watchedRequests = watch('specialRequests') ?? '';

  const today = getIndiaToday();
  const maxDate = getMaxBookingDate();

  useEffect(() => {
    if (!customer) return;
    setValue('name', customer.name, { shouldValidate: false });
    setValue('email', customer.email, { shouldValidate: false });
    setValue('phone', customer.phone, { shouldValidate: false });
  }, [customer, setValue]);

  const slotMap = useMemo(
    () => new Map((slots ?? []).map((slot) => [slot.time, slot])),
    [slots],
  );

  useEffect(() => {
    const todayNow = getIndiaToday();
    const maxDateNow = getMaxBookingDate();

    if (
      !watchedDate ||
      !/^\d{4}-\d{2}-\d{2}$/.test(watchedDate) ||
      watchedDate < todayNow ||
      watchedDate > maxDateNow
    ) {
      setSlots(null);
      setAvailabilityStatus('idle');
      return;
    }

    const controller = new AbortController();
    setAvailabilityStatus('loading');

    api
      .availability(watchedDate, controller.signal)
      .then((result) => {
        setSlots(result.slots);
        setAvailabilityStatus('ready');
        const currentTime = watchedTime;
        if (currentTime) {
          const match = result.slots.find((slot) => slot.time === currentTime);
          if (match && !match.available) {
            setValue('time', '', { shouldValidate: false });
          }
        }
      })
      .catch((error: unknown) => {
        if (isAbortError(error)) return;
        setSlots(null);
        setAvailabilityStatus('error');
      });

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watchedDate, availabilityRefreshKey]);

  const lunchSlots = TIME_SLOTS.filter((time) => time < '16:00');
  const dinnerSlots = TIME_SLOTS.filter((time) => time >= '16:00');

  const validateDate = (value: string) => {
    if (!value) return 'Please choose a date for your visit.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return 'Please choose a valid date.';
    const todayNow = getIndiaToday();
    const maxDateNow = getMaxBookingDate();
    if (value < todayNow) return 'Please choose today or a future date.';
    if (value > maxDateNow) return 'We accept reservations up to 90 days in advance.';
    return true;
  };

  const validateTime = (value: string) => {
    if (!value) return 'Please choose a seating time.';
    if (!(TIME_SLOTS as readonly string[]).includes(value)) {
      return 'Please choose a seating time from the list.';
    }
    if (availabilityStatus === 'ready') {
      const slot = slotMap.get(value);
      if (!slot || !slot.available) {
        return slot?.reason === 'past'
          ? 'That seating has passed. Please choose a later time.'
          : 'That seating is fully booked. Please choose another time.';
      }
    }
    return true;
  };

  const onSubmit = async (values: ReservationFormValues) => {
    clearErrors('root');
    try {
      const result = await api.createReservation({
        name: values.name.trim(),
        phone: values.phone.trim(),
        email: values.email.trim(),
        date: values.date,
        time: values.time,
        guests: Number(values.guests),
        specialRequests: values.specialRequests.trim(),
        website: values.website,
      });
      setConfirmation(result.reservation);
    } catch (error) {
      if (error instanceof ApiError) {
        const fieldKeys: Array<keyof ReservationFormValues> = [
          'name',
          'phone',
          'email',
          'date',
          'time',
          'guests',
          'specialRequests',
          'website',
        ];

        if (error.errors) {
          let focused = false;
          for (const key of fieldKeys) {
            const messages = error.errors[key];
            if (messages?.length) {
              setError(key, { type: 'server', message: messages[0] });
              if (!focused && key !== 'website') {
                setFocus(key);
                focused = true;
              }
            }
          }
        }

        if (error.code === 'slot_unavailable') {
          setError('time', { type: 'server', message: error.message });
          setAvailabilityRefreshKey((key) => key + 1);
        }

        setError('root', {
          type: 'server',
          message: error.message,
        });
      } else {
        setError('root', {
          type: 'server',
          message: 'Something went wrong while sending your request. Please try again.',
        });
      }
    }
  };

  const focusNameOnFormMount = useRef(false);

  const handleReset = () => {
    reset(
      customer
        ? {
            ...DEFAULT_VALUES,
            name: customer.name,
            email: customer.email,
            phone: customer.phone,
          }
        : DEFAULT_VALUES,
    );
    setSlots(null);
    setAvailabilityStatus('idle');
    focusNameOnFormMount.current = true;
    setConfirmation(null);
  };

  // AnimatePresence unmounts the confirmation panel before mounting the form,
  // so focus the name field when the fresh form actually enters the DOM.
  const handleFormRef = useCallback(
    (node: HTMLFormElement | null) => {
      if (node && focusNameOnFormMount.current) {
        focusNameOnFormMount.current = false;
        window.requestAnimationFrame(() => setFocus('name'));
      }
    },
    [setFocus],
  );

  const renderSlotOptions = (list: readonly string[]) =>
    list.map((time) => {
      const slot = availabilityStatus === 'ready' ? slotMap.get(time) : undefined;
      const disabled = slot ? !slot.available : false;
      const suffix =
        disabled && slot
          ? slot.reason === 'past'
            ? ' — Passed'
            : ' — Fully booked'
          : '';
      return (
        <option key={time} value={time} disabled={disabled}>
          {formatTimeLabel(time)}
          {suffix}
        </option>
      );
    });

  const formatDateForDisplay = (date: string) => formatDateLong(date);
  const formatTimeForDisplay = (time: string) => formatTimeLabel(time);

  const inputA11y = (field: keyof ReservationFormValues, errorId: string) => ({
    'aria-invalid': errors[field] ? ('true' as const) : ('false' as const),
    'aria-describedby': errors[field] ? errorId : undefined,
  });

  return (
    <section
      id="reserve"
      aria-labelledby="reserve-title"
      className="relative scroll-mt-20 overflow-hidden bg-charcoal section-pad"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-0 h-[30rem] w-[54rem] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(197,107,61,0.13)_0%,transparent_70%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-40 -right-24 h-[30rem] w-[30rem] rounded-full bg-[radial-gradient(circle,rgba(200,164,106,0.08)_0%,transparent_70%)]"
      />

      <div className="container-shell relative">
        <div className="mx-auto max-w-3xl text-center">
          <Reveal>
            <Eyebrow align="center">05 — Reservations</Eyebrow>
          </Reveal>
          <Reveal delay={0.08}>
            <h2
              id="reserve-title"
              className="mt-6 text-[clamp(2.55rem,5.4vw,5.3rem)] font-light uppercase leading-[0.93] tracking-[-0.02em] text-cream"
            >
              Your table
              <span className="block italic normal-case text-gold">by the fire.</span>
            </h2>
          </Reveal>
          <Reveal delay={0.14}>
            <p className="mx-auto mt-6 max-w-2xl text-[15px] font-light leading-[1.85] text-cream/65">
              We keep a handful of tables for spontaneous evenings, yet most nights are fully
              committed. Share a few details below and our reservations team will personally
              confirm your table.
            </p>
          </Reveal>
        </div>

        <div className="mt-14 grid gap-8 lg:mt-20 lg:grid-cols-12 lg:gap-10 xl:gap-14">
          {/* Image + practical details */}
          <Reveal
            y={30}
            className="order-2 lg:order-1 lg:col-span-5"
          >
            <aside className="relative flex h-full min-h-[460px] flex-col overflow-hidden bg-espresso">
              <img
                src="/images/reservation-panel.webp"
                alt="A candlelit table set with wine glasses and a plated dish at Ember & Spice"
                loading="lazy"
                decoding="async"
                className="absolute inset-0 h-full w-full object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-ink via-ink/70 to-ink/25"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-r from-ink/60 via-transparent to-transparent"
              />

              <div className="relative flex h-full flex-1 flex-col justify-between p-7 sm:p-9 lg:p-10">
                <div className="flex items-center justify-between gap-4">
                  <span className="eyebrow">The dining room</span>
                  <span className="font-serif text-base italic text-gold">28 seats · 1 hearth</span>
                </div>

                <div className="mt-24 lg:mt-36">
                  <p className="max-w-sm font-serif text-[2.15rem] font-light leading-[1.08] text-cream sm:text-[2.6rem]">
                    An evening measured in courses, not clocks.
                  </p>

                  <div className="mt-8 space-y-4 border-t border-white/15 pt-6">
                    <a
                      href={RESTAURANT.mapsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="group flex items-start gap-3.5 text-sm font-light text-cream/75 transition-colors hover:text-gold"
                    >
                      <MapPin
                        className="mt-0.5 h-4 w-4 shrink-0 text-copper"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                      <span>
                        {RESTAURANT.addressLine1}
                        <br />
                        {RESTAURANT.addressLine2}
                      </span>
                    </a>
                    <a
                      href={RESTAURANT.phoneHref}
                      className="flex items-center gap-3.5 text-sm font-light text-cream/75 transition-colors hover:text-gold"
                    >
                      <Phone
                        className="h-4 w-4 shrink-0 text-copper"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                      {RESTAURANT.phoneDisplay}
                    </a>
                    <a
                      href={`mailto:${RESTAURANT.email}`}
                      className="flex items-center gap-3.5 text-sm font-light text-cream/75 transition-colors hover:text-gold"
                    >
                      <Mail
                        className="h-4 w-4 shrink-0 text-copper"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                      {RESTAURANT.email}
                    </a>
                  </div>

                  <dl className="mt-7 space-y-2 border-t border-white/15 pt-5 text-[12px]">
                    {RESTAURANT.hours.map((entry) => (
                      <div
                        key={entry.days}
                        className="flex items-baseline justify-between gap-4"
                      >
                        <dt className="font-light text-cream/60">{entry.days}</dt>
                        <dd className="text-right font-light tracking-wide text-cream/80">
                          {entry.service}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>
            </aside>
          </Reveal>

          {/* Form / confirmation */}
          <Reveal delay={0.1} y={30} className="order-1 lg:order-2 lg:col-span-7">
            <div className="relative border border-white/10 bg-[#100D0A]/85 p-6 sm:p-9 lg:p-10">
              <AnimatePresence mode="wait" initial={false}>
                {confirmation ? (
                  <motion.div
                    key="confirmation"
                    initial={reduceMotion ? false : { opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
                    transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                    aria-live="polite"
                  >
                    <div className="flex h-14 w-14 items-center justify-center rounded-full border border-gold/45 text-gold">
                      <Check className="h-6 w-6" strokeWidth={1.5} aria-hidden="true" />
                    </div>
                    <p className="eyebrow mt-6">Request received</p>
                    <h3 className="mt-4 max-w-lg text-[clamp(2.1rem,4vw,3.2rem)] font-light leading-[1.02] text-cream">
                      Your table is{" "}
                      <span className="italic text-gold">pencilled in.</span>
                    </h3>
                    <p className="mt-5 max-w-xl text-sm font-light leading-[1.85] text-cream/65">
                      Thank you, {confirmation.name.split(' ')[0]}. Our reservations team will
                      call or email you within two hours during service to confirm your table
                      and note any preferences.
                    </p>

                    <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-6 border-y border-white/10 py-7 sm:grid-cols-4">
                      <div className="col-span-2 sm:col-span-1">
                        <dt className="text-[9px] font-medium uppercase tracking-ultra text-smoke">
                          Reference
                        </dt>
                        <dd className="mt-2 font-serif text-2xl font-light text-gold">
                          {confirmation.reference}
                        </dd>
                      </div>
                      <div className="col-span-2 sm:col-span-1">
                        <dt className="text-[9px] font-medium uppercase tracking-ultra text-smoke">
                          Date
                        </dt>
                        <dd className="mt-2 text-sm font-light leading-snug text-cream">
                          {formatDateForDisplay(confirmation.date)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[9px] font-medium uppercase tracking-ultra text-smoke">
                          Time
                        </dt>
                        <dd className="mt-2 text-sm font-light text-cream">
                          {formatTimeForDisplay(confirmation.time)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[9px] font-medium uppercase tracking-ultra text-smoke">
                          Guests
                        </dt>
                        <dd className="mt-2 text-sm font-light text-cream">
                          {confirmation.guests}{' '}
                          {confirmation.guests === 1 ? 'guest' : 'guests'}
                        </dd>
                      </div>
                    </dl>

                    <div className="mt-6 flex items-start gap-3 text-[13px] font-light leading-relaxed text-cream/60">
                      <Clock
                        className="mt-0.5 h-4 w-4 shrink-0 text-copper"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                      <p>
                        Your request is awaiting confirmation and no payment has been taken. If
                        your plans change, simply call us on{' '}
                        <a
                          href={RESTAURANT.phoneHref}
                          className="text-gold underline decoration-gold/40 underline-offset-4 transition-colors hover:text-cream"
                        >
                          {RESTAURANT.phoneDisplay}
                        </a>
                        .
                      </p>
                    </div>

                    <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                      <button
                        type="button"
                        onClick={handleReset}
                        className="btn-outline group w-full sm:w-auto"
                      >
                        <RotateCcw
                          className="h-4 w-4 transition-transform duration-500 ease-luxe group-hover:-rotate-45"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                        Make another request
                      </button>
                      {customer && (
                        <Link
                          to="/account"
                          className="btn-primary group w-full sm:w-auto"
                        >
                          View in My Account
                          <ArrowUpRight
                            className="h-4 w-4 transition-transform duration-500 ease-luxe group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                            strokeWidth={1.5}
                            aria-hidden="true"
                          />
                        </Link>
                      )}
                    </div>
                  </motion.div>
                ) : (
                  <motion.form
                    key="form"
                    ref={handleFormRef}
                    noValidate
                    onSubmit={handleSubmit(onSubmit)}
                    initial={reduceMotion ? false : { opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
                    transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <div className="flex flex-wrap items-end justify-between gap-4">
                      <div>
                        <p className="eyebrow">Reservation request</p>
                        <h3 className="mt-3 font-serif text-3xl font-light leading-none text-cream sm:text-[2.35rem]">
                          Tell us about your evening
                        </h3>
                      </div>
                      <p className="hidden text-[9px] uppercase tracking-ultra text-smoke sm:block">
                        Fields marked * are required
                      </p>
                    </div>

                    {customer && (
                      <div className="mt-6 flex items-start gap-3 border border-gold/25 bg-gold/[0.05] px-4 py-3 text-[12.5px] font-light leading-relaxed text-cream/75">
                        <UserRound
                          className="mt-0.5 h-4 w-4 shrink-0 text-gold"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                        <p>
                          Booking as <span className="text-cream">{customer.name}</span>. This
                          request will be saved to your account and appear in{' '}
                          <Link
                            to="/account"
                            className="text-gold underline decoration-gold/40 underline-offset-4 transition-colors hover:text-cream"
                          >
                            My Account
                          </Link>
                          .
                        </p>
                      </div>
                    )}

                    {errors.root?.message && (
                      <div
                        role="alert"
                        className="mt-6 flex items-start gap-3 border border-error/35 bg-error/[0.08] px-4 py-3.5 text-[13px] font-light leading-relaxed text-error"
                      >
                        <AlertCircle
                          className="mt-0.5 h-4 w-4 shrink-0"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                        <span>{errors.root.message}</span>
                      </div>
                    )}

                    <div className="mt-8 grid gap-x-6 gap-y-7 sm:grid-cols-2">
                      <div>
                        <label htmlFor="res-name" className="field-label">
                          Full name <span aria-hidden="true">*</span>
                        </label>
                        <input
                          id="res-name"
                          type="text"
                          autoComplete="name"
                          placeholder="Aarav Sharma"
                          className="field-line"
                          {...inputA11y('name', 'res-name-error')}
                          {...register('name', {
                            required: 'Please share your full name.',
                            minLength: {
                              value: 2,
                              message: 'Please share your full name.',
                            },
                            maxLength: {
                              value: 80,
                              message: 'Please keep your name under 80 characters.',
                            },
                          })}
                        />
                        <FieldError id="res-name-error" message={errors.name?.message} />
                      </div>

                      <div>
                        <label htmlFor="res-phone" className="field-label">
                          Phone number <span aria-hidden="true">*</span>
                        </label>
                        <input
                          id="res-phone"
                          type="tel"
                          inputMode="tel"
                          autoComplete="tel"
                          placeholder="+91 98200 00000"
                          className="field-line"
                          {...inputA11y('phone', 'res-phone-error')}
                          {...register('phone', {
                            required: 'Please share a phone number so we can confirm.',
                            validate: (value) => {
                              if (!PHONE_PATTERN.test(value.trim())) {
                                return 'Please use digits, spaces, +, - or parentheses.';
                              }
                              const digits = value.replace(/\D/g, '').length;
                              if (digits < 8 || digits > 15) {
                                return 'Please enter a valid phone number.';
                              }
                              return true;
                            },
                          })}
                        />
                        <FieldError id="res-phone-error" message={errors.phone?.message} />
                      </div>

                      <div className="sm:col-span-2">
                        <label htmlFor="res-email" className="field-label">
                          Email address <span aria-hidden="true">*</span>
                        </label>
                        <input
                          id="res-email"
                          type="email"
                          inputMode="email"
                          autoComplete="email"
                          placeholder="you@example.com"
                          className="field-line"
                          {...inputA11y('email', 'res-email-error')}
                          {...register('email', {
                            required: 'Please share an email address for your confirmation.',
                            maxLength: {
                              value: 160,
                              message: 'Please keep your email under 160 characters.',
                            },
                            validate: (value) =>
                              EMAIL_PATTERN.test(value.trim()) ||
                              'Please enter a valid email address.',
                          })}
                        />
                        <FieldError id="res-email-error" message={errors.email?.message} />
                      </div>

                      <div className="sm:col-span-2 sm:grid sm:grid-cols-3 sm:gap-x-6">
                        <div>
                          <label htmlFor="res-date" className="field-label">
                            Date <span aria-hidden="true">*</span>
                          </label>
                          <input
                            id="res-date"
                            type="date"
                            min={today}
                            max={maxDate}
                            className="field-line min-h-[46px]"
                            {...inputA11y('date', 'res-date-error')}
                            {...register('date', { validate: validateDate })}
                          />
                          <FieldError id="res-date-error" message={errors.date?.message} />
                        </div>

                        <div className="mt-7 sm:mt-0">
                          <label htmlFor="res-time" className="field-label">
                            Time <span aria-hidden="true">*</span>
                          </label>
                          <select
                            id="res-time"
                            className="field-line select-line"
                            disabled={!watchedDate || availabilityStatus === 'loading'}
                            {...inputA11y('time', 'res-time-error')}
                            {...register('time', { validate: validateTime })}
                          >
                            <option value="">
                              {!watchedDate
                                ? 'Choose a date first'
                                : availabilityStatus === 'loading'
                                  ? 'Checking availability…'
                                  : 'Select a time'}
                            </option>
                            <optgroup label="Lunch · 12:00 — 15:00">
                              {renderSlotOptions(lunchSlots)}
                            </optgroup>
                            <optgroup label="Dinner · 18:00 — 22:30">
                              {renderSlotOptions(dinnerSlots)}
                            </optgroup>
                          </select>
                          {availabilityStatus === 'error' && (
                            <p className="mt-2 text-[11.5px] font-light leading-snug text-gold/80">
                              Live availability is unavailable — send your request and we’ll
                              confirm the time by phone.
                            </p>
                          )}
                          <FieldError id="res-time-error" message={errors.time?.message} />
                        </div>

                        <div className="mt-7 sm:mt-0">
                          <label htmlFor="res-guests" className="field-label">
                            Guests <span aria-hidden="true">*</span>
                          </label>
                          <select
                            id="res-guests"
                            className="field-line select-line"
                            {...inputA11y('guests', 'res-guests-error')}
                            {...register('guests', {
                              valueAsNumber: true,
                              required: 'Please select the number of guests.',
                              min: { value: 1, message: 'At least one guest is required.' },
                              max: {
                                value: MAX_GUESTS,
                                message:
                                  'For parties above 12, please call our private dining team.',
                              },
                              validate: (value) =>
                                (Number.isInteger(value) && value >= 1 && value <= MAX_GUESTS) ||
                                'Please choose between 1 and 12 guests.',
                            })}
                          >
                            {Array.from({ length: MAX_GUESTS }, (_, index) => index + 1).map(
                              (count) => (
                                <option key={count} value={count}>
                                  {count} {count === 1 ? 'guest' : 'guests'}
                                </option>
                              ),
                            )}
                          </select>
                          <FieldError id="res-guests-error" message={errors.guests?.message} />
                        </div>
                      </div>

                      <div className="sm:col-span-2">
                        <div className="flex items-baseline justify-between gap-4">
                          <label htmlFor="res-requests" className="field-label">
                            Special requests <span className="normal-case tracking-normal text-smoke/60">(optional)</span>
                          </label>
                          <span
                            className="text-[10px] tabular-nums tracking-wider text-smoke/60"
                            aria-hidden="true"
                          >
                            {watchedRequests.length}/500
                          </span>
                        </div>
                        <textarea
                          id="res-requests"
                          rows={3}
                          maxLength={500}
                          placeholder="Anniversary, allergies, a quieter corner, a favourite wine…"
                          className="field-line resize-none leading-relaxed"
                          {...inputA11y('specialRequests', 'res-requests-error')}
                          {...register('specialRequests', {
                            maxLength: {
                              value: 500,
                              message: 'Please keep requests under 500 characters.',
                            },
                          })}
                        />
                        <FieldError id="res-requests-error" message={errors.specialRequests?.message} />
                      </div>

                      {/* Honeypot field — hidden from people, tempting to bots. */}
                      <div className="absolute -left-[9999px] top-auto h-0 w-0 overflow-hidden" aria-hidden="true">
                        <label htmlFor="res-website">Website</label>
                        <input
                          id="res-website"
                          type="text"
                          tabIndex={-1}
                          autoComplete="off"
                          {...register('website')}
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="btn-primary group mt-9 w-full"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                          Securing your table…
                        </>
                      ) : (
                        <>
                          Request reservation
                          <ArrowUpRight
                            className="h-4 w-4 transition-transform duration-500 ease-luxe group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                            strokeWidth={1.5}
                            aria-hidden="true"
                          />
                        </>
                      )}
                    </button>

                    <p className="mt-4 text-center text-[11.5px] font-light leading-relaxed text-smoke">
                      Requests are confirmed personally by our team. For same-day tables within
                      two hours, or parties above 12, please call{' '}
                      <a
                        href={RESTAURANT.phoneHref}
                        className="text-cream/80 underline decoration-white/25 underline-offset-4 transition-colors hover:text-gold"
                      >
                        {RESTAURANT.phoneDisplay}
                      </a>
                      .
                    </p>
                    <p className="sr-only" aria-live="polite">
                      {isSubmitting ? 'Sending your reservation request.' : ''}
                    </p>
                  </motion.form>
                )}
              </AnimatePresence>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
