import {
  AlertCircle,
  ArrowUpRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
} from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AuthShell } from '../../components/account/AuthShell';
import { BrandLoader } from '../../components/ui/BrandLoader';
import { useCustomerAuth } from '../../context/CustomerAuthContext';
import { usePageTitle } from '../../hooks/usePageTitle';
import { ApiError } from '../../lib/api';

interface LoginFormValues {
  email: string;
  password: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function SignInPage() {
  usePageTitle('Sign In — Ember & Spice');
  const { customer, loading, login } = useCustomerAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);

  const fromState = (location.state as { from?: string } | null)?.from;
  const redirectTo =
    fromState &&
    fromState.startsWith('/account') &&
    !fromState.startsWith('/account/login') &&
    !fromState.startsWith('/account/register')
      ? fromState
      : '/account';

  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    mode: 'onBlur',
    defaultValues: { email: '', password: '' },
  });

  if (loading) {
    return <BrandLoader label="Checking your account" />;
  }

  if (customer) {
    return <Navigate to={redirectTo} replace />;
  }

  const onSubmit = async (values: LoginFormValues) => {
    clearErrors('root');
    try {
      await login(values.email.trim(), values.password);
      navigate(redirectTo, { replace: true });
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.errors?.email?.length) {
          setError('email', { type: 'server', message: error.errors.email[0] });
        }
        if (error.errors?.password?.length) {
          setError('password', {
            type: 'server',
            message: error.errors.password[0],
          });
        }
        setError('root', { type: 'server', message: error.message });
      } else {
        setError('root', {
          type: 'server',
          message: 'Unable to sign in right now. Please try again.',
        });
      }
    }
  };

  return (
    <AuthShell
      image="/images/reservation-panel.webp"
      imageAlt="A candlelit table set for dinner at Ember & Spice"
      eyebrow="My Account"
      title="Welcome back"
      titleAccent="to your table."
      description="Sign in to view your reservations, follow their status and keep your details close at hand."
      asideTitle="An evening measured"
      asideTitleAccent="in courses, not clocks."
      asideText="Your reservations, preferences and upcoming evenings — gathered in one quiet place."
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

      <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-7">
        <div>
          <label htmlFor="customer-email" className="field-label">
            Email address
          </label>
          <input
            id="customer-email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="you@example.com"
            className="field-line"
            aria-invalid={errors.email ? 'true' : 'false'}
            aria-describedby={errors.email ? 'customer-email-error' : undefined}
            {...register('email', {
              required: 'Please enter your email address.',
              validate: (value) =>
                EMAIL_PATTERN.test(value.trim()) ||
                'Please enter a valid email address.',
            })}
          />
          {errors.email?.message && (
            <p
              id="customer-email-error"
              role="alert"
              className="mt-2 text-[12px] font-light text-error"
            >
              {errors.email.message}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="customer-password" className="field-label">
            Password
          </label>
          <div className="relative">
            <input
              id="customer-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Enter your password"
              className="field-line pr-12"
              aria-invalid={errors.password ? 'true' : 'false'}
              aria-describedby={
                errors.password ? 'customer-password-error' : undefined
              }
              {...register('password', {
                required: 'Please enter your password.',
              })}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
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
          {errors.password?.message && (
            <p
              id="customer-password-error"
              role="alert"
              className="mt-2 text-[12px] font-light text-error"
            >
              {errors.password.message}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="btn-primary group w-full"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Signing in…
            </>
          ) : (
            <>
              Sign in to my account
              <ArrowUpRight
                className="h-4 w-4 transition-transform duration-500 ease-luxe group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                strokeWidth={1.5}
                aria-hidden="true"
              />
            </>
          )}
        </button>
      </form>

      <p className="mt-7 text-[13px] font-light text-cream/65">
        New to Ember &amp; Spice?{' '}
        <Link
          to="/account/register"
          className="text-gold underline decoration-gold/40 underline-offset-4 transition-colors hover:text-cream"
        >
          Create an account
        </Link>
      </p>

      <div className="mt-6 flex items-start gap-3 border-t border-white/10 pt-6 text-[11.5px] font-light leading-relaxed text-smoke">
        <Lock
          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-copper"
          strokeWidth={1.5}
          aria-hidden="true"
        />
        <p>
          Your session is protected by an httpOnly cookie and kept separate from staff access.
          We never store your password in the browser.
        </p>
      </div>
    </AuthShell>
  );
}
