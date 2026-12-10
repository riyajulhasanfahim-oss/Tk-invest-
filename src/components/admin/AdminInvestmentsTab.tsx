import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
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
  X,
} from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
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
  estimatedAnnualReturn: '9%–13% p.a.',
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
    setPlanForm({ ...EMPTY_PLAN_FORM, id: `pool-${Date.now().toString().slice(-5)}` });
    setConditionsText(EMPTY_PLAN_FORM.conditions.join('\n'));
    setPlanError('');
    setPlanModalOpen(true);
  };

  const openEditPlan = (p: InvestmentPlan) => {
    setIsNewPlan(false);
    setPlanForm({ ...p, active: p.active !== false, termsApproved: p.termsApproved !== false });
    setConditionsText((p.conditions || []).join('\n'));
    setPlanError('');
    setPlanModalOpen(true);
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
    if (planForm.investAmount < 100 || planForm.investAmount > 500000) {
      setPlanError('Investment amount must be between ৳100 and ৳500,000.');
      return;
    }
    if (planForm.estimatedPayoutMin < planForm.investAmount || planForm.estimatedPayoutMax < planForm.estimatedPayoutMin) {
      setPlanError('Estimated payout minimum and maximum must be >= principal amount.');
      return;
    }
    if (planForm.durationDays < 30 || planForm.durationDays > 730) {
      setPlanError('Duration must be between 30 and 730 days.');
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
            <span>Investment Plans ({plans.length})</span>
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
            <button
              type="button"
              disabled={syncingDefaults}
              onClick={handleSeedDefaults}
              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              {syncingDefaults ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              <span>Sync Default Catalog</span>
            </button>
            <button
              type="button"
              onClick={openCreatePlan}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Plan</span>
            </button>
          </div>
        )}
      </div>

      {section === 'plans' ? (
        <div className="space-y-3">
          {plans.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center space-y-3">
              <p className="text-sm font-bold text-[#0B2447]">No Firestore plans configured yet</p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Click &ldquo;Sync Default Catalog&rdquo; to publish the 6 default compliant plans into Firestore so you can edit, activate, or deactivate them live.
              </p>
              <button
                type="button"
                disabled={syncingDefaults}
                onClick={handleSeedDefaults}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Sync Default Plans Now</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {plans.map((plan) => {
                const isActive = plan.active !== false;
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
                            className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-[11px] font-bold text-emerald-700">
                              {plan.backingAsset} · {plan.durationDays}d · {plan.managementFeePercent}% fee
                            </p>
                            <h3 className="font-display font-bold text-sm text-[#0B2447] truncate">{plan.title}</h3>
                            <p className="font-mono text-[10px] text-slate-400">{plan.id}</p>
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

                      <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 rounded-xl p-2.5 border border-slate-100">
                        <div>
                          <p className="text-[10px] text-slate-500">Allocation</p>
                          <p className="font-bold text-[#0B2447] tabular-nums">৳{plan.investAmount.toLocaleString()}</p>
                        </div>
                        <div>
                          <p className="text-[10px] text-slate-500">Est. Return (Variable)</p>
                          <p className="font-bold text-emerald-700 tabular-nums">{plan.estimatedAnnualReturn}</p>
                        </div>
                        <div>
                          <p className="text-[10px] text-slate-500">Est. Payout Range</p>
                          <p className="font-semibold text-slate-700 tabular-nums">
                            ৳{plan.estimatedPayoutMin.toLocaleString()}–৳{plan.estimatedPayoutMax.toLocaleString()}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] text-slate-500">Risk Level</p>
                          <p className="font-semibold text-slate-700">{plan.riskLevel}</p>
                        </div>
                      </div>

                      <p className="text-[11px] text-slate-600 line-clamp-2">{plan.riskDisclosure}</p>
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => openEditPlan(plan)}
                        className="flex-1 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center justify-center gap-1"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyId === plan.id}
                        onClick={() => handleToggleActive(plan)}
                        className={`flex-1 py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1 disabled:opacity-50 ${
                          isActive
                            ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200'
                            : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        }`}
                      >
                        <Power className="w-3.5 h-3.5" />
                        <span>{isActive ? 'Deactivate' : 'Activate'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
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

      {/* Create / Edit Plan Modal */}
      {planModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
          onClick={() => setPlanModalOpen(false)}
        >
          <div
            className="w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="font-display font-bold text-base text-[#0B2447]">
                  {isNewPlan ? 'Create Investment Plan' : `Edit Plan · ${planForm.title}`}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Configure legally compliant variable-return estimates and risk disclosures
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Plan Title *</label>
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

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Amount (৳)</label>
                  <input
                    type="number"
                    min={100}
                    max={500000}
                    required
                    value={planForm.investAmount}
                    onChange={(e) => setPlanForm((p) => ({ ...p, investAmount: Number(e.target.value) }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold tabular-nums outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Days (30–730)</label>
                  <input
                    type="number"
                    min={30}
                    max={730}
                    required
                    value={planForm.durationDays}
                    onChange={(e) => setPlanForm((p) => ({ ...p, durationDays: Number(e.target.value) }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold tabular-nums outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Est. Min Payout</label>
                  <input
                    type="number"
                    min={100}
                    required
                    value={planForm.estimatedPayoutMin}
                    onChange={(e) => setPlanForm((p) => ({ ...p, estimatedPayoutMin: Number(e.target.value) }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 tabular-nums outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Est. Max Payout</label>
                  <input
                    type="number"
                    min={100}
                    required
                    value={planForm.estimatedPayoutMax}
                    onChange={(e) => setPlanForm((p) => ({ ...p, estimatedPayoutMax: Number(e.target.value) }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 tabular-nums outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Est. Annual Range</label>
                  <input
                    type="text"
                    required
                    value={planForm.estimatedAnnualReturn}
                    onChange={(e) => setPlanForm((p) => ({ ...p, estimatedAnnualReturn: e.target.value }))}
                    placeholder="e.g. 9%–13% p.a."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none focus:border-emerald-500"
                  />
                </div>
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
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Management Fee (% p.a., 0–5)</label>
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
                  <strong>Legal Compliance Confirmation:</strong> Returns shown above are variable projections based on legally approved asset terms—no guaranteed or misleading fixed-profit claims are included.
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
                <span>{isNewPlan ? 'Publish Compliant Plan' : 'Save Plan Updates'}</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Settle Investment Modal */}
      {settleTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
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
