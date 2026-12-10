import React, { useEffect, useState } from 'react';
import {
  Activity,
  Bell,
  CheckCircle2,
  Gift,
  Headset,
  Loader2,
  Megaphone,
  Plus,
  Send,
  Settings as SettingsIcon,
  Sliders,
  Trash2,
} from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import { BannerItem, NavTab, NotificationItem, PlatformSettings } from '../../types';

type SubTab = 'referrals' | 'banners' | 'notifications' | 'support' | 'settings' | 'logs';

export function AdminManagementTab() {
  const {
    users,
    referrals,
    tickets,
    platformSettings,
    banners,
    adminLogs,
    creditReferralBonus,
    savePlatformSettings,
    saveBanner,
    toggleBannerActive,
    deleteBanner,
    sendAdminNotification,
    replySupportTicket,
    toggleTicketStatus,
  } = useAdmin();

  const [subTab, setSubTab] = useState<SubTab>('referrals');
  const [busyId, setBusyId] = useState<string | null>(null);

  // Settings form
  const [settingsForm, setSettingsForm] = useState<PlatformSettings>(platformSettings);
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setSettingsForm(platformSettings);
  }, [platformSettings]);

  // Banner form
  const [bannerTitle, setBannerTitle] = useState('');
  const [bannerMessage, setBannerMessage] = useState('');
  const [bannerBadge, setBannerBadge] = useState('Notice');
  const [bannerTone, setBannerTone] = useState<BannerItem['tone']>('info');
  const [savingBanner, setSavingBanner] = useState(false);

  // Notification form
  const [notifTarget, setNotifTarget] = useState('ALL');
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMsg, setNotifMsg] = useState('');
  const [notifType, setNotifType] = useState<NotificationItem['type']>('system');
  const [notifTab, setNotifTab] = useState<NavTab>('home');
  const [sendingNotif, setSendingNotif] = useState(false);

  // Support replies
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  // Audit log filter
  const [logCategory, setLogCategory] = useState<string>('ALL');

  const openTicketCount = tickets.filter((t) => t.status === 'Open').length;
  const pendingReferralsCount = referrals.filter((r) => r.status !== 'Credited').length;

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    await savePlatformSettings(settingsForm);
    setSavingSettings(false);
  };

  const handleCreateBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bannerTitle.trim() || !bannerMessage.trim()) return;
    setSavingBanner(true);
    const res = await saveBanner(
      {
        id: '',
        title: bannerTitle,
        message: bannerMessage,
        badge: bannerBadge,
        tone: bannerTone,
        active: true,
      },
      true
    );
    setSavingBanner(false);
    if (res.ok) {
      setBannerTitle('');
      setBannerMessage('');
      setBannerBadge('Notice');
    }
  };

  const handleSendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingNotif(true);
    const res = await sendAdminNotification({
      targetUserId: notifTarget,
      title: notifTitle,
      message: notifMsg,
      type: notifType,
      targetTab: notifTab,
    });
    setSendingNotif(false);
    if (res.ok) {
      setNotifTitle('');
      setNotifMsg('');
    }
  };

  const filteredLogs =
    logCategory === 'ALL'
      ? adminLogs
      : adminLogs.filter((l) => l.category === logCategory);

  return (
    <div className="space-y-4">
      {/* Sub-navigation bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-2.5 flex flex-wrap gap-1.5">
        {[
          { id: 'referrals' as SubTab, label: `Referrals${pendingReferralsCount ? ` (${pendingReferralsCount})` : ''}`, icon: Gift },
          { id: 'banners' as SubTab, label: `Banners (${banners.length})`, icon: Megaphone },
          { id: 'notifications' as SubTab, label: 'Notifications', icon: Bell },
          { id: 'support' as SubTab, label: `Support${openTicketCount ? ` (${openTicketCount})` : ''}`, icon: Headset },
          { id: 'settings' as SubTab, label: 'Payment & Site Settings', icon: SettingsIcon },
          { id: 'logs' as SubTab, label: `Activity Logs (${adminLogs.length})`, icon: Activity },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                active
                  ? 'bg-[#0B2447] text-white shadow-xs'
                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. Referrals Management */}
      {subTab === 'referrals' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="font-display font-bold text-sm text-[#0B2447]">Referral Program Configuration</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Current reward per verified invite:{' '}
                <strong className="text-emerald-700">৳{platformSettings.referralBonusAmount}</strong> ·{' '}
                {platformSettings.referralEnabled ? 'Active' : 'Paused'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSubTab('settings')}
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-[#0B2447] inline-flex items-center gap-1.5"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Edit Bonus Amount</span>
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[680px]">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    <th className="py-3 px-4">Invited User</th>
                    <th className="py-3 px-4">Referral Code</th>
                    <th className="py-3 px-4">Bonus</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {referrals.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-slate-400">
                        No referral records yet.
                      </td>
                    </tr>
                  ) : (
                    referrals.map((ref) => (
                      <tr key={ref.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <p className="font-bold text-[#0B2447]">{ref.name}</p>
                          <p className="font-mono text-[11px] text-slate-500">{ref.memberId} · {ref.joinedDate}</p>
                        </td>
                        <td className="py-3 px-4 font-mono text-emerald-700 font-semibold">
                          {ref.referralCode || '—'}
                        </td>
                        <td className="py-3 px-4 font-bold text-[#0B2447] tabular-nums">
                          ৳{ref.bonusEarned.toLocaleString()}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2.5 py-1 rounded-md text-[10px] font-bold ${
                              ref.status === 'Credited'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {ref.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          {ref.status === 'Credited' ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Credited
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={busyId === ref.id}
                              onClick={async () => {
                                setBusyId(ref.id);
                                await creditReferralBonus(ref);
                                setBusyId(null);
                              }}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold disabled:opacity-50"
                            >
                              Verify &amp; Credit Bonus
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 2. Banners & Announcements */}
      {subTab === 'banners' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <form
            onSubmit={handleCreateBanner}
            className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-3 text-xs"
          >
            <h3 className="font-display font-bold text-sm text-[#0B2447]">Create Announcement Banner</h3>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Badge Label</label>
              <input
                type="text"
                maxLength={32}
                value={bannerBadge}
                onChange={(e) => setBannerBadge(e.target.value)}
                placeholder="Notice / Update / Advisory"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Banner Title *</label>
              <input
                type="text"
                required
                maxLength={80}
                value={bannerTitle}
                onChange={(e) => setBannerTitle(e.target.value)}
                placeholder="e.g. Scheduled Maintenance Window"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Announcement Message *</label>
              <textarea
                rows={3}
                required
                maxLength={240}
                value={bannerMessage}
                onChange={(e) => setBannerMessage(e.target.value)}
                placeholder="Write a clear member-facing notice..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none focus:border-emerald-500 resize-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Banner Style</label>
              <select
                value={bannerTone}
                onChange={(e) => setBannerTone(e.target.value as BannerItem['tone'])}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white outline-none focus:border-emerald-500"
              >
                <option value="info">Info (Sky Blue)</option>
                <option value="success">Positive (Emerald Green)</option>
                <option value="warning">Advisory (Amber)</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={savingBanner}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-display font-bold text-xs inline-flex items-center justify-center gap-1.5"
            >
              {savingBanner ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              <span>Publish Banner</span>
            </button>
          </form>

          <div className="lg:col-span-7 space-y-2.5">
            {banners.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center text-xs text-slate-400">
                No announcement banners created yet.
              </div>
            ) : (
              banners.map((b) => (
                <div
                  key={b.id}
                  className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          b.tone === 'success'
                            ? 'bg-emerald-100 text-emerald-800'
                            : b.tone === 'warning'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-sky-100 text-sky-800'
                        }`}
                      >
                        {b.badge}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          b.active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {b.active ? 'Visible' : 'Hidden'}
                      </span>
                    </div>
                    <h4 className="font-display font-bold text-sm text-[#0B2447] mt-1.5">{b.title}</h4>
                    <p className="text-xs text-slate-600 mt-0.5">{b.message}</p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleBannerActive(b, !b.active)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold"
                    >
                      {b.active ? 'Disable' : 'Enable'}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteBanner(b.id)}
                      aria-label="Delete banner"
                      className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 3. Notification Dispatch */}
      {subTab === 'notifications' && (
        <form
          onSubmit={handleSendNotification}
          className="max-w-2xl bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-3.5 text-xs"
        >
          <div>
            <h3 className="font-display font-bold text-sm text-[#0B2447]">Dispatch Member Notifications</h3>
            <p className="text-slate-500 mt-0.5">Send a targeted alert or broadcast announcement to member notification trays.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Recipient</label>
              <select
                value={notifTarget}
                onChange={(e) => setNotifTarget(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white outline-none focus:border-emerald-500"
              >
                <option value="ALL">All Users ({users.length})</option>
                {users.map((u) => (
                  <option key={u.uid} value={u.uid}>
                    {u.name} ({u.memberId})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Category</label>
              <select
                value={notifType}
                onChange={(e) => setNotifType(e.target.value as NotificationItem['type'])}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white outline-none focus:border-emerald-500"
              >
                <option value="system">System Alert</option>
                <option value="investment">Investment Update</option>
                <option value="deposit">Deposit Info</option>
                <option value="withdraw">Withdrawal Info</option>
                <option value="referral">Referral Notice</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Link Tab</label>
              <select
                value={notifTab}
                onChange={(e) => setNotifTab(e.target.value as NavTab)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white outline-none focus:border-emerald-500"
              >
                <option value="home">Home</option>
                <option value="transaction">Transactions</option>
                <option value="referral">Referral</option>
                <option value="support">Support</option>
                <option value="settings">Settings</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Title *</label>
            <input
              type="text"
              required
              maxLength={100}
              value={notifTitle}
              onChange={(e) => setNotifTitle(e.target.value)}
              placeholder="e.g. Monthly Reserve Valuation Published"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Message *</label>
            <textarea
              rows={3}
              required
              maxLength={280}
              value={notifMsg}
              onChange={(e) => setNotifMsg(e.target.value)}
              placeholder="Enter clear notification details..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none focus:border-emerald-500 resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={sendingNotif}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-display font-bold text-xs inline-flex items-center gap-2"
          >
            {sendingNotif ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            <span>Send Notification</span>
          </button>
        </form>
      )}

      {/* 4. Support Ticket Desk */}
      {subTab === 'support' && (
        <div className="space-y-3">
          {tickets.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center text-xs text-slate-400">
              No support tickets have been opened yet.
            </div>
          ) : (
            tickets.map((t) => (
              <div key={t.id} className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-bold text-emerald-700">{t.id}</span>
                      <span className="text-[11px] text-slate-500">
                        · {t.memberId || t.userId} · {t.category} · {t.createdAt}
                      </span>
                    </div>
                    <h4 className="font-display font-bold text-sm text-[#0B2447] mt-0.5">{t.subject}</h4>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2.5 py-1 rounded-md text-[10px] font-bold ${
                        t.status === 'Open' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {t.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleTicketStatus(t.id, t.status === 'Open' ? 'Resolved' : 'Open')}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold"
                    >
                      Mark {t.status === 'Open' ? 'Resolved' : 'Open'}
                    </button>
                  </div>
                </div>

                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {t.messages.map((m) => (
                    <div
                      key={m.id}
                      className={`p-3 rounded-xl text-xs ${
                        m.sender === 'agent'
                          ? 'bg-emerald-50 border border-emerald-200/70 ml-6'
                          : 'bg-slate-50 border border-slate-200/70 mr-6'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 mb-1">
                        <span>{m.sender === 'agent' ? 'Tk Invest Admin Desk' : `Member (${t.memberId || 'User'})`}</span>
                        <span>{m.time}</span>
                      </div>
                      <p className="text-slate-700">{m.text}</p>
                    </div>
                  ))}
                </div>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const draft = replyDrafts[t.id] || '';
                    if (!draft.trim()) return;
                    setReplyDrafts((prev) => ({ ...prev, [t.id]: '' }));
                    await replySupportTicket(t.id, t.userId || '', draft);
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={replyDrafts[t.id] || ''}
                    onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))}
                    placeholder="Write official support reply..."
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs outline-none focus:border-emerald-500"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-[#0B2447] hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Reply</span>
                  </button>
                </form>
              </div>
            ))
          )}
        </div>
      )}

      {/* 5. Payment Methods, Referral & Website Settings */}
      {subTab === 'settings' && (
        <form onSubmit={handleSaveSettings} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Website & Limits */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-3">
              <h3 className="font-display font-bold text-sm text-[#0B2447]">Website &amp; Platform Controls</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Website Name</label>
                  <input
                    type="text"
                    required
                    value={settingsForm.siteName}
                    onChange={(e) => setSettingsForm((s) => ({ ...s, siteName: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Tagline</label>
                  <input
                    type="text"
                    required
                    value={settingsForm.tagline}
                    onChange={(e) => setSettingsForm((s) => ({ ...s, tagline: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Support Hotline</label>
                  <input
                    type="text"
                    required
                    value={settingsForm.supportPhone}
                    onChange={(e) => setSettingsForm((s) => ({ ...s, supportPhone: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Support Email</label>
                  <input
                    type="email"
                    required
                    value={settingsForm.supportEmail}
                    onChange={(e) => setSettingsForm((s) => ({ ...s, supportEmail: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Min Deposit (৳)</label>
                  <input
                    type="number"
                    min={50}
                    max={50000}
                    required
                    value={settingsForm.minDepositAmount}
                    onChange={(e) => setSettingsForm((s) => ({ ...s, minDepositAmount: Number(e.target.value) }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold tabular-nums outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Min Withdraw (৳)</label>
                  <input
                    type="number"
                    min={50}
                    max={50000}
                    required
                    value={settingsForm.minWithdrawAmount}
                    onChange={(e) => setSettingsForm((s) => ({ ...s, minWithdrawAmount: Number(e.target.value) }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold tabular-nums outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Referral Bonus (৳)</label>
                  <input
                    type="number"
                    min={0}
                    max={5000}
                    required
                    value={settingsForm.referralBonusAmount}
                    onChange={(e) => setSettingsForm((s) => ({ ...s, referralBonusAmount: Number(e.target.value) }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold tabular-nums outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="flex flex-col justify-center gap-2 pt-2">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settingsForm.referralEnabled}
                      onChange={(e) => setSettingsForm((s) => ({ ...s, referralEnabled: e.target.checked }))}
                      className="rounded border-slate-300 text-emerald-600"
                    />
                    <span className="font-semibold text-slate-700">Enable Referral Program</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settingsForm.maintenanceMode}
                      onChange={(e) => setSettingsForm((s) => ({ ...s, maintenanceMode: e.target.checked }))}
                      className="rounded border-slate-300 text-rose-600"
                    />
                    <span className="font-semibold text-rose-700">Maintenance Mode (Pauses User Access)</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Payment Channels */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-3">
              <h3 className="font-display font-bold text-sm text-[#0B2447]">Payment Gateway &amp; Merchant Accounts</h3>
              <div className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={settingsForm.bkashEnabled}
                    onChange={(e) => setSettingsForm((s) => ({ ...s, bkashEnabled: e.target.checked }))}
                    className="rounded border-slate-300 text-emerald-600"
                  />
                  <span className="w-20 font-bold text-slate-700">bKash</span>
                  <input
                    type="text"
                    required
                    value={settingsForm.bkashNumber}
                    onChange={(e) => setSettingsForm((s) => ({ ...s, bkashNumber: e.target.value }))}
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 font-mono outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={settingsForm.nagadEnabled}
                    onChange={(e) => setSettingsForm((s) => ({ ...s, nagadEnabled: e.target.checked }))}
                    className="rounded border-slate-300 text-emerald-600"
                  />
                  <span className="w-20 font-bold text-slate-700">Nagad</span>
                  <input
                    type="text"
                    required
                    value={settingsForm.nagadNumber}
                    onChange={(e) => setSettingsForm((s) => ({ ...s, nagadNumber: e.target.value }))}
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 font-mono outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={settingsForm.rocketEnabled}
                    onChange={(e) => setSettingsForm((s) => ({ ...s, rocketEnabled: e.target.checked }))}
                    className="rounded border-slate-300 text-emerald-600"
                  />
                  <span className="w-20 font-bold text-slate-700">Rocket</span>
                  <input
                    type="text"
                    required
                    value={settingsForm.rocketNumber}
                    onChange={(e) => setSettingsForm((s) => ({ ...s, rocketNumber: e.target.value }))}
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 font-mono outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 space-y-2.5">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settingsForm.bankEnabled}
                    onChange={(e) => setSettingsForm((s) => ({ ...s, bankEnabled: e.target.checked }))}
                    className="rounded border-slate-300 text-emerald-600"
                  />
                  <span className="font-bold text-slate-700">Enable Escrow Bank Transfer</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Bank Name</label>
                    <input
                      type="text"
                      required
                      value={settingsForm.bankName}
                      onChange={(e) => setSettingsForm((s) => ({ ...s, bankName: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Escrow Account No.</label>
                    <input
                      type="text"
                      required
                      value={settingsForm.bankAccountNumber}
                      onChange={(e) => setSettingsForm((s) => ({ ...s, bankAccountNumber: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-slate-700 mb-1">Account Title</label>
                    <input
                      type="text"
                      required
                      value={settingsForm.bankAccountName}
                      onChange={(e) => setSettingsForm((s) => ({ ...s, bankAccountName: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingSettings}
              className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-display font-bold text-xs shadow-sm inline-flex items-center gap-2"
            >
              {savingSettings ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              <span>Save Platform Settings</span>
            </button>
          </div>
        </form>
      )}

      {/* 6. Immutable Admin Activity Logs */}
      {subTab === 'logs' && (
        <div className="space-y-3">
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold text-[#0B2447]">Immutable Admin Audit Trail</p>
            <div className="flex items-center gap-1.5 flex-wrap">
              {['ALL', 'users', 'deposits', 'withdrawals', 'investments', 'referrals', 'support', 'settings'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setLogCategory(cat)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold capitalize ${
                    logCategory === cat
                      ? 'bg-[#0B2447] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[720px]">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    <th className="py-3 px-4">Timestamp</th>
                    <th className="py-3 px-4">Admin</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Action</th>
                    <th className="py-3 px-4">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredLogs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-slate-400">
                        No audit logs recorded yet.
                      </td>
                    </tr>
                  ) : (
                    filteredLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4 text-[11px] text-slate-500 whitespace-nowrap">{log.date}</td>
                        <td className="py-2.5 px-4 font-medium text-[#0B2447]">{log.adminEmail}</td>
                        <td className="py-2.5 px-4">
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-bold capitalize">
                            {log.category}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 font-bold text-[#0B2447]">{log.action}</td>
                        <td className="py-2.5 px-4 text-slate-600">{log.details}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
