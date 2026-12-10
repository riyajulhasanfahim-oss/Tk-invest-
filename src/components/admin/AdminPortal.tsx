import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowDownCircle,
  ArrowLeft,
  ArrowUpCircle,
  CheckCircle2,
  Coins,
  ExternalLink,
  LayoutDashboard,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Menu,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Users,
  X,
} from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import { AdminOverview } from './AdminOverview';
import { AdminUsersTab } from './AdminUsersTab';
import { AdminDepositsTab, AdminWithdrawalsTab } from './AdminTransactionsTabs';
import { AdminInvestmentsTab } from './AdminInvestmentsTab';
import { AdminManagementTab } from './AdminManagementTab';

type AdminTab = 'overview' | 'users' | 'deposits' | 'withdrawals' | 'investments' | 'management';

interface AdminPortalProps {
  onExitAdmin: () => void;
}

export function AdminPortal({ onExitAdmin }: AdminPortalProps) {
  const {
    authReady,
    checkingAuth,
    adminUser,
    isAuthorizedAdmin,
    accessError,
    verificationNeeded,
    toast,
    depositRequests,
    withdrawRequests,
    tickets,
    adminLoginWithEmail,
    adminLoginWithGoogle,
    resendAdminVerification,
    adminLogout,
  } = useAdmin();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const pendingDepositsCount = depositRequests.filter((d) => d.status === 'Pending').length;
  const pendingWithdrawsCount = withdrawRequests.filter((w) => w.status === 'Pending').length;
  const openTicketsCount = tickets.filter((t) => t.status === 'Open').length;

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    await adminLoginWithEmail(email, password);
    setSubmitting(false);
  };

  const handleGoogleLogin = async () => {
    setSubmitting(true);
    await adminLoginWithGoogle();
    setSubmitting(false);
  };

  if (!authReady || checkingAuth) {
    return (
      <div className="min-h-screen bg-[#07162c] flex flex-col items-center justify-center p-4 text-white">
        <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center mb-3">
          <Loader2 className="w-6 h-6 text-emerald-400 animate-spin" />
        </div>
        <p className="font-display font-bold text-base">Tk Invest Admin Security</p>
        <p className="text-xs text-slate-400 mt-1">Verifying server authorization...</p>
      </div>
    );
  }

  // Dedicated Secure Admin Login & Unauthorized Gate
  if (!adminUser || !isAuthorizedAdmin) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#07162c] via-[#0B2447] to-[#06362c] flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200/80 overflow-hidden">
          <div className="bg-gradient-to-r from-[#0B2447] to-[#064e3b] px-6 py-5 text-white">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5 text-emerald-300" />
                </div>
                <div>
                  <h1 className="font-display font-extrabold text-lg">Tk Invest Admin Portal</h1>
                  <p className="text-[11px] text-emerald-200">Server-Verified Administration Console</p>
                </div>
              </div>
            </div>
          </div>

          <div className="p-6 space-y-4">
            {adminUser && !isAuthorizedAdmin && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800 space-y-2">
                <div className="flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">Authorization Required</p>
                    <p className="mt-0.5 leading-relaxed">
                      Signed in as <strong>{adminUser.email}</strong>.{' '}
                      {accessError || 'This account is not listed as an administrator.'}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {verificationNeeded && (
                    <button
                      type="button"
                      onClick={resendAdminVerification}
                      className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px]"
                    >
                      Resend Verification Email
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={adminLogout}
                    className="px-3 py-1.5 rounded-lg bg-white border border-rose-200 text-rose-700 hover:bg-rose-100 font-bold text-[11px]"
                  >
                    Sign Out &amp; Switch Account
                  </button>
                </div>
              </div>
            )}

            <form onSubmit={handleLoginSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Administrator Email</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@tkinvest.bd"
                    autoComplete="email"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-emerald-500 outline-none text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter administrator password"
                    autoComplete="current-password"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-emerald-500 outline-none text-sm"
                  />
                </div>
              </div>

              {accessError && !adminUser && (
                <p className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 px-3 py-2 rounded-xl">
                  {accessError}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-[#0B2447] to-[#059669] hover:brightness-105 disabled:opacity-60 text-white font-display font-bold text-sm shadow-md flex items-center justify-center gap-2"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                <span>Authenticate Admin Session</span>
              </button>
            </form>

            <div className="relative flex items-center py-0.5">
              <div className="flex-grow border-t border-slate-200" />
              <span className="shrink mx-3 text-[11px] text-slate-400">or</span>
              <div className="flex-grow border-t border-slate-200" />
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={handleGoogleLogin}
              className="w-full py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-[#0B2447] font-display font-bold text-xs flex items-center justify-center gap-2.5 shadow-xs"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
                <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
                <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
              </svg>
              <span>Sign In with Authorized Google Account</span>
            </button>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={onExitAdmin}
                className="inline-flex items-center gap-1.5 font-bold text-slate-600 hover:text-[#0B2447]"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Return to Member App</span>
              </button>
              <span className="text-[11px] text-slate-400">Rules-Enforced</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const navItems: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }[] = [
    { id: 'overview', label: 'Overview & Reports', icon: LayoutDashboard },
    { id: 'users', label: 'User Management', icon: Users },
    { id: 'deposits', label: 'Deposits', icon: ArrowDownCircle, badge: pendingDepositsCount },
    { id: 'withdrawals', label: 'Withdrawals', icon: ArrowUpCircle, badge: pendingWithdrawsCount },
    { id: 'investments', label: 'Investments & Plans', icon: Coins },
    { id: 'management', label: 'Operations & Logs', icon: Sliders, badge: openTicketsCount },
  ];

  const activeTitle = navItems.find((n) => n.id === tab)?.label || 'Admin Dashboard';

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col lg:flex-row">
      {/* Sidebar Desktop + Mobile Drawer */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-[#0B2447] text-white flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-emerald-300" />
            </div>
            <div>
              <p className="font-display font-extrabold text-sm leading-tight">Tk Invest</p>
              <p className="text-[10px] text-emerald-300 font-semibold">Admin Control Center</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 rounded-lg bg-white/10 text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center justify-between transition-colors ${
                  active
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="px-2 py-0.5 rounded-md bg-amber-400 text-[#0B2447] text-[10px] font-extrabold tabular-nums">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3.5 border-t border-white/10 space-y-2 text-xs">
          <div className="px-3 py-2 rounded-xl bg-white/5 border border-white/10">
            <p className="text-[10px] text-slate-400">Authenticated Admin</p>
            <p className="font-semibold text-white truncate">{adminUser.email}</p>
          </div>
          <button
            type="button"
            onClick={onExitAdmin}
            className="w-full py-2 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-slate-100 font-semibold flex items-center justify-center gap-1.5"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Open Member Site</span>
          </button>
          <button
            type="button"
            onClick={async () => {
              await adminLogout();
              onExitAdmin();
            }}
            className="w-full py-2 px-3 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 font-semibold flex items-center justify-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0B2447]"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div>
              <h2 className="font-display font-extrabold text-base sm:text-lg text-[#0B2447]">{activeTitle}</h2>
              <p className="text-[11px] text-slate-500 hidden sm:block">
                Real-time Firestore administration · Every action is logged
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {pendingDepositsCount > 0 && (
              <button
                type="button"
                onClick={() => setTab('deposits')}
                className="px-2.5 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold"
              >
                {pendingDepositsCount} Pending Deposit{pendingDepositsCount > 1 ? 's' : ''}
              </button>
            )}
            {pendingWithdrawsCount > 0 && (
              <button
                type="button"
                onClick={() => setTab('withdrawals')}
                className="px-2.5 py-1.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-800 text-[11px] font-bold"
              >
                {pendingWithdrawsCount} Pending Payout{pendingWithdrawsCount > 1 ? 's' : ''}
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {tab === 'overview' && (
            <AdminOverview
              onNavigate={(next) => setTab(next)}
            />
          )}
          {tab === 'users' && <AdminUsersTab />}
          {tab === 'deposits' && <AdminDepositsTab />}
          {tab === 'withdrawals' && <AdminWithdrawalsTab />}
          {tab === 'investments' && <AdminInvestmentsTab />}
          {tab === 'management' && <AdminManagementTab />}
        </main>
      </div>

      {/* Admin Toast */}
      {toast && (
        <div className="fixed top-5 right-5 z-[60] px-4 py-2.5 rounded-2xl shadow-xl border bg-white text-[#0B2447] border-emerald-200 flex items-center gap-2 text-xs font-bold">
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
