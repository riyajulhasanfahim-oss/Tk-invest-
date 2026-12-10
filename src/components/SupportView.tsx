import React, { useState } from 'react';
import { ChevronDown, Headset, Loader2, Mail, MessageSquare, Phone, Send } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function SupportView() {
  const { state, createSupportTicket, replyToTicket } = useApp();
  const minWdr = Math.max(200, state.platformSettings.minWithdrawAmount || 200);
  const refBonus = Number(state.platformSettings.referralBonusAmount ?? 50);

  const faqs = [
    {
      q: 'Are investment returns fixed or guaranteed?',
      a: 'No. Estimated annual returns (such as 8%–14% p.a.) are historical projections and vary with Gold, Silver, Land, and Rental Flat market conditions. Capital is at risk and full terms are shown before every allocation.',
    },
    {
      q: 'What fees and lock-in terms apply to plans?',
      a: 'Each pool carries an annual management/custody fee (0.65%–1.25%) and a holding cycle (180–365 days). Early redemption before maturity is permitted with an administrative liquidity fee disclosed on the plan card.',
    },
    {
      q: 'How are deposits and withdrawals verified?',
      a: `Deposit requests with transaction ID and payment screenshot, as well as withdrawal requests (min ৳${minWdr.toLocaleString()} via bKash, Nagad, Rocket, or Bank Transfer), are stored as Pending until verified before any wallet adjustment.`,
    },
    {
      q: 'How does the referral bonus work?',
      a: `Share your referral code from the Referral tab. Once your invited friend registers with your code and passes verification, the ৳${refBonus.toLocaleString()} bonus becomes eligible for crediting to your wallet.`,
    },
  ];

  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('Deposits & Wallet');
  const [message, setMessage] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    const res = await createSupportTicket(subject, category, message);
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }
    setSubject('');
    setMessage('');
  };

  return (
    <div className="space-y-4">
      {/* Support Hero & Channels */}
      <div className="rounded-3xl bg-white/95 border border-emerald-200/80 shadow-sm p-5">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
            <Headset className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-display font-extrabold text-xl text-[#0B2447]">Help &amp; Member Support</h1>
            <p className="text-xs text-slate-500">Dedicated support desk for Member ID {state.profile.memberId}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
          <div className="p-3.5 rounded-2xl bg-emerald-50/80 border border-emerald-100 flex items-center gap-3">
            <Phone className="w-5 h-5 text-emerald-700 shrink-0" />
            <div>
              <p className="text-[11px] text-emerald-800 font-medium">Priority Hotline</p>
              <p className="font-mono font-bold text-sm text-[#0B2447]">{state.platformSettings.supportPhone}</p>
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-sky-50/80 border border-sky-100 flex items-center gap-3">
            <Mail className="w-5 h-5 text-sky-700 shrink-0" />
            <div>
              <p className="text-[11px] text-sky-800 font-medium">Support Email</p>
              <p className="font-semibold text-sm text-[#0B2447]">{state.platformSettings.supportEmail}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Create Ticket + Active Threads */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <form
          onSubmit={handleSubmitTicket}
          className="lg:col-span-5 rounded-3xl bg-white/95 border border-emerald-200/80 shadow-sm p-5 space-y-3.5"
        >
          <h2 className="font-display font-bold text-base text-[#0B2447]">Open New Support Ticket</h2>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-medium bg-white outline-none focus:border-emerald-500"
            >
              <option>Deposits &amp; Wallet</option>
              <option>Withdrawals</option>
              <option>Investment Plans</option>
              <option>Referral Bonus</option>
              <option>Account &amp; KYC</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Subject</label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Brief summary of your question"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs outline-none focus:border-emerald-500"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Message</label>
            <textarea
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Describe how we can help..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs outline-none focus:border-emerald-500 resize-none"
              required
            />
          </div>
          {errorMsg && <p className="text-xs text-rose-600">{errorMsg}</p>}
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-[#16a34a] to-[#059669] disabled:opacity-60 text-white font-display font-bold text-xs shadow-sm hover:brightness-105 flex items-center justify-center gap-2"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <Send className="w-3.5 h-3.5" />
                <span>Submit Ticket</span>
              </>
            )}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-3">
          {state.tickets.length === 0 ? (
            <div className="rounded-3xl bg-white/95 border border-emerald-200/80 shadow-sm p-8 text-center text-xs text-slate-500">
              No support tickets yet. Submit a ticket on the left if you need help with deposits, withdrawals, or plans.
            </div>
          ) : (
            state.tickets.map((ticket) => (
              <div
                key={ticket.id}
                className="rounded-3xl bg-white/95 border border-emerald-200/80 shadow-sm p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-bold text-emerald-700">{ticket.id}</span>
                      <span className="text-[11px] text-slate-400">· {ticket.category}</span>
                    </div>
                    <h3 className="font-display font-bold text-sm text-[#0B2447] mt-0.5">{ticket.subject}</h3>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                      ticket.status === 'Open'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {ticket.status}
                  </span>
                </div>

                <div className="space-y-2 max-h-52 overflow-y-auto">
                  {ticket.messages.map((m) => (
                    <div
                      key={m.id}
                      className={`p-3 rounded-2xl text-xs leading-relaxed ${
                        m.sender === 'user'
                          ? 'bg-emerald-50 border border-emerald-100 ml-6'
                          : 'bg-slate-50 border border-slate-100 mr-6'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 mb-1">
                        <span>{m.sender === 'user' ? state.profile.name : 'Tk Invest Support Desk'}</span>
                        <span>{m.time}</span>
                      </div>
                      <p className="text-slate-700">{m.text}</p>
                    </div>
                  ))}
                </div>

                {ticket.status === 'Open' ? (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const draft = replyDrafts[ticket.id] || '';
                      if (!draft.trim()) return;
                      setReplyDrafts((prev) => ({ ...prev, [ticket.id]: '' }));
                      await replyToTicket(ticket.id, draft);
                    }}
                    className="flex items-center gap-2 pt-1"
                  >
                    <input
                      type="text"
                      value={replyDrafts[ticket.id] || ''}
                      onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [ticket.id]: e.target.value }))}
                      placeholder="Write a follow-up message..."
                      className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs outline-none focus:border-emerald-500"
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 inline-flex items-center gap-1"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Reply</span>
                    </button>
                  </form>
                ) : (
                  <p className="text-[11px] text-slate-500 italic pt-1">
                    This ticket is marked Resolved. Open a new ticket if you need further assistance.
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* FAQs */}
      <div className="rounded-3xl bg-white/95 border border-emerald-200/80 shadow-sm p-5">
        <h2 className="font-display font-bold text-base text-[#0B2447] mb-3">Frequently Asked Questions</h2>
        <div className="divide-y divide-slate-100">
          {faqs.map((faq, idx) => (
            <div key={faq.q} className="py-2.5">
              <button
                type="button"
                onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                className="w-full flex items-center justify-between gap-3 text-left py-1.5"
              >
                <span className="font-display font-bold text-xs sm:text-sm text-[#0B2447]">{faq.q}</span>
                <ChevronDown
                  className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${
                    openFaq === idx ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {openFaq === idx && (
                <p className="text-xs text-slate-600 leading-relaxed pt-1 pb-2">{faq.a}</p>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
