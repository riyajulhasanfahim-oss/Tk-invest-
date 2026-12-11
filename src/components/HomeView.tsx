import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUpFromLine,
  BarChart3,
  BadgeCheck,
  Calculator,
  Crown,
  Diamond,
  FileText,
  Headset,
  Home as HomeIcon,
  Info,
  Layers,
  Lock,
  MapPin,
  Megaphone,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ASSETS_DATA, INVESTMENT_PLANS, formatDailyEarningRange } from '../data/initialData';
import { ActiveModalType } from './ActionModals';
import { LegalDocumentTab, LegalModal } from './LegalModal';
import { LiveTradingChart } from './LiveTradingChart';

interface HomeViewProps {
  onOpenModal: (modal: ActiveModalType) => void;
}

export function HomeView({ onOpenModal }: HomeViewProps) {
  const { state, setActiveTab, openAuthModal } = useApp();
  const [legalTab, setLegalTab] = useState<LegalDocumentTab | null>(null);
  const activePlans = state.plans.length > 0 ? state.plans : INVESTMENT_PLANS;
  const featuredPlans = activePlans.slice(0, 2);
  const morePlans = activePlans.filter((p) => !featuredPlans.some((f) => f.id === p.id));
  const [estimatorPlanId, setEstimatorPlanId] = useState<string>(
    morePlans[0]?.id || activePlans[0]?.id || 'starter-gold'
  );
  const selectedEstimatorPlan =
    activePlans.find((p) => p.id === estimatorPlanId) || activePlans[0];

  const maturedCount = state.activeInvestments.filter((i) => i.status === 'Matured').length;

  const requireAuth = (fn: () => void) => {
    if (!state.isAuthenticated) {
      openAuthModal('login');
      return;
    }
    fn();
  };

  return (
    <div className="space-y-2.5 sm:space-y-4">
      {state.profile.blocked && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs text-rose-800">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
            <p className="font-semibold truncate">
              Your account access is restricted by administration. Financial actions are paused.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('support')}
            className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold shrink-0"
          >
            Support
          </button>
        </div>
      )}

      {state.banners.length > 0 && (
        <div className="space-y-1.5">
          {state.banners.slice(0, 2).map((banner) => (
            <div
              key={banner.id}
              className={`rounded-2xl px-3.5 py-2 border flex items-center gap-2.5 text-xs ${
                banner.tone === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : banner.tone === 'warning'
                  ? 'bg-amber-50 border-amber-200 text-amber-950'
                  : 'bg-sky-50 border-sky-200 text-sky-950'
              }`}
            >
              <Megaphone className="w-3.5 h-3.5 shrink-0" />
              <span className="px-1.5 py-0.5 rounded-md bg-white/80 text-[10px] font-bold shrink-0">
                {banner.badge}
              </span>
              <p className="truncate">
                <strong className="font-bold">{banner.title}:</strong> {banner.message}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* 1. Profile & Wallet Hero Card (Side-by-side even on mobile for compact above-the-fold fit) */}
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        onClick={() => {
          if (!state.isAuthenticated) openAuthModal('login');
        }}
        aria-label="Member profile and wallet summary"
        className={`relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-br from-[#eefcf2] via-[#f7fdf9] to-[#e4f8eb] border border-emerald-200/80 shadow-[0_8px_28px_-6px_rgba(16,185,129,0.16)] p-2.5 sm:p-5 ${!state.isAuthenticated ? 'cursor-pointer' : ''}`}
      >
        {/* Subtle decorative corner leaf flourishes */}
        <svg
          viewBox="0 0 120 120"
          className="absolute -top-3 -left-3 w-16 h-16 sm:w-20 sm:h-20 text-emerald-500/20 pointer-events-none"
          aria-hidden="true"
        >
          <path d="M10,90 C10,30 50,10 100,10 C80,50 60,80 10,90 Z" fill="currentColor" />
        </svg>
        <svg
          viewBox="0 0 120 120"
          className="absolute -bottom-4 -right-3 w-20 h-20 sm:w-24 sm:h-24 text-emerald-500/15 pointer-events-none rotate-180"
          aria-hidden="true"
        >
          <path d="M10,90 C10,30 50,10 100,10 C80,50 60,80 10,90 Z" fill="currentColor" />
        </svg>

        <div className="relative z-10 grid grid-cols-12 gap-2 sm:gap-5 items-center">
          {/* Left: User Identity */}
          <div className="col-span-6 sm:col-span-7 flex items-center gap-2 sm:gap-4 min-w-0">
            <div className="relative shrink-0">
              <div className="w-12 h-12 sm:w-22 sm:h-22 rounded-full p-0.5 sm:p-1 bg-white shadow-sm ring-2 ring-emerald-600">
                <img
                  src={state.profile.avatar}
                  alt={state.profile.name}
                  className="w-full h-full rounded-full object-cover"
                />
              </div>
            </div>

            <div className="min-w-0 flex-1">
              <div className="inline-flex items-center gap-1 px-1.5 sm:px-3 py-0.5 rounded-full bg-gradient-to-r from-[#fcd34d] to-[#f59e0b] text-[#3b2302] text-[9px] sm:text-xs font-bold shadow-xs whitespace-nowrap">
                <Crown className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 fill-amber-900/80 shrink-0" />
                <span>{state.profile.tier}</span>
              </div>

              <div className="flex items-center gap-1 mt-1">
                <h1 className="font-display font-extrabold text-[13px] sm:text-xl text-[#0B2447] truncate">
                  {state.profile.name}
                </h1>
                {state.profile.verified && (
                  <BadgeCheck className="w-3.5 h-3.5 sm:w-5 sm:h-5 text-[#1d9bf0] fill-[#1d9bf0] stroke-white shrink-0" />
                )}
              </div>

              <p className="text-[10px] sm:text-sm font-semibold text-slate-700 mt-0.5 tabular-nums truncate">
                ID: {state.profile.memberId}
              </p>
            </div>
          </div>

          {/* Right: Wallet Sub-Panel */}
          <div className="col-span-6 sm:col-span-5 rounded-xl sm:rounded-2xl bg-gradient-to-br from-[#f3fcf5] to-white border border-emerald-200/70 shadow-sm p-2 sm:p-4 flex items-center gap-1.5 sm:gap-3">
            <div className="w-10 h-10 sm:w-20 sm:h-20 shrink-0 rounded-xl sm:rounded-2xl bg-[#eaf9ee] flex items-center justify-center p-1 sm:p-1.5">
              <img
                src="/assets/crops/wallet.png"
                alt="Wallet"
                className="w-full h-full object-contain drop-shadow-sm"
              />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[9.5px] sm:text-xs font-bold text-[#0B2447] whitespace-nowrap">Wallet Balance</p>
              <p className="font-display font-extrabold text-sm sm:text-[26px] text-[#059669] leading-tight mt-0.5 tabular-nums whitespace-nowrap">
                ৳ {state.walletBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </p>
              <button
                type="button"
                onClick={() => onOpenModal({ kind: 'wallet' })}
                className="mt-1 sm:mt-2 inline-flex items-center justify-center gap-1 px-2.5 sm:px-4 py-1 sm:py-1.5 rounded-full bg-gradient-to-r from-[#16a34a] to-[#059669] hover:brightness-105 text-white text-[10px] sm:text-xs font-bold shadow-sm active:scale-95 transition-all whitespace-nowrap"
              >
                <span>View Wallet</span>
                <ArrowRight className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </motion.section>

      {/* 2. Quick Action Grid (Single 4-Column Row on Mobile & Desktop) */}
      <section aria-label="Quick wallet and plan actions" className="grid grid-cols-4 gap-1.5 sm:gap-3.5">
        <button
          type="button"
          onClick={() => onOpenModal({ kind: 'deposit' })}
          className="action-tile-shine rounded-xl sm:rounded-2xl bg-gradient-to-b from-[#22c55e] to-[#047857] text-white py-2 px-1 sm:p-4 shadow-md hover:-translate-y-0.5 active:scale-[0.97] transition-all flex flex-col items-center justify-center text-center min-h-[68px] sm:min-h-[100px]"
        >
          <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-white/15 flex items-center justify-center mb-1">
            <ArrowDownToLine className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.5]" />
          </div>
          <span className="font-display font-bold text-[11px] sm:text-base leading-tight whitespace-nowrap">Deposit</span>
          <span className="text-[9px] sm:text-[11px] text-emerald-50/90 mt-0.5 whitespace-nowrap">Add Money</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenModal({ kind: 'withdraw' })}
          className="action-tile-shine rounded-xl sm:rounded-2xl bg-gradient-to-b from-[#38bdf8] to-[#0369a1] text-white py-2 px-1 sm:p-4 shadow-md hover:-translate-y-0.5 active:scale-[0.97] transition-all flex flex-col items-center justify-center text-center min-h-[68px] sm:min-h-[100px]"
        >
          <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-white/15 flex items-center justify-center mb-1">
            <ArrowUpFromLine className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.5]" />
          </div>
          <span className="font-display font-bold text-[11px] sm:text-base leading-tight whitespace-nowrap">Withdraw</span>
          <span className="text-[9px] sm:text-[11px] text-sky-50/90 mt-0.5 whitespace-nowrap">Get Money</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenModal({ kind: 'myPlans' })}
          className="relative action-tile-shine rounded-xl sm:rounded-2xl bg-gradient-to-b from-[#c084fc] to-[#6d28d9] text-white py-2 px-1 sm:p-4 shadow-md hover:-translate-y-0.5 active:scale-[0.97] transition-all flex flex-col items-center justify-center text-center min-h-[68px] sm:min-h-[100px]"
        >
          {maturedCount > 0 && (
            <span className="absolute top-1 right-1 sm:top-2 sm:right-2 px-1 sm:px-1.5 py-0.5 rounded-full bg-amber-300 text-amber-950 text-[8px] sm:text-[10px] font-extrabold shadow-xs leading-none">
              {maturedCount}
            </span>
          )}
          <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-white/15 flex items-center justify-center mb-1">
            <FileText className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.5]" />
          </div>
          <span className="font-display font-bold text-[11px] sm:text-base leading-tight whitespace-nowrap">My Plans</span>
          <span className="text-[9px] sm:text-[11px] text-purple-50/90 mt-0.5 whitespace-nowrap">View Plans</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenModal({ kind: 'myEarnings' })}
          className="action-tile-shine rounded-xl sm:rounded-2xl bg-gradient-to-b from-[#fbbf24] to-[#ea580c] text-white py-2 px-1 sm:p-4 shadow-md hover:-translate-y-0.5 active:scale-[0.97] transition-all flex flex-col items-center justify-center text-center min-h-[68px] sm:min-h-[100px]"
        >
          <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-white/15 flex items-center justify-center mb-1">
            <TrendingUp className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.5]" />
          </div>
          <span className="font-display font-bold text-[11px] sm:text-base leading-tight whitespace-nowrap">My Earnings</span>
          <span className="text-[9px] sm:text-[11px] text-amber-50/90 mt-0.5 whitespace-nowrap">Total Income</span>
        </button>
      </section>

      {/* 3. Our Investment Plans (Transparent variable estimates, terms & risks) */}
      <section
        aria-label="Our Investment Plans"
        onClick={() => {
          if (!state.isAuthenticated) openAuthModal('login');
        }}
        className="space-y-2 sm:space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="relative inline-flex items-center gap-1.5 sm:gap-2.5 pl-2.5 pr-4 py-1.5 sm:pl-3.5 sm:pr-7 sm:py-2 rounded-l-xl sm:rounded-l-2xl rounded-tr-2xl sm:rounded-tr-3xl rounded-br-md bg-gradient-to-r from-[#047857] via-[#10b981] to-[#22c55e] text-white shadow-sm">
            <Diamond className="w-4 h-4 sm:w-5 sm:h-5 text-sky-200 fill-sky-300/80 shrink-0" />
            <h2 className="font-display font-bold text-xs sm:text-lg tracking-tight whitespace-nowrap">
              Our Investment Plans
            </h2>
          </div>

          <button
            type="button"
            onClick={() => onOpenModal({ kind: 'allPlans' })}
            className="inline-flex items-center gap-1 px-3 py-1.5 sm:px-4 sm:py-2 rounded-full bg-gradient-to-r from-[#ecfccb] to-[#bef264] hover:brightness-95 border border-lime-400 text-[#0B2447] text-[11px] sm:text-sm font-bold shadow-xs transition-all shrink-0 whitespace-nowrap"
          >
            <span>See All</span>
            <ArrowRight className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:gap-3.5">
          {featuredPlans.map((plan) => (
            <div
              key={plan.id}
              className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-br from-[#e7f7ff] via-[#f6fcff] to-[#e9fbe9] border border-emerald-200/80 shadow-sm hover:shadow-md transition-shadow p-2.5 sm:p-5 min-h-[150px] sm:min-h-[205px] flex items-center justify-between"
            >
              {/* Diagonal Popular Ribbon */}
              {plan.popular && (
                <div className="absolute top-2.5 -left-8 sm:top-3.5 sm:-left-8 w-28 sm:w-32 -rotate-45 bg-gradient-to-r from-[#16a34a] to-[#22c55e] text-white text-center text-[9px] sm:text-[11px] font-bold py-0.5 sm:py-1 shadow-sm z-20">
                  Popular
                </div>
              )}

              {/* Left Plan Info */}
              <div className={`relative z-10 flex flex-col items-start min-w-0 ${plan.popular ? 'pt-2.5 sm:pt-3.5' : ''}`}>
                <span className="text-[9px] sm:text-[11px] font-bold uppercase tracking-wide text-slate-500 leading-none">
                  Package Price
                </span>
                <p className="font-display font-extrabold text-xl sm:text-[32px] text-[#0B2447] leading-none mt-0.5 tabular-nums">
                  ৳{plan.investAmount.toLocaleString()}
                </p>
                <p className="font-display font-bold text-[10.5px] sm:text-sm text-[#0B2447] mt-1 line-clamp-1">
                  {plan.title}
                </p>

                <div
                  title="Estimated variable daily earning — not guaranteed"
                  className="mt-1.5 sm:mt-2 px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full bg-gradient-to-r from-[#16a34a] to-[#10b981] text-white font-display font-bold text-[9.5px] sm:text-xs shadow-sm tabular-nums whitespace-nowrap"
                >
                  Daily Earning: {formatDailyEarningRange(plan)}
                </div>

                <button
                  type="button"
                  onClick={() => onOpenModal({ kind: 'invest', plan })}
                  className="mt-2 sm:mt-3 inline-flex items-center gap-1 px-2.5 sm:px-4 py-1 sm:py-1.5 rounded-full bg-white/95 hover:bg-emerald-600 text-[#0B2447] hover:text-white border-[1.5px] sm:border-2 border-[#16a34a] text-[10px] sm:text-xs font-bold shadow-xs active:scale-95 transition-colors whitespace-nowrap"
                >
                  <span>Terms &amp; Invest</span>
                  <ArrowRight className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5" />
                </button>
              </div>

              {/* Right Illustration */}
              <div className="absolute right-0 bottom-0 top-1 w-[44%] sm:relative sm:w-44 sm:h-40 shrink-0 pointer-events-none">
                <img
                  src={plan.image}
                  alt={plan.title}
                  decoding="async"
                  className="w-full h-full object-contain object-right-bottom rounded-2xl"
                  style={{
                    maskImage: 'linear-gradient(to right, transparent 0%, black 24%, black 100%)',
                    WebkitMaskImage: 'linear-gradient(to right, transparent 0%, black 24%, black 100%)',
                  }}
                />
              </div>
            </div>
          ))}
        </div>

        <p className="flex flex-wrap items-center gap-1 text-[10px] sm:text-xs text-slate-500 px-1">
          <Info className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
          <span>Returns are variable market estimates, not guaranteed.</span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              requireAuth(() => setLegalTab('risk'));
            }}
            className="font-bold text-emerald-700 hover:underline"
          >
            Risk Disclosure &amp; Terms
          </button>
        </p>
      </section>

      {/* 4. Our Assets (4-Column Row on Mobile & Desktop) */}
      <section
        aria-label="Our Assets"
        onClick={() => {
          if (!state.isAuthenticated) openAuthModal('login');
        }}
        className="space-y-2 sm:space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="relative inline-flex items-center gap-1.5 sm:gap-2.5 pl-2.5 pr-4 py-1.5 sm:pl-3.5 sm:pr-7 sm:py-2 rounded-l-xl sm:rounded-l-2xl rounded-tr-2xl sm:rounded-tr-3xl rounded-br-md bg-gradient-to-r from-[#047857] via-[#10b981] to-[#22c55e] text-white shadow-sm">
            <BarChart3 className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300 shrink-0" />
            <h2 className="font-display font-bold text-xs sm:text-lg tracking-tight whitespace-nowrap">Our Assets</h2>
          </div>

          <button
            type="button"
            onClick={() => onOpenModal({ kind: 'assets', selectedAssetId: 'gold' })}
            className="inline-flex items-center gap-1 px-3 py-1.5 sm:px-4 sm:py-2 rounded-full bg-gradient-to-r from-[#16a34a] to-[#047857] hover:brightness-105 text-white text-[11px] sm:text-sm font-bold shadow-sm transition-all shrink-0 whitespace-nowrap"
          >
            <span>More Info</span>
            <ArrowRight className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1.5 sm:gap-3.5">
          {ASSETS_DATA.map((asset) => {
            const AssetIcon =
              asset.id === 'land'
                ? MapPin
                : asset.id === 'flat'
                ? HomeIcon
                : BarChart3;

            return (
              <button
                key={asset.id}
                type="button"
                onClick={() => onOpenModal({ kind: 'assets', selectedAssetId: asset.id })}
                className="group relative overflow-hidden rounded-xl sm:rounded-2xl bg-white border border-emerald-200/80 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all text-left"
              >
                <div className="h-14 sm:h-28 w-full overflow-hidden">
                  <img
                    src={asset.image}
                    alt={asset.name}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="bg-gradient-to-r from-[#15803d] to-[#16a34a] text-white py-1 sm:py-2 px-1 sm:px-3 flex items-center justify-center gap-1 sm:gap-1.5 font-display font-bold text-[10px] sm:text-sm">
                  {asset.id === 'gold' ? (
                    <span className="inline-block w-2.5 h-2 sm:w-4 sm:h-3 rounded-xs bg-amber-300 border border-amber-500 shrink-0" aria-hidden="true" />
                  ) : asset.id === 'silver' ? (
                    <span className="inline-block w-2.5 h-2 sm:w-4 sm:h-3 rounded-xs bg-slate-200 border border-slate-400 shrink-0" aria-hidden="true" />
                  ) : (
                    <AssetIcon className="w-3 h-3 sm:w-4 sm:h-4 fill-white/20 shrink-0" />
                  )}
                  <span className="truncate">{asset.name}</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 5. Refer & Earn Banner */}
      <section
        aria-label="Refer and Earn"
        onClick={() => {
          if (!state.isAuthenticated) openAuthModal('login');
        }}
      >
        <div className={`relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-r from-[#e3f4fe] via-[#f1fbff] to-[#16a34a] border border-emerald-200/80 shadow-sm p-2.5 sm:p-4 flex items-center justify-between gap-2 sm:gap-3 ${!state.isAuthenticated ? 'cursor-pointer' : ''}`}>
          <div
            className="absolute right-0 top-0 bottom-0 w-1/3 bg-gradient-to-l from-[#15803d] via-[#16a34a] to-transparent pointer-events-none"
            aria-hidden="true"
          />
          <div
            className="hidden sm:block absolute right-10 -bottom-8 w-44 h-24 rounded-full bg-amber-300/35 pointer-events-none"
            aria-hidden="true"
          />

          <div className="relative z-10 flex items-center gap-2.5 sm:gap-5 min-w-0">
            <img
              src="/assets/crops/gift_box.png"
              alt="Refer and Earn Gift Box"
              loading="lazy"
              decoding="async"
              className="w-14 h-12 sm:w-28 sm:h-20 object-contain rounded-xl shrink-0"
            />
            <div className="min-w-0">
              <h2 className="font-display font-extrabold text-base sm:text-2xl text-[#064e3b] leading-tight truncate">
                Refer &amp; Earn
              </h2>
              <p className="text-[10.5px] sm:text-sm font-bold text-[#0B2447] mt-0.5 truncate">
                Invite Friends &amp; Get Bonus
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              requireAuth(() => setActiveTab('referral'));
            }}
            className="relative z-10 inline-flex items-center justify-center gap-1 sm:gap-2 px-3 py-2 sm:px-5 sm:py-2.5 rounded-full bg-gradient-to-r from-[#ecfccb] via-[#bef264] to-[#fde047] hover:brightness-95 border border-lime-500 text-[#0B2447] font-display font-bold text-[11px] sm:text-sm shadow-md active:scale-95 transition-all shrink-0 whitespace-nowrap"
          >
            <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span>Refer Now</span>
            <ArrowRight className="w-3 h-3 sm:w-4 sm:h-4" />
          </button>
        </div>
      </section>

      {/* 6. Live Market Trading Chart */}
      <LiveTradingChart />

      {/* 7. More Investment Plans Showcase */}
      {morePlans.length > 0 && (
        <section
          aria-label="More Investment Plans"
          onClick={() => {
            if (!state.isAuthenticated) openAuthModal('login');
          }}
          className="space-y-2.5 sm:space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="relative inline-flex items-center gap-1.5 sm:gap-2.5 pl-2.5 pr-4 py-1.5 sm:pl-3.5 sm:pr-7 sm:py-2 rounded-l-xl sm:rounded-l-2xl rounded-tr-2xl sm:rounded-tr-3xl rounded-br-md bg-gradient-to-r from-[#0B2447] via-[#0369a1] to-[#0284c7] text-white shadow-sm">
              <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300 shrink-0" />
              <h2 className="font-display font-bold text-xs sm:text-lg tracking-tight whitespace-nowrap">
                Explore More Plans ({morePlans.length})
              </h2>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenModal({ kind: 'allPlans' });
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 sm:px-4 sm:py-2 rounded-full bg-sky-50 hover:bg-sky-100 border border-sky-200 text-[#0B2447] text-[11px] sm:text-sm font-bold shadow-xs transition-all shrink-0 whitespace-nowrap"
            >
              <span>Compare All</span>
              <ArrowRight className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
            {morePlans.map((plan) => (
              <div
                key={plan.id}
                className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-white via-[#f7fdf9] to-[#e9f7ff] border border-emerald-200/80 shadow-sm hover:shadow-md transition-shadow p-2.5 sm:p-3.5 flex flex-col justify-between gap-2.5"
              >
                <div className="flex items-start justify-between gap-1.5">
                  <div className="min-w-0">
                    <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wide text-slate-500">
                      Package Price
                    </p>
                    <p className="font-display font-extrabold text-lg sm:text-xl text-[#0B2447] tabular-nums leading-tight">
                      ৳{plan.investAmount.toLocaleString()}
                    </p>
                    <p className="font-display font-bold text-[11px] sm:text-xs text-[#0B2447] mt-0.5 line-clamp-1">
                      {plan.title}
                    </p>
                  </div>
                  <img
                    src={plan.image}
                    alt={plan.title}
                    loading="lazy"
                    decoding="async"
                    className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl object-cover border border-emerald-100 shrink-0"
                  />
                </div>

                <div className="space-y-2">
                  <div className="rounded-xl bg-emerald-50/90 border border-emerald-200/80 px-2.5 py-1.5">
                    <p className="text-[9px] sm:text-[10px] font-semibold text-emerald-800 leading-none">
                      Daily Earning
                    </p>
                    <p className="font-display font-extrabold text-xs sm:text-sm text-emerald-700 tabular-nums mt-0.5 truncate">
                      {formatDailyEarningRange(plan)}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenModal({ kind: 'invest', plan });
                    }}
                    className="w-full py-1.5 px-2.5 rounded-xl bg-white hover:bg-emerald-600 text-[#0B2447] hover:text-white border border-emerald-500/80 text-[10.5px] sm:text-xs font-display font-bold transition-colors flex items-center justify-center gap-1"
                  >
                    <span>Terms &amp; Invest</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 8. Interactive Maturity Range Estimator */}
      {selectedEstimatorPlan && (
        <section
          aria-label="Plan Return Estimator"
          onClick={() => {
            if (!state.isAuthenticated) openAuthModal('login');
          }}
          className="rounded-2xl sm:rounded-3xl bg-gradient-to-br from-white via-[#f4fbf8] to-[#eef7ff] border border-emerald-200/80 shadow-sm p-3 sm:p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-br from-[#16a34a] to-[#0284c7] text-white flex items-center justify-center shadow-xs shrink-0">
                <Calculator className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div>
                <h2 className="font-display font-extrabold text-xs sm:text-base text-[#0B2447]">
                  Quick Plan Estimator
                </h2>
                <p className="text-[10px] sm:text-xs text-slate-500">
                  Preview disclosed variable estimates &amp; cycle terms before subscribing
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] sm:text-xs font-bold">
              {selectedEstimatorPlan.backingAsset} Pool · {selectedEstimatorPlan.durationDays} Days
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {activePlans.map((plan) => (
              <button
                key={plan.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (!state.isAuthenticated) {
                    openAuthModal('login');
                    return;
                  }
                  setEstimatorPlanId(plan.id);
                }}
                className={`px-2.5 py-1 rounded-full text-[10.5px] sm:text-xs font-display font-bold tabular-nums transition-all ${
                  selectedEstimatorPlan.id === plan.id
                    ? 'bg-[#0B2447] text-white shadow-xs'
                    : 'bg-white border border-slate-200 text-slate-700 hover:border-emerald-400'
                }`}
              >
                ৳{plan.investAmount.toLocaleString()}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            <div className="rounded-xl bg-white border border-slate-200/80 p-2.5">
              <p className="text-[10px] text-slate-500 font-medium">Package Price</p>
              <p className="font-display font-extrabold text-sm sm:text-base text-[#0B2447] tabular-nums mt-0.5">
                ৳{selectedEstimatorPlan.investAmount.toLocaleString()}
              </p>
            </div>
            <div className="rounded-xl bg-emerald-50/90 border border-emerald-200 p-2.5">
              <p className="text-[10px] text-emerald-800 font-medium">Daily Earning</p>
              <p className="font-display font-extrabold text-xs sm:text-sm text-emerald-700 tabular-nums mt-0.5">
                {formatDailyEarningRange(selectedEstimatorPlan)}
              </p>
            </div>
            <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-2.5">
              <p className="text-[10px] text-emerald-800 font-medium">Est. Maturity Range</p>
              <p className="font-display font-extrabold text-xs sm:text-sm text-emerald-700 tabular-nums mt-0.5">
                ৳{selectedEstimatorPlan.estimatedPayoutMin.toLocaleString()}–৳
                {selectedEstimatorPlan.estimatedPayoutMax.toLocaleString()}
              </p>
            </div>
            <div className="rounded-xl bg-white border border-slate-200/80 p-2.5">
              <p className="text-[10px] text-slate-500 font-medium">Custody / Mgmt Fee</p>
              <p className="font-display font-extrabold text-sm sm:text-base text-[#0B2447] tabular-nums mt-0.5">
                {selectedEstimatorPlan.managementFeePercent}% p.a.
              </p>
            </div>
            <div className="col-span-2 sm:col-span-1 rounded-xl bg-white border border-slate-200/80 p-2.5">
              <p className="text-[10px] text-slate-500 font-medium">Risk Profile</p>
              <p className="font-display font-extrabold text-xs sm:text-sm text-[#0284c7] mt-1 truncate">
                {selectedEstimatorPlan.riskLevel}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <p className="text-[10px] sm:text-xs text-slate-500">
              {selectedEstimatorPlan.title} · Estimates vary with asset performance and are not guaranteed.
            </p>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenModal({ kind: 'invest', plan: selectedEstimatorPlan });
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-r from-[#16a34a] to-[#059669] hover:brightness-105 text-white text-xs font-display font-bold shadow-sm transition-all shrink-0"
            >
              <span>Review Terms &amp; Subscribe</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>
      )}

      {/* 9. Security, Asset Custody & Transparency Pillars */}
      <section
        aria-label="Tk Invest Security and Custody Highlights"
        onClick={() => {
          if (!state.isAuthenticated) openAuthModal('login');
        }}
        className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3"
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            requireAuth(() => setLegalTab('risk'));
          }}
          className="text-left rounded-2xl bg-white/95 border border-emerald-100 shadow-xs hover:shadow-md p-3 transition-all"
        >
          <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center mb-2">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <p className="font-display font-bold text-xs text-[#0B2447]">Verified Custody</p>
          <p className="text-[10px] text-slate-500 mt-0.5 leading-relaxed">
            Escrow-verified deposits &amp; immutable ledger tracking
          </p>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenModal({ kind: 'assets', selectedAssetId: 'gold' });
          }}
          className="text-left rounded-2xl bg-white/95 border border-emerald-100 shadow-xs hover:shadow-md p-3 transition-all"
        >
          <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center mb-2">
            <Layers className="w-4 h-4" />
          </div>
          <p className="font-display font-bold text-xs text-[#0B2447]">Real Asset Pools</p>
          <p className="text-[10px] text-slate-500 mt-0.5 leading-relaxed">
            Gold, Silver, Land &amp; Residential Flat allocations
          </p>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            requireAuth(() => setLegalTab('terms'));
          }}
          className="text-left rounded-2xl bg-white/95 border border-emerald-100 shadow-xs hover:shadow-md p-3 transition-all"
        >
          <div className="w-8 h-8 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center mb-2">
            <Lock className="w-4 h-4" />
          </div>
          <p className="font-display font-bold text-xs text-[#0B2447]">Clear Risk Terms</p>
          <p className="text-[10px] text-slate-500 mt-0.5 leading-relaxed">
            Upfront lock-in periods, fees &amp; variable projections
          </p>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            requireAuth(() => setActiveTab('support'));
          }}
          className="text-left rounded-2xl bg-white/95 border border-emerald-100 shadow-xs hover:shadow-md p-3 transition-all"
        >
          <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center mb-2">
            <Headset className="w-4 h-4" />
          </div>
          <p className="font-display font-bold text-xs text-[#0B2447]">Dedicated Support</p>
          <p className="text-[10px] text-slate-500 mt-0.5 leading-relaxed">
            Direct helpdesk tickets for deposits &amp; payouts
          </p>
        </button>
      </section>

      <LegalModal
        open={legalTab !== null}
        initialTab={legalTab || 'risk'}
        onClose={() => setLegalTab(null)}
      />
    </div>
  );
}
