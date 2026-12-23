import {
  AlertCircle,
  ArrowLeft,
  Loader2,
  Lock,
  Search,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import {
  api,
  ApiError,
  type ReservationLookupPayload,
  type ReservationStatusSnapshot,
} from '../../lib/api';

interface ReservationLookupFormProps {
  onFound: (result: {
    reservation: ReservationStatusSnapshot;
    token: string;
  }) => void;
  onCancel: () => void;
}

interface LookupFormValues {
  reference: string;
  phone: string;
}

const PHONE_PATTERN = /^[+()\-\s0-9]+$/;

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-2 text-[12px] font-light leading-snug text-error">
      {message}
    </p>
  );
}

export function ReservationLookupForm({
  onFound,
  onCancel,
}: ReservationLookupFormProps) {
  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<LookupFormValues>({
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: { reference: '', phone: '' },
  });

  const onSubmit = async (values: LookupFormValues) => {
    clearErrors('root');
    try {
      const result = await api.lookupReservation({
        reference: values.reference.trim().toUpperCase(),
        phone: values.phone.trim(),
      });
      onFound({
        reservation: result.reservation,
        token: result.trackingToken,
      });
    } catch (error) {
      if (error instanceof ApiError) {
        let hasFieldErrors = false;
        if (error.status === 422 && error.errors) {
          const keys: Array<keyof ReservationLookupPayload> = ['reference', 'phone'];
          let focused = false;
          for (const key of keys) {
            const message = error.errors[key]?.[0];
            if (message) {
              hasFieldErrors = true;
              setError(key, { type: 'server', message });
              if (!focused) {
                setFocus(key);
                focused = true;
              }
            }
          }
        }
        if (!hasFieldErrors) {
          setError('root', { type: 'server', message: error.message });
        }
      } else {
        setError('root', {
          type: 'server',
          message: 'We could not check that reservation right now. Please try again.',
        });
      }
    }
  };

  const referenceField = register('reference', {
    validate: (value) => {
      const normalized = value.trim().toUpperCase();
      if (!normalized) return 'Please enter your reservation reference.';
      if (!/^ES-[A-Z0-9]{6}$/.test(normalized)) {
        return 'Enter the reference exactly as shown, for example ES-7K2M9P.';
      }
      return true;
    },
  });

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)}>
      <p className="eyebrow">Track a reservation</p>
      <h3 className="mt-3 font-serif text-3xl font-light leading-none text-cream sm:text-[2.35rem]">
        Find your table.
      </h3>
      <p className="mt-4 max-w-lg text-sm font-light leading-[1.8] text-cream/65">
        Enter the reference from your request and the phone number you booked with. We will show
        your live reservation status and nothing else.
      </p>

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
          <label htmlFor="track-reference" className="field-label">
            Reservation reference <span aria-hidden="true">*</span>
          </label>
          <input
            id="track-reference"
            type="text"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={9}
            placeholder="ES-7K2M9P"
            autoFocus
            className="field-line uppercase tracking-[0.12em] placeholder:tracking-normal placeholder:normal-case"
            aria-invalid={errors.reference ? 'true' : 'false'}
            aria-describedby={errors.reference ? 'track-reference-error' : undefined}
            {...referenceField}
            onChange={(event) => {
              event.target.value = event.target.value.toUpperCase();
              referenceField.onChange(event);
            }}
          />
          <FieldError id="track-reference-error" message={errors.reference?.message} />
        </div>

        <div>
          <label htmlFor="track-phone" className="field-label">
            Registered phone number <span aria-hidden="true">*</span>
          </label>
          <input
            id="track-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="+91 98200 00000"
            className="field-line"
            aria-invalid={errors.phone ? 'true' : 'false'}
            aria-describedby={errors.phone ? 'track-phone-error' : undefined}
            {...register('phone', {
              validate: (value) => {
                const trimmed = value.trim();
                if (!trimmed) return 'Please enter the phone number used to book.';
                if (!PHONE_PATTERN.test(trimmed)) {
                  return 'Please use digits, spaces, +, - or parentheses.';
                }
                const digits = trimmed.replace(/\D/g, '').length;
                if (digits < 8 || digits > 15) {
                  return 'Please enter a valid phone number.';
                }
                return true;
              },
            })}
          />
          <FieldError id="track-phone-error" message={errors.phone?.message} />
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
            Checking your reservation…
          </>
        ) : (
          <>
            <Search className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            View reservation status
          </>
        )}
      </button>

      <p className="mt-4 flex items-start justify-center gap-2.5 text-center text-[11.5px] font-light leading-relaxed text-smoke">
        <Lock
          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold/75"
          strokeWidth={1.5}
          aria-hidden="true"
        />
        For your privacy, only the reservation date, time, party size and status are shown.
      </p>

      <div className="mt-8 border-t border-white/10 pt-6">
        <button
          type="button"
          onClick={onCancel}
          className="group inline-flex min-h-[44px] items-center gap-2.5 text-[10px] font-medium uppercase tracking-wider2 text-cream/65 transition-colors hover:text-gold"
        >
          <ArrowLeft
            className="h-3.5 w-3.5 transition-transform duration-500 ease-luxe group-hover:-translate-x-1"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          Back to reservation form
        </button>
      </div>

      <p className="sr-only" aria-live="polite">
        {isSubmitting ? 'Checking your reservation details.' : ''}
      </p>
    </form>
  );
}
