/**
 * pages/LoginPage.jsx — User Login
 *
 * ─── What this page does ───────────────────────────────────────────────────────
 *
 *  1. Renders a glassmorphism login card with email + password fields.
 *  2. Validates fields client-side with react-hook-form (no empty submit).
 *  3. On submit → calls AuthContext.login() → which calls auth.service.login()
 *     → which POSTs to /api/auth/login → gets back user + accessToken.
 *  4. Stores access token in Axios defaults (in-memory, never localStorage).
 *  5. Navigates to the originally requested page (state.from) or / on success.
 *  6. Shows toast notification on success or server error.
 *  7. If already authenticated → redirects to / immediately.
 *
 * ─── JWT Storage Decision ─────────────────────────────────────────────────────
 *   Access token → api.defaults.headers.common['Authorization'] (heap memory)
 *     - Lives only as long as the browser tab is open.
 *     - Immune to XSS (no script can read from another script's closure).
 *     - Lost on refresh → restored silently via httpOnly refresh token cookie.
 *
 *   Refresh token → httpOnly cookie (set by backend)
 *     - Never accessible to JavaScript.
 *     - Sent automatically on every request (withCredentials: true in Axios).
 *
 * ─── react-hook-form usage ───────────────────────────────────────────────────
 *   register  → connects input to the form (no controlled state needed)
 *   handleSubmit → validates then calls onSubmit
 *   formState → { errors, isSubmitting } without extra useState
 *
 *   Why react-hook-form over manual state?
 *     - No re-render on every keystroke (uncontrolled inputs)
 *     - Built-in validation with clear error messages
 *     - isSubmitting handles the loading state automatically
 */

import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useAuth } from '../context/AuthContext.jsx';
import FormInput from '../components/ui/FormInput.jsx';
import LoadingButton from '../components/ui/LoadingButton.jsx';

const LoginPage = () => {
  const { login, isAuth } = useAuth();
  const navigate  = useNavigate();
  const location  = useLocation();

  // Where to redirect after login (preserved by ProtectedRoute)
  const from = location.state?.from?.pathname || '/';

  // ── Redirect if already logged in ─────────────────────────────────────────
  useEffect(() => {
    if (isAuth) navigate('/', { replace: true });
  }, [isAuth, navigate]);

  // ── React Hook Form ───────────────────────────────────────────────────────
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setError,
  } = useForm({
    defaultValues: { email: '', password: '' },
  });

  // ── Submit Handler ────────────────────────────────────────────────────────
  /**
   * onSubmit — Called by handleSubmit() ONLY when client validation passes.
   *
   * Error handling:
   *   Server 401 (invalid credentials) → setError on the password field
   *     so the error appears inline, not just as a toast.
   *   Server 429 (rate limited)        → toast warning.
   *   Other errors                     → generic toast error.
   *
   * Why setError for 401?
   *   Inline errors (attached to the field) are more discoverable than
   *   a toast that might be missed or auto-dismissed.
   */
  const onSubmit = async (data) => {
    try {
      await login(data);
      toast.success('Welcome back! 🎉');
      navigate(from, { replace: true });
    } catch (err) {
      const status  = err.response?.status;
      const message = err.response?.data?.message || 'Something went wrong.';

      if (status === 401) {
        setError('password', { type: 'server', message: 'Invalid email or password.' });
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

      {/* Ambient glow — decorative gradient behind the card */}
      <div className="absolute -inset-1 bg-gradient-to-r from-violet-600 to-indigo-600 rounded-2xl blur-xl opacity-20 -z-10" />

      {/* Card */}
      <div className="relative bg-slate-900/80 backdrop-blur-xl border border-slate-700/50 rounded-2xl p-8 shadow-2xl">

        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 bg-violet-500/10 border border-violet-500/20 rounded-2xl mb-4">
            <span className="text-2xl">🔐</span>
          </div>
          <h1 className="text-2xl font-bold text-white">Welcome back</h1>
          <p className="text-slate-400 text-sm mt-1">Sign in to your account to continue</p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">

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

          <div className="space-y-1">
            <FormInput
              id="password"
              label="Password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              register={register('password', {
                required: 'Password is required',
                minLength: { value: 6, message: 'Password must be at least 6 characters' },
              })}
              error={errors.password}
            />
          </div>

          <LoadingButton type="submit" isLoading={isSubmitting}>
            Sign in →
          </LoadingButton>
        </form>

        {/* Divider */}
        <div className="relative my-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-slate-700/50" />
          </div>
          <div className="relative flex justify-center">
            <span className="px-3 bg-slate-900/80 text-slate-500 text-xs">
              New to EMS?
            </span>
          </div>
        </div>

        {/* Register link */}
        <p className="text-center text-sm text-slate-400">
          Don't have an account?{' '}
          <Link
            to="/register"
            className="text-violet-400 hover:text-violet-300 font-medium transition-colors"
          >
            Create one free →
          </Link>
        </p>
      </div>
    </div>
  );
};

export default LoginPage;
