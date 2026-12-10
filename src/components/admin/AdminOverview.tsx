import React, { useMemo } from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  BarChart3,
  Clock,
  Download,
  ShieldAlert,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';

export type AdminSection =
  | 'overview'
  | 'users'
  | 'deposits'
  | 'withdrawals'
  | 'investments'
  | 'management';

export function AdminOverview({ onNavigate }: { onNavigate: (tab: AdminSection) => void }) {
  const { users, depositRequests, withdrawRequests, investments, transactions, referrals } = useAdmin();

  const stats = useMemo(() => {
    const activeUsers = users.filter((u) => !u.blocked).length;
    const blockedUsers = users.filter((u) => u.blocked).length;
    const totalWalletLiabilities = users.reduce((s, u) => s + u.walletBalance, 0);

    const approvedDeposits = depositRequests.filter((d) => d.status === 'Approved');
    const pendingDeposits = depositRequests.filter((d) => d.status === 'Pending');
    const totalDepositAmount = approvedDeposits.reduce((s, d) => s + d.amount, 0);
    const pendingDepositAmount = pendingDeposits.reduce((s, d) => s + d.amount, 0);

    const approvedWithdraws = withdrawRequests.filter((w) => w.status === 'Approved');
    const pendingWithdraws = withdrawRequests.filter((w) => w.status === 'Pending');
    const totalWithdrawAmount = approvedWithdraws.reduce((s, w) => s + w.amount, 0);
    const pendingWithdrawAmount = pendingWithdraws.reduce((s, w) => w.amount, 0);

    const activePools = investments.filter((i) => i.status === 'Active' || i.status === 'Matured');
    const totalInvestedAmount = investments.reduce((s, i) => s + i.investAmount, 0);
    const activeInvestedPrincipal = activePools.reduce((s, i) => s + i.investAmount, 0);

    const estCustodyRevenue = investments.reduce(
      (s, i) => s + (i.investAmount * (i.managementFeePercent || 1) * (i.durationDays / 365)) / 100,
      0
    );

    const settledPayouts = transactions
      .filter((t) => t.type === 'profit' && t.status === 'Completed')
      .reduce((s, t) => s + t.amount, 0);

    const referralCredited = referrals
      .filter((r) => r.status === 'Credited')
      .reduce((s, r) => s + r.bonusEarned, 0);

    return {
      totalUsers: users.length,
      activeUsers,
      blockedUsers,
      totalWalletLiabilities,
      totalDepositAmount,
      approvedDepositCount: approvedDeposits.length,
      pendingDepositCount: pendingDeposits.length,
      pendingDepositAmount,
      totalWithdrawAmount,
      approvedWithdrawCount: approvedWithdraws.length,
      pendingWithdrawCount: pendingWithdraws.length,
      pendingWithdrawAmount,
      totalInvestedAmount,
      activeInvestedPrincipal,
      totalInvestmentCount: investments.length,
      estCustodyRevenue,
      settledPayouts,
      referralCredited,
      netCashInflow: totalDepositAmount - totalWithdrawAmount,
    };
  }, [users, depositRequests, withdrawRequests, investments, transactions, referrals]);

  // 7-Day Transaction Volume Analytics
  const dailySeries = useMemo(() => {
    const days: { label: string; key: string; deposits: number; withdrawals: number; invests: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      days.push({ label, key, deposits: 0, withdrawals: 0, invests: 0 });
    }
    const dayMap = new Map(days.map((d) => [d.key, d]));
    transactions.forEach((tx) => {
      if (tx.status === 'Rejected') return;
      const key = new Date(tx.createdAtMs).toISOString().slice(0, 10);
      const bucket = dayMap.get(key);
      if (!bucket) return;
      if (tx.type === 'deposit') bucket.deposits += tx.amount;
      if (tx.type === 'withdraw') bucket.withdrawals += tx.amount;
      if (tx.type === 'invest') bucket.invests += tx.amount;
    });
    const maxVal = Math.max(
      1000,
      ...days.flatMap((d) => [d.deposits, d.withdrawals, d.invests])
    );
    return { days, maxVal };
  }, [transactions]);

  const handleExportCsv = () => {
    const rows = [
      ['Metric', 'Value (BDT or Count)'],
      ['Total Registered Users', String(stats.totalUsers)],
      ['Active Users', String(stats.activeUsers)],
      ['Blocked Users', String(stats.blockedUsers)],
      ['Total User Wallet Liabilities (BDT)', stats.totalWalletLiabilities.toFixed(2)],
      ['Total Approved Deposits (BDT)', stats.totalDepositAmount.toFixed(2)],
      ['Pending Deposits Count', String(stats.pendingDepositCount)],
      ['Pending Deposits Amount (BDT)', stats.pendingDepositAmount.toFixed(2)],
      ['Total Approved Withdrawals (BDT)', stats.totalWithdrawAmount.toFixed(2)],
      ['Pending Withdrawals Count', String(stats.pendingWithdrawCount)],
      ['Pending Withdrawals Amount (BDT)', stats.pendingWithdrawAmount.toFixed(2)],
      ['Net Cash Inflow (BDT)', stats.netCashInflow.toFixed(2)],
      ['Total Platform Investments (BDT)', stats.totalInvestedAmount.toFixed(2)],
      ['Active Principal Under Custody (BDT)', stats.activeInvestedPrincipal.toFixed(2)],
      ['Estimated Management Fee Revenue (BDT)', stats.estCustodyRevenue.toFixed(2)],
      ['Settled Investment Payouts (BDT)', stats.settledPayouts.toFixed(2)],
      ['Credited Referral Bonuses (BDT)', stats.referralCredited.toFixed(2)],
    ];
    const csv = rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tk-invest-financial-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Header + Export Report */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-extrabold text-xl sm:text-2xl text-[#0B2447]">
            Executive Financial Overview
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Live platform metrics, pending approval queues, and revenue analytics
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B2447] hover:bg-slate-800 text-white text-xs font-bold shadow-sm transition-colors shrink-0"
        >
          <Download className="w-4 h-4" />
          <span>Export Financial Report (CSV)</span>
        </button>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Registered Users</span>
            <div className="w-8 h-8 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <p className="font-display font-extrabold text-2xl text-[#0B2447] mt-2 tabular-nums">
            {stats.totalUsers}
          </p>
          <p className="text-[11px] text-emerald-700 font-semibold mt-1">
            {stats.activeUsers} active · {stats.blockedUsers} blocked
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Total Deposits</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <ArrowDownToLine className="w-4 h-4" />
            </div>
          </div>
          <p className="font-display font-extrabold text-2xl text-emerald-700 mt-2 tabular-nums">
            ৳{stats.totalDepositAmount.toLocaleString()}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {stats.approvedDepositCount} verified deposits
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Total Withdrawals</span>
            <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <ArrowUpFromLine className="w-4 h-4" />
            </div>
          </div>
          <p className="font-display font-extrabold text-2xl text-[#0B2447] mt-2 tabular-nums">
            ৳{stats.totalWithdrawAmount.toLocaleString()}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {stats.approvedWithdrawCount} completed payouts
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Total Investments</span>
            <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <p className="font-display font-extrabold text-2xl text-[#0B2447] mt-2 tabular-nums">
            ৳{stats.totalInvestedAmount.toLocaleString()}
          </p>
          <p className="text-[11px] text-purple-700 font-semibold mt-1">
            {stats.totalInvestmentCount} allocations (৳{stats.activeInvestedPrincipal.toLocaleString()} active)
          </p>
        </div>
      </div>

      {/* Pending Review Action Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => onNavigate('deposits')}
          className="text-left rounded-2xl bg-gradient-to-r from-amber-50 to-white border border-amber-200 p-4 flex items-center justify-between gap-3 hover:shadow-md transition-shadow"
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-amber-900">Pending Deposit Requests</p>
              <p className="font-display font-extrabold text-xl text-[#0B2447] tabular-nums">
                {stats.pendingDepositCount}{' '}
                <span className="text-xs font-semibold text-slate-500">
                  (৳{stats.pendingDepositAmount.toLocaleString()})
                </span>
              </p>
            </div>
          </div>
          <span className="px-3 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-bold shrink-0">
            Verify Queue →
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('withdrawals')}
          className="text-left rounded-2xl bg-gradient-to-r from-sky-50 to-white border border-sky-200 p-4 flex items-center justify-between gap-3 hover:shadow-md transition-shadow"
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-sky-900">Pending Withdrawal Requests</p>
              <p className="font-display font-extrabold text-xl text-[#0B2447] tabular-nums">
                {stats.pendingWithdrawCount}{' '}
                <span className="text-xs font-semibold text-slate-500">
                  (৳{stats.pendingWithdrawAmount.toLocaleString()})
                </span>
              </p>
            </div>
          </div>
          <span className="px-3 py-1.5 rounded-xl bg-sky-600 text-white text-xs font-bold shrink-0">
            Process Payouts →
          </span>
        </button>
      </div>

      {/* Analytics + Platform Financial Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* 7-Day Transaction Volume Chart */}
        <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200/80 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-emerald-600" />
              <h2 className="font-display font-bold text-sm text-[#0B2447]">
                7-Day Transaction Analytics
              </h2>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-semibold">
              <span className="inline-flex items-center gap-1 text-emerald-700">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" /> Deposits
              </span>
              <span className="inline-flex items-center gap-1 text-sky-700">
                <span className="w-2.5 h-2.5 rounded-xs bg-sky-500" /> Withdrawals
              </span>
              <span className="inline-flex items-center gap-1 text-purple-700">
                <span className="w-2.5 h-2.5 rounded-xs bg-purple-500" /> Investments
              </span>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2 items-end h-44 pt-4 border-b border-slate-100">
            {dailySeries.days.map((day) => {
              const depH = Math.max(4, Math.round((day.deposits / dailySeries.maxVal) * 100));
              const wdrH = Math.max(4, Math.round((day.withdrawals / dailySeries.maxVal) * 100));
              const invH = Math.max(4, Math.round((day.invests / dailySeries.maxVal) * 100));
              return (
                <div key={day.key} className="flex flex-col items-center justify-end h-full gap-1.5">
                  <div className="w-full flex items-end justify-center gap-1 h-32">
                    <div
                      title={`Deposits: ৳${day.deposits.toLocaleString()}`}
                      className="w-2.5 sm:w-3 rounded-t-sm bg-emerald-500 transition-all"
                      style={{ height: `${day.deposits > 0 ? depH : 3}%`, opacity: day.deposits > 0 ? 1 : 0.25 }}
                    />
                    <div
                      title={`Withdrawals: ৳${day.withdrawals.toLocaleString()}`}
                      className="w-2.5 sm:w-3 rounded-t-sm bg-sky-500 transition-all"
                      style={{ height: `${day.withdrawals > 0 ? wdrH : 3}%`, opacity: day.withdrawals > 0 ? 1 : 0.25 }}
                    />
                    <div
                      title={`Investments: ৳${day.invests.toLocaleString()}`}
                      className="w-2.5 sm:w-3 rounded-t-sm bg-purple-500 transition-all"
                      style={{ height: `${day.invests > 0 ? invH : 3}%`, opacity: day.invests > 0 ? 1 : 0.25 }}
                    />
                  </div>
                  <span className="text-[10px] font-medium text-slate-500 whitespace-nowrap">{day.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Platform Financial Report Summary */}
        <div className="lg:col-span-5 rounded-2xl bg-white border border-slate-200/80 p-5 shadow-xs space-y-3">
          <div className="flex items-center gap-2">
            <Wallet className="w-4 h-4 text-emerald-600" />
            <h2 className="font-display font-bold text-sm text-[#0B2447]">Platform Financial Ledger</h2>
          </div>

          <div className="divide-y divide-slate-100 text-xs">
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-600">Net Cash Inflow (Deposits − Payouts)</span>
              <span
                className={`font-display font-bold tabular-nums ${
                  stats.netCashInflow >= 0 ? 'text-emerald-700' : 'text-rose-600'
                }`}
              >
                ৳{stats.netCashInflow.toLocaleString()}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-600">Member Wallet Liabilities</span>
              <span className="font-display font-bold text-[#0B2447] tabular-nums">
                ৳{stats.totalWalletLiabilities.toLocaleString()}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-600">Active Pool Custody Principal</span>
              <span className="font-display font-bold text-purple-700 tabular-nums">
                ৳{stats.activeInvestedPrincipal.toLocaleString()}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-600">Projected Management Fee Revenue</span>
              <span className="font-display font-bold text-emerald-700 tabular-nums">
                ৳{stats.estCustodyRevenue.toFixed(2)}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-600">Settled Investment Returns</span>
              <span className="font-display font-bold text-[#0B2447] tabular-nums">
                ৳{stats.settledPayouts.toLocaleString()}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-600">Credited Referral Payouts</span>
              <span className="font-display font-bold text-amber-700 tabular-nums">
                ৳{stats.referralCredited.toLocaleString()}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
