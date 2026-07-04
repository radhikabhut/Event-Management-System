/**
 * pages/RegisterPage.jsx — New User Registration
 *
 * ─── What this page does ───────────────────────────────────────────────────────
 *
 *  1. Renders a glassmorphism registration card with name, email,
 *     password, and confirm-password fields.
 *  2. Validates ALL fields client-side with react-hook-form before submitting.
 *  3. Validates that password === confirmPassword using react-hook-form's
 *     validate option (no extra state needed).
 *  4. On submit → calls auth.service.register() → which POSTs to /api/auth/register.
 *  5. On success → calls AuthContext.login() to immediately log the user in
 *     (no "please verify your email" step — single flow UX).
 *  6. Shows password strength indicator as user types.
 *  7. If already authenticated → redirects to / immediately.
 *
 * ─── Password Strength Indicator ────────────────────────────────────────────
 *   A visual bar (weak → medium → strong) computed from the watched password.
 *   Uses react-hook-form's watch() — re-reads the field value without
 *   triggering a re-render storm (unlike a controlled onChange).
 *
 * ─── Why register() then login() in sequence? ────────────────────────────────
 *   /api/auth/register returns the user + access token just like /login.
 *   We use that token to immediately authenticate the user rather than
 *   making them go to the login page after signing up (poor UX).
 */

import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useAuth } from '../context/AuthContext.jsx';
import { register as registerUser } from '../services/auth.service.js';
import api from '../services/api.js';
import FormInput from '../components/ui/FormInput.jsx';
import LoadingButton from '../components/ui/LoadingButton.jsx';

// ─── Password Strength Helper ─────────────────────────────────────────────────
/**
 * getPasswordStrength — Returns a strength level for visual feedback.
 * Rules:
 *   weak   → < 6 chars
 *   medium → 6-9 chars OR only one character type
 *   strong → 8+ chars with uppercase + number + special char
 */
const getPasswordStrength = (password = '') => {
  if (!password) return null;
  const hasUpper   = /[A-Z]/.test(password);
  const hasNumber  = /\d/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);
  const long       = password.length >= 8;

  if (long && hasUpper && hasNumber && hasSpecial) return 'strong';
  if (password.length >= 6 && (hasUpper || hasNumber)) return 'medium';
  return 'weak';
};

const strengthConfig = {
  weak:   { label: 'Weak',   color: 'bg-red-500',    width: 'w-1/3' },
  medium: { label: 'Medium', color: 'bg-yellow-500', width: 'w-2/3' },
  strong: { label: 'Strong', color: 'bg-emerald-500',width: 'w-full' },
};

