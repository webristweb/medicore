import { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ShieldCheck, Lock, Mail, AlertCircle, Eye, EyeOff, User, Phone,
  CheckCircle2, RefreshCw, KeyRound, ArrowLeft, ExternalLink
} from 'lucide-react';
import api from '../../services/api';
import { loginSuccess } from '../../store/authSlice';
import { useToast } from '../../components/ui/Toast';
import { extractErrorMessage } from '../../utils/format';

const IS_DEV = import.meta.env.DEV;

const DEMO_ACCOUNTS = [
  { label: 'Super Admin', email: 'admin@medicore.com', pass: 'Admin@1234' },
  { label: 'Doctor', email: 'doctor@medicore.com', pass: 'Doctor@1234' },
  { label: 'Receptionist', email: 'reception@medicore.com', pass: 'Reception@1234' },
  { label: 'Pharmacist', email: 'pharmacist@medicore.com', pass: 'Pharma@1234' },
];

function getRelativeResetPath(url) {
  try {
    const parsed = new URL(url, window.location.origin);
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return url;
  }
}

export default function LoginPage({ initialMode = 'login' }) {
  const [mode, setMode] = useState(initialMode);
  const [email, setEmail] = useState(IS_DEV ? 'admin@medicore.com' : '');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSuccess, setForgotSuccess] = useState('');
  const [forgotAccountStatus, setForgotAccountStatus] = useState(''); // '' | 'not_found' | 'inactive'
  const [devResetUrl, setDevResetUrl] = useState('');
  const [regForm, setRegForm] = useState({
    first_name: '', last_name: '', username: '', email: '', phone: '', password: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [apiStatus, setApiStatus] = useState('checking'); // checking | online | offline

  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  useEffect(() => {
    setMode(initialMode);
    setError('');
    setForgotAccountStatus('');
    if (location.state?.email) {
      setEmail(location.state.email);
      setPassword('');
    }
  }, [initialMode, location.state]);

  const checkHealth = () => {
    setApiStatus('checking');
    api.get('/health/', { timeout: 5000 })
      .then((res) => {
        if (res.data?.status === 'healthy') {
          setApiStatus('online');
        } else {
          setApiStatus('offline');
        }
      })
      .catch(() => setApiStatus('offline'));
  };

  useEffect(() => {
    let active = true;
    api.get('/health/', { timeout: 5000 })
      .then((res) => {
        if (active) setApiStatus(res.data?.status === 'healthy' ? 'online' : 'offline');
      })
      .catch(() => {
        if (active) setApiStatus('offline');
      });
    return () => { active = false; };
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const response = await api.post('/auth/login/', { email: email.trim(), password });
      dispatch(loginSuccess(response.data));
      toast.success(`Welcome back, ${response.data.user?.first_name || 'User'}.`);
      navigate('/dashboard');
    } catch (err) {
      setError(extractErrorMessage(err, 'Invalid email or password. Please try again.'));
      if (!err?.response) setApiStatus('offline');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.post('/auth/register/', {
        ...regForm,
        email: regForm.email.trim(),
        username: regForm.username.trim(),
      });
      toast.success('Account created! You can now sign in.');
      setEmail(regForm.email.trim().toLowerCase());
      setPassword(regForm.password);
      setMode('login');
    } catch (err) {
      setError(extractErrorMessage(err, 'Registration failed. Please review your details.'));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    setError('');
    setForgotSuccess('');
    setForgotAccountStatus('');
    setDevResetUrl('');
    setLoading(true);
    try {
      const response = await api.post('/auth/forgot-password/', { email: forgotEmail.trim() });
      const msg = response.data?.detail || 'If an account with that email exists, a password reset link has been sent.';
      setForgotSuccess(msg);
      if (response.data?.reset_url) {
        setDevResetUrl(response.data.reset_url);
      }
      toast.success('Password reset link generated.');
    } catch (err) {
      setForgotAccountStatus(err?.response?.data?.account_status || '');
      setError(extractErrorMessage(err, 'Could not process your request. Please try again.'));
      if (!err?.response) setApiStatus('offline');
    } finally {
      setLoading(false);
    }
  };

  const openForgotMode = () => {
    setForgotEmail((email || '').trim());
    setForgotSuccess('');
    setForgotAccountStatus('');
    setDevResetUrl('');
    setError('');
    setMode('forgot');
  };

  const openRegisterWithEmail = (targetEmail) => {
    setRegForm((prev) => ({ ...prev, email: (targetEmail || '').trim().toLowerCase() }));
    setError('');
    setForgotAccountStatus('');
    setForgotSuccess('');
    setDevResetUrl('');
    setMode('register');
    if (location.pathname === '/forgot-password') {
      navigate('/login', { replace: true });
    }
  };

  const backToLogin = () => {
    setError('');
    setForgotSuccess('');
    setForgotAccountStatus('');
    setDevResetUrl('');
    setMode('login');
    if (location.pathname === '/forgot-password') {
      navigate('/login', { replace: true });
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#f4f6f9]">
      {/* Left Clean Panel */}
      <div className="hidden lg:flex lg:col-span-5 xl:col-span-6 bg-slate-900 text-white p-12 flex-col justify-between border-r border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-blue-600 flex items-center justify-center">
            <ShieldCheck className="w-6 h-6 text-white" />
          </div>
          <div>
            <p className="text-xl font-bold tracking-tight leading-none">
              Medi<span className="text-blue-400">Core</span> HMS
            </p>
            <p className="text-[11px] text-slate-400 uppercase tracking-widest mt-0.5">
              Hospital Management System
            </p>
          </div>
        </div>

        <div className="max-w-md space-y-6">
          <h1 className="text-3xl xl:text-4xl font-bold leading-snug tracking-tight">
            Clean, reliable operations for modern hospitals.
          </h1>
          <p className="text-slate-300 text-sm leading-relaxed">
            Unified workspace for patient records, OPD queues, IPD bed management, diagnostics, pharmacy stock, billing, and executive reporting.
          </p>

          <ul className="space-y-3 pt-2 border-t border-slate-800 text-sm text-slate-200">
            {[
              'Live OPD tokens, IPD bed occupancy & discharge summaries',
              '360° Patient Profiles with EMR, vitals & prescriptions',
              'Pharmacy batch tracking, expiry & low-stock alerts',
              'Partial billing, payment receipts & financial reports',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="text-xs text-slate-400 border-t border-slate-800 pt-5 flex items-center justify-between">
          <span>© 2026 MediCore Multi-Specialty Hospital</span>
          <span>JWT Secured • RBAC</span>
        </div>
      </div>

      {/* Right Auth Form */}
      <div className="lg:col-span-7 xl:col-span-6 flex items-center justify-center p-4 sm:p-10">
        <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 p-6 sm:p-8 shadow-sm">
          <div className="lg:hidden flex items-center gap-2.5 mb-5">
            <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center text-white">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900 leading-none">MediCore HMS</h1>
              <p className="text-xs text-slate-500 mt-0.5">Hospital Management System</p>
            </div>
          </div>

          <div className="flex items-start justify-between gap-2 mb-5">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                {mode === 'login'
                  ? 'Sign in to MediCore'
                  : mode === 'forgot'
                    ? 'Forgot your password?'
                    : 'Create patient account'}
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                {mode === 'login'
                  ? 'Enter your credentials to access the dashboard.'
                  : mode === 'forgot'
                    ? 'Enter your registered Gmail / email address to receive a password reset link.'
                    : 'Register a new account to book appointments.'}
              </p>
            </div>
          </div>

          {/* Live Server Status Bar */}
          {apiStatus === 'offline' && (
            <div className="mb-4 p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                  Backend API Offline
                </span>
                <button
                  type="button"
                  onClick={checkHealth}
                  className="inline-flex items-center gap-1 font-semibold text-amber-800 hover:underline"
                >
                  <RefreshCw className="w-3 h-3" /> Retry
                </button>
              </div>
              <p className="text-amber-800 leading-relaxed">
                Start the Django server first: run <code className="px-1 py-0.5 bg-amber-100 rounded font-mono text-[11px]">start_backend.bat</code> (or activate <code className="px-1 py-0.5 bg-amber-100 rounded font-mono text-[11px]">backend\venv</code> and run <code className="px-1 py-0.5 bg-amber-100 rounded font-mono text-[11px]">python manage.py runserver</code>).
              </p>
            </div>
          )}

          {apiStatus === 'online' && IS_DEV && (
            <div className="mb-4 flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-600 shrink-0" />
              API server &amp; database connected
            </div>
          )}

          {mode !== 'forgot' && (
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg mb-5">
              <button
                type="button"
                onClick={() => { setMode('login'); setError(''); }}
                className={`py-2 text-xs font-semibold rounded-md ${
                  mode === 'login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => { setMode('register'); setError(''); }}
                className={`py-2 text-xs font-semibold rounded-md ${
                  mode === 'register' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Register
              </button>
            </div>
          )}

          {error && (
            <div className="mb-4 flex items-start gap-2.5 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium leading-relaxed">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                    placeholder="name@hospital.com"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-9 pr-10 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                    placeholder="Enter your password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    aria-label="Toggle password visibility"
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 rounded-lg text-sm disabled:opacity-60"
              >
                {loading ? 'Signing in...' : 'Sign In'}
              </button>

              <button
                type="button"
                onClick={openForgotMode}
                className="w-full flex items-center justify-center gap-1.5 border border-slate-200 hover:border-blue-300 bg-slate-50 hover:bg-blue-50 text-blue-600 font-semibold py-2.5 rounded-lg text-sm transition-colors"
              >
                <KeyRound className="w-4 h-4" />
                Forgot Password?
              </button>

              {IS_DEV && (
                <div className="pt-4 border-t border-slate-200">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                    Dev Demo Accounts (Quick Fill)
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {DEMO_ACCOUNTS.map((acc) => (
                      <button
                        key={acc.email}
                        type="button"
                        onClick={() => { setEmail(acc.email); setPassword(acc.pass); }}
                        className="text-left px-3 py-2 rounded-lg border border-slate-200 hover:border-blue-500 hover:bg-blue-50/40"
                      >
                        <p className="text-xs font-semibold text-slate-800">{acc.label}</p>
                        <p className="text-[10px] text-slate-500 truncate">{acc.email}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </form>
          ) : mode === 'forgot' ? (
            <div className="space-y-4">
              {forgotSuccess ? (
                <div className="space-y-3">
                  <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium leading-relaxed">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                    <span>{forgotSuccess}</span>
                  </div>

                  {devResetUrl && (
                    <div className="p-3.5 rounded-lg bg-blue-50 border border-blue-200 text-blue-900 text-xs space-y-2.5">
                      <p className="font-semibold">
                        Dev Mode: Gmail SMTP is not configured yet
                      </p>
                      <p className="text-blue-800 leading-relaxed">
                        The reset email was logged to your Django terminal. You can open the reset page directly below:
                      </p>
                      <Link
                        to={getRelativeResetPath(devResetUrl)}
                        className="w-full inline-flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 px-3 rounded-lg text-xs transition-colors"
                      >
                        Reset Password Now
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setForgotSuccess('');
                      setDevResetUrl('');
                      setError('');
                    }}
                    className="w-full border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold py-2.5 rounded-lg text-sm transition-colors"
                  >
                    Send Another Link
                  </button>
                </div>
              ) : (
                <form onSubmit={handleForgotPassword} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Registered Email / Gmail
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="email"
                        required
                        autoComplete="email"
                        value={forgotEmail}
                        onChange={(e) => setForgotEmail(e.target.value)}
                        className="w-full pl-9 pr-4 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                        placeholder="yourname@gmail.com"
                      />
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1.5">
                      We will send a secure reset link that stays valid for 30 minutes.
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 rounded-lg text-sm disabled:opacity-60"
                  >
                    {loading ? 'Sending reset link...' : 'Send Reset Link'}
                  </button>

                  {forgotAccountStatus === 'not_found' && (
                    <button
                      type="button"
                      onClick={() => openRegisterWithEmail(forgotEmail)}
                      className="w-full border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold py-2.5 rounded-lg text-sm transition-colors"
                    >
                      Register with this Gmail
                    </button>
                  )}
                </form>
              )}

              <button
                type="button"
                onClick={backToLogin}
                className="w-full flex items-center justify-center gap-1.5 text-slate-600 hover:text-slate-900 font-semibold py-2 text-xs transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Sign In
              </button>
            </div>
          ) : (
            <form onSubmit={handleRegister} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  placeholder="First Name"
                  value={regForm.first_name}
                  onChange={(e) => setRegForm({ ...regForm, first_name: e.target.value })}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                />
                <input
                  placeholder="Last Name"
                  value={regForm.last_name}
                  onChange={(e) => setRegForm({ ...regForm, last_name: e.target.value })}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                />
              </div>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  required
                  placeholder="Username"
                  value={regForm.username}
                  onChange={(e) => setRegForm({ ...regForm, username: e.target.value })}
                  className="w-full pl-9 pr-4 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                />
              </div>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="email"
                  required
                  placeholder="Email Address"
                  value={regForm.email}
                  onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                  className="w-full pl-9 pr-4 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                />
              </div>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  placeholder="Phone Number"
                  value={regForm.phone}
                  onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                  className="w-full pl-9 pr-4 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                />
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="password"
                  required
                  minLength={8}
                  placeholder="Password (min 8 characters)"
                  value={regForm.password}
                  onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                  className="w-full pl-9 pr-4 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 rounded-lg text-sm disabled:opacity-60"
              >
                {loading ? 'Creating account...' : 'Create Account'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
