import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, FileText, Lock, Scale, ShieldAlert, X } from 'lucide-react';

export type LegalDocumentTab = 'risk' | 'investment' | 'terms' | 'privacy';

interface LegalModalProps {
  open: boolean;
  initialTab?: LegalDocumentTab;
  onClose: () => void;
}

const TABS: { id: LegalDocumentTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'risk', label: 'Risk Disclosure', icon: AlertTriangle },
  { id: 'investment', label: 'Investment Terms', icon: Scale },
  { id: 'terms', label: 'Terms of Service', icon: FileText },
  { id: 'privacy', label: 'Privacy Policy', icon: Lock },
];

export function LegalModal({ open, initialTab = 'risk', onClose }: LegalModalProps) {
  const [activeTab, setActiveTab] = useState<LegalDocumentTab>(initialTab);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
    }
  }, [open, initialTab]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/55 backdrop-blur-xs"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-2xl bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-emerald-100 max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-100 bg-gradient-to-r from-emerald-50 via-white to-sky-50 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="font-display font-bold text-base sm:text-lg text-[#0B2447]">
                    Tk Invest Legal &amp; Risk Disclosures
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Capital at risk · Variable asset-linked terms · Member data protection
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close legal disclosures"
                className="min-h-[40px] min-w-[40px] rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-4 py-2.5 border-b border-slate-100 bg-slate-50/70 flex gap-1.5 overflow-x-auto shrink-0">
              {TABS.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                      active
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-emerald-50'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="p-5 overflow-y-auto flex-1 text-xs sm:text-[13px] text-slate-700 leading-relaxed space-y-4">
              {activeTab === 'risk' && (
                <div className="space-y-3.5">
                  <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950">
                    <p className="font-display font-bold text-sm mb-1">Important Risk Warning</p>
                    <p>
                      Participation in asset-backed investment plans carries financial risk. Displayed return ranges are
                      non-guaranteed historical estimates and future performance may be lower, zero, or negative depending on
                      underlying asset markets.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-sm text-[#0B2447] mb-1">1. No Guaranteed Returns</h3>
                    <p>
                      Tk Invest does not promise fixed daily profits, guaranteed doubling, or risk-free income. Any projected
                      annual range reflects estimated variable yields after management and custody expenses.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-sm text-[#0B2447] mb-1">2. Commodity &amp; Real Asset Volatility</h3>
                    <p>
                      Precious metals (Gold, Silver) fluctuate with global spot prices and BDT exchange movements. Real estate
                      and agricultural land allocations carry liquidity, tenant occupancy, seasonal harvest, and local market risks.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-sm text-[#0B2447] mb-1">3. Liquidity &amp; Lock-in Constraints</h3>
                    <p>
                      Each plan specifies a holding cycle (e.g., 180, 270, or 365 days). Early redemption before cycle maturity
                      is subject to advance notice windows and the disclosed early-settlement administrative fee.
                    </p>
                  </div>
                </div>
              )}

              {activeTab === 'investment' && (
                <div className="space-y-3.5">
                  <div>
                    <h3 className="font-display font-bold text-sm text-[#0B2447] mb-1">1. Eligibility &amp; Verified Funds</h3>
                    <p>
                      Subscriptions are funded exclusively from your verified Tk Invest wallet balance. Pending deposits cannot be
                      allocated until transaction IDs and payment receipts pass verification and settle to your wallet.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-sm text-[#0B2447] mb-1">2. Management &amp; Custody Fees</h3>
                    <p>
                      Each plan clearly states its annual management/custody fee (0.65%–1.25%) before you confirm allocation.
                      Fees cover administration, asset servicing, and depository oversight.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-sm text-[#0B2447] mb-1">3. Settlement &amp; Ledger Integrity</h3>
                    <p>
                      Every subscription, maturity event, payout settlement, deposit, and withdrawal creates an immutable ledger
                      entry in your Transaction History with a unique reference code.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-sm text-[#0B2447] mb-1">4. Referral Program Conditions</h3>
                    <p>
                      Referral rewards are eligible only for unique, verified member sign-ups using a valid invite code.
                      Self-referrals, duplicate accounts, or reversed deposits are disqualified.
                    </p>
                  </div>
                </div>
              )}

              {activeTab === 'terms' && (
                <div className="space-y-3.5">
                  <div>
                    <h3 className="font-display font-bold text-sm text-[#0B2447] mb-1">1. Account Ownership &amp; Accuracy</h3>
                    <p>
                      You must provide accurate identification details, keep login credentials secure, and maintain only one
                      personal account per individual unless explicitly authorized.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-sm text-[#0B2447] mb-1">2. Deposit &amp; Withdrawal Verification</h3>
                    <p>
                      Submitting fabricated transaction IDs, reused receipt screenshots, or third-party unauthorized accounts
                      will result in request rejection and account restriction. Verified withdrawals are paid to your designated
                      bKash, Nagad, Rocket, or Bank account.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-sm text-[#0B2447] mb-1">3. Prohibited Conduct</h3>
                    <p>
                      Attempting to bypass transaction limits, tamper with ledger requests, or automate duplicate submissions
                      is strictly prohibited and monitored through server-side security rules and activity logs.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-sm text-[#0B2447] mb-1">4. Compliance &amp; Updates</h3>
                    <p>
                      Tk Invest reserves the right to pause plans, update minimum deposit/withdrawal thresholds, or restrict
                      accounts pending compliance or verification review.
                    </p>
                  </div>
                </div>
              )}

              {activeTab === 'privacy' && (
                <div className="space-y-3.5">
                  <div>
                    <h3 className="font-display font-bold text-sm text-[#0B2447] mb-1">1. Data We Collect</h3>
                    <p>
                      We collect account registration details (name, email, phone number, unique Member ID), wallet and
                      investment ledger records, payment receipts submitted for deposit verification, and support messages.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-sm text-[#0B2447] mb-1">2. Access Isolation &amp; Security</h3>
                    <p>
                      Member profiles, wallet balances, deposit screenshots, and withdrawal account numbers are strictly
                      isolated per authenticated user ID via database security rules. Only your authenticated account and
                      authorized administrators can review your financial records.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-sm text-[#0B2447] mb-1">3. Retention &amp; Audit Records</h3>
                    <p>
                      Financial transaction records and administrative approval logs are retained as immutable audit trails for
                      account reconciliation, dispute resolution, and fraud prevention.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-sm text-[#0B2447] mb-1">4. Your Controls</h3>
                    <p>
                      You may update your contact name, phone number, and security notification settings from the Settings tab,
                      or contact Member Support to review account closure or data inquiries.
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50 flex justify-end shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-display font-bold text-xs transition-colors"
              >
                Close Document
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
