import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  Transaction,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, googleProvider } from '../firebase';
import { DEFAULT_PLATFORM_SETTINGS, INVESTMENT_PLANS } from '../data/initialData';
import {
  ActiveInvestment,
  AdminLogItem,
  AdminUserRecord,
  BannerItem,
  DepositRequestItem,
  InvestmentPlan,
  NavTab,
  NotificationItem,
  PlatformSettings,
  ReferralFriend,
  SupportMessage,
  SupportTicket,
  TransactionItem,
  WithdrawRequestItem,
} from '../types';

export interface AdminActionResult {
  ok: boolean;
  message: string;
}

interface AdminContextValue {
  authReady: boolean;
  checkingAuth: boolean;
  adminUser: User | null;
  isAuthorizedAdmin: boolean;
  accessError: string;
  verificationNeeded: boolean;
  toast: { message: string; type: 'success' | 'error' } | null;
  showToast: (message: string, type?: 'success' | 'error') => void;
  users: AdminUserRecord[];
  depositRequests: DepositRequestItem[];
  withdrawRequests: WithdrawRequestItem[];
  plans: InvestmentPlan[];
  investments: ActiveInvestment[];
  transactions: TransactionItem[];
  referrals: ReferralFriend[];
  tickets: SupportTicket[];
  platformSettings: PlatformSettings;
  banners: BannerItem[];
  adminLogs: AdminLogItem[];
  adminLoginWithEmail: (email: string, password: string) => Promise<AdminActionResult>;
  adminLoginWithGoogle: () => Promise<AdminActionResult>;
  resendAdminVerification: () => Promise<void>;
  adminLogout: () => Promise<void>;
  toggleUserBlock: (user: AdminUserRecord, blocked: boolean) => Promise<AdminActionResult>;
  updateUserMembership: (
    user: AdminUserRecord,
    tier: 'Standard Member' | 'Premium Member',
    verified: boolean
  ) => Promise<AdminActionResult>;
  approveDeposit: (req: DepositRequestItem, adminNote?: string) => Promise<AdminActionResult>;
  rejectDeposit: (req: DepositRequestItem, adminNote?: string) => Promise<AdminActionResult>;
  approveWithdrawal: (
    req: WithdrawRequestItem,
    payoutReference: string,
    adminNote?: string
  ) => Promise<AdminActionResult>;
  rejectWithdrawal: (req: WithdrawRequestItem, adminNote?: string) => Promise<AdminActionResult>;
  seedDefaultPlans: () => Promise<AdminActionResult>;
  saveInvestmentPlan: (plan: InvestmentPlan, isNew: boolean) => Promise<AdminActionResult>;
  togglePlanActive: (plan: InvestmentPlan, active: boolean) => Promise<AdminActionResult>;
  markInvestmentMatured: (inv: ActiveInvestment) => Promise<AdminActionResult>;
  settleInvestment: (inv: ActiveInvestment, payoutAmount: number) => Promise<AdminActionResult>;
  creditReferralBonus: (ref: ReferralFriend) => Promise<AdminActionResult>;
  savePlatformSettings: (next: PlatformSettings) => Promise<AdminActionResult>;
  saveBanner: (banner: Omit<BannerItem, 'createdAtMs'>, isNew: boolean) => Promise<AdminActionResult>;
  toggleBannerActive: (banner: BannerItem, active: boolean) => Promise<AdminActionResult>;
  deleteBanner: (bannerId: string) => Promise<AdminActionResult>;
  sendAdminNotification: (payload: {
    targetUserId: string;
    title: string;
    message: string;
    type: NotificationItem['type'];
    targetTab: NavTab;
  }) => Promise<AdminActionResult>;
  replySupportTicket: (ticketId: string, ticketUserId: string, text: string) => Promise<AdminActionResult>;
  toggleTicketStatus: (ticketId: string, status: 'Open' | 'Resolved') => Promise<AdminActionResult>;
}

const AdminContext = createContext<AdminContextValue | undefined>(undefined);

function toMillis(ts: unknown): number {
  if (ts instanceof Timestamp) return ts.toMillis();
  if (ts && typeof ts === 'object' && 'seconds' in ts) {
    return Number((ts as { seconds: number }).seconds) * 1000;
  }
  return Date.now();
}

