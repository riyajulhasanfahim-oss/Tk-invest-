import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BadgeCheck,
  Bell,
  CheckCircle2,
  FileText,
  Lock,
  LogOut,
  MailCheck,
  Save,
  Scale,
  Shield,
  User,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { LegalDocumentTab, LegalModal } from './LegalModal';

export function SettingsView() {
  const { state, updateProfile, resendVerificationEmail, logout } = useApp();
  const [name, setName] = useState(state.profile.name);
  const [phone, setPhone] = useState(state.profile.phone);
  const [saving, setSaving] = useState(false);
  const [legalTab, setLegalTab] = useState<LegalDocumentTab | null>(null);

  useEffect(() => {
    setName(state.profile.name);
    setPhone(state.profile.phone);
  }, [state.profile.name, state.profile.phone]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await updateProfile({
      name: name.trim() || state.profile.name,
      phone: phone.trim(),
    });
    setSaving(false);
  };

  return (
    <div className="space-y-4">
      {/* Profile Identity Summary */}
      <div className="rounded-3xl bg-white/95 border border-emerald-200/80 shadow-sm p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <img
            src={state.profile.avatar}
            alt={state.profile.name}
            className="w-16 h-16 rounded-full object-cover border-2 border-emerald-600"
          />
          <div>
            <div className="flex items-center gap-1.5">
              <h1 className="font-display font-extrabold text-lg text-[#0B2447]">{state.profile.name}</h1>
              {state.profile.verified && (
                <BadgeCheck className="w-4 h-4 text-[#1d9bf0] fill-[#1d9bf0] stroke-white" />
              )}
            </div>
            <p className="text-xs text-slate-600 tabular-nums">
              {state.profile.tier} · ID: {state.profile.memberId}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => logout('login')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-bold transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Email Verification Status */}
      {!state.profile.emailVerified && state.profile.email && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-amber-900">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Verify your email address</p>
              <p className="text-amber-800/90 mt-0.5">
                Please verify <strong>{state.profile.email}</strong> to secure withdrawals and account recovery.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={resendVerificationEmail}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shrink-0 transition-colors"
          >
            <MailCheck className="w-3.5 h-3.5" />
            <span>Resend Verification Email</span>
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Edit Account Details */}
        <form
          onSubmit={handleSave}
          className="rounded-3xl bg-white/95 border border-emerald-200/80 shadow-sm p-5 space-y-3.5"
        >
          <div className="flex items-center gap-2">
            <User className="w-4 h-4 text-emerald-600" />
            <h2 className="font-display font-bold text-base text-[#0B2447]">Profile Details</h2>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
            <input
              type="text"
              minLength={2}
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:border-emerald-500 outline-none"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number</label>
            <input
              type="text"
              maxLength={32}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+880 17XXXXXXXX"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:border-emerald-500 outline-none tabular-nums"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-slate-700">Email Address</label>
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                  state.profile.emailVerified ? 'text-emerald-700' : 'text-amber-600'
                }`}
              >
                {state.profile.emailVerified && <CheckCircle2 className="w-3 h-3" />}
                {state.profile.emailVerified ? 'Verified' : 'Unverified'}
              </span>
            </div>
            <input
              type="email"
              value={state.profile.email}
              readOnly
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-500 text-sm outline-none cursor-not-allowed"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-[#16a34a] to-[#059669] disabled:opacity-60 text-white font-display font-bold text-xs shadow-sm hover:brightness-105 flex items-center justify-center gap-2"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Profile Changes'}</span>
          </button>
        </form>

        {/* Security & Preferences */}
        <div className="rounded-3xl bg-white/95 border border-emerald-200/80 shadow-sm p-5 space-y-3">
          <div className="flex items-center gap-2 mb-1">
            <Shield className="w-4 h-4 text-emerald-600" />
            <h2 className="font-display font-bold text-base text-[#0B2447]">Security &amp; Alerts</h2>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Lock className="w-4 h-4 text-emerald-700 shrink-0" />
              <div>
                <p className="text-xs font-bold text-[#0B2447]">Withdrawal PIN Protection</p>
                <p className="text-[11px] text-slate-500">Require confirmation before payouts</p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={state.profile.pinEnabled}
              onClick={() => updateProfile({ pinEnabled: !state.profile.pinEnabled })}
              className={`w-11 h-6 rounded-full transition-colors p-0.5 ${
                state.profile.pinEnabled ? 'bg-emerald-600' : 'bg-slate-300'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  state.profile.pinEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Shield className="w-4 h-4 text-sky-700 shrink-0" />
              <div>
                <p className="text-xs font-bold text-[#0B2447]">Two-Factor Verification</p>
                <p className="text-[11px] text-slate-500">Extra protection on new devices</p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={state.profile.twoFactorEnabled}
              onClick={() => updateProfile({ twoFactorEnabled: !state.profile.twoFactorEnabled })}
              className={`w-11 h-6 rounded-full transition-colors p-0.5 ${
                state.profile.twoFactorEnabled ? 'bg-emerald-600' : 'bg-slate-300'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  state.profile.twoFactorEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Bell className="w-4 h-4 text-amber-600 shrink-0" />
              <div>
                <p className="text-xs font-bold text-[#0B2447]">Profit &amp; Deposit Alerts</p>
                <p className="text-[11px] text-slate-500">Instant notifications for plan maturity</p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={state.profile.pushNotifications}
              onClick={() => updateProfile({ pushNotifications: !state.profile.pushNotifications })}
              className={`w-11 h-6 rounded-full transition-colors p-0.5 ${
                state.profile.pushNotifications ? 'bg-emerald-600' : 'bg-slate-300'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  state.profile.pushNotifications ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* Legal, Risk Disclosures & Policies */}
      <div className="rounded-3xl bg-white/95 border border-emerald-200/80 shadow-sm p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Scale className="w-4 h-4 text-emerald-600" />
            <h2 className="font-display font-bold text-base text-[#0B2447]">Legal, Risk &amp; Policies</h2>
          </div>
          <span className="text-[11px] font-semibold text-slate-500">Capital at risk</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <button
            type="button"
            onClick={() => setLegalTab('risk')}
            className="flex items-center gap-2 px-3 py-2.5 rounded-2xl bg-amber-50 hover:bg-amber-100/80 border border-amber-200/80 text-xs font-bold text-amber-950 transition-colors text-left"
          >
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>Risk Disclosure</span>
          </button>
          <button
            type="button"
            onClick={() => setLegalTab('investment')}
            className="flex items-center gap-2 px-3 py-2.5 rounded-2xl bg-emerald-50 hover:bg-emerald-100/80 border border-emerald-200/80 text-xs font-bold text-emerald-950 transition-colors text-left"
          >
            <Scale className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Investment Terms</span>
          </button>
          <button
            type="button"
            onClick={() => setLegalTab('terms')}
            className="flex items-center gap-2 px-3 py-2.5 rounded-2xl bg-sky-50 hover:bg-sky-100/80 border border-sky-200/80 text-xs font-bold text-sky-950 transition-colors text-left"
          >
            <FileText className="w-4 h-4 text-sky-600 shrink-0" />
            <span>Terms of Service</span>
          </button>
          <button
            type="button"
            onClick={() => setLegalTab('privacy')}
            className="flex items-center gap-2 px-3 py-2.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-bold text-[#0B2447] transition-colors text-left"
          >
            <Lock className="w-4 h-4 text-slate-600 shrink-0" />
            <span>Privacy Policy</span>
          </button>
        </div>
      </div>

      <LegalModal
        open={legalTab !== null}
        initialTab={legalTab || 'risk'}
        onClose={() => setLegalTab(null)}
      />
    </div>
  );
}
