import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Coins,
  Copy,
  ImagePlus,
  Loader2,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingUp,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  ASSETS_DATA,
  INVESTMENT_PLANS,
  formatDailyEarningRange,
  getBdtTodayInfo,
  getInvestmentDailyClaimAmount,
} from '../data/initialData';
import { AssetInfo, InvestmentPlan, PaymentMethod } from '../types';

export type ActiveModalType =
  | null
  | { kind: 'deposit' }
  | { kind: 'withdraw' }
  | { kind: 'wallet' }
  | { kind: 'myPlans' }
  | { kind: 'myEarnings' }
  | { kind: 'allPlans' }
  | { kind: 'invest'; plan: InvestmentPlan }
  | { kind: 'assets'; selectedAssetId?: AssetInfo['id'] };

interface ActionModalsProps {
  modal: ActiveModalType;
  onClose: () => void;
  onOpenModal: (next: ActiveModalType) => void;
}

const PAYMENT_METHODS: PaymentMethod[] = ['bKash', 'Nagad', 'Rocket', 'Bank Transfer'];

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format. Please choose a JPG or PNG screenshot.'));
      img.onload = () => {
        const maxDim = 880;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas compression unavailable in this browser.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        let quality = 0.75;
        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        while (dataUrl.length > 220000 && quality > 0.25) {
          quality -= 0.1;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        if (dataUrl.length > 255000) {
          reject(new Error('Screenshot is too large even after compression. Try a smaller image.'));
          return;
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function ModalShell({
  title,
  subtitle,
  onClose,
  children,
  maxWidth = 'max-w-lg',
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/55"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 20, scale: 0.98 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className={`w-full ${maxWidth} bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-emerald-100 max-h-[90vh] flex flex-col overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 bg-gradient-to-r from-emerald-50/90 via-white to-sky-50/80 border-b border-slate-100 shrink-0">
          <div>
            <h2 className="font-display font-bold text-lg text-[#0B2447]">{title}</h2>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto flex-1">{children}</div>
      </motion.div>
    </motion.div>
  );
}

export function ActionModals({ modal, onClose, onOpenModal }: ActionModalsProps) {
  const {
    state,
    submitDepositRequest,
    submitWithdrawRequest,
    investInPlan,
    claimDailyIncome,
    isInvestmentClaimedToday,
    showToast,
    setActiveTab,
  } = useApp();

  const [method, setMethod] = useState<PaymentMethod>('bKash');
  const [amountInput, setAmountInput] = useState('1000');
  const [accountNumber, setAccountNumber] = useState('');
  const [trxId, setTrxId] = useState('');
  const [depositNote, setDepositNote] = useState('');
  const [screenshotDataUrl, setScreenshotDataUrl] = useState('');
  const [screenshotName, setScreenshotName] = useState('');

  // Bank transfer withdrawal details
  const [bankName, setBankName] = useState('');
  const [accountHolderName, setAccountHolderName] = useState('');
  const [branchOrRouting, setBranchOrRouting] = useState('');

  const [acceptedRiskTerms, setAcceptedRiskTerms] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [rewardPopup, setRewardPopup] = useState<{
    amount: number;
    planLabel: string;
    newBalance: number;
  } | null>(null);
  const [selectedAssetTab, setSelectedAssetTab] = useState<AssetInfo['id']>(
    modal?.kind === 'assets' && modal.selectedAssetId ? modal.selectedAssetId : 'gold'
  );

  useEffect(() => {
    setErrorMsg('');
    setAcceptedRiskTerms(false);
    setSubmitting(false);
    setClaimingId(null);
    if (!modal) {
      setRewardPopup(null);
    }
    if (modal?.kind === 'assets' && modal.selectedAssetId) {
      setSelectedAssetTab(modal.selectedAssetId);
    }
  }, [modal]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg('');
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select an image file (PNG or JPG) for your payment receipt.');
      return;
    }
    try {
      const compressed = await compressImageToDataUrl(file);
      setScreenshotDataUrl(compressed);
      setScreenshotName(file.name);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to process payment screenshot.');
    }
  };

  const renderContent = () => {
    if (!modal) return null;

    const settings = state.platformSettings;
    const enabledPaymentMethods = PAYMENT_METHODS.filter((m) => {
      if (m === 'bKash') return settings.bkashEnabled;
      if (m === 'Nagad') return settings.nagadEnabled;
      if (m === 'Rocket') return settings.rocketEnabled;
      return settings.bankEnabled;
    });
    const availableMethods = enabledPaymentMethods.length > 0 ? enabledPaymentMethods : PAYMENT_METHODS;
    const effectiveMethod = availableMethods.includes(method) ? method : availableMethods[0];

    if (modal.kind === 'deposit') {
      const handleDeposit = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrorMsg('');
        setSubmitting(true);
        const res = await submitDepositRequest({
          amount: Number(amountInput),
          method: effectiveMethod,
          senderAccount: accountNumber,
          transactionId: trxId,
          screenshotDataUrl,
          screenshotName,
          note: depositNote,
        });
        setSubmitting(false);
        if (!res.ok) {
          setErrorMsg(res.message);
          return;
        }
        setTrxId('');
        setDepositNote('');
        setScreenshotDataUrl('');
        setScreenshotName('');
        onClose();
      };

      const destinationNumber =
        effectiveMethod === 'Bank Transfer'
          ? settings.bankAccountNumber
          : effectiveMethod === 'Nagad'
          ? settings.nagadNumber
          : effectiveMethod === 'Rocket'
          ? settings.rocketNumber
          : settings.bkashNumber;
      const minDep = Math.max(100, settings.minDepositAmount || 100);

      return (
        <ModalShell
          title="Submit Deposit Request"
          subtitle="Send funds and upload receipt for verification"
          onClose={onClose}
        >
          <form onSubmit={handleDeposit} className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200/70 flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-emerald-800">
                  {effectiveMethod === 'Bank Transfer'
                    ? `${settings.bankAccountName} (${settings.bankName})`
                    : `Merchant ${effectiveMethod} Number`}
                </p>
                <p className="font-mono font-bold text-base text-[#0B2447] tabular-nums">{destinationNumber}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(destinationNumber.replace(/-/g, ''));
                  showToast('Account number copied!');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-emerald-200 text-xs font-semibold text-emerald-700 hover:bg-emerald-100/50 transition-colors shrink-0"
              >
                <Copy className="w-3.5 h-3.5" />
                Copy
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">Payment Method</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {availableMethods.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMethod(m)}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all ${
                      effectiveMethod === m
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">Deposit Amount (৳)</label>
              <div className="grid grid-cols-4 gap-2 mb-2.5">
                {[500, 1000, 2500, 5000].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setAmountInput(String(val))}
                    className={`py-2 rounded-xl text-xs font-bold border tabular-nums transition-colors ${
                      Number(amountInput) === val
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-700'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    ৳{val.toLocaleString()}
                  </button>
                ))}
              </div>
              <input
                type="number"
                min={minDep}
                max={500000}
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder={`Enter amount (৳${minDep.toLocaleString()} – ৳500,000)`}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none font-bold text-slate-900 tabular-nums"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Sender {effectiveMethod === 'Bank Transfer' ? 'Account No.' : 'Number'}
                </label>
                <input
                  type="text"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-emerald-500 outline-none text-sm tabular-nums"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Transaction ID</label>
                <input
                  type="text"
                  value={trxId}
                  onChange={(e) => setTrxId(e.target.value)}
                  placeholder="e.g. BKS992814"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-emerald-500 outline-none text-sm font-mono uppercase"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Payment Screenshot <span className="text-rose-600">*</span>
              </label>
              {!screenshotDataUrl ? (
                <label className="flex flex-col items-center justify-center gap-1.5 p-4 rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/40 hover:bg-emerald-50 cursor-pointer transition-colors text-center">
                  <ImagePlus className="w-6 h-6 text-emerald-600" />
                  <span className="text-xs font-bold text-[#0B2447]">Upload Payment Receipt Screenshot</span>
                  <span className="text-[11px] text-slate-500">JPG or PNG · Automatically compressed securely</span>
                  <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
                </label>
              ) : (
                <div className="p-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/50 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={screenshotDataUrl}
                      alt="Payment screenshot preview"
                      className="w-14 h-14 rounded-xl object-cover border border-white shadow-xs shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#0B2447] truncate">{screenshotName}</p>
                      <p className="text-[11px] text-emerald-700">
                        Ready ({Math.round(screenshotDataUrl.length / 1024)} KB)
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setScreenshotDataUrl('');
                      setScreenshotName('');
                    }}
                    aria-label="Remove screenshot"
                    className="p-2 rounded-xl bg-white border border-rose-200 text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Note (Optional)</label>
              <input
                type="text"
                maxLength={240}
                value={depositNote}
                onChange={(e) => setDepositNote(e.target.value)}
                placeholder="Any reference details for verification"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:border-emerald-500 outline-none text-xs"
              />
            </div>

            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 leading-relaxed">
              <strong>Security Notice:</strong> Deposits are saved as <strong>Pending</strong>. Your wallet balance is credited only after payment verification.
            </div>

            {errorMsg && <p className="text-xs font-medium text-rose-600 bg-rose-50 px-3 py-2 rounded-xl">{errorMsg}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-[#10b981] to-[#059669] disabled:opacity-60 text-white font-display font-bold text-sm shadow-md hover:brightness-105 active:scale-[0.99] transition-all flex items-center justify-center gap-2"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <span>Submit Deposit ৳{Number(amountInput || 0).toLocaleString()}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

            {state.depositRequests.length > 0 && (
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <p className="text-xs font-bold text-slate-600">Recent Deposit Requests</p>
                <div className="space-y-1.5">
                  {state.depositRequests.slice(0, 3).map((req) => (
                    <div
                      key={req.id}
                      className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 border border-slate-100 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-[#0B2447] truncate">
                          ৳{req.amount.toLocaleString()} · {req.paymentMethod}
                        </p>
                        <p className="text-[11px] text-slate-500 font-mono truncate">{req.transactionId}</p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                          req.status === 'Approved'
                            ? 'bg-emerald-100 text-emerald-800'
                            : req.status === 'Rejected'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {req.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </form>
        </ModalShell>
      );
    }

    if (modal.kind === 'withdraw') {
      const pendingWithdrawTotal = state.withdrawRequests
        .filter((w) => w.status === 'Pending')
        .reduce((sum, w) => sum + w.amount, 0);
      const availableForWithdraw = Math.max(0, state.walletBalance - pendingWithdrawTotal);
      const minWdr = Math.max(200, settings.minWithdrawAmount || 200);
      const referralCount = state.referrals.length;
      const hasReferral = referralCount >= 1;
      const refBonus = Number(settings.referralBonusAmount ?? 100);

      const handleWithdraw = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrorMsg('');
        if (!hasReferral) {
          setErrorMsg('উইড্র করতে হলে অন্তত ১টি রেফারেল থাকতে হবে।');
          return;
        }
        setSubmitting(true);
        const res = await submitWithdrawRequest({
          amount: Number(amountInput),
          method: effectiveMethod,
          accountNumber,
          bankName: effectiveMethod === 'Bank Transfer' ? bankName : undefined,
          accountHolderName: effectiveMethod === 'Bank Transfer' ? accountHolderName : undefined,
          branchOrRouting: effectiveMethod === 'Bank Transfer' ? branchOrRouting : undefined,
        });
        setSubmitting(false);
        if (!res.ok) {
          setErrorMsg(res.message);
          return;
        }
        onClose();
      };

      return (
        <ModalShell
          title="Request Withdrawal"
          subtitle="Submit payout details to bKash, Nagad, Rocket, or Bank"
          onClose={onClose}
        >
          <form onSubmit={handleWithdraw} className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-200/80 flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-sky-800">Available for Withdrawal</p>
                <p className="font-display font-extrabold text-xl text-[#0B2447] tabular-nums">
                  ৳ {availableForWithdraw.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </p>
                {pendingWithdrawTotal > 0 && (
                  <p className="text-[11px] text-amber-700 font-medium">
                    ৳{pendingWithdrawTotal.toLocaleString()} currently in pending requests
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setAmountInput(String(Math.floor(availableForWithdraw)))}
                className="px-3 py-1.5 rounded-xl bg-white border border-sky-200 text-xs font-bold text-sky-700 hover:bg-sky-100/60 shrink-0"
              >
                Withdraw Max
              </button>
            </div>

            {!hasReferral ? (
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 space-y-2">
                <div className="flex items-start gap-2.5">
                  <Users className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="text-xs font-extrabold text-amber-950">
                      উইড্র করতে ১টি রেফারেল প্রয়োজন (1 Referral Required)
                    </p>
                    <p className="text-[11px] text-amber-900 leading-relaxed">
                      উইড্র অপশন চালু করতে আপনার রেফারেল কোড দিয়ে কমপক্ষে ১ জন বন্ধুকে জয়েন করাতে হবে। প্রতিটি রেফারেলে ৳{refBonus.toLocaleString()} বোনাস পাবেন।
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    setActiveTab('referral');
                  }}
                  className="w-full py-2 px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition-colors flex items-center justify-center gap-1.5"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Go to Refer &amp; Earn (৳{refBonus.toLocaleString()} Bonus)</span>
                </button>
              </div>
            ) : (
              <div className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-between text-xs text-emerald-800">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  Referral Requirement Met
                </span>
                <span className="font-bold tabular-nums">{referralCount} Referral{referralCount === 1 ? '' : 's'}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">Receive Via</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {availableMethods.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMethod(m)}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all ${
                      effectiveMethod === m
                        ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Amount to Withdraw (Min ৳{minWdr.toLocaleString()})
              </label>
              <input
                type="number"
                min={minWdr}
                max={availableForWithdraw > 0 ? availableForWithdraw : undefined}
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 outline-none font-bold text-slate-900 tabular-nums"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {effectiveMethod === 'Bank Transfer' ? 'Bank Account Number' : `${effectiveMethod} Mobile Number`}
              </label>
              <input
                type="text"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder={effectiveMethod === 'Bank Transfer' ? 'Enter bank account number' : '01XXXXXXXXX'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-sky-500 outline-none text-sm tabular-nums"
                required
              />
            </div>

            {effectiveMethod === 'Bank Transfer' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Bank Name *</label>
                  <input
                    type="text"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    placeholder="e.g. Dutch-Bangla Bank"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs outline-none focus:border-sky-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Account Holder Name *</label>
                  <input
                    type="text"
                    value={accountHolderName}
                    onChange={(e) => setAccountHolderName(e.target.value)}
                    placeholder="Exact name on bank account"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs outline-none focus:border-sky-500"
                    required
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Branch / Routing Number (Optional)</label>
                  <input
                    type="text"
                    value={branchOrRouting}
                    onChange={(e) => setBranchOrRouting(e.target.value)}
                    placeholder="Branch name or routing number"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs outline-none focus:border-sky-500"
                  />
                </div>
              </div>
            )}

            <div className="p-3 rounded-xl bg-sky-50 border border-sky-200/70 text-[11px] text-sky-900 leading-relaxed">
              Withdrawal requests remain <strong>Pending</strong> until reviewed and settled by payout verification.
            </div>

            {errorMsg && <p className="text-xs font-medium text-rose-600 bg-rose-50 px-3 py-2 rounded-xl">{errorMsg}</p>}

            <button
              type="submit"
              disabled={submitting || !hasReferral || availableForWithdraw < minWdr}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-[#0ea5e9] to-[#0284c7] disabled:opacity-60 text-white font-display font-bold text-sm shadow-md hover:brightness-105 active:scale-[0.99] transition-all flex items-center justify-center gap-2"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : !hasReferral ? (
                <span>1 Referral Required to Withdraw</span>
              ) : (
                <>
                  <span>Request Withdraw ৳{Number(amountInput || 0).toLocaleString()}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

            {state.withdrawRequests.length > 0 && (
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <p className="text-xs font-bold text-slate-600">Recent Withdrawal Requests</p>
                <div className="space-y-1.5">
                  {state.withdrawRequests.slice(0, 3).map((req) => (
                    <div
                      key={req.id}
                      className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 border border-slate-100 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-[#0B2447] truncate">
                          ৳{req.amount.toLocaleString()} · {req.paymentMethod}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">{req.accountNumber}</p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                          req.status === 'Approved'
                            ? 'bg-emerald-100 text-emerald-800'
                            : req.status === 'Rejected'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {req.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </form>
        </ModalShell>
      );
    }

    if (modal.kind === 'wallet') {
      const activePrincipal = state.activeInvestments
        .filter((i) => i.status !== 'Redeemed')
        .reduce((acc, i) => acc + i.investAmount, 0);
      const pendingDeposits = state.depositRequests.filter((d) => d.status === 'Pending');
      const pendingWithdraws = state.withdrawRequests.filter((w) => w.status === 'Pending');

      return (
        <ModalShell title="My Wallet" subtitle="Verified wallet balance & pending transfers" onClose={onClose}>
          <div className="space-y-4">
            <div className="p-5 rounded-2xl bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-800 text-white shadow-lg">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-emerald-100 font-medium">Verified Wallet Balance</p>
                  <p className="font-display font-extrabold text-3xl mt-1 tabular-nums">
                    ৳ {state.walletBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center">
                  <Wallet className="w-6 h-6 text-white" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 mt-5 pt-4 border-t border-white/15 text-xs">
                <div>
                  <p className="text-emerald-100">Active Allocated</p>
                  <p className="font-bold text-base tabular-nums">৳ {activePrincipal.toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-emerald-100">Realized Net Returns</p>
                  <p className="font-bold text-base tabular-nums">৳ {state.totalEarnings.toLocaleString()}</p>
                </div>
              </div>
            </div>

            {(pendingDeposits.length > 0 || pendingWithdraws.length > 0) && (
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200/80">
                  <p className="text-amber-800 font-medium">Pending Deposits</p>
                  <p className="font-display font-bold text-sm text-[#0B2447] mt-0.5 tabular-nums">
                    {pendingDeposits.length} (৳{pendingDeposits.reduce((s, d) => s + d.amount, 0).toLocaleString()})
                  </p>
                </div>
                <div className="p-3 rounded-2xl bg-sky-50 border border-sky-200/80">
                  <p className="text-sky-800 font-medium">Pending Withdrawals</p>
                  <p className="font-display font-bold text-sm text-[#0B2447] mt-0.5 tabular-nums">
                    {pendingWithdraws.length} (৳{pendingWithdraws.reduce((s, w) => s + w.amount, 0).toLocaleString()})
                  </p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onOpenModal({ kind: 'deposit' })}
                className="py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm transition-colors"
              >
                + Deposit Funds
              </button>
              <button
                type="button"
                onClick={() => onOpenModal({ kind: 'withdraw' })}
                className="py-3 px-4 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-sm transition-colors"
              >
                Withdraw Funds
              </button>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-bold text-slate-600">Recent Wallet Activity</h3>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    setActiveTab('transaction');
                  }}
                  className="text-xs font-semibold text-emerald-700 hover:underline"
                >
                  Full Ledger →
                </button>
              </div>
              {state.transactions.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-500 border border-slate-100 rounded-2xl">
                  No wallet transactions yet. Submit a deposit request to get started.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-100 rounded-2xl overflow-hidden">
                  {state.transactions.slice(0, 4).map((tx) => (
                    <div key={tx.id} className="flex items-center justify-between px-3.5 py-2.5 bg-white">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#0B2447] truncate">{tx.title}</p>
                        <p className="text-[11px] text-slate-400">
                          {tx.date} · {tx.status}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-bold tabular-nums shrink-0 ${
                          tx.isCredit ? 'text-emerald-600' : 'text-slate-700'
                        }`}
                      >
                        {tx.isCredit ? '+' : '-'}৳{tx.amount.toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </ModalShell>
      );
    }

    if (modal.kind === 'invest') {
      const { plan } = modal;
      const canAfford = state.walletBalance >= plan.investAmount;

      const handleConfirmInvest = async () => {
        if (!acceptedRiskTerms) {
          setErrorMsg('Please confirm package activation below.');
          return;
        }
        setErrorMsg('');
        setSubmitting(true);
        const res = await investInPlan(plan.id);
        setSubmitting(false);
        if (!res.ok) {
          setErrorMsg(res.message);
          return;
        }
        setAcceptedRiskTerms(false);
        onClose();
      };

      return (
        <ModalShell
          title="Activate Package"
          subtitle={`${plan.title} · ${plan.backingAsset} Pool`}
          onClose={onClose}
        >
          <div className="space-y-4">
            {/* Sleek Gradient Hero Card */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#064e3b] via-[#047857] to-[#0369a1] p-4 text-white shadow-lg">
              <div className="flex items-center gap-3.5">
                <img
                  src={plan.image}
                  alt={plan.title}
                  className="w-20 h-20 rounded-2xl object-cover shrink-0 ring-2 ring-white/30 shadow-md bg-white/10"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 mb-1">
                    <span className="px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-bold tracking-wide uppercase">
                      {plan.backingAsset}
                    </span>
                    {plan.popular && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-300 text-amber-950 text-[10px] font-extrabold">
                        Popular
                      </span>
                    )}
                  </div>
                  <h3 className="font-display font-extrabold text-lg leading-tight truncate">{plan.title}</h3>
                  <p className="text-xs text-emerald-100/90 mt-1 line-clamp-2">{plan.description}</p>
                </div>
              </div>
            </div>

            {/* Clean 3-Metric Summary */}
            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/70">
                <p className="text-[10.5px] font-semibold text-slate-500 uppercase tracking-wide">Package Price</p>
                <p className="font-display font-extrabold text-base text-[#0B2447] mt-0.5 tabular-nums">
                  ৳{plan.investAmount.toLocaleString()}
                </p>
              </div>
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200/80">
                <p className="text-[10.5px] font-semibold text-emerald-700 uppercase tracking-wide">Daily Earning</p>
                <p className="font-display font-extrabold text-base text-emerald-700 mt-0.5 tabular-nums">
                  {formatDailyEarningRange(plan)}
                </p>
              </div>
              <div className="p-3 rounded-2xl bg-sky-50 border border-sky-200/80">
                <p className="text-[10.5px] font-semibold text-sky-700 uppercase tracking-wide">Duration</p>
                <p className="font-display font-extrabold text-base text-[#0B2447] mt-0.5 tabular-nums">
                  {plan.durationDays} Days
                </p>
              </div>
            </div>

            {/* Compact Highlights Row */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="flex items-center gap-2.5 p-3 rounded-2xl bg-emerald-50/50 border border-emerald-100">
                <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <Coins className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-[#0B2447] truncate">Daily Wallet Claim</p>
                  <p className="text-[10px] text-slate-500 truncate">Claim via My Earnings</p>
                </div>
              </div>
              <div className="flex items-center gap-2.5 p-3 rounded-2xl bg-sky-50/50 border border-sky-100">
                <div className="w-8 h-8 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-[#0B2447] truncate">Verified Asset Pool</p>
                  <p className="text-[10px] text-slate-500 truncate">{plan.backingAsset} Reserve</p>
                </div>
              </div>
            </div>

            {/* Wallet Balance Check */}
            <div className="flex items-center justify-between px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200/70 text-xs">
              <span className="text-slate-600 font-semibold">Available Wallet Balance</span>
              <span className={`font-display font-extrabold text-sm tabular-nums ${canAfford ? 'text-emerald-700' : 'text-rose-600'}`}>
                ৳ {state.walletBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </span>
            </div>

            {canAfford && (
              <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer bg-emerald-50/40 px-3.5 py-3 rounded-xl border border-emerald-200/70">
                <input
                  type="checkbox"
                  checked={acceptedRiskTerms}
                  onChange={(e) => {
                    setAcceptedRiskTerms(e.target.checked);
                    setErrorMsg('');
                  }}
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span className="font-medium text-[#0B2447]">
                  Confirm activating <strong>{plan.title}</strong> for ৳{plan.investAmount.toLocaleString()} ({plan.durationDays} days).
                </span>
              </label>
            )}

            {errorMsg && <p className="text-xs font-medium text-rose-600 bg-rose-50 px-3 py-2 rounded-xl">{errorMsg}</p>}

            {canAfford ? (
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmInvest}
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#10b981] to-[#059669] disabled:opacity-60 text-white font-display font-bold text-sm shadow-md hover:brightness-105 active:scale-[0.99] transition-all flex items-center justify-center gap-2"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <span>Activate Now · ৳{plan.investAmount.toLocaleString()}</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            ) : (
              <div className="space-y-2">
                <p className="text-xs text-rose-600 font-medium text-center">
                  You need ৳{(plan.investAmount - state.walletBalance).toLocaleString()} more in your wallet to activate this package.
                </p>
                <button
                  type="button"
                  onClick={() => onOpenModal({ kind: 'deposit' })}
                  className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm transition-colors"
                >
                  Deposit Funds Now →
                </button>
              </div>
            )}
          </div>
        </ModalShell>
      );
    }

    if (modal.kind === 'allPlans') {
      const catalogPlans = state.plans.length > 0 ? state.plans : INVESTMENT_PLANS;
      return (
        <ModalShell
          title="All Investment Plans"
          subtitle="Select a verified package with clear Package Price & Daily Earning"
          onClose={onClose}
          maxWidth="max-w-2xl"
        >
          <div className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {catalogPlans.map((plan) => (
                <div
                  key={plan.id}
                  className="relative rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-sky-50/70 via-white to-emerald-50/60 p-4 flex flex-col justify-between shadow-xs"
                >
                  {plan.popular && (
                    <span className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
                      Popular
                    </span>
                  )}
                  <div className="flex items-start gap-3">
                    <img
                      src={plan.image}
                      alt={plan.title}
                      decoding="async"
                      className="w-16 h-16 rounded-xl object-cover shrink-0 border border-white shadow-xs"
                    />
                    <div className="min-w-0">
                      <h3 className="font-display font-bold text-sm text-[#0B2447] truncate">{plan.title}</h3>
                      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500 mt-1">
                        Package Price
                      </p>
                      <p className="font-display font-extrabold text-xl text-[#0B2447] tabular-nums leading-tight">
                        ৳{plan.investAmount.toLocaleString()}
                      </p>
                    </div>
                  </div>
                  <div className="mt-2.5 rounded-xl bg-emerald-50/90 border border-emerald-200/80 px-3 py-1.5 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-emerald-800">Daily Earning</span>
                    <span className="font-display font-extrabold text-xs text-emerald-700 tabular-nums">
                      {formatDailyEarningRange(plan)}
                    </span>
                  </div>
                  <div className="mt-3 pt-3 border-t border-emerald-100 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setAcceptedRiskTerms(false);
                        setErrorMsg('');
                        onOpenModal({ kind: 'invest', plan });
                      }}
                      className="px-3.5 py-1.5 rounded-full bg-white border border-emerald-600 text-emerald-800 hover:bg-emerald-600 hover:text-white text-xs font-bold transition-colors flex items-center gap-1"
                    >
                      <span>Invest Now</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </ModalShell>
      );
    }

    if (modal.kind === 'myPlans') {
      return (
        <ModalShell
          title="My Investment Plans"
          subtitle="Track active holding terms, fees, and maturity cycles"
          onClose={onClose}
          maxWidth="max-w-xl"
        >
          <div className="space-y-3.5">
            {state.activeInvestments.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-sm text-slate-500">You have no active plans yet.</p>
                <button
                  type="button"
                  onClick={() => onOpenModal({ kind: 'allPlans' })}
                  className="mt-3 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                >
                  Explore Plans
                </button>
              </div>
            ) : (
              state.activeInvestments.map((inv) => (
                <div
                  key={inv.id}
                  className="p-4 rounded-2xl border border-slate-200/80 bg-gradient-to-r from-white to-emerald-50/40 space-y-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={inv.image}
                        alt={inv.planTitle}
                        className="w-12 h-12 rounded-xl object-cover border border-emerald-100 shrink-0"
                      />
                      <div className="min-w-0">
                        <h4 className="font-display font-bold text-sm text-[#0B2447] truncate">{inv.planTitle}</h4>
                        <p className="text-xs text-slate-500">
                          {inv.startDate} → {inv.maturityDate} ({inv.durationDays}d · {inv.managementFeePercent}% fee)
                        </p>
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                        inv.status === 'Matured'
                          ? 'bg-emerald-100 text-emerald-800'
                          : inv.status === 'Redeemed'
                          ? 'bg-slate-100 text-slate-600'
                          : 'bg-sky-100 text-sky-800'
                      }`}
                    >
                      {inv.status}
                    </span>
                  </div>

                  <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        inv.status === 'Matured' || inv.status === 'Redeemed'
                          ? 'bg-emerald-500'
                          : 'bg-sky-500'
                      }`}
                      style={{ width: `${inv.progressPercent}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-4 tabular-nums">
                      <span>
                        Allocated: <strong className="text-[#0B2447]">৳{inv.investAmount.toLocaleString()}</strong>
                      </span>
                      <span>
                        Est. Range:{' '}
                        <strong className="text-emerald-700">
                          ৳{inv.estimatedReturnMin.toLocaleString()}–৳{inv.estimatedReturnMax.toLocaleString()}
                        </strong>
                      </span>
                    </div>
                    {inv.status === 'Matured' && (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                        <Clock className="w-3.5 h-3.5" /> Matured · Settlement queued
                      </span>
                    )}
                    {inv.status === 'Active' && (
                      <span className="inline-flex items-center gap-1 text-sky-700 font-semibold">
                        <Clock className="w-3.5 h-3.5" /> Held in cycle
                      </span>
                    )}
                    {inv.status === 'Redeemed' && (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Settled to Wallet
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </ModalShell>
      );
    }

    if (modal.kind === 'myEarnings') {
      const { claimDate } = getBdtTodayInfo();
      const activeList = state.activeInvestments.filter((i) => i.status === 'Active');

      const activeDetails = activeList.map((inv) => {
        const dailyAmount = getInvestmentDailyClaimAmount(inv);
        const claimedToday = isInvestmentClaimedToday(inv);
        return { inv, dailyAmount, claimedToday };
      });

      const claimableTodayTotal = Number(
        activeDetails
          .filter((item) => !item.claimedToday && item.dailyAmount > 0)
          .reduce((sum, item) => sum + item.dailyAmount, 0)
          .toFixed(2)
      );
      const claimedTodayTotal = Number(
        activeDetails
          .filter((item) => item.claimedToday)
          .reduce((sum, item) => sum + item.dailyAmount, 0)
          .toFixed(2)
      );

      const earningsHistory = state.transactions.filter((t) => t.type === 'profit' || t.type === 'referral');

      const handleClaimAllToday = async () => {
        setErrorMsg('');
        setClaimingId('ALL');
        const res = await claimDailyIncome();
        setClaimingId(null);
        if (!res.ok) {
          setErrorMsg(res.message);
          return;
        }
        if (res.creditedAmount && res.creditedAmount > 0) {
          setRewardPopup({
            amount: res.creditedAmount,
            planLabel: res.claimedPlanTitle || 'Active Plans',
            newBalance: res.newWalletBalance ?? Math.round((state.walletBalance + res.creditedAmount) * 100) / 100,
          });
        }
      };

      const handleClaimOne = async (investmentId: string) => {
        setErrorMsg('');
        setClaimingId(investmentId);
        const res = await claimDailyIncome(investmentId);
        setClaimingId(null);
        if (!res.ok) {
          setErrorMsg(res.message);
          return;
        }
        if (res.creditedAmount && res.creditedAmount > 0) {
          setRewardPopup({
            amount: res.creditedAmount,
            planLabel: res.claimedPlanTitle || 'Active Plan',
            newBalance: res.newWalletBalance ?? Math.round((state.walletBalance + res.creditedAmount) * 100) / 100,
          });
        }
      };

      return (
        <ModalShell
          title="My Earnings & Daily Reward"
          subtitle="Active plans & today's wallet reward claim"
          onClose={onClose}
          maxWidth="max-w-xl"
        >
          <div className="space-y-4">
            {/* Dual Wallet & Earnings Overview */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-4 rounded-2xl bg-gradient-to-br from-[#f59e0b] to-[#ea580c] text-white shadow-md">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] text-amber-100 font-semibold">Total Earnings</p>
                  <TrendingUp className="w-4 h-4 text-amber-100 shrink-0" />
                </div>
                <p className="font-display font-extrabold text-2xl mt-1 tabular-nums">
                  ৳ {state.totalEarnings.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-gradient-to-br from-[#10b981] to-[#047857] text-white shadow-md">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] text-emerald-100 font-semibold">Wallet Balance</p>
                  <Wallet className="w-4 h-4 text-emerald-100 shrink-0" />
                </div>
                <p className="font-display font-extrabold text-2xl mt-1 tabular-nums">
                  ৳ {state.walletBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </p>
              </div>
            </div>

            {/* Today's Reward Claim Card (আজকের রিওয়ার্ড) */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-50 via-white to-sky-50 border-2 border-emerald-200 shadow-xs space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-600 to-teal-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display font-extrabold text-sm text-[#0B2447]">
                      Today&apos;s Reward · আজকের রিওয়ার্ড
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      {claimDate} · {activeList.length} Active Plan{activeList.length === 1 ? '' : 's'}
                    </p>
                  </div>
                </div>
                {claimedTodayTotal > 0 && (
                  <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[10.5px] font-bold shrink-0 tabular-nums">
                    Claimed +৳{claimedTodayTotal.toLocaleString()}
                  </span>
                )}
              </div>

              {activeList.length === 0 ? (
                <div className="flex items-center justify-between gap-3 pt-1">
                  <p className="text-xs text-slate-600">Activate a plan to unlock your daily reward.</p>
                  <button
                    type="button"
                    onClick={() => onOpenModal({ kind: 'allPlans' })}
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shrink-0 transition-colors"
                  >
                    View Plans
                  </button>
                </div>
              ) : claimableTodayTotal > 0 ? (
                <button
                  type="button"
                  disabled={claimingId !== null}
                  onClick={handleClaimAllToday}
                  className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-[#10b981] to-[#059669] disabled:opacity-60 text-white font-display font-extrabold text-sm shadow-md hover:brightness-105 active:scale-[0.99] transition-all flex items-center justify-center gap-2"
                >
                  {claimingId === 'ALL' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <Coins className="w-4 h-4" />
                      <span>
                        আজকের রিওয়ার্ড ক্লেইম করুন · +৳
                        {claimableTodayTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </span>
                    </>
                  )}
                </button>
              ) : (
                <div className="w-full py-2.5 px-4 rounded-xl bg-emerald-100/80 border border-emerald-200 text-emerald-800 font-bold text-xs flex items-center justify-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>আজকের রিওয়ার্ড ওয়ালেটে যুক্ত হয়েছে (Claimed Today)</span>
                </div>
              )}

              {errorMsg && (
                <p className="text-xs font-medium text-rose-600 bg-rose-50 px-3 py-2 rounded-xl">{errorMsg}</p>
              )}
            </div>

            {/* Active Plans List */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-xs uppercase tracking-wide text-slate-600">
                  Active Plans ({activeList.length})
                </h3>
                {activeList.length > 0 && (
                  <span className="text-[11px] font-semibold text-emerald-700">
                    Daily reward ready
                  </span>
                )}
              </div>

              {activeList.length === 0 ? (
                <div className="p-5 text-center text-xs text-slate-500 rounded-2xl border border-slate-100 bg-slate-50/50">
                  No active plans yet. Activate any plan from Home to start claiming daily rewards.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {activeDetails.map(({ inv, dailyAmount, claimedToday }) => {
                    const canClaimOne = !claimedToday && dailyAmount > 0;

                    return (
                      <div
                        key={inv.id}
                        className="p-3.5 rounded-2xl border border-emerald-200/80 bg-white shadow-xs space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <img
                              src={inv.image}
                              alt={inv.planTitle}
                              className="w-11 h-11 rounded-xl object-cover border border-emerald-100 shrink-0"
                            />
                            <div className="min-w-0">
                              <h4 className="font-display font-bold text-sm text-[#0B2447] truncate">
                                {inv.planTitle}
                              </h4>
                              <p className="text-[11px] text-slate-500 truncate">
                                {inv.startDate} → {inv.maturityDate} ({inv.durationDays}d)
                              </p>
                            </div>
                          </div>
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 bg-emerald-100 text-emerald-800">
                            Active
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
                          <div className="flex items-center gap-4 tabular-nums">
                            <div>
                              <span className="text-[10px] text-slate-400 block">Package Price</span>
                              <strong className="text-[#0B2447]">৳{inv.investAmount.toLocaleString()}</strong>
                            </div>
                            <div>
                              <span className="text-[10px] text-emerald-700 block">Daily Reward</span>
                              <strong className="text-emerald-700">
                                +৳{dailyAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                              </strong>
                            </div>
                          </div>

                          {canClaimOne ? (
                            <button
                              type="button"
                              disabled={claimingId !== null}
                              onClick={() => handleClaimOne(inv.id)}
                              className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#10b981] to-[#059669] hover:brightness-105 disabled:opacity-60 text-white text-[11px] font-bold transition-all flex items-center gap-1.5 shrink-0 shadow-xs"
                            >
                              {claimingId === inv.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <>
                                  <Coins className="w-3.5 h-3.5" />
                                  <span>Claim Reward</span>
                                </>
                              )}
                            </button>
                          ) : claimedToday ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold shrink-0">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Claimed
                            </span>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Recent Credited Income History */}
            {earningsHistory.length > 0 && (
              <div className="space-y-2">
                <h3 className="font-display font-bold text-xs uppercase tracking-wide text-slate-600">
                  Recent Income Credits
                </h3>
                <div className="rounded-2xl border border-slate-100 divide-y divide-slate-100 overflow-hidden">
                  {earningsHistory.slice(0, 5).map((tx) => (
                    <div key={tx.id} className="flex items-center justify-between px-4 py-2.5 bg-white">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#0B2447] truncate">{tx.title}</p>
                        <p className="text-[11px] text-slate-400">{tx.date}</p>
                      </div>
                      <span className="text-xs font-bold text-emerald-600 tabular-nums shrink-0">
                        +৳{tx.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </ModalShell>
      );
    }

    if (modal.kind === 'assets') {
      const activeAsset = ASSETS_DATA.find((a) => a.id === selectedAssetTab) || ASSETS_DATA[0];

      return (
        <ModalShell
          title="Our Asset Reserves"
          subtitle="Diversified Gold, Silver, Land & Real Estate pools with risk transparency"
          onClose={onClose}
          maxWidth="max-w-xl"
        >
          <div className="space-y-4">
            <div className="grid grid-cols-4 gap-2">
              {ASSETS_DATA.map((asset) => (
                <button
                  key={asset.id}
                  type="button"
                  onClick={() => setSelectedAssetTab(asset.id)}
                  className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition-all ${
                    selectedAssetTab === asset.id
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-emerald-50'
                  }`}
                >
                  {asset.name} ({asset.allocationPercent}%)
                </button>
              ))}
            </div>

            <div className="rounded-2xl overflow-hidden border border-emerald-100 bg-gradient-to-b from-white to-emerald-50/40">
              <img src={activeAsset.image} alt={activeAsset.name} className="w-full h-44 object-cover" />
              <div className="p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display font-bold text-lg text-[#0B2447]">{activeAsset.name} Category Pool</h3>
                    <p className="text-xs text-slate-500">
                      Risk Profile: {activeAsset.riskProfile} · Target Mix: {activeAsset.allocationPercent}%
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] text-slate-500">Historical Annual Range</p>
                    <p className="font-display font-bold text-sm text-emerald-700 tabular-nums">
                      {activeAsset.historicalAnnualRange}
                    </p>
                  </div>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{activeAsset.summary}</p>
                <ul className="space-y-1.5">
                  {activeAsset.highlights.map((hl) => (
                    <li key={hl} className="flex items-center gap-2 text-xs text-slate-700">
                      <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>{hl}</span>
                    </li>
                  ))}
                </ul>
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200/70 text-[11px] text-amber-900">
                  <strong>Risk Notice:</strong> {activeAsset.riskNote}
                </div>
                <div className="pt-2 space-y-1 border-t border-emerald-100 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="text-slate-500">Valuation Basis</span>
                    <span className="font-semibold text-[#0B2447] text-right">{activeAsset.valuationBasis}</span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="text-slate-500">Liquidity Terms</span>
                    <span className="font-semibold text-[#0B2447] text-right">{activeAsset.liquidityProfile}</span>
                  </div>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onOpenModal({ kind: 'allPlans' })}
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-display font-bold text-sm transition-colors flex items-center justify-center gap-2"
            >
              <Award className="w-4 h-4" />
              <span>View Plans Backed by {activeAsset.name}</span>
            </button>
          </div>
        </ModalShell>
      );
    }

    return null;
  };

  return (
    <>
      <AnimatePresence>{modal ? renderContent() : null}</AnimatePresence>

      {/* Reward Claimed Celebration Popup */}
      <AnimatePresence>
        {rewardPopup && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/65"
            onClick={() => setRewardPopup(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.85, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 12 }}
              transition={{ type: 'spring', stiffness: 360, damping: 26 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-3xl bg-white shadow-2xl border border-emerald-200 overflow-hidden text-center"
            >
              <div className="relative px-6 pt-7 pb-6 bg-gradient-to-br from-[#064e3b] via-[#059669] to-[#0284c7] text-white">
                <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-300 to-amber-500 text-amber-950 flex items-center justify-center shadow-lg ring-4 ring-white/25 mb-3">
                  <Award className="w-9 h-9" />
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/15 text-[10.5px] font-bold uppercase tracking-wider text-emerald-50">
                  <Sparkles className="w-3 h-3 text-amber-300" />
                  Reward Claimed
                </span>
                <h3 className="font-display font-extrabold text-xl mt-2">
                  রিওয়ার্ড সফল হয়েছে!
                </h3>
                <p className="text-xs text-emerald-100 mt-0.5 truncate">{rewardPopup.planLabel}</p>
              </div>

              <div className="p-6 space-y-4">
                <div className="rounded-2xl bg-emerald-50 border border-emerald-200/80 py-3.5 px-4">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-700">
                    Added to Wallet
                  </p>
                  <p className="font-display font-extrabold text-3xl text-emerald-700 mt-0.5 tabular-nums">
                    +৳{rewardPopup.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </p>
                </div>

                <div className="flex items-center justify-between px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200/70 text-xs">
                  <span className="font-semibold text-slate-600 flex items-center gap-1.5">
                    <Wallet className="w-4 h-4 text-emerald-600" />
                    New Wallet Balance
                  </span>
                  <span className="font-display font-extrabold text-base text-[#0B2447] tabular-nums">
                    ৳ {rewardPopup.newBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setRewardPopup(null)}
                  className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#10b981] to-[#059669] hover:brightness-105 active:scale-[0.98] text-white font-display font-bold text-sm shadow-md transition-all"
                >
                  ঠিক আছে · Done
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
