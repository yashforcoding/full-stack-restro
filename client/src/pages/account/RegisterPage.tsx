import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  UserPlus,
} from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { AuthShell } from '../../components/account/AuthShell';
import { BrandLoader } from '../../components/ui/BrandLoader';
import { useCustomerAuth } from '../../context/CustomerAuthContext';
import { usePageTitle } from '../../hooks/usePageTitle';
import { ApiError } from '../../lib/api';

interface RegisterFormValues {
  name: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
}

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

export function RegisterPage() {
  usePageTitle('Create Account — Ember & Spice');
  const { customer, loading, register: registerCustomer } = useCustomerAuth();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: '',
    },
  });

  if (loading) {
    return <BrandLoader label="Checking your account" />;
  }

  if (customer) {
    return <Navigate to="/account" replace />;
  }

  const onSubmit = async (values: RegisterFormValues) => {
    clearErrors('root');
    try {
      await registerCustomer({
        name: values.name.trim(),
        email: values.email.trim(),
        phone: values.phone.trim(),
        password: values.password,
      });
      navigate('/account', { replace: true });
    } catch (error) {
      if (error instanceof ApiError) {
        const fieldKeys: Array<keyof RegisterFormValues> = [
          'name',
          'email',
          'phone',
          'password',
        ];
        let hasFieldErrors = false;
        if (error.errors) {
          for (const key of fieldKeys) {
            const message = error.errors[key]?.[0];
            if (message) {
              hasFieldErrors = true;
              setError(key, { type: 'server', message });
            }
          }
        }
        if (error.code === 'email_taken') {
          hasFieldErrors = true;
          setError('email', { type: 'server', message: error.message });
        }
        if (!hasFieldErrors || error.code !== 'email_taken') {
          setError('root', { type: 'server', message: error.message });
        }
      } else {
        setError('root', {
          type: 'server',
          message: 'Unable to create your account right now. Please try again.',
        });
      }
    }
  };

  const passwordValue = watch('password') ?? '';

  return (
    <AuthShell
      image="/images/gallery-dining.webp"
      imageAlt="The warmly lit dining room at Ember & Spice in the evening"
      eyebrow="My Account"
      title="Join us"
      titleAccent="by the fire."
      description="Create your account to keep every reservation in one place and follow its status from request to confirmation."
      asideTitle="Every evening is"
      asideTitleAccent="a small performance."
      asideText="Keep your bookings, dates and party details together, ready for the next evening at Ember & Spice."
    >
      {errors.root?.message && (
        <div
          role="alert"
          className="mb-7 flex items-start gap-3 border border-error/35 bg-error/[0.08] px-4 py-3.5 text-[13px] font-light leading-relaxed text-error"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <span>{errors.root.message}</span>
        </div>
      )}

      <form
        noValidate
        onSubmit={handleSubmit(onSubmit)}
        className="grid gap-x-6 gap-y-7 sm:grid-cols-2"
      >
        <div className="sm:col-span-2">
          <label htmlFor="register-name" className="field-label">
            Full name <span aria-hidden="true">*</span>
          </label>
          <input
            id="register-name"
            type="text"
            autoComplete="name"
            placeholder="Aarav Sharma"
            className="field-line"
            aria-invalid={errors.name ? 'true' : 'false'}
            aria-describedby={errors.name ? 'register-name-error' : undefined}
            {...register('name', {
              required: 'Please enter your full name.',
              minLength: {
                value: 2,
                message: 'Please enter your full name.',
              },
              maxLength: {
                value: 80,
                message: 'Please keep your name under 80 characters.',
              },
            })}
          />
          <FieldError id="register-name-error" message={errors.name?.message} />
        </div>

        <div>
          <label htmlFor="register-email" className="field-label">
            Email address <span aria-hidden="true">*</span>
          </label>
          <input
            id="register-email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="you@example.com"
            className="field-line"
            aria-invalid={errors.email ? 'true' : 'false'}
            aria-describedby={errors.email ? 'register-email-error' : undefined}
            {...register('email', {
              required: 'Please enter your email address.',
              maxLength: {
                value: 160,
                message: 'Please keep your email under 160 characters.',
              },
              validate: (value) =>
                EMAIL_PATTERN.test(value.trim()) ||
                'Please enter a valid email address.',
            })}
          />
          <FieldError id="register-email-error" message={errors.email?.message} />
        </div>

        <div>
          <label htmlFor="register-phone" className="field-label">
            Phone number <span aria-hidden="true">*</span>
          </label>
          <input
            id="register-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="+91 98200 00000"
            className="field-line"
            aria-invalid={errors.phone ? 'true' : 'false'}
            aria-describedby={errors.phone ? 'register-phone-error' : undefined}
            {...register('phone', {
              required: 'Please enter a phone number.',
              validate: (value) => {
                const trimmed = value.trim();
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
          <FieldError id="register-phone-error" message={errors.phone?.message} />
        </div>

        <div>
          <label htmlFor="register-password" className="field-label">
            Password <span aria-hidden="true">*</span>
          </label>
          <div className="relative">
            <input
              id="register-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="At least 8 characters"
              className="field-line pr-11"
              aria-invalid={errors.password ? 'true' : 'false'}
              aria-describedby={
                errors.password ? 'register-password-error' : 'register-password-hint'
              }
              {...register('password', {
                required: 'Please choose a password.',
                minLength: {
                  value: 8,
                  message: 'Password must be at least 8 characters.',
                },
                maxLength: {
                  value: 128,
                  message: 'Password must be under 128 characters.',
                },
                validate: (value) => {
                  if (!/[A-Za-z]/.test(value)) {
                    return 'Password must include at least one letter.';
                  }
                  if (!/[0-9]/.test(value)) {
                    return 'Password must include at least one number.';
                  }
                  return true;
                },
              })}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? 'Hide passwords' : 'Show passwords'}
              aria-pressed={showPassword}
              className="absolute bottom-1 right-0 flex h-10 w-10 items-center justify-center text-smoke transition-colors hover:text-gold"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              )}
            </button>
          </div>
          {errors.password?.message ? (
            <FieldError
              id="register-password-error"
              message={errors.password.message}
            />
          ) : (
            <p
              id="register-password-hint"
              className="mt-2 text-[11.5px] font-light leading-snug text-smoke"
            >
              Use at least 8 characters with a letter and a number.
            </p>
          )}
        </div>

        <div>
          <label htmlFor="register-confirm-password" className="field-label">
            Confirm password <span aria-hidden="true">*</span>
          </label>
          <input
            id="register-confirm-password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="Repeat your password"
            className="field-line"
            aria-invalid={errors.confirmPassword ? 'true' : 'false'}
            aria-describedby={
              errors.confirmPassword
                ? 'register-confirm-password-error'
                : undefined
            }
            {...register('confirmPassword', {
              required: 'Please confirm your password.',
              validate: (value, formValues) =>
                value === formValues.password || 'Passwords do not match.',
            })}
          />
          <FieldError
            id="register-confirm-password-error"
            message={errors.confirmPassword?.message}
          />
        </div>

        <div className="sm:col-span-2">
          <button
            type="submit"
            disabled={isSubmitting}
            className="btn-primary group w-full"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Creating your account…
              </>
            ) : (
              <>
                Create my account
                <UserPlus
                  className="h-4 w-4 transition-transform duration-500 ease-luxe group-hover:-translate-y-0.5"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
              </>
            )}
          </button>
        </div>
      </form>

      <p className="mt-7 text-[13px] font-light text-cream/65">
        Already have an account?{' '}
        <Link
          to="/account/login"
          className="text-gold underline decoration-gold/40 underline-offset-4 transition-colors hover:text-cream"
        >
          Sign in
        </Link>
      </p>

      <div className="mt-6 flex items-start gap-3 border-t border-white/10 pt-6 text-[11.5px] font-light leading-relaxed text-smoke">
        <Lock
          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-copper"
          strokeWidth={1.5}
          aria-hidden="true"
        />
        <p>
          Passwords are hashed before they are stored and never returned to the browser. Only
          new reservations made while signed in are linked to your account — past guest bookings
          are never claimed automatically.
        </p>
      </div>
      <span className="sr-only" aria-live="polite">
        {passwordValue.length > 0 && isSubmitting ? 'Creating your account.' : ''}
      </span>
    </AuthShell>
  );
}
