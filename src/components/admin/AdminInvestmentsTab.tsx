import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Coins,
  Edit3,
  Layers,
  Loader2,
  Plus,
  Power,
  RefreshCw,
  Search,
  ShieldCheck,
  TrendingUp,
  X,
} from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import {
  INVESTMENT_PLANS,
  formatDailyEarningRange,
  getDailyEarningBounds,
} from '../../data/initialData';
import { ActiveInvestment, InvestmentPlan, RiskLevel } from '../../types';

const PLAN_IMAGE_OPTIONS = [
  { label: 'Gold Bullion', value: '/assets/crops/plan_gold.png' },
  { label: 'Residential Villa', value: '/assets/crops/plan_house.png' },
  { label: 'Gold Reserve', value: '/assets/crops/asset_gold.png' },
  { label: 'Silver Bullion', value: '/assets/crops/asset_silver.png' },
  { label: 'Agro Land', value: '/assets/crops/asset_land.png' },
  { label: 'Metro Apartment', value: '/assets/crops/asset_flat.png' },
];

const EMPTY_PLAN_FORM: InvestmentPlan = {
  id: '',
  title: '',
  investAmount: 1000,
  estimatedAnnualReturn: '9.0%–13.0% p.a.',
  estimatedPayoutMin: 1045,
  estimatedPayoutMax: 1065,
  durationDays: 180,
  backingAsset: 'Gold',
  riskLevel: 'Moderate',
  managementFeePercent: 0.9,
  lockInTerms: '180-day holding cycle; early exit allowed after 30 days with 1.5% administrative fee.',
  riskDisclosure:
    'Returns are variable estimates linked to underlying asset performance and are not guaranteed. Capital is at risk.',
  conditions: [
    'Minimum participation unit applies per allocation',
    'Annual management and custody fee deducted from gross pool yield',
    'Principal and realized return settled upon maturity verification',
  ],
  image: '/assets/crops/plan_gold.png',
  popular: false,
  active: true,
  termsApproved: false,
  description: 'Transparent variable-yield asset pool backed by audited reserves.',
};

function computeAnnualReturnLabel(investAmount: number, dailyMin: number, dailyMax: number): string {
  const safePrincipal = Math.max(1, investAmount);
  const minPct = Number((((Math.max(0, dailyMin) * 365) / safePrincipal) * 100).toFixed(1));
  const maxPct = Number((((Math.max(dailyMin, dailyMax) * 365) / safePrincipal) * 100).toFixed(1));
  if (Math.abs(maxPct - minPct) < 0.05) {
    return `${minPct}% p.a.`.slice(0, 40);
  }
  return `${minPct}%–${maxPct}% p.a.`.slice(0, 40);
}