function formatTs(ts: unknown): string {
  const d = new Date(toMillis(ts));
  const datePart = d.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
  const timePart = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  return `${datePart} · ${timePart}`;
}

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`;
}

const ADMIN_EMAILS = ['frofficialbd1@gmail.com', 'support.rjworld@gmail.com'];

async function verifyServerAdminAccess(user: User): Promise<{ authorized: boolean; reason?: string; needsVerification?: boolean }> {
  const email = user.email?.toLowerCase() || '';
  if (ADMIN_EMAILS.includes(email) && user.emailVerified) {
    return { authorized: true };
  }
  try {
    // Performs a real server-side rules check on /admins/{uid}; isAdmin() allows get if uid is in admins OR verified admin email
    await getDocFromServer(doc(db, 'admins', user.uid));
    return { authorized: true };
  } catch {
    if (ADMIN_EMAILS.includes(email) && !user.emailVerified) {
      return {
        authorized: false,
        needsVerification: true,
        reason: 'Please verify your administrator email address before accessing the Admin Panel, or add your UID to the admins collection in Firestore.',
      };
    }
    return {
      authorized: false,
      reason: 'Access Denied: Your account does not have server-verified administrator permissions.',
    };
  }
}

export function AdminProvider({ children, active }: { children: React.ReactNode; active: boolean }) {
  const [authReady, setAuthReady] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(false);
  const [adminUser, setAdminUser] = useState<User | null>(null);
  const [isAuthorizedAdmin, setIsAuthorizedAdmin] = useState(false);
  const [accessError, setAccessError] = useState('');
  const [verificationNeeded, setVerificationNeeded] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [depositRequests, setDepositRequests] = useState<DepositRequestItem[]>([]);
  const [withdrawRequests, setWithdrawRequests] = useState<WithdrawRequestItem[]>([]);
  const [plans, setPlans] = useState<InvestmentPlan[]>([]);
  const [investments, setInvestments] = useState<ActiveInvestment[]>([]);
  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [referrals, setReferrals] = useState<ReferralFriend[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [platformSettings, setPlatformSettings] = useState<PlatformSettings>(DEFAULT_PLATFORM_SETTINGS);
  const [banners, setBanners] = useState<BannerItem[]>([]);
  const [adminLogs, setAdminLogs] = useState<AdminLogItem[]>([]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(t);
  }, [toast]);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
  };

  useEffect(() => {
    if (!active) return;
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setAdminUser(null);
        setIsAuthorizedAdmin(false);
        setVerificationNeeded(false);
        setAuthReady(true);
        return;
      }
      setCheckingAuth(true);
      const check = await verifyServerAdminAccess(user);
      setAdminUser(user);
      setIsAuthorizedAdmin(check.authorized);
      setVerificationNeeded(Boolean(check.needsVerification));
      setAccessError(check.authorized ? '' : check.reason || 'Unauthorized');
      setCheckingAuth(false);
      setAuthReady(true);
    });
    return unsub;
  }, [active]);

  // Live Admin Listeners strictly gated on active && authReady && isAuthorizedAdmin
  useEffect(() => {
    if (!active || !authReady || !isAuthorizedAdmin || !adminUser) return;

    const unsubs: (() => void)[] = [];

    unsubs.push(
      onSnapshot(
        query(collection(db, 'users'), limit(200)),
        (snap) => {
          const list: AdminUserRecord[] = snap.docs
            .map((dSnap) => {
              const d = dSnap.data();
              const ms = toMillis(d.createdAt);
              return {
                uid: d.uid,
                name: d.name,
                memberId: d.memberId,
                tier: d.tier,
                role: d.role,
                verified: Boolean(d.verified),
                blocked: Boolean(d.blocked),
                emailVerified: true,
                phone: d.phone || '',
                email: d.email || '',
                avatar: d.avatar || '/assets/crops/avatar.png',
                referralCode: d.referralCode,
                referredByCode: d.referredByCode,
                pinEnabled: Boolean(d.pinEnabled),
                twoFactorEnabled: Boolean(d.twoFactorEnabled),
                pushNotifications: Boolean(d.pushNotifications),
                walletBalance: Number(d.walletBalance || 0),
                totalEarnings: Number(d.totalEarnings || 0),
                referralBonusTotal: Number(d.referralBonusTotal || 0),
                joinedDate: formatTs(d.createdAt).split(' · ')[0],
                createdAtMs: ms,
              };
            })
            .sort((a, b) => b.createdAtMs - a.createdAtMs);
          setUsers(list);
        },
        (err) => console.error('Admin users listener error:', err)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'depositRequests'), limit(200)),
        (snap) => {
          const list: DepositRequestItem[] = snap.docs
            .map((dSnap) => {
              const d = dSnap.data();
              return {
                id: d.id,
                userId: d.userId,
                memberId: d.memberId,
                userName: d.userName,
                paymentMethod: d.paymentMethod,
                senderAccount: d.senderAccount,
                transactionId: d.transactionId,
                amount: Number(d.amount),
                screenshotDataUrl: d.screenshotDataUrl,
                screenshotName: d.screenshotName,
                note: d.note,
                adminNote: d.adminNote,
                reviewedBy: d.reviewedBy,
                status: d.status,
                date: formatTs(d.createdAt),
                createdAtMs: toMillis(d.createdAt),
              };
            })
            .sort((a, b) => b.createdAtMs - a.createdAtMs);
          setDepositRequests(list);
        },
        (err) => console.error('Admin deposits listener error:', err)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'withdrawRequests'), limit(200)),
        (snap) => {
          const list: WithdrawRequestItem[] = snap.docs
            .map((dSnap) => {
              const d = dSnap.data();
              return {
                id: d.id,
                userId: d.userId,
                memberId: d.memberId,
                userName: d.userName,
                paymentMethod: d.paymentMethod,
                accountNumber: d.accountNumber,
                bankName: d.bankName,
                accountHolderName: d.accountHolderName,
                branchOrRouting: d.branchOrRouting,
                payoutReference: d.payoutReference,
                adminNote: d.adminNote,
                reviewedBy: d.reviewedBy,
                amount: Number(d.amount),
                status: d.status,
                date: formatTs(d.createdAt),
                createdAtMs: toMillis(d.createdAt),
              };
            })
            .sort((a, b) => b.createdAtMs - a.createdAtMs);
          setWithdrawRequests(list);
        },
        (err) => console.error('Admin withdrawals listener error:', err)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'investmentPlans'), limit(50)),
        (snap) => {
          const list: InvestmentPlan[] = snap.docs
            .map((dSnap) => {
              const d = dSnap.data();
              return {
                id: d.id,
                title: d.title,
                investAmount: Number(d.investAmount),
                estimatedAnnualReturn: d.estimatedAnnualReturn,
                estimatedPayoutMin: Number(d.estimatedPayoutMin),
                estimatedPayoutMax: Number(d.estimatedPayoutMax),
                durationDays: Number(d.durationDays),
                backingAsset: d.backingAsset,
                riskLevel: d.riskLevel,
                managementFeePercent: Number(d.managementFeePercent),
                lockInTerms: d.lockInTerms,
                riskDisclosure: d.riskDisclosure,
                conditions: Array.isArray(d.conditions) ? d.conditions : [],
                image: d.image,
                popular: Boolean(d.popular),
                active: d.active !== false,
                termsApproved: Boolean(d.termsApproved),
                description: d.description,
              };
            })
            .sort((a, b) => a.investAmount - b.investAmount);
          setPlans(list);
        },
        (err) => console.error('Admin plans listener error:', err)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'investments'), limit(200)),
        (snap) => {
          const list: ActiveInvestment[] = snap.docs
            .map((dSnap) => {
              const d = dSnap.data();
              return {
                id: d.id,
                userId: d.userId,
                planId: d.planId,
                planTitle: d.planTitle,
                investAmount: Number(d.investAmount),
                estimatedReturnMin: Number(d.estimatedReturnMin),
                estimatedReturnMax: Number(d.estimatedReturnMax),
                durationDays: Number(d.durationDays),
                managementFeePercent: Number(d.managementFeePercent),
                startDate: d.startDate,
                maturityDate: d.maturityDate,
                progressPercent: Number(d.progressPercent),
                status: d.status,
                image: d.image,
                createdAtMs: toMillis(d.createdAt),
              };
            })
            .sort((a, b) => b.createdAtMs - a.createdAtMs);
          setInvestments(list);
        },
        (err) => console.error('Admin investments listener error:', err)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'transactions'), limit(300)),
        (snap) => {
          const list: TransactionItem[] = snap.docs
            .map((dSnap) => {
              const d = dSnap.data();
              return {
                id: d.id,
                userId: d.userId,
                reference: d.reference,
                type: d.type,
                title: d.title,
                method: d.method,
                amount: Number(d.amount),
                isCredit: Boolean(d.isCredit),
                date: formatTs(d.createdAt),
                status: d.status,
                note: d.note,
                relatedDocId: d.relatedDocId,
                createdAtMs: toMillis(d.createdAt),
              };
            })
            .sort((a, b) => b.createdAtMs - a.createdAtMs);
          setTransactions(list);
        },
        (err) => console.error('Admin transactions listener error:', err)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'referrals'), limit(200)),
        (snap) => {
          const list: ReferralFriend[] = snap.docs
            .map((dSnap) => {
              const d = dSnap.data();
              return {
                id: d.id,
                referrerUid: d.referrerUid,
                referredUid: d.referredUid,
                name: d.referredName,
                memberId: d.referredMemberId,
                referralCode: d.referralCode,
                joinedDate: formatTs(d.createdAt).split(' · ')[0],
                bonusEarned: Number(d.bonusAmount),
                status: d.status,
                createdAtMs: toMillis(d.createdAt),
              };
            })
            .sort((a, b) => b.createdAtMs - a.createdAtMs);
          setReferrals(list);
        },
        (err) => console.error('Admin referrals listener error:', err)
      )
    );

    const msgUnsubs = new Map<string, () => void>();
    const ticketMsgMap = new Map<string, SupportMessage[]>();

    unsubs.push(
      onSnapshot(
        query(collection(db, 'supportTickets'), limit(100)),
        (snap) => {
          const baseTickets: SupportTicket[] = snap.docs
            .map((dSnap) => {
              const d = dSnap.data();
              return {
                id: d.id,
                userId: d.userId,
                memberId: d.memberId,
                subject: d.subject,
                category: d.category,
                status: d.status,
                createdAt: formatTs(d.createdAt).split(' · ')[0],
                createdAtMs: toMillis(d.createdAt),
                messages: ticketMsgMap.get(d.id) || [],
              };
            })
            .sort((a, b) => b.createdAtMs - a.createdAtMs);

          snap.docs.forEach((dSnap) => {
            const ticketId = dSnap.id;
            if (!msgUnsubs.has(ticketId)) {
              const unsubMsg = onSnapshot(
                query(collection(db, 'supportTickets', ticketId, 'messages'), limit(50)),
                (mSnap) => {
                  const msgs: SupportMessage[] = mSnap.docs
                    .map((mDoc) => {
                      const m = mDoc.data();
                      return {
                        id: m.id,
                        sender: m.sender,
                        text: m.text,
                        time: formatTs(m.createdAt).split(' · ')[1] || 'Now',
                        createdAtMs: toMillis(m.createdAt),
                      };
                    })
                    .sort((a, b) => a.createdAtMs - b.createdAtMs);
                  ticketMsgMap.set(ticketId, msgs);
                  setTickets((prev) =>
                    prev.map((t) => (t.id === ticketId ? { ...t, messages: msgs } : t))
                  );
                },
                (err) => console.error('Admin ticket messages listener error:', err)
              );
              msgUnsubs.set(ticketId, unsubMsg);
            }
          });

          setTickets(baseTickets);
        },
        (err) => console.error('Admin tickets listener error:', err)
      )
    );

    unsubs.push(
      onSnapshot(
        doc(db, 'platformSettings', 'config'),
        (snap) => {
          if (!snap.exists()) return;
          setPlatformSettings({ ...DEFAULT_PLATFORM_SETTINGS, ...(snap.data() as PlatformSettings) });
        },
        (err) => console.error('Admin settings listener error:', err)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'banners'), limit(50)),
        (snap) => {
          const list: BannerItem[] = snap.docs
            .map((dSnap) => {
              const d = dSnap.data();
              return {
                id: d.id,
                title: d.title,
                message: d.message,
                badge: d.badge,
                tone: d.tone,
                active: Boolean(d.active),
                createdAtMs: toMillis(d.createdAt),
              };
            })
            .sort((a, b) => b.createdAtMs - a.createdAtMs);
          setBanners(list);
        },
        (err) => console.error('Admin banners listener error:', err)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'adminLogs'), limit(150)),
        (snap) => {
          const list: AdminLogItem[] = snap.docs
            .map((dSnap) => {
              const d = dSnap.data();
              return {
                id: d.id,
                adminUid: d.adminUid,
                adminEmail: d.adminEmail,
                category: d.category,
                action: d.action,
                targetId: d.targetId,
                details: d.details,
                date: formatTs(d.createdAt),
                createdAtMs: toMillis(d.createdAt),
              };
            })
            .sort((a, b) => b.createdAtMs - a.createdAtMs);
          setAdminLogs(list);
        },
        (err) => console.error('Admin logs listener error:', err)
      )
    );

    return () => {
      unsubs.forEach((fn) => fn());
      msgUnsubs.forEach((fn) => fn());
    };
  }, [active, authReady, isAuthorizedAdmin, adminUser]);

  const appendAdminLogToBatch = (
    batch: ReturnType<typeof writeBatch>,
    category: AdminLogItem['category'],
    action: string,
    targetId: string,
    details: string
  ) => {
    if (!adminUser) return;
    const logId = makeId('log');
    batch.set(doc(db, 'adminLogs', logId), {
      id: logId,
      adminUid: adminUser.uid,
      adminEmail: (adminUser.email || 'admin@tkinvest.bd').slice(0, 120),
      category,
      action: action.slice(0, 120),
      targetId: targetId.slice(0, 128),
      details: details.slice(0, 300),
      createdAt: serverTimestamp(),
    });
  };

  const appendAdminLogToTx = (
    tx: Transaction,
    category: AdminLogItem['category'],
    action: string,
    targetId: string,
    details: string
  ) => {
    if (!adminUser) return;
    const logId = makeId('log');
    tx.set(doc(db, 'adminLogs', logId), {
      id: logId,
      adminUid: adminUser.uid,
      adminEmail: (adminUser.email || 'admin@tkinvest.bd').slice(0, 120),
      category,
      action: action.slice(0, 120),
      targetId: targetId.slice(0, 128),
      details: details.slice(0, 300),
      createdAt: serverTimestamp(),
    });
  };

  const findRelatedPendingTxId = async (relatedDocId: string): Promise<string | null> => {
    const local = transactions.find((t) => t.relatedDocId === relatedDocId && t.status === 'Pending');
    if (local) return local.id;
    const q = query(collection(db, 'transactions'), where('relatedDocId', '==', relatedDocId), limit(1));
    const snap = await getDocs(q);
    if (!snap.empty && snap.docs[0].data().status === 'Pending') {
      return snap.docs[0].id;
    }
    return null;
  };

  const adminLoginWithEmail = async (email: string, password: string): Promise<AdminActionResult> => {
    setAccessError('');
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      const check = await verifyServerAdminAccess(cred.user);
      if (!check.authorized) {
        setIsAuthorizedAdmin(false);
        setVerificationNeeded(Boolean(check.needsVerification));
        setAccessError(check.reason || 'Unauthorized account.');
        return { ok: false, message: check.reason || 'Unauthorized account.' };
      }
      setIsAuthorizedAdmin(true);
      showToast('Admin portal authenticated.');
      return { ok: true, message: 'Authenticated.' };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Admin authentication failed.';
      setAccessError(msg);
      return { ok: false, message: msg };
    }
  };

  const adminLoginWithGoogle = async (): Promise<AdminActionResult> => {
    setAccessError('');
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const check = await verifyServerAdminAccess(cred.user);
      if (!check.authorized) {
        setIsAuthorizedAdmin(false);
        setAccessError(check.reason || 'Unauthorized account.');
        return { ok: false, message: check.reason || 'Unauthorized account.' };
      }
      setIsAuthorizedAdmin(true);
      showToast('Admin portal authenticated via Google.');
      return { ok: true, message: 'Authenticated.' };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      setAccessError(msg);
      return { ok: false, message: msg };
    }
  };

  const resendAdminVerification = async () => {
    if (!auth.currentUser) return;
    try {
      await sendEmailVerification(auth.currentUser);
      showToast('Verification link sent to your email.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to send verification email.', 'error');
    }
  };

  const adminLogout = async () => {
    await signOut(auth);
    setIsAuthorizedAdmin(false);
    setAccessError('');
    showToast('Signed out of Admin Portal.');
  };

  const toggleUserBlock = async (user: AdminUserRecord, blocked: boolean): Promise<AdminActionResult> => {
    if (!isAuthorizedAdmin) return { ok: false, message: 'Unauthorized.' };
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', user.uid), {
      blocked,
      updatedAt: serverTimestamp(),
    });
    const notifId = makeId('notif');
    batch.set(doc(db, 'notifications', notifId), {
      id: notifId,
      userId: user.uid,
      title: blocked ? 'Account Restricted' : 'Account Restored',
      message: blocked
        ? 'Your account access has been restricted by administration. Contact support for review.'
        : 'Your account access has been restored.',
      type: 'system',
      read: false,
      targetTab: 'support',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    appendAdminLogToBatch(
      batch,
      'users',
      blocked ? 'Blocked User' : 'Unblocked User',
      user.memberId,
      `${blocked ? 'Blocked' : 'Unblocked'} ${user.name} (${user.email})`
    );
    try {
      await batch.commit();
      showToast(`${user.name} ${blocked ? 'blocked' : 'unblocked'}.`);
      return { ok: true, message: 'Updated.' };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'Failed to update user status.' };
    }
  };

  const updateUserMembership = async (
    user: AdminUserRecord,
    tier: 'Standard Member' | 'Premium Member',
    verified: boolean
  ): Promise<AdminActionResult> => {
    if (!isAuthorizedAdmin) return { ok: false, message: 'Unauthorized.' };
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', user.uid), {
      tier,
      verified,
      updatedAt: serverTimestamp(),
    });
    const notifId = makeId('notif');
    batch.set(doc(db, 'notifications', notifId), {
      id: notifId,
      userId: user.uid,
      title: 'Membership Updated',
      message: `Your account is now ${tier}${verified ? ' (Verified)' : ''}.`,
      type: 'system',
      read: false,
      targetTab: 'settings',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    appendAdminLogToBatch(
      batch,
      'users',
      'Updated Membership & KYC',
      user.memberId,
      `Set ${user.name} to ${tier}, verified=${String(verified)}`
    );
    try {
      await batch.commit();
      showToast(`Updated ${user.name} (${tier}).`);
      return { ok: true, message: 'Updated.' };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'Failed to update membership.' };
    }
  };

  const approveDeposit = async (req: DepositRequestItem, adminNote?: string): Promise<AdminActionResult> => {
    if (!isAuthorizedAdmin || !adminUser) return { ok: false, message: 'Unauthorized.' };
    if (req.status !== 'Pending') return { ok: false, message: 'Deposit already processed.' };

    try {
      const candidateTxId = await findRelatedPendingTxId(req.id);

      await runTransaction(db, async (tx) => {
        const reqRef = doc(db, 'depositRequests', req.id);
        const userRef = doc(db, 'users', req.userId);
        const txRef = candidateTxId ? doc(db, 'transactions', candidateTxId) : null;

        const [reqSnap, userSnap, txSnap] = await Promise.all([
          tx.get(reqRef),
          tx.get(userRef),
          txRef ? tx.get(txRef) : Promise.resolve(null),
        ]);

        if (!reqSnap.exists()) throw new Error('Deposit request not found.');
        const reqData = reqSnap.data();
        if (reqData.status !== 'Pending') throw new Error('Deposit request has already been processed.');
        if (!userSnap.exists()) throw new Error('User account not found.');

        const depositAmount = Number(reqData.amount || req.amount);
        const currentBalance = Number(userSnap.data().walletBalance || 0);
        const newBalance = Number((currentBalance + depositAmount).toFixed(2));

        tx.update(reqRef, {
          status: 'Approved',
          adminNote: (adminNote || 'Verified payment receipt').trim().slice(0, 240),
          reviewedBy: (adminUser.email || 'admin').slice(0, 120),
          updatedAt: serverTimestamp(),
        });
        tx.update(userRef, {
          walletBalance: newBalance,
          updatedAt: serverTimestamp(),
        });
        if (txRef && txSnap?.exists() && txSnap.data().status === 'Pending') {
          tx.update(txRef, {
            status: 'Completed',
            note: (adminNote || `Verified TrxID ${reqData.transactionId || req.transactionId}`).trim().slice(0, 240),
          });
        }
        const notifId = makeId('notif');
        tx.set(doc(db, 'notifications', notifId), {
          id: notifId,
          userId: req.userId,
          title: 'Deposit Approved',
          message: `৳${depositAmount.toLocaleString()} (${reqData.transactionId || req.transactionId}) has been credited to your wallet.`,
          type: 'deposit',
          read: false,
          targetTab: 'transaction',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        appendAdminLogToTx(
          tx,
          'deposits',
          'Approved Deposit',
          req.id,
          `Credited ৳${depositAmount.toLocaleString()} to ${req.memberId || req.userId} (TrxID: ${req.transactionId})`
        );
      });

      showToast(`Approved ৳${req.amount.toLocaleString()} deposit!`);
      return { ok: true, message: 'Deposit approved.' };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'Failed to approve deposit.' };
    }
  };

  const rejectDeposit = async (req: DepositRequestItem, adminNote?: string): Promise<AdminActionResult> => {
    if (!isAuthorizedAdmin || !adminUser) return { ok: false, message: 'Unauthorized.' };
    if (req.status !== 'Pending') return { ok: false, message: 'Deposit already processed.' };

    try {
      const candidateTxId = await findRelatedPendingTxId(req.id);
      const reason = (adminNote || 'Payment details could not be verified').trim().slice(0, 240);

      await runTransaction(db, async (tx) => {
        const reqRef = doc(db, 'depositRequests', req.id);
        const txRef = candidateTxId ? doc(db, 'transactions', candidateTxId) : null;
        const [reqSnap, txSnap] = await Promise.all([
          tx.get(reqRef),
          txRef ? tx.get(txRef) : Promise.resolve(null),
        ]);

        if (!reqSnap.exists()) throw new Error('Deposit request not found.');
        if (reqSnap.data().status !== 'Pending') throw new Error('Deposit request has already been processed.');

        tx.update(reqRef, {
          status: 'Rejected',
          adminNote: reason,
          reviewedBy: (adminUser.email || 'admin').slice(0, 120),
          updatedAt: serverTimestamp(),
        });
        if (txRef && txSnap?.exists() && txSnap.data().status === 'Pending') {
          tx.update(txRef, {
            status: 'Rejected',
            note: reason,
          });
        }
        const notifId = makeId('notif');
        tx.set(doc(db, 'notifications', notifId), {
          id: notifId,
          userId: req.userId,
          title: 'Deposit Rejected',
          message: `Your ৳${req.amount.toLocaleString()} deposit (${req.transactionId}) was rejected: ${reason}`,
          type: 'deposit',
          read: false,
          targetTab: 'transaction',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        appendAdminLogToTx(
          tx,
          'deposits',
          'Rejected Deposit',
          req.id,
          `Rejected ৳${req.amount.toLocaleString()} for ${req.memberId || req.userId}: ${reason}`
        );
      });

      const methodSlug = req.paymentMethod.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
      const cleanTrxAlnum = req.transactionId.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      if (cleanTrxAlnum.length >= 4) {
        const trxLockId = `${methodSlug}_${cleanTrxAlnum}`.slice(0, 96);
        await deleteDoc(doc(db, 'depositTrxLocks', trxLockId)).catch(() => undefined);
      }

      showToast('Deposit request rejected.');
      return { ok: true, message: 'Deposit rejected.' };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'Failed to reject deposit.' };
    }
  };

  const approveWithdrawal = async (
    req: WithdrawRequestItem,
    payoutReference: string,
    adminNote?: string
  ): Promise<AdminActionResult> => {
    if (!isAuthorizedAdmin || !adminUser) return { ok: false, message: 'Unauthorized.' };
    if (req.status !== 'Pending') return { ok: false, message: 'Withdrawal already processed.' };
    const cleanRef = payoutReference.trim().slice(0, 80);
    if (cleanRef.length < 3) {
      return { ok: false, message: 'Please enter a payout reference number (min 3 chars).' };
    }

    try {
      const candidateTxId = await findRelatedPendingTxId(req.id);

      await runTransaction(db, async (tx) => {
        const reqRef = doc(db, 'withdrawRequests', req.id);
        const userRef = doc(db, 'users', req.userId);
        const txRef = candidateTxId ? doc(db, 'transactions', candidateTxId) : null;

        const [reqSnap, userSnap, txSnap] = await Promise.all([
          tx.get(reqRef),
          tx.get(userRef),
          txRef ? tx.get(txRef) : Promise.resolve(null),
        ]);

        if (!reqSnap.exists()) throw new Error('Withdrawal request not found.');
        const reqData = reqSnap.data();
        if (reqData.status !== 'Pending') throw new Error('Withdrawal has already been processed.');
        if (!userSnap.exists()) throw new Error('User account not found.');

        const withdrawAmount = Number(reqData.amount || req.amount);
        const currentBalance = Number(userSnap.data().walletBalance || 0);
        if (currentBalance < withdrawAmount) {
          throw new Error(
            `User wallet balance (৳${currentBalance.toLocaleString()}) is lower than requested ৳${withdrawAmount.toLocaleString()}.`
          );
        }
        const newBalance = Number((currentBalance - withdrawAmount).toFixed(2));

        tx.update(reqRef, {
          status: 'Approved',
          payoutReference: cleanRef,
          adminNote: (adminNote || 'Payout processed').trim().slice(0, 240),
          reviewedBy: (adminUser.email || 'admin').slice(0, 120),
          updatedAt: serverTimestamp(),
        });
        tx.update(userRef, {
          walletBalance: newBalance,
          updatedAt: serverTimestamp(),
        });
        if (txRef && txSnap?.exists() && txSnap.data().status === 'Pending') {
          tx.update(txRef, {
            status: 'Completed',
            note: `Payout Ref: ${cleanRef}`.slice(0, 240),
          });
        }
        const notifId = makeId('notif');
        tx.set(doc(db, 'notifications', notifId), {
          id: notifId,
          userId: req.userId,
          title: 'Withdrawal Processed',
          message: `৳${withdrawAmount.toLocaleString()} sent to ${req.paymentMethod} (${req.accountNumber}). Ref: ${cleanRef}`,
          type: 'withdraw',
          read: false,
          targetTab: 'transaction',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        appendAdminLogToTx(
          tx,
          'withdrawals',
          'Approved Withdrawal',
          req.id,
          `Processed ৳${withdrawAmount.toLocaleString()} to ${req.memberId || req.userId} via ${req.paymentMethod} (Ref: ${cleanRef})`
        );
      });

      showToast(`Approved ৳${req.amount.toLocaleString()} withdrawal!`);
      return { ok: true, message: 'Withdrawal approved.' };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'Failed to approve withdrawal.' };
    }
  };

  const rejectWithdrawal = async (req: WithdrawRequestItem, adminNote?: string): Promise<AdminActionResult> => {
    if (!isAuthorizedAdmin || !adminUser) return { ok: false, message: 'Unauthorized.' };
    if (req.status !== 'Pending') return { ok: false, message: 'Withdrawal already processed.' };

    try {
      const candidateTxId = await findRelatedPendingTxId(req.id);
      const reason = (adminNote || 'Invalid payout account details').trim().slice(0, 240);

      await runTransaction(db, async (tx) => {
        const reqRef = doc(db, 'withdrawRequests', req.id);
        const txRef = candidateTxId ? doc(db, 'transactions', candidateTxId) : null;
        const [reqSnap, txSnap] = await Promise.all([
          tx.get(reqRef),
          txRef ? tx.get(txRef) : Promise.resolve(null),
        ]);

        if (!reqSnap.exists()) throw new Error('Withdrawal request not found.');
        if (reqSnap.data().status !== 'Pending') throw new Error('Withdrawal has already been processed.');

        tx.update(reqRef, {
          status: 'Rejected',
          adminNote: reason,
          reviewedBy: (adminUser.email || 'admin').slice(0, 120),
          updatedAt: serverTimestamp(),
        });
        if (txRef && txSnap?.exists() && txSnap.data().status === 'Pending') {
          tx.update(txRef, {
            status: 'Rejected',
            note: reason,
          });
        }
        const notifId = makeId('notif');
        tx.set(doc(db, 'notifications', notifId), {
          id: notifId,
          userId: req.userId,
          title: 'Withdrawal Rejected',
          message: `Your ৳${req.amount.toLocaleString()} withdrawal request was rejected: ${reason}`,
          type: 'withdraw',
          read: false,
          targetTab: 'transaction',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        appendAdminLogToTx(
          tx,
          'withdrawals',
          'Rejected Withdrawal',
          req.id,
          `Rejected ৳${req.amount.toLocaleString()} for ${req.memberId || req.userId}: ${reason}`
        );
      });

      showToast('Withdrawal request rejected.');
      return { ok: true, message: 'Withdrawal rejected.' };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'Failed to reject withdrawal.' };
    }
  };

  const seedDefaultPlans = async (): Promise<AdminActionResult> => {
    if (!isAuthorizedAdmin) return { ok: false, message: 'Unauthorized.' };
    const existingIds = new Set(plans.map((p) => p.id));
    const missing = INVESTMENT_PLANS.filter((p) => !existingIds.has(p.id));
    if (missing.length === 0) {
      return { ok: true, message: 'All default plans are already synced in Firestore.' };
    }
    const batch = writeBatch(db);
    missing.forEach((p) => {
      batch.set(doc(db, 'investmentPlans', p.id), {
        id: p.id,
        title: p.title,
        investAmount: p.investAmount,
        estimatedAnnualReturn: p.estimatedAnnualReturn,
        estimatedPayoutMin: p.estimatedPayoutMin,
        estimatedPayoutMax: p.estimatedPayoutMax,
        durationDays: p.durationDays,
        backingAsset: p.backingAsset,
        riskLevel: p.riskLevel,
        managementFeePercent: p.managementFeePercent,
        lockInTerms: p.lockInTerms,
        riskDisclosure: p.riskDisclosure,
        conditions: p.conditions,
        image: p.image,
        popular: Boolean(p.popular),
        active: true,
        termsApproved: true,
        description: p.description,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    appendAdminLogToBatch(
      batch,
      'investments',
      'Synced Default Plans',
      'investmentPlans',
      `Initialized ${missing.length} default investment plans in Firestore`
    );
    try {
      await batch.commit();
      showToast(`Synced ${missing.length} plans to Firestore!`);
      return { ok: true, message: 'Synced plans.' };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'Failed to sync plans.' };
    }
  };

  const saveInvestmentPlan = async (plan: InvestmentPlan, isNew: boolean): Promise<AdminActionResult> => {
    if (!isAuthorizedAdmin) return { ok: false, message: 'Unauthorized.' };
    if (!plan.termsApproved) {
      return { ok: false, message: 'Confirm that plan returns and disclosures follow legally approved variable terms.' };
    }
    if (plan.estimatedPayoutMin < plan.investAmount || plan.estimatedPayoutMax < plan.estimatedPayoutMin) {
      return { ok: false, message: 'Estimated payout range must be >= principal amount.' };
    }

    if (plan.durationDays < 1 || plan.durationDays > 1095) {
      return { ok: false, message: 'Duration must be between 1 and 1095 days.' };
    }

    const cleanId = (isNew
      ? plan.id.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-') || makeId('plan')
      : plan.id
    ).slice(0, 64);

    const payload = {
      id: cleanId,
      title: plan.title.trim().slice(0, 80),
      investAmount: Number(plan.investAmount),
      estimatedAnnualReturn: plan.estimatedAnnualReturn.trim().slice(0, 40),
      estimatedPayoutMin: Number(plan.estimatedPayoutMin),
      estimatedPayoutMax: Number(plan.estimatedPayoutMax),
      durationDays: Number(plan.durationDays),
      backingAsset: plan.backingAsset,
      riskLevel: plan.riskLevel,
      managementFeePercent: Number(plan.managementFeePercent),
      lockInTerms: plan.lockInTerms.trim().slice(0, 300),
      riskDisclosure: plan.riskDisclosure.trim().slice(0, 400),
      conditions: plan.conditions.map((c) => c.trim()).filter(Boolean).slice(0, 8),
      image: plan.image.trim().slice(0, 200),
      popular: Boolean(plan.popular),
      active: plan.active !== false,
      termsApproved: true,
      description: plan.description.trim().slice(0, 300),
      updatedAt: serverTimestamp(),
    };

    try {
      const planRef = doc(db, 'investmentPlans', cleanId);
      const existingSnap = await getDoc(planRef);
      const batch = writeBatch(db);
      if (isNew || !existingSnap.exists()) {
        batch.set(planRef, {
          ...payload,
          createdAt: serverTimestamp(),
        });
      } else {
        batch.update(planRef, payload);
      }
      appendAdminLogToBatch(
        batch,
        'investments',
        isNew ? 'Created Investment Plan' : 'Updated Investment Plan',
        cleanId,
        `${payload.title} (৳${payload.investAmount}, ${payload.durationDays}d, ${payload.estimatedAnnualReturn})`
      );
      await batch.commit();
      showToast(`${isNew ? 'Created' : 'Updated'} plan "${payload.title}".`);
      return { ok: true, message: 'Plan saved.' };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'Failed to save plan.' };
    }
  };

  const togglePlanActive = async (plan: InvestmentPlan, activeVal: boolean): Promise<AdminActionResult> => {
    if (!isAuthorizedAdmin) return { ok: false, message: 'Unauthorized.' };
    try {
      const planRef = doc(db, 'investmentPlans', plan.id);
      const existingSnap = await getDoc(planRef);
      const batch = writeBatch(db);
      if (!existingSnap.exists()) {
        batch.set(planRef, {
          id: plan.id,
          title: plan.title,
          investAmount: Number(plan.investAmount),
          estimatedAnnualReturn: plan.estimatedAnnualReturn,
          estimatedPayoutMin: Number(plan.estimatedPayoutMin),
          estimatedPayoutMax: Number(plan.estimatedPayoutMax),
          durationDays: Number(plan.durationDays),
          backingAsset: plan.backingAsset,
          riskLevel: plan.riskLevel,
          managementFeePercent: Number(plan.managementFeePercent),
          lockInTerms: plan.lockInTerms,
          riskDisclosure: plan.riskDisclosure,
          conditions: Array.isArray(plan.conditions) && plan.conditions.length > 0 ? plan.conditions : ['Standard asset custody terms apply'],
          image: plan.image,
          popular: Boolean(plan.popular),
          active: activeVal,
          termsApproved: true,
          description: plan.description,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.update(planRef, {
          active: activeVal,
          updatedAt: serverTimestamp(),
        });
      }
      appendAdminLogToBatch(
        batch,
        'investments',
        activeVal ? 'Activated Plan' : 'Deactivated Plan',
        plan.id,
        `${plan.title} set to active=${String(activeVal)}`
      );
      await batch.commit();
      showToast(`${plan.title} ${activeVal ? 'activated' : 'deactivated'}.`);
      return { ok: true, message: 'Updated.' };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'Failed to toggle plan.' };
    }
  };

  const markInvestmentMatured = async (inv: ActiveInvestment): Promise<AdminActionResult> => {
    if (!isAuthorizedAdmin) return { ok: false, message: 'Unauthorized.' };
    try {
      await runTransaction(db, async (tx) => {
        const invRef = doc(db, 'investments', inv.id);
        const invSnap = await tx.get(invRef);
        if (!invSnap.exists()) throw new Error('Investment not found.');
        if (invSnap.data().status !== 'Active') {
          throw new Error('Only Active investments can be marked Matured.');
        }

        tx.update(invRef, {
          status: 'Matured',
          progressPercent: 100,
          updatedAt: serverTimestamp(),
        });
        const notifId = makeId('notif');
        tx.set(doc(db, 'notifications', notifId), {
          id: notifId,
          userId: inv.userId,
          title: 'Investment Cycle Matured',
          message: `Your ${inv.planTitle} allocation (৳${inv.investAmount.toLocaleString()}) has reached maturity and is queued for settlement.`,
          type: 'investment',
          read: false,
          targetTab: 'home',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        appendAdminLogToTx(
          tx,
          'investments',
          'Marked Investment Matured',
          inv.id,
          `Marked ${inv.planTitle} (৳${inv.investAmount}) matured for user ${inv.userId}`
        );
      });
      showToast('Investment marked Matured.');
      return { ok: true, message: 'Matured.' };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'Failed to update investment.' };
    }
  };

  const settleInvestment = async (inv: ActiveInvestment, payoutAmount: number): Promise<AdminActionResult> => {
    if (!isAuthorizedAdmin) return { ok: false, message: 'Unauthorized.' };
    if (inv.status === 'Redeemed') return { ok: false, message: 'Already redeemed.' };
    if (!Number.isFinite(payoutAmount) || payoutAmount < inv.investAmount || payoutAmount > 500000) {
      return { ok: false, message: `Settlement must be >= principal (৳${inv.investAmount.toLocaleString()}).` };
    }

    try {
      await runTransaction(db, async (tx) => {
        const invRef = doc(db, 'investments', inv.id);
        const userRef = doc(db, 'users', inv.userId);
        const [invSnap, userSnap] = await Promise.all([tx.get(invRef), tx.get(userRef)]);

        if (!invSnap.exists()) throw new Error('Investment record not found.');
        const invData = invSnap.data();
        if (invData.status === 'Redeemed') throw new Error('Investment has already been settled.');
        if (!userSnap.exists()) throw new Error('Investor account not found.');

        const principal = Number(invData.investAmount || inv.investAmount);
        if (payoutAmount < principal) {
          throw new Error(`Settlement must be >= principal (৳${principal.toLocaleString()}).`);
        }

        const uData = userSnap.data();
        const newBalance = Number((Number(uData.walletBalance || 0) + payoutAmount).toFixed(2));
        const netGain = Math.max(0, Number((payoutAmount - principal).toFixed(2)));
        const newTotalEarnings = Number((Number(uData.totalEarnings || 0) + netGain).toFixed(2));

        const txId = makeId('tx');
        const notifId = makeId('notif');

        tx.update(invRef, {
          status: 'Redeemed',
          progressPercent: 100,
          updatedAt: serverTimestamp(),
        });
        tx.update(userRef, {
          walletBalance: newBalance,
          totalEarnings: newTotalEarnings,
          updatedAt: serverTimestamp(),
        });
        tx.set(doc(db, 'transactions', txId), {
          id: txId,
          userId: inv.userId,
          reference: `TKI-STL-${Math.floor(10000 + Math.random() * 89999)}`,
          type: 'profit',
          title: `${inv.planTitle} Settlement`,
          method: 'Matured Pool Payout',
          amount: payoutAmount,
          isCredit: true,
          status: 'Completed',
          note: `Principal ৳${principal.toLocaleString()} + realized variable return ৳${netGain.toLocaleString()}`,
          relatedDocId: inv.id,
          createdAt: serverTimestamp(),
        });
        tx.set(doc(db, 'notifications', notifId), {
          id: notifId,
          userId: inv.userId,
          title: 'Investment Settled to Wallet',
          message: `৳${payoutAmount.toLocaleString()} from ${inv.planTitle} has been credited to your wallet.`,
          type: 'investment',
          read: false,
          targetTab: 'transaction',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        appendAdminLogToTx(
          tx,
          'investments',
          'Settled Investment Payout',
          inv.id,
          `Settled ৳${payoutAmount.toLocaleString()} (net +৳${netGain.toLocaleString()}) to ${inv.userId}`
        );
      });
      showToast(`Settled ৳${payoutAmount.toLocaleString()} to user wallet.`);
      return { ok: true, message: 'Settled.' };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'Failed to settle investment.' };
    }
  };

  const creditReferralBonus = async (ref: ReferralFriend): Promise<AdminActionResult> => {
    if (!isAuthorizedAdmin) return { ok: false, message: 'Unauthorized.' };
    if (ref.status === 'Credited') return { ok: false, message: 'Referral bonus already credited.' };
    if (!ref.referrerUid) return { ok: false, message: 'Referrer UID missing.' };

    try {
      const creditedAmount = await runTransaction(db, async (tx) => {
        const refRef = doc(db, 'referrals', ref.id);
        const userRef = doc(db, 'users', ref.referrerUid!);
        const [refSnap, userSnap] = await Promise.all([tx.get(refRef), tx.get(userRef)]);

        if (!refSnap.exists()) throw new Error('Referral record not found.');
        const refData = refSnap.data();
        if (refData.status === 'Credited') throw new Error('Referral bonus has already been credited.');
        if (!userSnap.exists()) throw new Error('Referrer account not found.');

        const bonus = Number(refData.bonusAmount ?? ref.bonusEarned);
        const uData = userSnap.data();
        const newBalance = Number((Number(uData.walletBalance || 0) + bonus).toFixed(2));
        const newBonusTotal = Number((Number(uData.referralBonusTotal || 0) + bonus).toFixed(2));
        const newTotalEarnings = Number((Number(uData.totalEarnings || 0) + bonus).toFixed(2));

        tx.update(refRef, {
          status: 'Credited',
        });
        tx.update(userRef, {
          walletBalance: newBalance,
          referralBonusTotal: newBonusTotal,
          totalEarnings: newTotalEarnings,
          updatedAt: serverTimestamp(),
        });
        if (bonus > 0) {
          const txId = makeId('tx');
          tx.set(doc(db, 'transactions', txId), {
            id: txId,
            userId: ref.referrerUid,
            reference: `TKI-REF-${Math.floor(10000 + Math.random() * 89999)}`,
            type: 'referral',
            title: `Referral Bonus · ${ref.name}`,
            method: 'Referral Program',
            amount: bonus,
            isCredit: true,
            status: 'Completed',
            note: `Verified referral (${ref.memberId})`,
            relatedDocId: ref.id,
            createdAt: serverTimestamp(),
          });
        }
        const notifId = makeId('notif');
        tx.set(doc(db, 'notifications', notifId), {
          id: notifId,
          userId: ref.referrerUid,
          title: 'Referral Bonus Credited',
          message: `You received ৳${bonus.toLocaleString()} for referring ${ref.name} (${ref.memberId}).`,
          type: 'referral',
          read: false,
          targetTab: 'referral',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        appendAdminLogToTx(
          tx,
          'referrals',
          'Credited Referral Bonus',
          ref.id,
          `Credited ৳${bonus} to referrer ${ref.referrerUid} for ${ref.memberId}`
        );
        return bonus;
      });
      showToast(`Credited ৳${creditedAmount} referral bonus!`);
      return { ok: true, message: 'Credited.' };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'Failed to credit referral bonus.' };
    }
  };

  const savePlatformSettings = async (next: PlatformSettings): Promise<AdminActionResult> => {
    if (!isAuthorizedAdmin || !adminUser) return { ok: false, message: 'Unauthorized.' };
    const payload = {
      siteName: next.siteName.trim().slice(0, 60),
      tagline: next.tagline.trim().slice(0, 120),
      supportPhone: next.supportPhone.trim().slice(0, 40),
      supportEmail: next.supportEmail.trim().slice(0, 120),
      maintenanceMode: Boolean(next.maintenanceMode),
      referralBonusAmount: Number(next.referralBonusAmount),
      referralEnabled: Boolean(next.referralEnabled),
      minDepositAmount: Number(next.minDepositAmount),
      minWithdrawAmount: Number(next.minWithdrawAmount),
      bkashNumber: next.bkashNumber.trim().slice(0, 40),
      nagadNumber: next.nagadNumber.trim().slice(0, 40),
      rocketNumber: next.rocketNumber.trim().slice(0, 40),
      bankName: next.bankName.trim().slice(0, 80),
      bankAccountNumber: next.bankAccountNumber.trim().slice(0, 60),
      bankAccountName: next.bankAccountName.trim().slice(0, 80),
      bkashEnabled: Boolean(next.bkashEnabled),
      nagadEnabled: Boolean(next.nagadEnabled),
      rocketEnabled: Boolean(next.rocketEnabled),
      bankEnabled: Boolean(next.bankEnabled),
      updatedBy: (adminUser.email || 'admin').slice(0, 120),
      updatedAt: serverTimestamp(),
    };

    const batch = writeBatch(db);
    batch.set(doc(db, 'platformSettings', 'config'), payload);
    appendAdminLogToBatch(
      batch,
      'settings',
      'Updated Platform Settings',
      'config',
      `Updated website, payment channels, and referral bonus (৳${payload.referralBonusAmount})`
    );
    try {
      await batch.commit();
      showToast('Platform settings saved!');
      return { ok: true, message: 'Saved.' };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'Failed to save platform settings.' };
    }
  };

  const saveBanner = async (banner: Omit<BannerItem, 'createdAtMs'>, isNew: boolean): Promise<AdminActionResult> => {
    if (!isAuthorizedAdmin) return { ok: false, message: 'Unauthorized.' };
    const id = isNew ? makeId('bnr') : banner.id;
    const payload = {
      id,
      title: banner.title.trim().slice(0, 80),
      message: banner.message.trim().slice(0, 240),
      badge: banner.badge.trim().slice(0, 32) || 'Notice',
      tone: banner.tone,
      active: Boolean(banner.active),
      updatedAt: serverTimestamp(),
    };
    const batch = writeBatch(db);
    if (isNew) {
      batch.set(doc(db, 'banners', id), { ...payload, createdAt: serverTimestamp() });
    } else {
      batch.update(doc(db, 'banners', id), payload);
    }
    appendAdminLogToBatch(
      batch,
      'settings',
      isNew ? 'Created Banner' : 'Updated Banner',
      id,
      `${payload.title} (${payload.tone}, active=${String(payload.active)})`
    );
    try {
      await batch.commit();
      showToast('Banner saved!');
      return { ok: true, message: 'Banner saved.' };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'Failed to save banner.' };
    }
  };

  const toggleBannerActive = async (banner: BannerItem, activeVal: boolean): Promise<AdminActionResult> => {
    if (!isAuthorizedAdmin) return { ok: false, message: 'Unauthorized.' };
    const batch = writeBatch(db);
    batch.update(doc(db, 'banners', banner.id), {
      active: activeVal,
      updatedAt: serverTimestamp(),
    });
    appendAdminLogToBatch(
      batch,
      'settings',
      activeVal ? 'Enabled Banner' : 'Disabled Banner',
      banner.id,
      banner.title
    );
    try {
      await batch.commit();
      showToast(`Banner ${activeVal ? 'enabled' : 'disabled'}.`);
      return { ok: true, message: 'Updated.' };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'Failed to update banner.' };
    }
  };

  const deleteBanner = async (bannerId: string): Promise<AdminActionResult> => {
    if (!isAuthorizedAdmin) return { ok: false, message: 'Unauthorized.' };
    const logId = makeId('log');
    try {
      await deleteDoc(doc(db, 'banners', bannerId));
      await setDoc(doc(db, 'adminLogs', logId), {
        id: logId,
        adminUid: adminUser?.uid || 'admin',
        adminEmail: (adminUser?.email || 'admin@tkinvest.bd').slice(0, 120),
        category: 'settings',
        action: 'Deleted Banner',
        targetId: bannerId,
        details: `Deleted announcement banner ${bannerId}`,
        createdAt: serverTimestamp(),
      });
      showToast('Banner deleted.');
      return { ok: true, message: 'Deleted.' };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'Failed to delete banner.' };
    }
  };

  const sendAdminNotification = async ({
    targetUserId,
    title,
    message,
    type,
    targetTab,
  }: {
    targetUserId: string;
    title: string;
    message: string;
    type: NotificationItem['type'];
    targetTab: NavTab;
  }): Promise<AdminActionResult> => {
    if (!isAuthorizedAdmin) return { ok: false, message: 'Unauthorized.' };
    const cleanTitle = title.trim().slice(0, 100);
    const cleanMsg = message.trim().slice(0, 280);
    if (cleanTitle.length < 2 || cleanMsg.length < 2) {
      return { ok: false, message: 'Enter valid notification title and message.' };
    }

    const recipients = targetUserId === 'ALL' ? users.map((u) => u.uid) : [targetUserId];
    if (recipients.length === 0) return { ok: false, message: 'No recipients found.' };

    try {
      // Chunk batches to stay safely under Firestore 500 writes/batch limit
      for (let i = 0; i < recipients.length; i += 400) {
        const slice = recipients.slice(i, i + 400);
        const batch = writeBatch(db);
        slice.forEach((uid) => {
          const notifId = makeId('notif');
          batch.set(doc(db, 'notifications', notifId), {
            id: notifId,
            userId: uid,
            title: cleanTitle,
            message: cleanMsg,
            type,
            read: false,
            targetTab,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });
        if (i === 0) {
          appendAdminLogToBatch(
            batch,
            'settings',
            targetUserId === 'ALL' ? 'Broadcast Notification' : 'Sent User Notification',
            targetUserId,
            `Sent "${cleanTitle}" to ${recipients.length} recipient(s)`
          );
        }
        await batch.commit();
      }
      showToast(`Notification sent to ${recipients.length} user(s)!`);
      return { ok: true, message: 'Notification sent.' };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'Failed to send notification.' };
    }
  };

  const replySupportTicket = async (
    ticketId: string,
    ticketUserId: string,
    text: string
  ): Promise<AdminActionResult> => {
    if (!isAuthorizedAdmin) return { ok: false, message: 'Unauthorized.' };
    if (!ticketUserId || !ticketUserId.trim()) {
      return { ok: false, message: 'Ticket owner ID is missing.' };
    }
    const cleanText = text.trim().slice(0, 1000);
    if (!cleanText) return { ok: false, message: 'Enter a reply message.' };

    const msgId = makeId('msg');
    const batch = writeBatch(db);
    batch.set(doc(db, 'supportTickets', ticketId, 'messages', msgId), {
      id: msgId,
      ticketId,
      userId: ticketUserId,
      sender: 'agent',
      text: cleanText,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'supportTickets', ticketId), {
      updatedAt: serverTimestamp(),
    });
    appendAdminLogToBatch(
      batch,
      'support',
      'Replied to Ticket',
      ticketId,
      `Admin replied to support ticket ${ticketId}`
    );
    try {
      await batch.commit();
      showToast('Support reply sent.');
      return { ok: true, message: 'Sent.' };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'Failed to send reply.' };
    }
  };

  const toggleTicketStatus = async (
    ticketId: string,
    status: 'Open' | 'Resolved'
  ): Promise<AdminActionResult> => {
    if (!isAuthorizedAdmin) return { ok: false, message: 'Unauthorized.' };
    const batch = writeBatch(db);
    batch.update(doc(db, 'supportTickets', ticketId), {
      status,
      updatedAt: serverTimestamp(),
    });
    appendAdminLogToBatch(
      batch,
      'support',
      `Marked Ticket ${status}`,
      ticketId,
      `Updated ticket ${ticketId} status to ${status}`
    );
    try {
      await batch.commit();
      showToast(`Ticket marked ${status}.`);
      return { ok: true, message: 'Updated.' };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'Failed to update ticket.' };
    }
  };

  return (
    <AdminContext.Provider
      value={{
        authReady,
        checkingAuth,
        adminUser,
        isAuthorizedAdmin,
        accessError,
        verificationNeeded,
        toast,
        showToast,
        users,
        depositRequests,
        withdrawRequests,
        plans,
        investments,
        transactions,
        referrals,
        tickets,
        platformSettings,
        banners,
        adminLogs,
        adminLoginWithEmail,
        adminLoginWithGoogle,
        resendAdminVerification,
        adminLogout,
        toggleUserBlock,
        updateUserMembership,
        approveDeposit,
        rejectDeposit,
        approveWithdrawal,
        rejectWithdrawal,
        seedDefaultPlans,
        saveInvestmentPlan,
        togglePlanActive,
        markInvestmentMatured,
        settleInvestment,
        creditReferralBonus,
        savePlatformSettings,
        saveBanner,
        toggleBannerActive,
        deleteBanner,
        sendAdminNotification,
        replySupportTicket,
        toggleTicketStatus,
      }}
    >
      {children}
    </AdminContext.Provider>
  );
}

export function useAdmin() {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error('useAdmin must be used inside AdminProvider');
  return ctx;
}
