import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ShieldCheck, Lock, Eye, EyeOff, CheckCircle2, AlertCircle,
  ArrowLeft, Loader2, KeyRound
} from 'lucide-react';
import api from '../../services/api';
import { useToast } from '../../components/ui/Toast';
import { extractErrorMessage } from '../../utils/format';

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const uid = searchParams.get('uid') || '';
  const token = searchParams.get('token') || '';

  const [status, setStatus] = useState('checking'); // checking | ready | invalid | success
  const [accountEmail, setAccountEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const navigate = useNavigate();
  const toast = useToast();

  useEffect(() => {
    let active = true;
    if (!uid || !token) {
      setStatus('invalid');
      setError('Password reset link is incomplete or missing required parameters.');
      return () => { active = false; };
    }

    api
      .get('/auth/reset-password/validate/', { params: { uid, token } })
      .then((res) => {
        if (!active) return;
        setAccountEmail(res.data?.email || '');
        setStatus('ready');
      })
      .catch((err) => {
        if (!active) return;
        setError(
          extractErrorMessage(
            err,
            'This password reset link is invalid or has expired. Please request a new one.'
          )
        );
        setStatus('invalid');
      });

    return () => { active = false; };
  }, [uid, token]);

  const minLengthOk = newPassword.length >= 8;
  const passwordsMatch = confirmPassword.length > 0 && newPassword === confirmPassword;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!minLengthOk) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirm password do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await api.post('/auth/reset-password/', {
        uid,
        token,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      setStatus('success');
      toast.success('Password reset successfully! Please sign in.');
    } catch (err) {
      setError(
        extractErrorMessage(
          err,
          'Could not reset password. Your link may have expired or the password is too common.'
        )
      );
    } finally {
      setSubmitting(false);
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
            Secure account recovery in seconds.
          </h1>
          <p className="text-slate-300 text-sm leading-relaxed">
            Choose a strong new password to regain instant access to your MediCore HMS workspace.
          </p>
          <ul className="space-y-3 pt-2 border-t border-slate-800 text-sm text-slate-200">
            {[
              'Single-use cryptographic reset token',
              'Links automatically expire after 30 minutes',
              'Enforced password strength validation',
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

      {/* Right Reset Form */}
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

          <div className="mb-5">
            <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center mb-3">
              <KeyRound className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-bold text-slate-900">
              {status === 'success' ? 'Password updated!' : 'Set a new password'}
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              {status === 'ready' && accountEmail
                ? `Resetting password for ${accountEmail}`
                : status === 'success'
                  ? 'Your password has been changed successfully.'
                  : status === 'invalid'
                    ? 'We could not verify this reset link.'
                    : 'Verifying your password reset link...'}
            </p>
          </div>

          {status === 'checking' && (
            <div className="py-8 flex flex-col items-center justify-center gap-3 text-slate-500 text-sm">
              <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
              <span>Checking reset link validity...</span>
            </div>
          )}

          {status === 'invalid' && (
            <div className="space-y-4">
              <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium leading-relaxed">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
              <Link
                to="/forgot-password"
                className="w-full inline-flex items-center justify-center bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 rounded-lg text-sm transition-colors"
              >
                Request a New Reset Link
              </Link>
              <Link
                to="/login"
                className="w-full flex items-center justify-center gap-1.5 text-slate-600 hover:text-slate-900 font-semibold py-2 text-xs transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Sign In
              </Link>
            </div>
          )}

          {status === 'ready' && (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="flex items-start gap-2.5 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium leading-relaxed">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">New Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type={showNewPass ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full pl-9 pr-10 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                    placeholder="Enter new password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPass(!showNewPass)}
                    aria-label="Toggle new password visibility"
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                  >
                    {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Confirm New Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type={showConfirmPass ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full pl-9 pr-10 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                    placeholder="Re-enter new password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPass(!showConfirmPass)}
                    aria-label="Toggle confirm password visibility"
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                  >
                    {showConfirmPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1 text-xs">
                <p className={`flex items-center gap-1.5 ${minLengthOk ? 'text-emerald-600' : 'text-slate-400'}`}>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  At least 8 characters
                </p>
                <p className={`flex items-center gap-1.5 ${passwordsMatch ? 'text-emerald-600' : 'text-slate-400'}`}>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Passwords match
                </p>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 rounded-lg text-sm disabled:opacity-60"
              >
                {submitting ? 'Updating password...' : 'Reset Password'}
              </button>

              <Link
                to="/login"
                className="w-full flex items-center justify-center gap-1.5 text-slate-600 hover:text-slate-900 font-semibold py-2 text-xs transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Sign In
              </Link>
            </form>
          )}

          {status === 'success' && (
            <div className="space-y-4">
              <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium leading-relaxed">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                <span>
                  You can now sign in to your MediCore HMS account using your new password.
                </span>
              </div>
              <button
                type="button"
                onClick={() => navigate('/login', { replace: true, state: { email: accountEmail } })}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 rounded-lg text-sm"
              >
                Go to Sign In
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
