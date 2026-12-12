import React, { useState } from 'react';
import { Check, CheckCircle2, Clock, Copy, Gift, Share2, Users } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function ReferralView() {
  const { state, showToast } = useApp();
  const [copiedCode, setCopiedCode] = useState(false);

  const inviteUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?ref=${state.profile.referralCode}`
      : `https://tkinvest.bd/?ref=${state.profile.referralCode}`;

  const bonusAmount = Number(state.platformSettings.referralBonusAmount ?? 100);
  const referralEnabled = state.platformSettings.referralEnabled !== false;
  const pendingBonusCount = state.referrals.filter((r) => r.status !== 'Credited').length;

  const handleCopy = (text: string, isCode?: boolean) => {
    navigator.clipboard?.writeText(text);
    if (isCode) {
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    }
    showToast('Copied to clipboard!');
  };

  return (
    <div className="space-y-4">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#e3f4fe] via-[#f1fbff] to-[#d9f99d]/40 border border-emerald-200/80 shadow-sm p-5">
        <div className="flex flex-col sm:flex-row items-center gap-4 justify-between">
          <div className="flex items-center gap-4">
            <img
              src="/assets/crops/gift_box.png"
              alt="Referral Reward"
              className="w-24 h-20 object-contain rounded-2xl shrink-0"
            />
            <div>
              <h1 className="font-display font-extrabold text-2xl text-[#064e3b]">Refer &amp; Earn</h1>
              <p className="text-xs sm:text-sm text-slate-700 mt-1 max-w-md leading-relaxed">
                {referralEnabled ? (
                  <>
                    Invite friends to Tk Invest and earn a{' '}
                    <strong className="text-emerald-700">৳{bonusAmount.toLocaleString()} reward</strong> once your referred friend completes verification and opens an active allocation.
                  </>
                ) : (
                  <span className="text-amber-800 font-semibold">
                    The referral bonus program is currently paused by administration. Existing credited rewards remain in your wallet.
                  </span>
                )}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5 w-full sm:w-auto shrink-0">
            <div className="px-4 py-3 rounded-2xl bg-white/90 border border-emerald-100 text-center">
              <p className="text-[11px] text-slate-500">Friends Joined</p>
              <p className="font-display font-extrabold text-xl text-[#0B2447] tabular-nums">
                {state.referrals.length}
              </p>
            </div>
            <div className="px-4 py-3 rounded-2xl bg-emerald-600 text-white text-center shadow-sm">
              <p className="text-[11px] text-emerald-100">Credited Bonus</p>
              <p className="font-display font-extrabold text-xl tabular-nums">
                ৳{state.referralBonusTotal.toLocaleString()}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Referral Link & Program Rules */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-3xl bg-white/95 border border-emerald-200/80 shadow-sm p-5 space-y-4">
          <h2 className="font-display font-bold text-base text-[#0B2447]">Your Invite Code &amp; Link</h2>
          <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200/70 flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] text-emerald-800 font-medium">Referral Code</p>
              <p className="font-mono font-bold text-base text-[#0B2447]">{state.profile.referralCode}</p>
            </div>
            <button
              type="button"
              onClick={() => handleCopy(state.profile.referralCode, true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedCode ? 'Copied' : 'Copy Code'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={inviteUrl}
              className="flex-1 px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 font-mono truncate"
            />
            <button
              type="button"
              onClick={() => handleCopy(inviteUrl)}
              className="px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Copy Link</span>
            </button>
          </div>
        </div>

        <div className="rounded-3xl bg-white/95 border border-emerald-200/80 shadow-sm p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Gift className="w-5 h-5 text-emerald-600" />
              <h2 className="font-display font-bold text-base text-[#0B2447]">Referral Bonus Tracking</h2>
            </div>
            {pendingBonusCount > 0 && (
              <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
                {pendingBonusCount} Pending
              </span>
            )}
          </div>
          <ol className="space-y-2 text-xs text-slate-600 leading-relaxed">
            <li className="flex items-start gap-2">
              <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                1
              </span>
              <span>Share your unique referral code or signup link with friends.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <span>Your friend enters your code during registration and receives a unique Member ID.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                3
              </span>
              <span>
                Once verified and approved by the system, a ৳{bonusAmount.toLocaleString()} bonus is credited directly to your wallet. At least 1 referral unlocks withdrawals.
              </span>
            </li>
          </ol>
        </div>
      </div>

      {/* Invited Friends List */}
      <div className="rounded-3xl bg-white/95 border border-emerald-200/80 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-emerald-600" />
            <h3 className="font-display font-bold text-sm text-[#0B2447]">Invited Friends</h3>
          </div>
          <span className="text-xs text-slate-500 tabular-nums">{state.referrals.length} members</span>
        </div>
        {state.referrals.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No referred friends yet. Share your code above to start earning referral bonuses!
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {state.referrals.map((ref) => (
              <div key={ref.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                <div>
                  <p className="font-display font-bold text-sm text-[#0B2447]">{ref.name}</p>
                  <p className="text-[11px] text-slate-500 tabular-nums">
                    {ref.memberId} · Joined {ref.joinedDate}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-display font-bold text-sm text-emerald-600 tabular-nums">
                    +৳{ref.bonusEarned.toLocaleString()}
                  </p>
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                      ref.status === 'Credited'
                        ? 'text-emerald-700'
                        : ref.status === 'Verified'
                        ? 'text-sky-700'
                        : 'text-amber-600'
                    }`}
                  >
                    {ref.status === 'Credited' ? (
                      <CheckCircle2 className="w-3 h-3" />
                    ) : (
                      <Clock className="w-3 h-3" />
                    )}
                    {ref.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
