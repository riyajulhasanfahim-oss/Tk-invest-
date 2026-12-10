import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Eye,
  Search,
  X,
  XCircle,
} from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import { DepositRequestItem, WithdrawRequestItem } from '../../types';

export function AdminDepositsTab() {
  const { depositRequests, approveDeposit, rejectDeposit } = useAdmin();
  const [filter, setFilter] = useState<'Pending' | 'Approved' | 'Rejected' | 'All'>('Pending');
  const [search, setSearch] = useState('');
  const [previewReq, setPreviewReq] = useState<DepositRequestItem | null>(null);
  const [adminNote, setAdminNote] = useState('');
  const [busyId, setBusyId] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return depositRequests.filter((d) => {
      if (filter !== 'All' && d.status !== filter) return false;
      if (!q) return true;
      return (
        d.transactionId.toLowerCase().includes(q) ||
        (d.userName || '').toLowerCase().includes(q) ||
        (d.memberId || '').toLowerCase().includes(q) ||
        d.senderAccount.toLowerCase().includes(q)
      );
    });
  }, [depositRequests, filter, search]);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="font-display font-extrabold text-xl text-[#0B2447]">Deposit Management</h1>
            <p className="text-xs text-slate-500">
              Verify transaction IDs and payment screenshots before crediting user wallets
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search TrxID, name, TKI ID..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:border-emerald-500 outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(['Pending', 'Approved', 'Rejected', 'All'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setFilter(status)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                filter === status ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {status} (
              {status === 'All'
                ? depositRequests.length
                : depositRequests.filter((d) => d.status === status).length}
              )
            </button>
          ))}
        </div>
      </div>

      {errorMsg && (
        <p className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 px-4 py-2.5 rounded-xl">
          {errorMsg}
        </p>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {filtered.length === 0 ? (
          <div className="md:col-span-2 rounded-2xl bg-white border border-slate-200 p-8 text-center text-xs text-slate-500">
            No {filter.toLowerCase()} deposit requests found.
          </div>
        ) : (
          filtered.map((req) => (
            <div
              key={req.id}
              className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-display font-extrabold text-lg text-[#0B2447] tabular-nums">
                      ৳{req.amount.toLocaleString()}
                    </span>
                    <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-bold">
                      {req.paymentMethod}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-slate-800 mt-0.5">
                    {req.userName || 'Member'} ({req.memberId || req.userId.slice(0, 8)})
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Sender: <span className="font-mono font-semibold">{req.senderAccount}</span> · TrxID:{' '}
                    <span className="font-mono font-bold text-emerald-700">{req.transactionId}</span>
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">{req.date}</p>
                  {req.note && <p className="text-[11px] text-slate-600 mt-1 italic">"{req.note}"</p>}
                </div>

                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                    req.status === 'Approved'
                      ? 'bg-emerald-100 text-emerald-800'
                      : req.status === 'Rejected'
                      ? 'bg-rose-100 text-rose-700'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {req.status === 'Approved' ? (
                    <CheckCircle2 className="w-3 h-3" />
                  ) : req.status === 'Rejected' ? (
                    <XCircle className="w-3 h-3" />
                  ) : (
                    <Clock className="w-3 h-3" />
                  )}
                  {req.status}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setPreviewReq(req);
                    setAdminNote('');
                    setErrorMsg('');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-bold"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Inspect Receipt</span>
                </button>

                {req.status === 'Pending' && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={async () => {
                        setErrorMsg('');
                        setBusyId(req.id);
                        const res = await approveDeposit(req);
                        setBusyId('');
                        if (!res.ok) setErrorMsg(res.message);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-60"
                    >
                      Approve &amp; Credit
                    </button>
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={async () => {
                        setErrorMsg('');
                        setBusyId(req.id);
                        const res = await rejectDeposit(req);
                        setBusyId('');
                        if (!res.ok) setErrorMsg(res.message);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold disabled:opacity-60"
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Receipt Inspection & Approval Modal */}
      {previewReq && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          onClick={() => setPreviewReq(null)}
        >
          <div
            className="w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="font-display font-bold text-base text-[#0B2447]">
                  Verify Payment Screenshot
                </h3>
                <p className="text-xs text-slate-500 font-mono">TrxID: {previewReq.transactionId}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewReq(null)}
                className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4">
              <div className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-950/5 flex items-center justify-center">
                <img
                  src={previewReq.screenshotDataUrl}
                  alt={previewReq.screenshotName}
                  className="max-h-80 w-auto object-contain"
                />
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-2xl border border-slate-100">
                <div>
                  <p className="text-slate-500">Amount</p>
                  <p className="font-bold text-[#0B2447]">৳{previewReq.amount.toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-slate-500">Sender Account</p>
                  <p className="font-mono font-bold text-[#0B2447]">{previewReq.senderAccount}</p>
                </div>
              </div>

              {previewReq.status === 'Pending' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Verification Note (Optional)
                    </label>
                    <input
                      type="text"
                      value={adminNote}
                      onChange={(e) => setAdminNote(e.target.value)}
                      placeholder="e.g. Matched bKash statement or reason for rejection"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      disabled={busyId === previewReq.id}
                      onClick={async () => {
                        setBusyId(previewReq.id);
                        const res = await approveDeposit(previewReq, adminNote);
                        setBusyId('');
                        if (res.ok) setPreviewReq(null);
                        else setErrorMsg(res.message);
                      }}
                      className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                    >
                      Approve &amp; Credit Wallet
                    </button>
                    <button
                      type="button"
                      disabled={busyId === previewReq.id}
                      onClick={async () => {
                        setBusyId(previewReq.id);
                        const res = await rejectDeposit(previewReq, adminNote);
                        setBusyId('');
                        if (res.ok) setPreviewReq(null);
                        else setErrorMsg(res.message);
                      }}
                      className="py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                    >
                      Reject Request
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminWithdrawalsTab() {
  const { withdrawRequests, approveWithdrawal, rejectWithdrawal } = useAdmin();
  const [filter, setFilter] = useState<'Pending' | 'Approved' | 'Rejected' | 'All'>('Pending');
  const [search, setSearch] = useState('');
  const [selectedReq, setSelectedReq] = useState<WithdrawRequestItem | null>(null);
  const [payoutRef, setPayoutRef] = useState('');
  const [adminNote, setAdminNote] = useState('');
  const [busyId, setBusyId] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return withdrawRequests.filter((w) => {
      if (filter !== 'All' && w.status !== filter) return false;
      if (!q) return true;
      return (
        w.accountNumber.toLowerCase().includes(q) ||
        (w.userName || '').toLowerCase().includes(q) ||
        (w.memberId || '').toLowerCase().includes(q) ||
        (w.payoutReference || '').toLowerCase().includes(q)
      );
    });
  }, [withdrawRequests, filter, search]);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="font-display font-extrabold text-xl text-[#0B2447]">Withdrawal Management</h1>
            <p className="text-xs text-slate-500">
              Review payout account details, record transfer reference numbers, and settle balances
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search account, name, TKI ID..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:border-emerald-500 outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(['Pending', 'Approved', 'Rejected', 'All'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setFilter(status)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                filter === status ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {status} (
              {status === 'All'
                ? withdrawRequests.length
                : withdrawRequests.filter((w) => w.status === status).length}
              )
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {filtered.length === 0 ? (
          <div className="md:col-span-2 rounded-2xl bg-white border border-slate-200 p-8 text-center text-xs text-slate-500">
            No {filter.toLowerCase()} withdrawal requests found.
          </div>
        ) : (
          filtered.map((req) => (
            <div
              key={req.id}
              className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-display font-extrabold text-lg text-[#0B2447] tabular-nums">
                      ৳{req.amount.toLocaleString()}
                    </span>
                    <span className="px-2 py-0.5 rounded-lg bg-sky-50 text-sky-700 text-[11px] font-bold">
                      {req.paymentMethod}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-slate-800 mt-0.5">
                    {req.userName || 'Member'} ({req.memberId || req.userId.slice(0, 8)})
                  </p>
                  <p className="text-[11px] text-slate-600 mt-1">
                    Account: <span className="font-mono font-bold text-[#0B2447]">{req.accountNumber}</span>
                  </p>
                  {req.paymentMethod === 'Bank Transfer' && (
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {req.bankName} · {req.accountHolderName}{' '}
                      {req.branchOrRouting ? `(${req.branchOrRouting})` : ''}
                    </p>
                  )}
                  {req.payoutReference && (
                    <p className="text-[11px] text-emerald-700 font-mono font-bold mt-1">
                      Payout Ref: {req.payoutReference}
                    </p>
                  )}
                  <p className="text-[11px] text-slate-400 mt-0.5">{req.date}</p>
                </div>

                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                    req.status === 'Approved'
                      ? 'bg-emerald-100 text-emerald-800'
                      : req.status === 'Rejected'
                      ? 'bg-rose-100 text-rose-700'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {req.status === 'Approved' ? (
                    <CheckCircle2 className="w-3 h-3" />
                  ) : req.status === 'Rejected' ? (
                    <XCircle className="w-3 h-3" />
                  ) : (
                    <Clock className="w-3 h-3" />
                  )}
                  {req.status}
                </span>
              </div>

              {req.status === 'Pending' && (
                <div className="pt-2 border-t border-slate-100 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedReq(req);
                      setPayoutRef('');
                      setAdminNote('');
                      setErrorMsg('');
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold"
                  >
                    Process / Record Ref →
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Process Withdrawal Modal */}
      {selectedReq && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          onClick={() => setSelectedReq(null)}
        >
          <div
            className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="font-display font-bold text-base text-[#0B2447]">Process Withdrawal Request</h3>
                <p className="text-xs text-slate-500">
                  {selectedReq.userName} · ৳{selectedReq.amount.toLocaleString()} via {selectedReq.paymentMethod}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReq(null)}
                className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-200/80 text-xs space-y-1">
                <p className="font-bold text-[#0B2447]">Payout Destination Details</p>
                <p>
                  Method: <strong>{selectedReq.paymentMethod}</strong>
                </p>
                <p>
                  Account / Number: <strong className="font-mono">{selectedReq.accountNumber}</strong>
                </p>
                {selectedReq.bankName && (
                  <p>
                    Bank: <strong>{selectedReq.bankName}</strong> ({selectedReq.accountHolderName})
                  </p>
                )}
                {selectedReq.branchOrRouting && <p>Branch/Routing: {selectedReq.branchOrRouting}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Payment Reference Number (Required for Approval)
                </label>
                <input
                  type="text"
                  value={payoutRef}
                  onChange={(e) => setPayoutRef(e.target.value)}
                  placeholder="e.g. BKS-PAYOUT-992014"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-mono text-xs uppercase outline-none focus:border-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Admin Note / Rejection Reason (Optional)
                </label>
                <input
                  type="text"
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  placeholder="Optional internal/user note"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs outline-none focus:border-sky-500"
                />
              </div>

              {errorMsg && (
                <p className="text-xs font-medium text-rose-700 bg-rose-50 px-3 py-2 rounded-xl">{errorMsg}</p>
              )}

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={busyId === selectedReq.id}
                  onClick={async () => {
                    setErrorMsg('');
                    setBusyId(selectedReq.id);
                    const res = await approveWithdrawal(selectedReq, payoutRef, adminNote);
                    setBusyId('');
                    if (res.ok) setSelectedReq(null);
                    else setErrorMsg(res.message);
                  }}
                  className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-60"
                >
                  Approve &amp; Debit Wallet
                </button>
                <button
                  type="button"
                  disabled={busyId === selectedReq.id}
                  onClick={async () => {
                    setErrorMsg('');
                    setBusyId(selectedReq.id);
                    const res = await rejectWithdrawal(selectedReq, adminNote);
                    setBusyId('');
                    if (res.ok) setSelectedReq(null);
                    else setErrorMsg(res.message);
                  }}
                  className="py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-60"
                >
                  Reject Request
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
