import { AlertCircle, ArrowLeft, Eye, EyeOff, Loader2, Lock } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { BrandLoader } from '../../components/ui/BrandLoader';
import { Eyebrow } from '../../components/ui/Eyebrow';
import { Logo } from '../../components/ui/Logo';
import { useAuth } from '../../context/AuthContext';
import { usePageTitle } from '../../hooks/usePageTitle';
import { ApiError } from '../../lib/api';

interface LoginFormValues {
  email: string;
  password: string;
}

export function AdminLoginPage() {
  usePageTitle('Staff Portal — Ember & Spice');
  const { admin, loading, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const fromState = (location.state as { from?: string } | null)?.from;
  const redirectTo =
    fromState && fromState.startsWith('/admin') && fromState !== '/admin/login'
      ? fromState
      : '/admin';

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
    return <BrandLoader label="Checking your session" />;
  }

  if (admin) {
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
          setError('password', { type: 'server', message: error.errors.password[0] });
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
    <div className="relative min-h-screen bg-ink lg:grid lg:grid-cols-12">
      <aside className="relative hidden overflow-hidden lg:col-span-7 lg:block">
        <img
          src="/images/admin-login.webp"
          alt="The warmly lit dining room of Ember & Spice, set for evening service"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(180deg,rgba(8,7,6,0.72)_0%,rgba(8,7,6,0.25)_38%,rgba(8,7,6,0.55)_68%,rgba(8,7,6,0.95)_100%)]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(90deg,rgba(8,7,6,0.55)_0%,transparent_45%,rgba(8,7,6,0.35)_100%)]"
        />

        <div className="relative flex h-full min-h-screen flex-col justify-between p-10 xl:p-14">
          <Link to="/" aria-label="Ember & Spice — back to website" className="w-fit">
            <Logo />
          </Link>

          <div className="max-w-xl">
            <p className="eyebrow">Reservation desk</p>
            <p className="mt-6 font-serif text-[clamp(2.6rem,4.6vw,4.4rem)] font-light leading-[1.02] text-cream">
              Every evening is a small performance.
              <span className="block italic text-gold">
                Yours begins behind the scenes.
              </span>
            </p>
            <p className="mt-6 max-w-md text-sm font-light leading-[1.85] text-cream/60">
              Review requests, welcome guests and shape the nightly service at Bandra West’s
              most intimate table.
            </p>
          </div>

          <p className="text-[10px] font-medium uppercase tracking-ultra text-cream/40">
            Ember &amp; Spice · Staff access only
          </p>
        </div>
      </aside>

      <main className="flex min-h-screen flex-col px-5 py-7 sm:px-8 lg:col-span-5 lg:px-12 xl:px-16">
        <div className="flex items-center justify-between gap-4">
          <Link to="/" aria-label="Ember & Spice — back to website" className="lg:hidden">
            <Logo showTagline={false} />
          </Link>
          <Link
            to="/"
            aria-label="Back to website"
            className="group inline-flex items-center gap-2 text-[10px] font-medium uppercase tracking-wider2 text-smoke transition-colors hover:text-gold"
          >
            <ArrowLeft
              className="h-3.5 w-3.5 transition-transform duration-500 ease-luxe group-hover:-translate-x-1"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">Back to website</span>
          </Link>
          <span className="hidden items-center gap-2 text-[9px] font-medium uppercase tracking-ultra text-smoke/70 lg:inline-flex">
            <Lock className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
            Secure access
          </span>
        </div>

        <div className="flex flex-1 items-center justify-center py-12">
          <div className="w-full max-w-[430px]">
            <Eyebrow>Staff portal</Eyebrow>
            <h1 className="mt-6 text-[clamp(2.8rem,4.8vw,4.1rem)] font-light uppercase leading-[0.95] tracking-[-0.02em] text-cream">
              Welcome back
              <span className="block italic normal-case text-gold">to the pass.</span>
            </h1>
            <p className="mt-5 max-w-sm text-[15px] font-light leading-[1.8] text-cream/60">
              Sign in with your administrator account to review and confirm reservations.
            </p>

            {errors.root?.message && (
              <div
                role="alert"
                className="mt-7 flex items-start gap-3 border border-error/35 bg-error/[0.08] px-4 py-3.5 text-[13px] font-light leading-relaxed text-error"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <span>{errors.root.message}</span>
              </div>
            )}

            <form noValidate onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-7">
              <div>
                <label htmlFor="admin-email" className="field-label">
                  Email address
                </label>
                <input
                  id="admin-email"
                  type="email"
                  inputMode="email"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="you@emberandspice.in"
                  className="field-line"
                  aria-invalid={errors.email ? 'true' : 'false'}
                  aria-describedby={errors.email ? 'admin-email-error' : undefined}
                  {...register('email', {
                    required: 'Please enter your email address.',
                    validate: (value) =>
                      /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim()) ||
                      'Please enter a valid email address.',
                  })}
                />
                {errors.email?.message && (
                  <p
                    id="admin-email-error"
                    role="alert"
                    className="mt-2 text-[12px] font-light text-error"
                  >
                    {errors.email.message}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="admin-password" className="field-label">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    className="field-line pr-12"
                    aria-invalid={errors.password ? 'true' : 'false'}
                    aria-describedby={errors.password ? 'admin-password-error' : undefined}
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
                    id="admin-password-error"
                    role="alert"
                    className="mt-2 text-[12px] font-light text-error"
                  >
                    {errors.password.message}
                  </p>
                )}
              </div>

              <button type="submit" disabled={isSubmitting} className="btn-primary group w-full">
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Signing in…
                  </>
                ) : (
                  <>
                    Sign in to dashboard
                    <Lock
                      className="h-3.5 w-3.5 transition-transform duration-500 ease-luxe group-hover:-translate-y-0.5"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                  </>
                )}
              </button>
            </form>

            <p className="mt-7 flex items-start gap-3 text-[11.5px] font-light leading-relaxed text-smoke">
              <Lock
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-copper"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              Sessions are protected by an httpOnly cookie and expire automatically after two
              hours. Administrator credentials are never stored in the browser.
            </p>
          </div>
        </div>

        <p className="text-center text-[9px] font-medium uppercase tracking-ultra text-smoke/50 lg:text-left">
          Ember &amp; Spice · Reservation desk
        </p>
      </main>
    </div>
  );
}
