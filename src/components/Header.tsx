import React, { useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck, ChevronDown, LogOut, Settings, ShieldCheck, Wallet } from 'lucide-react';
import { useApp } from '../context/AppContext';

interface HeaderProps {
  onOpenWallet: () => void;
  onOpenMyPlans: () => void;
}

export function Header({ onOpenWallet, onOpenMyPlans }: HeaderProps) {
  const { state, setActiveTab, openAuthModal, markNotificationRead, markAllNotificationsRead, logout } = useApp();
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const unreadCount = state.notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  return (
    <header className="relative z-30 w-full pt-2 pb-1 px-2.5 sm:pt-3 sm:pb-2 sm:px-5">
      <div className="max-w-5xl mx-auto flex items-center justify-between gap-2 sm:gap-4">
        {/* Brand Logo matching Tk Invest screenshot */}
        <button
          type="button"
          onClick={() => setActiveTab('home')}
          className="flex items-center gap-2 text-left group focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded-xl p-1 -ml-1 min-w-0"
        >
          <div className="shrink-0 w-8 h-8 sm:w-11 sm:h-11 flex items-center justify-center">
            <svg viewBox="0 0 48 48" className="w-full h-full drop-shadow-sm" aria-hidden="true">
              <defs>
                <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#34d399" />
                  <stop offset="100%" stopColor="#059669" />
                </linearGradient>
                <linearGradient id="arrowGrad" x1="0" y1="1" x2="1" y2="0">
                  <stop offset="0%" stopColor="#1d4ed8" />
                  <stop offset="100%" stopColor="#0284c7" />
                </linearGradient>
              </defs>
              <rect x="6" y="30" width="7" height="12" rx="1.5" fill="url(#barGrad)" />
              <rect x="16" y="24" width="7" height="18" rx="1.5" fill="url(#barGrad)" />
              <rect x="26" y="18" width="7" height="24" rx="1.5" fill="url(#barGrad)" />
              <rect x="36" y="12" width="7" height="30" rx="1.5" fill="url(#barGrad)" />
              <path
                d="M5 24 C16 20, 27 14, 39 6 L33 5.5 M39 6 L38.5 12"
                fill="none"
                stroke="url(#arrowGrad)"
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <div className="leading-none min-w-0">
            <div className="font-display font-extrabold text-xl sm:text-[28px] tracking-tight whitespace-nowrap">
              <span className="text-[#059669]">Tk</span>{' '}
              <span className="text-[#0B2447]">Invest</span>
            </div>
            <p className="text-[9.5px] sm:text-xs font-semibold italic text-[#0B2447]/85 mt-0.5 whitespace-nowrap">
              Invest Today, Prosper Tomorrow
            </p>
          </div>
        </button>

        {/* Right Controls: Notification Bell + Profile Dropdown */}
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          {/* Notification Bell */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => {
                if (!state.isAuthenticated) {
                  openAuthModal('login');
                  return;
                }
                setNotifOpen((prev) => !prev);
                setProfileOpen(false);
              }}
              aria-label="Notifications"
              className="relative min-h-[40px] min-w-[40px] sm:min-h-[44px] sm:min-w-[44px] flex items-center justify-center rounded-full bg-white/85 hover:bg-white shadow-sm border border-emerald-100 text-slate-800 transition-transform active:scale-95 focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              <Bell className="w-4 h-4 sm:w-5 sm:h-5 fill-slate-800 text-slate-800" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[16px] h-[16px] sm:min-w-[18px] sm:h-[18px] px-1 rounded-full bg-[#e11d48] text-white text-[9px] sm:text-[10px] font-bold flex items-center justify-center shadow ring-2 ring-white tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-14 sm:top-auto sm:mt-2 sm:w-96 bg-white rounded-2xl shadow-xl border border-slate-200/80 overflow-hidden z-50">
                <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-emerald-50 to-sky-50 border-b border-slate-100">
                  <div>
                    <h3 className="font-display font-bold text-sm text-[#0B2447]">Notifications</h3>
                    <p className="text-xs text-slate-500">{unreadCount} unread alerts</p>
                  </div>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800 px-2.5 py-1.5 rounded-lg hover:bg-emerald-100/60 transition-colors"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                  {state.notifications.length === 0 ? (
                    <div className="p-6 text-center text-sm text-slate-500">No notifications yet.</div>
                  ) : (
                    state.notifications.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          markNotificationRead(item.id);
                          if (item.targetTab) setActiveTab(item.targetTab);
                          setNotifOpen(false);
                        }}
                        className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors flex items-start gap-3 ${
                          item.read ? 'opacity-75' : 'bg-emerald-50/35'
                        }`}
                      >
                        <div
                          className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                            item.read ? 'bg-slate-300' : 'bg-emerald-500'
                          }`}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-semibold text-xs text-[#0B2447] truncate">{item.title}</p>
                            <span className="text-[11px] text-slate-400 shrink-0">{item.time}</span>
                          </div>
                          <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{item.message}</p>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Profile Avatar + Chevron */}
          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => {
                if (!state.isAuthenticated) {
                  openAuthModal('login');
                  return;
                }
                setProfileOpen((prev) => !prev);
                setNotifOpen(false);
              }}
              aria-label="Account menu"
              className="min-h-[40px] sm:min-h-[44px] flex items-center gap-1 pl-0.5 pr-1.5 sm:pl-1 sm:pr-2 py-0.5 sm:py-1 rounded-full bg-white/85 hover:bg-white shadow-sm border border-emerald-200/80 transition-all active:scale-95 focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              <img
                src={state.profile.avatar}
                alt={state.profile.name}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-full object-cover border-2 border-emerald-600"
              />
              <ChevronDown className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-700" />
            </button>

            {profileOpen && (
              <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-xl border border-slate-200/80 overflow-hidden z-50">
                <div className="px-4 py-3 bg-gradient-to-r from-emerald-50 to-sky-50 border-b border-slate-100">
                  <p className="font-display font-bold text-sm text-[#0B2447] truncate">{state.profile.name}</p>
                  <p className="text-xs text-slate-500 tabular-nums">ID: {state.profile.memberId} · {state.profile.tier}</p>
                </div>
                <div className="p-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onOpenWallet();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-emerald-50 hover:text-emerald-800 rounded-xl transition-colors"
                  >
                    <Wallet className="w-4 h-4 text-emerald-600" />
                    <span>Wallet (৳{state.walletBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onOpenMyPlans();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-emerald-50 hover:text-emerald-800 rounded-xl transition-colors"
                  >
                    <ShieldCheck className="w-4 h-4 text-purple-600" />
                    <span>My Active Plans ({state.activeInvestments.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      setActiveTab('settings');
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-emerald-50 hover:text-emerald-800 rounded-xl transition-colors"
                  >
                    <Settings className="w-4 h-4 text-slate-600" />
                    <span>Account Settings</span>
                  </button>
                  <div className="my-1 border-t border-slate-100" />
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      logout('login');
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium text-rose-600 hover:bg-rose-50 rounded-xl transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
