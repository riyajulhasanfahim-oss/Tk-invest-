import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  FileText,
  Gift,
  Search,
  TrendingUp,
  X,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { TransactionItem, TransactionType } from '../types';

const FILTER_OPTIONS: { id: 'all' | TransactionType; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'deposit', label: 'Deposit' },
  { id: 'withdraw', label: 'Withdraw' },
  { id: 'invest', label: 'Investment' },
  { id: 'profit', label: 'Profit' },
  { id: 'referral', label: 'Referral' },
];

export function TransactionView() {
  const { state } = useApp();
  const [filter, setFilter] = useState<'all' | TransactionType>('all');
  const [query, setQuery] = useState('');
  const [selectedTx, setSelectedTx] = useState<TransactionItem | null>(null);

  const filtered = useMemo(() => {
    return state.transactions.filter((tx) => {
      const matchesType = filter === 'all' || tx.type === filter;
      const q = query.trim().toLowerCase();
      const matchesQuery =
        !q ||
        tx.title.toLowerCase().includes(q) ||
        tx.reference.toLowerCase().includes(q) ||
        tx.method.toLowerCase().includes(q);
      return matchesType && matchesQuery;
    });
  }, [state.transactions, filter, query]);

  const totalDeposits = state.transactions
    .filter((t) => t.type === 'deposit' && t.status === 'Completed')
    .reduce((sum, t) => sum + t.amount, 0);
  const totalWithdraws = state.transactions
    .filter((t) => t.type === 'withdraw' && t.status === 'Completed')
    .reduce((sum, t) => sum + t.amount, 0);
  const totalProfits = state.transactions
    .filter((t) => (t.type === 'profit' || t.type === 'referral') && t.status === 'Completed')
    .reduce((sum, t) => sum + t.amount, 0);

  return (
    <div className="space-y-4">
      {/* Header Summary */}
      <div className="rounded-3xl bg-white/90 border border-emerald-200/80 shadow-sm p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="font-display font-extrabold text-xl text-[#0B2447]">Transaction History</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Complete ledger of deposits, withdrawals, plans, and earnings
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search reference or method..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:border-emerald-500 outline-none bg-slate-50/70"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5 mt-4">
          <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-100">
            <p className="text-[11px] text-emerald-700 font-medium">Total Deposits</p>
            <p className="font-display font-extrabold text-base sm:text-lg text-[#0B2447] tabular-nums">
              ৳{totalDeposits.toLocaleString()}
            </p>
          </div>
          <div className="p-3 rounded-2xl bg-sky-50 border border-sky-100">
            <p className="text-[11px] text-sky-700 font-medium">Withdrawn</p>
            <p className="font-display font-extrabold text-base sm:text-lg text-[#0B2447] tabular-nums">
              ৳{totalWithdraws.toLocaleString()}
            </p>
          </div>
          <div className="p-3 rounded-2xl bg-amber-50 border border-amber-100">
            <p className="text-[11px] text-amber-700 font-medium">Profits &amp; Bonus</p>
            <p className="font-display font-extrabold text-base sm:text-lg text-[#0B2447] tabular-nums">
              ৳{totalProfits.toLocaleString()}
            </p>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pt-4 pb-1">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFilter(opt.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                filter === opt.id
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Transactions List */}
      <div className="rounded-3xl bg-white/95 border border-emerald-200/80 shadow-sm overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No matching transactions found.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((tx) => {
              const Icon =
                tx.type === 'deposit'
                  ? ArrowDownLeft
                  : tx.type === 'withdraw'
                  ? ArrowUpRight
                  : tx.type === 'referral'
                  ? Gift
                  : tx.type === 'profit'
                  ? TrendingUp
                  : FileText;

              const iconBg =
                tx.type === 'deposit'
                  ? 'bg-emerald-100 text-emerald-700'
                  : tx.type === 'withdraw'
                  ? 'bg-sky-100 text-sky-700'
                  : tx.type === 'referral'
                  ? 'bg-amber-100 text-amber-700'
                  : tx.type === 'profit'
                  ? 'bg-lime-100 text-lime-700'
                  : 'bg-purple-100 text-purple-700';

              return (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => setSelectedTx(tx)}
                  className="w-full text-left px-4 py-3.5 hover:bg-emerald-50/40 transition-colors flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${iconBg}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-display font-bold text-sm text-[#0B2447] truncate">{tx.title}</p>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 mt-0.5">
                        <span className="font-mono">{tx.reference}</span>
                        <span aria-hidden="true">·</span>
                        <span>{tx.method}</span>
                        <span aria-hidden="true">·</span>
                        <span>{tx.date}</span>
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className={`font-display font-extrabold text-sm sm:text-base tabular-nums ${
                        tx.isCredit ? 'text-emerald-600' : 'text-[#0B2447]'
                      }`}
                    >
                      {tx.isCredit ? '+' : '-'}৳{tx.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </p>
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                        tx.status === 'Completed'
                          ? 'text-emerald-700'
                          : tx.status === 'Pending'
                          ? 'text-amber-600'
                          : 'text-rose-600'
                      }`}
                    >
                      {tx.status === 'Completed' ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : tx.status === 'Pending' ? (
                        <Clock className="w-3 h-3" />
                      ) : (
                        <XCircle className="w-3 h-3" />
                      )}
                      {tx.status}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Transaction Receipt Modal */}
      {selectedTx && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
          onClick={() => setSelectedTx(null)}
        >
          <div
            className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-emerald-100 p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-[#0B2447]">Transaction Receipt</h3>
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-100 text-center">
              <p className="text-xs text-slate-600">{selectedTx.title}</p>
              <p
                className={`font-display font-extrabold text-3xl mt-1 tabular-nums ${
                  selectedTx.isCredit ? 'text-emerald-700' : 'text-[#0B2447]'
                }`}
              >
                {selectedTx.isCredit ? '+' : '-'}৳{selectedTx.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </p>
              <p
                className={`text-xs font-semibold mt-1 inline-flex items-center gap-1 ${
                  selectedTx.status === 'Completed'
                    ? 'text-emerald-700'
                    : selectedTx.status === 'Pending'
                    ? 'text-amber-600'
                    : 'text-rose-600'
                }`}
              >
                {selectedTx.status === 'Completed' ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : selectedTx.status === 'Pending' ? (
                  <Clock className="w-3.5 h-3.5" />
                ) : (
                  <XCircle className="w-3.5 h-3.5" />
                )}
                <span>{selectedTx.status}</span>
              </p>
            </div>
            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Reference ID</span>
                <span className="font-mono font-bold text-[#0B2447]">{selectedTx.reference}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Payment Channel</span>
                <span className="font-semibold text-[#0B2447]">{selectedTx.method}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Date &amp; Time</span>
                <span className="font-semibold text-[#0B2447]">{selectedTx.date}</span>
              </div>
              {selectedTx.note && (
                <div className="flex justify-between py-1.5">
                  <span className="text-slate-500">Details</span>
                  <span className="font-medium text-slate-700 text-right max-w-[60%]">{selectedTx.note}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
