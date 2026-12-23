import {
  AlertCircle,
  Check,
  CheckCircle2,
  Loader2,
  Save,
  ShieldCheck,
  Upload,
  UserRound,
} from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { getIndiaToday } from '../../data/constants';
import {
  api,
  ApiError,
  type Customer,
  type CustomerProfileUpdatePayload,
} from '../../lib/api';
import { fileToProfilePhoto } from '../../lib/image';
import { cn } from '../../lib/utils';

interface ProfileFormState {
  profilePhoto: string | null;
  dateOfBirth: string;
  anniversary: string;
  dietaryPreferences: string;
  foodAllergies: string;
  favouriteCuisine: string;
  preferredSeating: string;
  personalizationConsent: boolean;
}

function formFromCustomer(customer: Customer): ProfileFormState {
  return {
    profilePhoto: customer.profilePhoto,
    dateOfBirth: customer.dateOfBirth ?? '',
    anniversary: customer.anniversary ?? '',
    dietaryPreferences: customer.dietaryPreferences,
    foodAllergies: customer.foodAllergies,
    favouriteCuisine: customer.favouriteCuisine,
    preferredSeating: customer.preferredSeating,
    personalizationConsent: customer.personalizationConsent,
  };
}

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
  return parts || 'G';
}

export function ProfilePreferencesCard({
  customer,
  onUpdated,
}: {
  customer: Customer;
  onUpdated: (customer: Customer) => void;
}) {
  const today = getIndiaToday();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState<ProfileFormState>(() => formFromCustomer(customer));
  const [saving, setSaving] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    setForm(formFromCustomer(customer));
  }, [customer]);

  const consented = form.personalizationConsent;

  const update = <K extends keyof ProfileFormState>(
    key: K,
    value: ProfileFormState[K],
  ) => {
    setForm((previous) => ({ ...previous, [key]: value }));
    setSuccess(null);
    setError(null);
  };

  const handleConsent = (checked: boolean) => {
    setSuccess(null);
    setError(null);
    if (!checked) {
      setForm((previous) => ({
        ...previous,
        personalizationConsent: false,
        profilePhoto: null,
        dateOfBirth: '',
        anniversary: '',
        dietaryPreferences: '',
        foodAllergies: '',
        favouriteCuisine: '',
        preferredSeating: '',
      }));
      return;
    }
    setForm((previous) => ({ ...previous, personalizationConsent: true }));
  };

  const handlePhoto = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setPhotoBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const dataUrl = await fileToProfilePhoto(file);
      update('profilePhoto', dataUrl);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : 'That image could not be processed.',
      );
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleReset = () => {
    setForm(formFromCustomer(customer));
    setError(null);
    setSuccess(null);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (
      consented &&
      ((form.dateOfBirth && form.dateOfBirth > today) ||
        (form.anniversary && form.anniversary > today))
    ) {
      setError('Dates cannot be in the future.');
      return;
    }

    const hasAnyData = Boolean(
      form.profilePhoto ||
        form.dateOfBirth ||
        form.anniversary ||
        form.dietaryPreferences.trim() ||
        form.foodAllergies.trim() ||
        form.favouriteCuisine.trim() ||
        form.preferredSeating.trim(),
    );
    if (hasAnyData && !consented) {
      setError('Please agree before we store your personal preferences.');
      return;
    }

    setSaving(true);
    try {
      const payload: CustomerProfileUpdatePayload = consented
        ? {
            profilePhoto: form.profilePhoto,
            dateOfBirth: form.dateOfBirth || null,
            anniversary: form.anniversary || null,
            dietaryPreferences: form.dietaryPreferences.trim(),
            foodAllergies: form.foodAllergies.trim(),
            favouriteCuisine: form.favouriteCuisine.trim(),
            preferredSeating: form.preferredSeating.trim(),
            personalizationConsent: true,
          }
        : { personalizationConsent: false };

      const result = await api.customerUpdateProfile(payload);
      onUpdated(result.customer);
      setForm(formFromCustomer(result.customer));
      setSuccess(
        consented
          ? 'Your preferences have been saved.'
          : 'Consent withdrawn. Your stored preferences have been cleared.',
      );
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) return;
      const firstFieldError =
        reason instanceof ApiError && reason.errors
          ? Object.values(reason.errors)[0]?.[0]
          : undefined;
      setError(
        firstFieldError ??
          (reason instanceof Error
            ? reason.message
            : 'We could not save your preferences.'),
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      aria-labelledby="preferences-title"
      className="relative overflow-hidden border border-white/10 bg-[#100D0A]/85 lg:col-span-5"
    >
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-copper/70 to-transparent"
      />
      <div className="border-b border-white/10 px-5 py-5 sm:px-7">
        <p className="eyebrow">Personal touches</p>
        <h2
          id="preferences-title"
          className="mt-2.5 font-serif text-[1.85rem] font-light leading-none text-cream"
        >
          Preferences &amp; occasions
        </h2>
        <p className="mt-2.5 max-w-md text-[12px] font-light leading-relaxed text-smoke">
          Optional details shared with our team so your evenings feel considered. Nothing
          here is required to hold an account.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="px-5 py-6 sm:px-7">
        {error && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 border border-error/35 bg-error/[0.07] px-4 py-3 text-[12.5px] font-light text-error"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            {error}
          </div>
        )}
        {success && (
          <div
            role="status"
            className="mb-5 flex items-start gap-2.5 border border-sage/45 bg-sage/[0.08] px-4 py-3 text-[12.5px] font-light text-[#B4C29A]"
          >
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            {success}
          </div>
        )}

        <label className="flex cursor-pointer items-start gap-3 border border-white/10 bg-ink/35 px-4 py-3.5">
          <input
            type="checkbox"
            checked={consented}
            onChange={(event) => handleConsent(event.target.checked)}
            className="mt-0.5 h-4 w-4 accent-[#c56b3d]"
          />
          <span>
            <span className="block text-[12.5px] font-light text-cream/85">
              I agree to Ember &amp; Spice storing these optional preferences
            </span>
            <span className="mt-1 block text-[10.5px] font-light leading-relaxed text-smoke/70">
              We never sell your details. Unchecking this and saving withdraws consent and
              clears every field below, including your photo and dates.
            </span>
          </span>
        </label>

        <div
          className={cn(
            'mt-5 space-y-5 transition-opacity duration-300',
            !consented && 'opacity-45',
          )}
        >
          <div className="flex items-center gap-4">
            <span className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-gold/40 bg-gold/[0.06] font-serif text-2xl font-light text-gold">
              {form.profilePhoto ? (
                <img
                  src={form.profilePhoto}
                  alt={`${customer.name} profile`}
                  className="h-full w-full object-cover"
                />
              ) : (
                getInitials(customer.name)
              )}
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!consented || photoBusy}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[38px] items-center gap-2 border border-gold/40 px-3.5 text-[9px] font-medium uppercase tracking-wider2 text-gold transition-colors hover:bg-gold/10 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {photoBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Upload className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                )}
                {form.profilePhoto ? 'Change photo' : 'Upload photo'}
              </button>
              {form.profilePhoto && (
                <button
                  type="button"
                  disabled={!consented}
                  onClick={() => update('profilePhoto', null)}
                  className="inline-flex min-h-[38px] items-center border border-white/15 px-3.5 text-[9px] font-medium uppercase tracking-wider2 text-cream/65 transition-colors hover:border-error hover:text-error disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Remove
                </button>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                onChange={(event) => void handlePhoto(event)}
                disabled={!consented || photoBusy}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="account-dob" className="field-label">
                Birthday
              </label>
              <input
                id="account-dob"
                type="date"
                value={form.dateOfBirth}
                max={today}
                disabled={!consented}
                onChange={(event) => update('dateOfBirth', event.target.value)}
                className="admin-input disabled:cursor-not-allowed"
              />
            </div>
            <div>
              <label htmlFor="account-anniversary" className="field-label">
                Anniversary
              </label>
              <input
                id="account-anniversary"
                type="date"
                value={form.anniversary}
                max={today}
                disabled={!consented}
                onChange={(event) => update('anniversary', event.target.value)}
                className="admin-input disabled:cursor-not-allowed"
              />
            </div>
            <div>
              <label htmlFor="account-seating" className="field-label">
                Preferred seating
              </label>
              <input
                id="account-seating"
                type="text"
                value={form.preferredSeating}
                maxLength={120}
                disabled={!consented}
                onChange={(event) => update('preferredSeating', event.target.value)}
                placeholder="Quiet corner, window table…"
                className="admin-input disabled:cursor-not-allowed"
              />
            </div>
            <div>
              <label htmlFor="account-cuisine" className="field-label">
                Favourite cuisine
              </label>
              <input
                id="account-cuisine"
                type="text"
                value={form.favouriteCuisine}
                maxLength={80}
                disabled={!consented}
                onChange={(event) => update('favouriteCuisine', event.target.value)}
                placeholder="Coastal Indian, Italian…"
                className="admin-input disabled:cursor-not-allowed"
              />
            </div>
          </div>

          <div>
            <label htmlFor="account-dietary" className="field-label">
              Dietary preferences
            </label>
            <textarea
              id="account-dietary"
              rows={2}
              value={form.dietaryPreferences}
              maxLength={300}
              disabled={!consented}
              onChange={(event) => update('dietaryPreferences', event.target.value)}
              placeholder="Vegetarian, Jain, no beef…"
              className="admin-input h-auto min-h-[72px] py-3 disabled:cursor-not-allowed"
            />
          </div>

          <div>
            <label htmlFor="account-allergies" className="field-label">
              Food allergies
            </label>
            <textarea
              id="account-allergies"
              rows={2}
              value={form.foodAllergies}
              maxLength={300}
              disabled={!consented}
              onChange={(event) => update('foodAllergies', event.target.value)}
              placeholder="Tree nuts, shellfish, dairy…"
              className="admin-input h-auto min-h-[72px] py-3 disabled:cursor-not-allowed"
            />
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[44px] items-center gap-2 border border-copper bg-copper px-5 text-[9.5px] font-medium uppercase tracking-wider2 text-ink transition-colors hover:bg-[#d47a4b] disabled:cursor-wait disabled:opacity-55"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : form.personalizationConsent ? (
              <Save className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
            ) : (
              <Check className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
            )}
            {form.personalizationConsent ? 'Save preferences' : 'Withdraw consent'}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleReset}
            className="inline-flex min-h-[44px] items-center gap-2 border border-white/15 px-4 text-[9.5px] font-medium uppercase tracking-wider2 text-cream/65 transition-colors hover:border-gold hover:text-gold disabled:opacity-50"
          >
            Reset
          </button>
        </div>

        <p className="mt-4 flex items-start gap-2.5 border-t border-white/10 pt-4 text-[11px] font-light leading-relaxed text-smoke">
          <ShieldCheck
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold/75"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <span>
            <UserRound
              className="mr-1.5 inline h-3 w-3 text-gold/75"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            Only you and our restaurant team can see these details. Internal notes and tags
            are staff-only.
          </span>
        </p>
      </form>
    </section>
  );
}
