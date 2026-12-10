import React, { useMemo, useState } from 'react';
import {
  BadgeCheck,
  Ban,
  CheckCircle2,
  Eye,
  Search,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import { AdminUserRecord } from '../../types';

export function AdminUsersTab() {
  const { users, transactions, investments, toggleUserBlock, updateUserMembership } = useAdmin();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'blocked' | 'premium'>('all');
  const [selectedUser, setSelectedUser] = useState<AdminUserRecord | null>(null);
  const [busyUid, setBusyUid] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (filter === 'active' && u.blocked) return false;
      if (filter === 'blocked' && !u.blocked) return false;
      if (filter === 'premium' && u.tier !== 'Premium Member') return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.memberId.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
      );
    });
  }, [users, search, filter]);

  const activeUserDetail = selectedUser
    ? users.find((u) => u.uid === selectedUser.uid) || selectedUser
    : null;

  const userTransactions = useMemo(
    () => (activeUserDetail ? transactions.filter((t) => t.userId === activeUserDetail.uid) : []),
    [transactions, activeUserDetail]
  );

  const userInvestments = useMemo(
    () => (activeUserDetail ? investments.filter((i) => i.userId === activeUserDetail.uid) : []),
    [investments, activeUserDetail]
  );

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="font-display font-extrabold text-xl text-[#0B2447]">User Management</h1>
            <p className="text-xs text-slate-500">
              {users.length} registered accounts · Inspect wallets, manage memberships, and block/unblock access
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, or TKI ID..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:border-emerald-500 outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: `All (${users.length})` },
              { id: 'active', label: `Active (${users.filter((u) => !u.blocked).length})` },
              { id: 'blocked', label: `Blocked (${users.filter((u) => u.blocked).length})` },
              { id: 'premium', label: `Premium (${users.filter((u) => u.tier === 'Premium Member').length})` },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                filter === f.id ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Users Table */}
      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-4">Member</th>
                <th className="py-3 px-4">ID &amp; Tier</th>
                <th className="py-3 px-4">Wallet Balance</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    No matching users found.
                  </td>
                </tr>
              ) : (
                filtered.map((u) => (
                  <tr key={u.uid} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <img
                          src={u.avatar}
                          alt={u.name}
                          className="w-9 h-9 rounded-full object-cover border border-emerald-200 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1">
                            <p className="font-display font-bold text-[#0B2447] truncate">{u.name}</p>
                            {u.verified && (
                              <BadgeCheck className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 truncate">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-mono font-bold text-[#0B2447]">{u.memberId}</p>
                      <p className="text-[11px] text-slate-500">{u.tier}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-display font-extrabold text-emerald-700 tabular-nums">
                        ৳{u.walletBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </p>
                      <p className="text-[11px] text-slate-400 tabular-nums">
                        Earnings: ৳{u.totalEarnings.toLocaleString()}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      {u.blocked ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700 font-bold text-[11px]">
                          <Ban className="w-3 h-3" /> Blocked
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px]">
                          <CheckCircle2 className="w-3 h-3" /> Active
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedUser(u)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0B2447] font-semibold"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Inspect</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyUid === u.uid}
                        onClick={async () => {
                          setBusyUid(u.uid);
                          await toggleUserBlock(u, !u.blocked);
                          setBusyUid('');
                        }}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-semibold ${
                          u.blocked
                            ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                            : 'bg-rose-50 hover:bg-rose-100 text-rose-700'
                        }`}
                      >
                        {u.blocked ? <UserCheck className="w-3.5 h-3.5" /> : <Ban className="w-3.5 h-3.5" />}
                        <span>{u.blocked ? 'Unblock' : 'Block'}</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* User Detail & Transaction History Modal */}
      {activeUserDetail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
          onClick={() => setSelectedUser(null)}
        >
          <div
            className="w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-3">
                <img
                  src={activeUserDetail.avatar}
                  alt={activeUserDetail.name}
                  className="w-11 h-11 rounded-full object-cover border-2 border-emerald-600"
                />
                <div>
                  <h3 className="font-display font-bold text-base text-[#0B2447]">{activeUserDetail.name}</h3>
                  <p className="text-xs text-slate-500">
                    {activeUserDetail.memberId} · {activeUserDetail.email} · Joined {activeUserDetail.joinedDate}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="w-9 h-9 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5">
              {/* Wallet & Membership Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200/80">
                  <p className="text-[11px] text-emerald-800 font-medium">Wallet Balance</p>
                  <p className="font-display font-extrabold text-xl text-[#0B2447] tabular-nums">
                    ৳{activeUserDetail.walletBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-200/80">
                  <p className="text-[11px] text-sky-800 font-medium">Active Investments</p>
                  <p className="font-display font-extrabold text-xl text-[#0B2447] tabular-nums">
                    {userInvestments.length}
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                  <p className="text-[11px] text-slate-500 font-medium">Referral Code</p>
                  <p className="font-mono font-bold text-sm text-[#0B2447] mt-1">
                    {activeUserDetail.referralCode}
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <p className="text-xs font-bold text-[#0B2447] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>Membership &amp; Access Controls</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyUid === activeUserDetail.uid}
                    onClick={async () => {
                      const nextTier =
                        activeUserDetail.tier === 'Premium Member' ? 'Standard Member' : 'Premium Member';
                      setBusyUid(activeUserDetail.uid);
                      await updateUserMembership(activeUserDetail, nextTier, activeUserDetail.verified);
                      setBusyUid('');
                    }}
                    className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold"
                  >
                    Switch to{' '}
                    {activeUserDetail.tier === 'Premium Member' ? 'Standard Member' : 'Premium Member'}
                  </button>
                  <button
                    type="button"
                    disabled={busyUid === activeUserDetail.uid}
                    onClick={async () => {
                      setBusyUid(activeUserDetail.uid);
                      await updateUserMembership(
                        activeUserDetail,
                        activeUserDetail.tier === 'Premium Member' ? 'Premium Member' : 'Standard Member',
                        !activeUserDetail.verified
                      );
                      setBusyUid('');
                    }}
                    className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold"
                  >
                    {activeUserDetail.verified ? 'Revoke Verified Badge' : 'Mark KYC Verified'}
                  </button>
                  <button
                    type="button"
                    disabled={busyUid === activeUserDetail.uid}
                    onClick={async () => {
                      setBusyUid(activeUserDetail.uid);
                      await toggleUserBlock(activeUserDetail, !activeUserDetail.blocked);
                      setBusyUid('');
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold ${
                      activeUserDetail.blocked
                        ? 'bg-emerald-600 text-white'
                        : 'bg-rose-600 text-white'
                    }`}
                  >
                    {activeUserDetail.blocked ? 'Unblock Account' : 'Block Account'}
                  </button>
                </div>
              </div>

              {/* User Transaction History */}
              <div>
                <h4 className="font-display font-bold text-xs text-slate-600 uppercase tracking-wider mb-2">
                  User Transaction History ({userTransactions.length})
                </h4>
                {userTransactions.length === 0 ? (
                  <p className="text-xs text-slate-500 p-4 rounded-xl bg-slate-50 text-center">
                    No transactions recorded for this user.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden max-h-60 overflow-y-auto">
                    {userTransactions.map((tx) => (
                      <div key={tx.id} className="px-4 py-2.5 flex items-center justify-between text-xs bg-white">
                        <div>
                          <p className="font-bold text-[#0B2447]">{tx.title}</p>
                          <p className="text-[11px] text-slate-500">
                            {tx.reference} · {tx.method} · {tx.date}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className={`font-bold tabular-nums ${tx.isCredit ? 'text-emerald-600' : 'text-[#0B2447]'}`}>
                            {tx.isCredit ? '+' : '-'}৳{tx.amount.toLocaleString()}
                          </p>
                          <p className="text-[10px] font-semibold text-slate-500">{tx.status}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