// ─── Component ────────────────────────────────────────────────────────────────
const RegisterPage = () => {
  const { login, isAuth } = useAuth();
  const navigate = useNavigate();

  // Redirect if already authenticated
  useEffect(() => {
    if (isAuth) navigate('/', { replace: true });
  }, [isAuth, navigate]);

  // ── React Hook Form ───────────────────────────────────────────────────────
  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: { name: '', email: '', password: '', confirmPassword: '' },
  });

  // watch('password') re-reads the current password value for strength + comparison
  const passwordValue = watch('password');
  const strength      = getPasswordStrength(passwordValue);
  const strengthCfg   = strength ? strengthConfig[strength] : null;

  // ── Submit Handler ────────────────────────────────────────────────────────
  /**
   * onSubmit — Register then immediately login.
   *
   * Error handling:
   *   409 Conflict → email already exists → setError on email field (inline)
   *   400          → validation error from server → show per-field or generic toast
   *   429          → rate limited → toast warning
   *   Other        → generic toast error
   */
  const onSubmit = async ({ name, email, password }) => {
    try {
      // 1. Register → returns { user, accessToken }
      const { user, accessToken } = await registerUser({ name, email, password });

      // 2. Immediately authenticate (attach token + update context)
      api.defaults.headers.common['Authorization'] = `Bearer ${accessToken}`;
      await login({ email, password });

      toast.success(`Welcome aboard, ${user.name}! 🎉`);
      navigate('/', { replace: true });

    } catch (err) {
      const status  = err.response?.status;
      const message = err.response?.data?.message || 'Registration failed.';

      if (status === 409) {
        setError('email', { type: 'server', message: 'This email is already registered.' });
      } else if (status === 400 && err.response?.data?.errors) {
        // Field-level server validation errors
        err.response.data.errors.forEach(({ field, message: msg }) => {
          setError(field, { type: 'server', message: msg });
        });
      } else if (status === 429) {
        toast.warning('Too many attempts. Please wait and try again.');
      } else {
        toast.error(message);
      }
    }
  };

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="relative">

      {/* Ambient glow */}
      <div className="absolute -inset-1 bg-gradient-to-r from-indigo-600 to-violet-600 rounded-2xl blur-xl opacity-20 -z-10" />

      {/* Card */}
      <div className="relative bg-slate-900/80 backdrop-blur-xl border border-slate-700/50 rounded-2xl p-8 shadow-2xl">

        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 bg-violet-500/10 border border-violet-500/20 rounded-2xl mb-4">
            <span className="text-2xl">✨</span>
          </div>
          <h1 className="text-2xl font-bold text-white">Create your account</h1>
          <p className="text-slate-400 text-sm mt-1">Join EMS and start discovering events</p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">

          {/* Name */}
          <FormInput
            id="name"
            label="Full name"
            type="text"
            autoComplete="name"
            placeholder="John Doe"
            register={register('name', {
              required: 'Name is required',
              minLength: { value: 2, message: 'Name must be at least 2 characters' },
              maxLength: { value: 60, message: 'Name cannot exceed 60 characters' },
            })}
            error={errors.name}
          />

          {/* Email */}
          <FormInput
            id="email"
            label="Email address"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            register={register('email', {
              required: 'Email is required',
              pattern: {
                value: /^\S+@\S+\.\S+$/,
                message: 'Enter a valid email address',
              },
            })}
            error={errors.email}
          />

          {/* Password + Strength Indicator */}
          <div className="space-y-2">
            <FormInput
              id="password"
              label="Password"
              type="password"
              autoComplete="new-password"
              placeholder="Min. 6 characters"
              register={register('password', {
                required: 'Password is required',
                minLength: { value: 6, message: 'Password must be at least 6 characters' },
              })}
              error={errors.password}
            />

            {/* Password strength bar — only visible when typing */}
            {passwordValue && strengthCfg && (
              <div className="space-y-1">
                <div className="h-1.5 w-full bg-slate-700 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${strengthCfg.color} ${strengthCfg.width}`}
                  />
                </div>
                <p className={`text-xs font-medium ${
                  strength === 'strong' ? 'text-emerald-400'
                  : strength === 'medium' ? 'text-yellow-400'
                  : 'text-red-400'
                }`}>
                  Password strength: {strengthCfg.label}
                </p>
              </div>
            )}
          </div>

          {/* Confirm Password */}
          <FormInput
            id="confirmPassword"
            label="Confirm password"
            type="password"
            autoComplete="new-password"
            placeholder="Re-enter your password"
            register={register('confirmPassword', {
              required: 'Please confirm your password',
              validate: (value) =>
                value === passwordValue || 'Passwords do not match',
            })}
            error={errors.confirmPassword}
          />

          {/* Terms notice */}
          <p className="text-xs text-slate-500 text-center px-2">
            By registering, you agree to our Terms of Service and Privacy Policy.
          </p>

          <LoadingButton type="submit" isLoading={isSubmitting}>
            Create account →
          </LoadingButton>
        </form>

        {/* Login link */}
        <div className="relative my-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-slate-700/50" />
          </div>
          <div className="relative flex justify-center">
            <span className="px-3 bg-slate-900/80 text-slate-500 text-xs">Already have an account?</span>
          </div>
        </div>

        <p className="text-center text-sm text-slate-400">
          <Link
            to="/login"
            className="text-violet-400 hover:text-violet-300 font-medium transition-colors"
          >
            ← Sign in instead
          </Link>
        </p>
      </div>
    </div>
  );
};

export default RegisterPage;
