/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { CheckCircle2, AlertCircle, Loader2, Wrench, ShieldCheck, LogOut } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { AdminProvider } from './context/AdminContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { TransactionView } from './components/TransactionView';
import { ReferralView } from './components/ReferralView';
import { SupportView } from './components/SupportView';
import { SettingsView } from './components/SettingsView';
import { BottomNav } from './components/BottomNav';
import { ActionModals, ActiveModalType } from './components/ActionModals';
import { AuthPages } from './components/AuthPages';
import { AdminPortal } from './components/admin/AdminPortal';

function isAdminUrl(): boolean {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  return path.startsWith('/admin') || hash.startsWith('#/admin') || params.get('admin') === '1';
}

function AppShell({ onOpenAdmin }: { onOpenAdmin: () => void }) {
  const { state, activeTab, toast, logout } = useApp();
  const [modal, setModal] = useState<ActiveModalType>(null);

  if (!state.authReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-gradient-to-b from-[#e8f5fd] to-[#f1faf6]">
        <div className="w-12 h-12 rounded-2xl bg-white shadow-md border border-emerald-100 flex items-center justify-center mb-3">
          <Loader2 className="w-6 h-6 text-emerald-600 animate-spin" />
        </div>
        <p className="font-display font-bold text-base text-[#0B2447]">Tk Invest</p>
        <p className="text-xs text-slate-500 mt-0.5">Securing session...</p>
      </div>
    );
  }

  if (state.isAuthenticated && state.platformSettings.maintenanceMode) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-gradient-to-b from-[#e8f5fd] to-[#f1faf6]">
        <div className="w-full max-w-md bg-white rounded-3xl border border-emerald-200 shadow-xl p-6 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
            <Wrench className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-display font-extrabold text-xl text-[#0B2447]">
              {state.platformSettings.siteName} Maintenance
            </h1>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
              The member dashboard is temporarily paused for scheduled maintenance and reserve reconciliation. Your wallet funds and active plans remain safe.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2 pt-2">
            <button
              type="button"
              onClick={() => logout('login')}
              className="flex-1 py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs inline-flex items-center justify-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="flex-1 py-2.5 px-4 rounded-xl bg-[#0B2447] hover:bg-slate-800 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Admin Portal</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      {!state.isAuthenticated ? (
        <>
          <AuthPages onOpenAdmin={onOpenAdmin} />
          <AnimatePresence>
            {toast && (
              <motion.div
                initial={{ opacity: 0, y: -12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.18 }}
                className="fixed top-6 left-1/2 -translate-x-1/2 z-[60] px-4 py-2.5 rounded-2xl shadow-xl border flex items-center gap-2 text-xs sm:text-sm font-bold whitespace-nowrap bg-white text-[#0B2447] border-emerald-200"
              >
                {toast.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                )}
                <span>{toast.message}</span>
              </motion.div>
            )}
          </AnimatePresence>
        </>
      ) : (
        <div className="min-h-screen flex flex-col relative pb-18 sm:pb-24">
          {/* Subtle sky & fresh leaf ambient background matching the Tk Invest design */}
          <div className="fixed inset-0 pointer-events-none -z-10 overflow-hidden" aria-hidden="true">
            <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-emerald-200/30 blur-3xl" />
            <div className="absolute top-12 right-0 w-96 h-96 rounded-full bg-sky-200/35 blur-3xl" />
            <div className="absolute bottom-20 left-1/3 w-80 h-80 rounded-full bg-lime-200/20 blur-3xl" />
          </div>

          <Header
            onOpenWallet={() => setModal({ kind: 'wallet' })}
            onOpenMyPlans={() => setModal({ kind: 'myPlans' })}
          />

          <main className="flex-1 w-full max-w-5xl mx-auto px-2.5 sm:px-5 pt-0.5 sm:pt-1 pb-3">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              >
                {activeTab === 'home' && <HomeView onOpenModal={setModal} />}
                {activeTab === 'transaction' && <TransactionView />}
                {activeTab === 'referral' && <ReferralView />}
                {activeTab === 'support' && <SupportView />}
                {activeTab === 'settings' && <SettingsView />}
              </motion.div>
            </AnimatePresence>
          </main>

          <BottomNav />

          <ActionModals
            modal={modal}
            onClose={() => setModal(null)}
            onOpenModal={setModal}
          />

          {/* Global Toast Notification */}
          <AnimatePresence>
            {toast && (
              <motion.div
                initial={{ opacity: 0, y: -12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.18 }}
                className="fixed top-16 left-1/2 -translate-x-1/2 z-[60] px-4 py-2.5 rounded-2xl shadow-xl border flex items-center gap-2 text-xs sm:text-sm font-bold whitespace-nowrap bg-white text-[#0B2447] border-emerald-200"
              >
                {toast.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                )}
                <span>{toast.message}</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </MotionConfig>
  );
}

export default function App() {
  const [adminMode, setAdminMode] = useState<boolean>(() => isAdminUrl());

  useEffect(() => {
    const onPop = () => setAdminMode(isAdminUrl());
    window.addEventListener('popstate', onPop);
    window.addEventListener('hashchange', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('hashchange', onPop);
    };
  }, []);

  const openAdmin = () => {
    window.history.pushState({}, '', '/admin');
    setAdminMode(true);
  };

  const exitAdmin = () => {
    window.history.pushState({}, '', '/');
    setAdminMode(false);
  };

  return (
    <ErrorBoundary>
      {adminMode ? (
        <AdminProvider active={true}>
          <AdminPortal onExitAdmin={exitAdmin} />
        </AdminProvider>
      ) : (
        <AppProvider>
          <AppShell onOpenAdmin={openAdmin} />
        </AppProvider>
      )}
    </ErrorBoundary>
  );
}