export function AdminInvestmentsTab() {
  const {
    plans,
    investments,
    users,
    seedDefaultPlans,
    saveInvestmentPlan,
    togglePlanActive,
    markInvestmentMatured,
    settleInvestment,
  } = useAdmin();

  const [section, setSection] = useState<'plans' | 'subscriptions'>('plans');
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [isNewPlan, setIsNewPlan] = useState(true);
  const [planForm, setPlanForm] = useState<InvestmentPlan>(EMPTY_PLAN_FORM);
  const [dailyMinInput, setDailyMinInput] = useState('0.25');
  const [dailyMaxInput, setDailyMaxInput] = useState('0.36');
  const [conditionsText, setConditionsText] = useState(EMPTY_PLAN_FORM.conditions.join('\n'));
  const [planError, setPlanError] = useState('');
  const [savingPlan, setSavingPlan] = useState(false);
  const [syncingDefaults, setSyncingDefaults] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [invStatusFilter, setInvStatusFilter] = useState<'All' | 'Active' | 'Matured' | 'Redeemed'>('All');
  const [invSearch, setInvSearch] = useState('');
  const [settleTarget, setSettleTarget] = useState<ActiveInvestment | null>(null);
  const [settleAmount, setSettleAmount] = useState('');
  const [settleError, setSettleError] = useState('');

  // Merge Firestore plans with default catalog so every package is immediately customizable
  const firestoreIds = useMemo(() => new Set(plans.map((p) => p.id)), [plans]);
  const mergedPlans = useMemo(() => {
    const byId = new Map<string, InvestmentPlan>();
    INVESTMENT_PLANS.forEach((p) => byId.set(p.id, { ...p, active: true, termsApproved: true }));
    plans.forEach((p) => byId.set(p.id, p));
    return Array.from(byId.values()).sort((a, b) => a.investAmount - b.investAmount);
  }, [plans]);

  const unseededDefaultsCount = useMemo(
    () => INVESTMENT_PLANS.filter((p) => !firestoreIds.has(p.id)).length,
    [firestoreIds]
  );

  const userLookup = useMemo(() => {
    const map = new Map<string, { name: string; memberId: string }>();
    users.forEach((u) => map.set(u.uid, { name: u.name, memberId: u.memberId }));
    return map;
  }, [users]);

  const filteredInvestments = useMemo(() => {
    const q = invSearch.trim().toLowerCase();
    return investments.filter((inv) => {
      if (invStatusFilter !== 'All' && inv.status !== invStatusFilter) return false;
      if (!q) return true;
      const u = userLookup.get(inv.userId);
      return (
        inv.planTitle.toLowerCase().includes(q) ||
        inv.id.toLowerCase().includes(q) ||
        (u?.name.toLowerCase().includes(q) ?? false) ||
        (u?.memberId.toLowerCase().includes(q) ?? false)
      );
    });
  }, [investments, invStatusFilter, invSearch, userLookup]);

  const openCreatePlan = () => {
    setIsNewPlan(true);
    const base = { ...EMPTY_PLAN_FORM, id: `pool-${Date.now().toString().slice(-5)}` };
    const bounds = getDailyEarningBounds(base);
    setPlanForm(base);
    setDailyMinInput(String(bounds.minDaily));
    setDailyMaxInput(String(bounds.maxDaily));
    setConditionsText(EMPTY_PLAN_FORM.conditions.join('\n'));
    setPlanError('');
    setPlanModalOpen(true);
  };

  const openEditPlan = (p: InvestmentPlan) => {
    setIsNewPlan(false);
    const normalized = { ...p, active: p.active !== false, termsApproved: true };
    const bounds = getDailyEarningBounds(normalized);
    setPlanForm(normalized);
    setDailyMinInput(String(bounds.minDaily));
    setDailyMaxInput(String(bounds.maxDaily));
    setConditionsText((p.conditions || []).join('\n'));
    setPlanError('');
    setPlanModalOpen(true);
  };

  // Sync Package Price, Duration, Daily Earning Min & Max -> Maturity Payout & Annual Rate
  const updatePricingAndDaily = (
    nextAmount: number,
    nextDays: number,
    nextDailyMinStr: string,
    nextDailyMaxStr: string
  ) => {
    setDailyMinInput(nextDailyMinStr);
    setDailyMaxInput(nextDailyMaxStr);

    const safeAmount = Math.max(0, Number.isFinite(nextAmount) ? nextAmount : 0);
    const safeDays = Math.max(1, Number.isFinite(nextDays) ? Math.round(nextDays) : 1);
    const parsedMin = Math.max(0, Number(nextDailyMinStr) || 0);
    const parsedMax = Math.max(parsedMin, Number(nextDailyMaxStr) || 0);

    const payoutMin = Number((safeAmount + parsedMin * safeDays).toFixed(2));
    const payoutMax = Number((safeAmount + parsedMax * safeDays).toFixed(2));
    const annualLabel = computeAnnualReturnLabel(safeAmount, parsedMin, parsedMax);

    setPlanForm((prev) => ({
      ...prev,
      investAmount: nextAmount,
      durationDays: nextDays,
      estimatedPayoutMin: payoutMin,
      estimatedPayoutMax: payoutMax,
      estimatedAnnualReturn: annualLabel,
    }));
  };

  // Reverse-sync when Admin edits Total Payout Min / Max directly
  const updatePayoutRangeDirectly = (nextMin: number, nextMax: number) => {
    const safeDays = Math.max(1, planForm.durationDays || 1);
    const safeAmount = Math.max(0, planForm.investAmount || 0);
    const minNet = Math.max(0, nextMin - safeAmount);
    const maxNet = Math.max(minNet, nextMax - safeAmount);
    const dMin = Number((minNet / safeDays).toFixed(2));
    const dMax = Number((maxNet / safeDays).toFixed(2));
    setDailyMinInput(String(dMin));
    setDailyMaxInput(String(dMax));
    setPlanForm((prev) => ({
      ...prev,
      estimatedPayoutMin: nextMin,
      estimatedPayoutMax: nextMax,
      estimatedAnnualReturn: computeAnnualReturnLabel(safeAmount, dMin, dMax),
    }));
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setPlanError('');
    const parsedConditions = conditionsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 8);

    if (parsedConditions.length === 0) {
      setPlanError('Enter at least one clear plan condition.');
      return;
    }
    if (!planForm.termsApproved) {
      setPlanError('You must confirm that returns and risk disclosures follow legally approved variable terms.');
      return;
    }
    if (!Number.isFinite(planForm.investAmount) || planForm.investAmount < 100 || planForm.investAmount > 500000) {
      setPlanError('Package price must be between ৳100 and ৳500,000.');
      return;
    }
    if (!Number.isFinite(planForm.durationDays) || planForm.durationDays < 1 || planForm.durationDays > 1095) {
      setPlanError('Package duration must be between 1 and 1,095 days.');
      return;
    }
    if (
      !Number.isFinite(planForm.estimatedPayoutMin) ||
      !Number.isFinite(planForm.estimatedPayoutMax) ||
      planForm.estimatedPayoutMin < planForm.investAmount ||
      planForm.estimatedPayoutMax < planForm.estimatedPayoutMin
    ) {
      setPlanError('Daily earning cannot be negative and max daily earning must be >= min daily earning.');
      return;
    }
    if (planForm.managementFeePercent < 0 || planForm.managementFeePercent > 5) {
      setPlanError('Management fee must be between 0% and 5%.');
      return;
    }

    setSavingPlan(true);
    const res = await saveInvestmentPlan(
      { ...planForm, conditions: parsedConditions },
      isNewPlan
    );
    setSavingPlan(false);
    if (!res.ok) {
      setPlanError(res.message);
      return;
    }
    setPlanModalOpen(false);
  };

  const handleSeedDefaults = async () => {
    setSyncingDefaults(true);
    await seedDefaultPlans();
    setSyncingDefaults(false);
  };

  const handleToggleActive = async (plan: InvestmentPlan) => {
    setBusyId(plan.id);
    await togglePlanActive(plan, plan.active === false);
    setBusyId(null);
  };

  const handleMarkMatured = async (inv: ActiveInvestment) => {
    setBusyId(inv.id);
    await markInvestmentMatured(inv);
    setBusyId(null);
  };

  const handleSettle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settleTarget) return;
    setSettleError('');
    const amt = Number(settleAmount);
    if (!Number.isFinite(amt) || amt < settleTarget.investAmount) {
      setSettleError(`Settlement amount must be at least principal (৳${settleTarget.investAmount.toLocaleString()}).`);
      return;
    }
    setBusyId(settleTarget.id);
    const res = await settleInvestment(settleTarget, amt);
    setBusyId(null);
    if (!res.ok) {
      setSettleError(res.message);
      return;
    }
    setSettleTarget(null);
    setSettleAmount('');
  };

  return (
    <div className="space-y-4">
      {/* Sub-navigation */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSection('plans')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 ${
              section === 'plans'
                ? 'bg-[#0B2447] text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Packages ({mergedPlans.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSection('subscriptions')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 ${
              section === 'subscriptions'
                ? 'bg-[#0B2447] text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Coins className="w-3.5 h-3.5" />
            <span>Member Allocations ({investments.length})</span>
          </button>
        </div>

        {section === 'plans' && (
          <div className="flex items-center gap-2">
            {unseededDefaultsCount > 0 && (
              <button
                type="button"
                disabled={syncingDefaults}
                onClick={handleSeedDefaults}
                className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                {syncingDefaults ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                <span>Sync Missing ({unseededDefaultsCount})</span>
              </button>
            )}
            <button
              type="button"
              onClick={openCreatePlan}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Package</span>
            </button>
          </div>
        )}
      </div>

      {section === 'plans' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {mergedPlans.map((plan) => {
            const isActive = plan.active !== false;
            const isInFirestore = firestoreIds.has(plan.id);
            return (
              <div
                key={plan.id}
                className={`bg-white rounded-2xl border shadow-xs p-4 flex flex-col justify-between gap-3 ${
                  isActive ? 'border-slate-200/80' : 'border-slate-200 opacity-70 bg-slate-50'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={plan.image}
                        alt={plan.title}
                        decoding="async"
                        className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-bold text-emerald-700">
                            {plan.backingAsset}
                          </span>
                          <span className="text-[10px] text-slate-300">•</span>
                          <span className="text-[10px] font-semibold text-slate-500">
                            {isInFirestore ? 'Saved in DB' : 'Default'}
                          </span>
                        </div>
                        <h3 className="font-display font-bold text-sm text-[#0B2447] truncate">{plan.title}</h3>
                        <p className="font-mono text-[10px] text-slate-400 truncate">{plan.id}</p>
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                        isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>

                  {/* Highlighted Price, Daily Earning & Duration Summary */}
                  <div className="grid grid-cols-3 gap-2 text-xs bg-gradient-to-br from-slate-50 to-emerald-50/40 rounded-xl p-2.5 border border-slate-200/70">
                    <div>
                      <p className="text-[10px] text-slate-500 font-medium">Package Price</p>
                      <p className="font-display font-extrabold text-[#0B2447] tabular-nums mt-0.5">
                        ৳{plan.investAmount.toLocaleString()}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-emerald-800 font-medium">Daily Earning</p>
                      <p className="font-display font-extrabold text-emerald-700 tabular-nums mt-0.5 truncate">
                        {formatDailyEarningRange(plan)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-sky-800 font-medium">Duration</p>
                      <p className="font-display font-extrabold text-[#0284c7] tabular-nums mt-0.5">
                        {plan.durationDays} Days
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-500 px-1">
                    <span>
                      Maturity: <strong className="text-slate-700 tabular-nums">৳{plan.estimatedPayoutMin.toLocaleString()}–৳{plan.estimatedPayoutMax.toLocaleString()}</strong>
                    </span>
                    <span className="tabular-nums">{plan.estimatedAnnualReturn}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => openEditPlan(plan)}
                    className="flex-1 py-2 px-2.5 rounded-xl bg-[#0B2447] hover:bg-[#143769] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Customize Plan</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === plan.id}
                    onClick={() => handleToggleActive(plan)}
                    className={`py-2 px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1 disabled:opacity-50 ${
                      isActive
                        ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    }`}
                  >
                    <Power className="w-3.5 h-3.5" />
                    <span>{isActive ? 'Pause' : 'Activate'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-3">
          {/* Subscriptions Filter Bar */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={invSearch}
                onChange={(e) => setInvSearch(e.target.value)}
                placeholder="Search by plan, member name, or ID..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs outline-none focus:border-emerald-500"
              />
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {(['All', 'Active', 'Matured', 'Redeemed'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setInvStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                    invStatusFilter === st
                      ? 'bg-[#0B2447] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[780px]">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    <th className="py-3 px-4">Investor</th>
                    <th className="py-3 px-4">Plan &amp; Term</th>
                    <th className="py-3 px-4">Principal</th>
                    <th className="py-3 px-4">Est. Return Range</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredInvestments.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-400">
                        No matching investment allocations found.
                      </td>
                    </tr>
                  ) : (
                    filteredInvestments.map((inv) => {
                      const u = userLookup.get(inv.userId);
                      return (
                        <tr key={inv.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4">
                            <p className="font-bold text-[#0B2447]">{u?.name || 'Member'}</p>
                            <p className="font-mono text-[11px] text-slate-500">{u?.memberId || inv.userId.slice(0, 10)}</p>
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-bold text-[#0B2447]">{inv.planTitle}</p>
                            <p className="text-[11px] text-slate-500">
                              {inv.startDate} → {inv.maturityDate} ({inv.durationDays}d)
                            </p>
                          </td>
                          <td className="py-3 px-4 font-bold text-[#0B2447] tabular-nums">
                            ৳{inv.investAmount.toLocaleString()}
                          </td>
                          <td className="py-3 px-4 font-semibold text-emerald-700 tabular-nums">
                            ৳{inv.estimatedReturnMin.toLocaleString()} – ৳{inv.estimatedReturnMax.toLocaleString()}
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`px-2.5 py-1 rounded-md text-[10px] font-bold ${
                                inv.status === 'Redeemed'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : inv.status === 'Matured'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-sky-100 text-sky-800'
                              }`}
                            >
                              {inv.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {inv.status === 'Active' && (
                                <button
                                  type="button"
                                  disabled={busyId === inv.id}
                                  onClick={() => handleMarkMatured(inv)}
                                  className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-[11px] font-bold disabled:opacity-50"
                                >
                                  Mark Matured
                                </button>
                              )}
                              {inv.status !== 'Redeemed' && (
                                <button
                                  type="button"
                                  disabled={busyId === inv.id}
                                  onClick={() => {
                                    setSettleTarget(inv);
                                    setSettleAmount(String(inv.estimatedReturnMin));
                                    setSettleError('');
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold disabled:opacity-50"
                                >
                                  Settle Payout
                                </button>
                              )}
                              {inv.status === 'Redeemed' && (
                                <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-semibold">
                                  <CheckCircle2 className="w-3.5 h-3.5" /> Settled
                                </span>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Create / Customize Plan Modal */}
      {planModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55"
          onClick={() => setPlanModalOpen(false)}
        >
          <div
            className="w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="font-display font-bold text-base text-[#0B2447]">
                  {isNewPlan ? 'Create Investment Package' : `Customize · ${planForm.title}`}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Set Package Price, Daily Earning, and Duration (syncs live to user dashboard)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPlanModalOpen(false)}
                className="p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSavePlan} className="p-5 overflow-y-auto space-y-3.5 text-xs">
              {/* Primary Package Price, Daily Earning & Duration Controls */}
              <div className="p-3.5 rounded-2xl bg-gradient-to-br from-emerald-50/90 via-white to-sky-50/80 border border-emerald-200 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display font-bold text-xs text-[#0B2447] flex items-center gap-1.5">
                    <TrendingUp className="w-4 h-4 text-emerald-600" />
                    Package Price, Daily Earning &amp; Duration
                  </span>
                  <span className="text-[10px] font-bold text-emerald-700 tabular-nums">
                    {planForm.estimatedAnnualReturn}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Package Price (৳)</label>
                    <input
                      type="number"
                      min={100}
                      max={500000}
                      required
                      value={planForm.investAmount}
                      onChange={(e) =>
                        updatePricingAndDaily(
                          Number(e.target.value),
                          planForm.durationDays,
                          dailyMinInput,
                          dailyMaxInput
                        )
                      }
                      className="w-full px-3 py-2 rounded-xl border border-emerald-300 bg-white font-display font-extrabold text-[#0B2447] tabular-nums outline-none focus:border-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1">
                      <CalendarClock className="w-3 h-3 text-sky-600" />
                      Duration (Days)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={1095}
                      required
                      value={planForm.durationDays}
                      onChange={(e) =>
                        updatePricingAndDaily(
                          planForm.investAmount,
                          Number(e.target.value),
                          dailyMinInput,
                          dailyMaxInput
                        )
                      }
                      className="w-full px-3 py-2 rounded-xl border border-sky-300 bg-white font-display font-extrabold text-[#0284c7] tabular-nums outline-none focus:border-sky-600"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-emerald-800 mb-1">Daily Earning Min (৳)</label>
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      required
                      value={dailyMinInput}
                      onChange={(e) =>
                        updatePricingAndDaily(
                          planForm.investAmount,
                          planForm.durationDays,
                          e.target.value,
                          dailyMaxInput
                        )
                      }
                      className="w-full px-3 py-2 rounded-xl border border-emerald-300 bg-white font-display font-extrabold text-emerald-700 tabular-nums outline-none focus:border-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-emerald-800 mb-1">Daily Earning Max (৳)</label>
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      required
                      value={dailyMaxInput}
                      onChange={(e) =>
                        updatePricingAndDaily(
                          planForm.investAmount,
                          planForm.durationDays,
                          dailyMinInput,
                          e.target.value
                        )
                      }
                      className="w-full px-3 py-2 rounded-xl border border-emerald-300 bg-white font-display font-extrabold text-emerald-700 tabular-nums outline-none focus:border-emerald-600"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/90 border border-emerald-100 text-[11px]">
                  <span className="text-slate-600">
                    Computed Maturity Payout ({planForm.durationDays}d):{' '}
                    <strong className="text-[#0B2447] tabular-nums">
                      ৳{planForm.estimatedPayoutMin.toLocaleString()}–৳{planForm.estimatedPayoutMax.toLocaleString()}
                    </strong>
                  </span>
                  <span className="text-emerald-700 font-bold tabular-nums">
                    Card Display: {formatDailyEarningRange(planForm)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Package Title *</label>
                  <input
                    type="text"
                    required
                    value={planForm.title}
                    onChange={(e) => setPlanForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder="e.g. Emerald Gold Reserve"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Plan ID (Slug)</label>
                  <input
                    type="text"
                    required
                    disabled={!isNewPlan}
                    value={planForm.id}
                    onChange={(e) => setPlanForm((p) => ({ ...p, id: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono bg-slate-50 outline-none focus:border-emerald-500 disabled:text-slate-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Total Payout Min (৳)</label>
                  <input
                    type="number"
                    step="0.01"
                    min={100}
                    required
                    value={planForm.estimatedPayoutMin}
                    onChange={(e) =>
                      updatePayoutRangeDirectly(Number(e.target.value), planForm.estimatedPayoutMax)
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 tabular-nums outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Total Payout Max (৳)</label>
                  <input
                    type="number"
                    step="0.01"
                    min={100}
                    required
                    value={planForm.estimatedPayoutMax}
                    onChange={(e) =>
                      updatePayoutRangeDirectly(planForm.estimatedPayoutMin, Number(e.target.value))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 tabular-nums outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Annual Rate Label</label>
                  <input
                    type="text"
                    required
                    value={planForm.estimatedAnnualReturn}
                    onChange={(e) => setPlanForm((p) => ({ ...p, estimatedAnnualReturn: e.target.value }))}
                    placeholder="e.g. 9%–13% p.a."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Backing Asset</label>
                  <select
                    value={planForm.backingAsset}
                    onChange={(e) =>
                      setPlanForm((p) => ({
                        ...p,
                        backingAsset: e.target.value as InvestmentPlan['backingAsset'],
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white outline-none focus:border-emerald-500"
                  >
                    <option value="Gold">Gold</option>
                    <option value="Silver">Silver</option>
                    <option value="Land">Land</option>
                    <option value="Flat">Flat</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Risk Level</label>
                  <select
                    value={planForm.riskLevel}
                    onChange={(e) =>
                      setPlanForm((p) => ({ ...p, riskLevel: e.target.value as RiskLevel }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white outline-none focus:border-emerald-500"
                  >
                    <option value="Low–Moderate">Low–Moderate</option>
                    <option value="Moderate">Moderate</option>
                    <option value="Moderate–High">Moderate–High</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Mgmt Fee (% p.a., 0–5)</label>
                  <input
                    type="number"
                    step="0.05"
                    min={0}
                    max={5}
                    required
                    value={planForm.managementFeePercent}
                    onChange={(e) => setPlanForm((p) => ({ ...p, managementFeePercent: Number(e.target.value) }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Card Visual Asset</label>
                <select
                  value={planForm.image}
                  onChange={(e) => setPlanForm((p) => ({ ...p, image: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white outline-none focus:border-emerald-500"
                >
                  {PLAN_IMAGE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Short Description</label>
                <input
                  type="text"
                  required
                  value={planForm.description}
                  onChange={(e) => setPlanForm((p) => ({ ...p, description: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Lock-in &amp; Redemption Terms</label>
                <textarea
                  rows={2}
                  required
                  value={planForm.lockInTerms}
                  onChange={(e) => setPlanForm((p) => ({ ...p, lockInTerms: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none focus:border-emerald-500 resize-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Risk Disclosure</label>
                <textarea
                  rows={2}
                  required
                  value={planForm.riskDisclosure}
                  onChange={(e) => setPlanForm((p) => ({ ...p, riskDisclosure: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none focus:border-emerald-500 resize-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Plan Conditions (1 per line)</label>
                <textarea
                  rows={3}
                  required
                  value={conditionsText}
                  onChange={(e) => setConditionsText(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none focus:border-emerald-500 resize-none"
                />
              </div>

              <div className="flex items-center gap-4 pt-1">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(planForm.popular)}
                    onChange={(e) => setPlanForm((p) => ({ ...p, popular: e.target.checked }))}
                    className="rounded border-slate-300 text-emerald-600"
                  />
                  <span className="font-semibold text-slate-700">Highlight &ldquo;Popular&rdquo; badge</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={planForm.active !== false}
                    onChange={(e) => setPlanForm((p) => ({ ...p, active: e.target.checked }))}
                    className="rounded border-slate-300 text-emerald-600"
                  />
                  <span className="font-semibold text-slate-700">Active for Members</span>
                </label>
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(planForm.termsApproved)}
                  onChange={(e) => setPlanForm((p) => ({ ...p, termsApproved: e.target.checked }))}
                  className="mt-0.5 rounded border-amber-400 text-emerald-600"
                />
                <span>
                  <strong>Compliance Confirmation:</strong> Package price, daily earning estimates, and duration follow approved platform terms with clear risk disclosures.
                </span>
              </label>

              {planError && (
                <p className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 px-3 py-2 rounded-xl flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{planError}</span>
                </p>
              )}

              <button
                type="submit"
                disabled={savingPlan}
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-display font-bold text-sm flex items-center justify-center gap-2"
              >
                {savingPlan ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                <span>{isNewPlan ? 'Publish Package' : 'Save Package Changes'}</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Settle Investment Modal */}
      {settleTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55"
          onClick={() => setSettleTarget(null)}
        >
          <div
            className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display font-bold text-base text-[#0B2447]">Settle Investment Payout</h3>
                <p className="text-xs text-slate-500">{settleTarget.planTitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setSettleTarget(null)}
                className="p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSettle} className="space-y-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <span className="text-slate-600">Principal Allocated</span>
                <span className="font-bold text-[#0B2447] tabular-nums">৳{settleTarget.investAmount.toLocaleString()}</span>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
                <span className="text-emerald-800">Estimated Settlement Range</span>
                <span className="font-bold text-emerald-700 tabular-nums">
                  ৳{settleTarget.estimatedReturnMin.toLocaleString()} – ৳{settleTarget.estimatedReturnMax.toLocaleString()}
                </span>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Final Realized Settlement Amount (৳)</label>
                <input
                  type="number"
                  min={settleTarget.investAmount}
                  max={500000}
                  required
                  value={settleAmount}
                  onChange={(e) => setSettleAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-bold text-sm tabular-nums outline-none focus:border-emerald-500"
                />
              </div>

              {settleError && (
                <p className="text-xs text-rose-700 bg-rose-50 px-3 py-2 rounded-xl">{settleError}</p>
              )}

              <button
                type="submit"
                disabled={busyId === settleTarget.id}
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-display font-bold text-sm"
              >
                {busyId === settleTarget.id ? 'Settling...' : 'Confirm & Credit User Wallet'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
