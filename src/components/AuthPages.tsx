import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { LegalDocumentTab, LegalModal } from './LegalModal';

interface AuthPagesProps {
  asModal?: boolean;
  onClose?: () => void;
  onAdminSuccess?: () => void;
}

export function AuthPages({ asModal = false, onClose, onAdminSuccess }: AuthPagesProps) {
  const { authView, setAuthView, login, loginWithGoogle, register, sendPasswordReset } = useApp();
  const [legalTab, setLegalTab] = useState<LegalDocumentTab | null>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Register fields
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');
  const [regReferral, setRegReferral] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  // Forgot password fields
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetSent, setResetSent] = useState(false);

  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const ref = params.get('ref');
      if (ref && ref.trim()) {
        setRegReferral(ref.trim().toUpperCase());
        setAuthView('register');
      }
    } catch {
      // ignore URL parsing error
    }
  }, [setAuthView]);

  useEffect(() => {
    if (!asModal || !onClose) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [asModal, onClose]);

  const switchView = (next: 'login' | 'register' | 'forgot') => {
    setErrorMsg('');
    setResetSent(false);
    setAuthView(next);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    const res = await login(email, password);
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }
    if (res.isAdmin && onAdminSuccess) {
      onAdminSuccess();
    } else {
      onClose?.();
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    setSubmitting(true);
    const res = await loginWithGoogle();
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }
    if (res.isAdmin && onAdminSuccess) {
      onAdminSuccess();
    } else {
      onClose?.();
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (regPassword !== regConfirm) {
      setErrorMsg('Passwords do not match.');
      return;
    }
    if (!acceptedTerms) {
      setErrorMsg('Please accept the Terms of Service and Investment Risk Disclosure.');
      return;
    }
    setSubmitting(true);
    const res = await register({
      name: regName,
      email: regEmail,
      phone: regPhone,
      password: regPassword,
      referralCode: regReferral,
    });
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }
    onClose?.();
  };

  const handleSendReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    const res = await sendPasswordReset(forgotEmail);
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }
    setResetSent(true);
  };

  const cardContent = (
    <>
      {/* Brand Lockup */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className={`flex items-center gap-2.5 ${asModal ? 'mb-3 justify-center' : 'mb-5'}`}
      >
        <div className="w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center">
          <svg viewBox="0 0 48 48" className="w-full h-full drop-shadow-sm" aria-hidden="true">
            <defs>
              <linearGradient id="authBarGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#34d399" />
                <stop offset="100%" stopColor="#059669" />
              </linearGradient>
              <linearGradient id="authArrowGrad" x1="0" y1="1" x2="1" y2="0">
                <stop offset="0%" stopColor="#1d4ed8" />
                <stop offset="100%" stopColor="#0284c7" />
              </linearGradient>
            </defs>
            <rect x="6" y="30" width="7" height="12" rx="1.5" fill="url(#authBarGrad)" />
            <rect x="16" y="24" width="7" height="18" rx="1.5" fill="url(#authBarGrad)" />
            <rect x="26" y="18" width="7" height="24" rx="1.5" fill="url(#authBarGrad)" />
            <rect x="36" y="12" width="7" height="30" rx="1.5" fill="url(#authBarGrad)" />
            <path
              d="M5 24 C16 20, 27 14, 39 6 L33 5.5 M39 6 L38.5 12"
              fill="none"
              stroke="url(#authArrowGrad)"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
        <div className="leading-none">
          <div className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight">
            <span className={asModal ? 'text-[#34d399]' : 'text-[#059669]'}>Tk</span>{' '}
            <span className={asModal ? 'text-white' : 'text-[#0B2447]'}>Invest</span>
          </div>
          <p className={`text-xs font-semibold italic mt-0.5 ${asModal ? 'text-emerald-100/90' : 'text-[#0B2447]/80'}`}>
            Invest Today, Prosper Tomorrow
          </p>
        </div>
      </motion.div>

      {/* Main Card */}
      <div className="relative w-full max-w-md rounded-3xl bg-white/95 backdrop-blur-md border border-emerald-200/80 shadow-[0_18px_45px_-12px_rgba(11,36,71,0.22)] overflow-hidden">
        {/* Top Tab Switcher for Login / Register */}
        <div className="flex items-center gap-1.5 bg-gradient-to-r from-emerald-50 to-sky-50 p-1.5 border-b border-emerald-100">
          <div className="flex-1 grid grid-cols-2 gap-1">
            <button
              type="button"
              onClick={() => switchView('login')}
              className={`py-2.5 rounded-2xl text-xs sm:text-sm font-display font-bold transition-all ${
                authView === 'login'
                  ? 'bg-white text-[#059669] shadow-sm'
                  : 'text-slate-600 hover:text-[#0B2447]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchView('register')}
              className={`py-2.5 rounded-2xl text-xs sm:text-sm font-display font-bold transition-all ${
                authView === 'register'
                  ? 'bg-white text-[#059669] shadow-sm'
                  : 'text-slate-600 hover:text-[#0B2447]'
              }`}
            >
              Create Account
            </button>
          </div>
          {asModal && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close sign in dialog"
              className="p-2 rounded-xl bg-white/80 hover:bg-white text-slate-500 hover:text-slate-800 border border-emerald-100 transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="p-5 sm:p-6">
          <AnimatePresence mode="wait">
            {authView === 'login' && (
              <motion.form
                key="login"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                onSubmit={handleLogin}
                className="space-y-4"
              >
                <div>
                  <h1 className="font-display font-extrabold text-xl text-[#0B2447]">Welcome Back</h1>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Sign in with your email and password to manage your wallet and allocations.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      autoComplete="email"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none text-sm"
                      required
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-slate-700">Password</label>
                    <button
                      type="button"
                      onClick={() => switchView('forgot')}
                      className="text-xs font-semibold text-[#0284c7] hover:underline"
                    >
                      Forgot Password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      autoComplete="current-password"
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none text-sm"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {errorMsg && (
                  <p className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 px-3 py-2.5 rounded-xl leading-relaxed">
                    {errorMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-[#16a34a] to-[#059669] disabled:opacity-60 text-white font-display font-bold text-sm shadow-md hover:brightness-105 active:scale-[0.99] transition-all flex items-center justify-center gap-2"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <span>Sign In</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>

                <div className="relative flex items-center py-1">
                  <div className="flex-grow border-t border-slate-200" />
                  <span className="shrink mx-3 text-[11px] font-medium text-slate-400">or</span>
                  <div className="flex-grow border-t border-slate-200" />
                </div>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleGoogleSignIn}
                  className="w-full py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-[#0B2447] font-display font-bold text-xs transition-colors flex items-center justify-center gap-2.5 shadow-xs disabled:opacity-60"
                >
                  <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                  <span>Continue with Google</span>
                </button>
              </motion.form>
            )}

            {authView === 'register' && (
              <motion.form
                key="register"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                onSubmit={handleRegister}
                className="space-y-3"
              >
                <div>
                  <h1 className="font-display font-extrabold text-xl text-[#0B2447]">Create Account</h1>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Register to receive your unique Tk Invest ID and referral code.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="Enter your full name"
                      autoComplete="name"
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 focus:border-emerald-500 outline-none text-sm"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="you@example.com"
                        autoComplete="email"
                        className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 focus:border-emerald-500 outline-none text-xs"
                        required
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile Number</label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="tel"
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value)}
                        placeholder="+880 17XXXXXXXX"
                        autoComplete="tel"
                        className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 focus:border-emerald-500 outline-none text-xs tabular-nums"
                        required
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
                    <input
                      type="password"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Min 6 characters"
                      autoComplete="new-password"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-emerald-500 outline-none text-xs"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Confirm Password</label>
                    <input
                      type="password"
                      value={regConfirm}
                      onChange={(e) => setRegConfirm(e.target.value)}
                      placeholder="Re-enter password"
                      autoComplete="new-password"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-emerald-500 outline-none text-xs"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Referral Code (Optional)</label>
                  <input
                    type="text"
                    value={regReferral}
                    onChange={(e) => setRegReferral(e.target.value)}
                    placeholder="e.g. TKI-NAME-1234"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-emerald-500 outline-none text-xs font-mono uppercase"
                  />
                </div>

                <label className="flex items-start gap-2 text-[11px] text-slate-600 leading-relaxed cursor-pointer pt-0.5">
                  <input
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(e) => setAcceptedTerms(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>
                    I agree to the{' '}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        setLegalTab('terms');
                      }}
                      className="font-bold text-emerald-700 hover:underline"
                    >
                      Terms of Service
                    </button>
                    ,{' '}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        setLegalTab('privacy');
                      }}
                      className="font-bold text-emerald-700 hover:underline"
                    >
                      Privacy Policy
                    </button>
                    , and acknowledge the{' '}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        setLegalTab('risk');
                      }}
                      className="font-bold text-emerald-700 hover:underline"
                    >
                      Risk Disclosure
                    </button>{' '}
                    that returns are variable and capital is at risk.
                  </span>
                </label>

                {errorMsg && (
                  <p className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 px-3 py-2.5 rounded-xl leading-relaxed">
                    {errorMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-[#16a34a] to-[#059669] disabled:opacity-60 text-white font-display font-bold text-sm shadow-md hover:brightness-105 active:scale-[0.99] transition-all flex items-center justify-center gap-2"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <UserPlus className="w-4 h-4" />
                      <span>Create Tk Invest Account</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleGoogleSignIn}
                  className="w-full py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-[#0B2447] font-display font-bold text-xs transition-colors flex items-center justify-center gap-2.5 disabled:opacity-60"
                >
                  <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                  <span>Sign up with Google</span>
                </button>
              </motion.form>
            )}

            {authView === 'forgot' && (
              <motion.div
                key="forgot"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-4"
              >
                <button
                  type="button"
                  onClick={() => switchView('login')}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-[#0B2447]"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Sign In</span>
                </button>

                <div>
                  <h1 className="font-display font-extrabold text-xl text-[#0B2447]">Reset Password</h1>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Enter your registered email address and we will send you a secure password reset link.
                  </p>
                </div>

                {!resetSent ? (
                  <form onSubmit={handleSendReset} className="space-y-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Registered Email Address
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="email"
                          value={forgotEmail}
                          onChange={(e) => setForgotEmail(e.target.value)}
                          placeholder="you@example.com"
                          className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-sky-500 outline-none text-sm"
                          required
                        />
                      </div>
                    </div>
                    {errorMsg && (
                      <p className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 px-3 py-2.5 rounded-xl leading-relaxed">
                        {errorMsg}
                      </p>
                    )}
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full py-3 rounded-xl bg-gradient-to-r from-[#0ea5e9] to-[#0284c7] disabled:opacity-60 text-white font-display font-bold text-sm shadow-md hover:brightness-105 transition-all flex items-center justify-center gap-2"
                    >
                      {submitting ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <>
                          <KeyRound className="w-4 h-4" />
                          <span>Send Password Reset Link</span>
                        </>
                      )}
                    </button>
                  </form>
                ) : (
                  <div className="space-y-4">
                    <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2.5 leading-relaxed">
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                      <div>
                        <p className="font-bold">Reset link dispatched</p>
                        <p className="mt-0.5">
                          Check your inbox (and spam folder) at <strong>{forgotEmail}</strong> to choose a new password, then return here to sign in.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => switchView('login')}
                      className="w-full py-3 rounded-xl bg-gradient-to-r from-[#16a34a] to-[#059669] text-white font-display font-bold text-sm shadow-md hover:brightness-105 transition-all"
                    >
                      Return to Sign In
                    </button>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>Capital at risk ·</span>
              </span>
              <button
                type="button"
                onClick={() => setLegalTab('risk')}
                className="font-semibold text-emerald-700 hover:underline"
              >
                Risk &amp; Terms
              </button>
              <button
                type="button"
                onClick={() => setLegalTab('privacy')}
                className="font-semibold text-slate-600 hover:underline"
              >
                Privacy
              </button>
            </div>
          </div>
        </div>
      </div>

      <LegalModal
        open={legalTab !== null}
        initialTab={legalTab || 'risk'}
        onClose={() => setLegalTab(null)}
      />
    </>
  );

  if (asModal) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.16 }}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose?.();
        }}
        className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-md my-auto"
        >
          {cardContent}
        </motion.div>
      </motion.div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-3 py-6 sm:py-10 relative overflow-hidden">
      {/* Ambient Tk Invest Sky & Fresh Leaf Background */}
      <div className="fixed inset-0 pointer-events-none -z-10 overflow-hidden" aria-hidden="true">
        <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-emerald-200/35 blur-3xl" />
        <div className="absolute top-12 right-0 w-96 h-96 rounded-full bg-sky-200/40 blur-3xl" />
        <div className="absolute bottom-10 left-1/3 w-80 h-80 rounded-full bg-lime-200/25 blur-3xl" />
      </div>
      {cardContent}
    </div>
  );
}
