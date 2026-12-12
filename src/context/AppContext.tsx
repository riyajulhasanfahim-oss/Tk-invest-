import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile as updateAuthProfile,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import {
  DEFAULT_PLATFORM_SETTINGS,
  INVESTMENT_PLANS,
  getBdtTodayInfo,
  getInvestmentDailyClaimAmount,
  isSameBdtDay,
} from '../data/initialData';
import {
  ActiveInvestment,
  AppState,
  AuthView,
  BannerItem,
  DailyClaimItem,
  DepositRequestItem,
  InvestmentPlan,
  NavTab,
  NotificationItem,
  PaymentMethod,
  PlatformSettings,
  ReferralFriend,
  SupportMessage,
  SupportTicket,
  TransactionItem,
  UserProfile,
  WithdrawRequestItem,
} from '../types';

interface ActionResult {
  ok: boolean;
  message: string;
  isAdmin?: boolean;
  creditedAmount?: number;
  claimedCount?: number;
  newWalletBalance?: number;
  claimedPlanTitle?: string;
}

interface RegisterPayload {
  name: string;
  email: string;
  phone: string;
  password: string;
  referralCode?: string;
}

interface DepositPayload {
  amount: number;
  method: PaymentMethod;
  senderAccount: string;
  transactionId: string;
  screenshotDataUrl: string;
  screenshotName: string;
  note?: string;
}

interface WithdrawPayload {
  amount: number;
  method: PaymentMethod;
  accountNumber: string;
  bankName?: string;
  accountHolderName?: string;
  branchOrRouting?: string;
}

interface AppContextValue {
  state: AppState;
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  authView: AuthView;
  setAuthView: (view: AuthView) => void;
  authModalOpen: boolean;
  openAuthModal: (view?: AuthView) => void;
  closeAuthModal: () => void;
  toast: { message: string; type: 'success' | 'error' } | null;
  showToast: (message: string, type?: 'success' | 'error') => void;
  login: (email: string, password: string) => Promise<ActionResult>;
  loginWithGoogle: () => Promise<ActionResult>;
  register: (payload: RegisterPayload) => Promise<ActionResult>;
  sendPasswordReset: (email: string) => Promise<ActionResult>;
  resendVerificationEmail: () => Promise<void>;
  logout: (view?: AuthView) => Promise<void>;
  submitDepositRequest: (payload: DepositPayload) => Promise<ActionResult>;
  submitWithdrawRequest: (payload: WithdrawPayload) => Promise<ActionResult>;
  investInPlan: (planId: string) => Promise<ActionResult>;
  claimDailyIncome: (investmentId?: string) => Promise<ActionResult>;
  isInvestmentClaimedToday: (inv: ActiveInvestment) => boolean;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  createSupportTicket: (subject: string, category: string, message: string) => Promise<ActionResult>;
  replyToTicket: (ticketId: string, text: string) => Promise<void>;
  updateProfile: (updates: Partial<UserProfile>) => Promise<void>;
}

const EMPTY_PROFILE: UserProfile = {
  uid: '',
  name: 'Official Tk invest',
  memberId: 'TKI2026001',
  tier: 'Standard Member',
  role: 'member',
  verified: false,
  blocked: false,
  emailVerified: false,
  phone: '',
  email: '',
  avatar: '/assets/crops/avatar.png',
  referralCode: 'TKI-OFFICIAL-2026',
  pinEnabled: true,
  twoFactorEnabled: false,
  pushNotifications: true,
};

const EMPTY_STATE: AppState = {
  authReady: false,
  isAuthenticated: false,
  profile: EMPTY_PROFILE,
  walletBalance: 0,
  totalEarnings: 0,
  referralBonusTotal: 0,
  plans: INVESTMENT_PLANS,
  platformSettings: DEFAULT_PLATFORM_SETTINGS,
  banners: [],
  depositRequests: [],
  withdrawRequests: [],
  activeInvestments: [],
  dailyClaims: [],
  transactions: [],
  notifications: [],
  referrals: [],
  tickets: [],
};

const FAST_USER_CACHE_KEY = 'tki_fast_cache_v2';
const FAST_PUBLIC_CACHE_KEY = 'tki_public_cache_v2';

function loadInitialAppState(): AppState {
  let cachedPlans: InvestmentPlan[] = INVESTMENT_PLANS;
  try {
    const pubRaw = localStorage.getItem(FAST_PUBLIC_CACHE_KEY);
    if (pubRaw) {
      const pubParsed = JSON.parse(pubRaw) as { plans?: InvestmentPlan[] };
      if (Array.isArray(pubParsed?.plans) && pubParsed.plans.length > 0) {
        cachedPlans = pubParsed.plans;
      }
    }
  } catch {
    // ignore corrupt public cache
  }

  try {
    const raw = localStorage.getItem(FAST_USER_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppState> & { uid?: string };
      if (parsed && parsed.uid && parsed.profile?.uid === parsed.uid) {
        return {
          ...EMPTY_STATE,
          authReady: false,
          isAuthenticated: true,
          profile: { ...EMPTY_PROFILE, ...parsed.profile },
          walletBalance: Number(parsed.walletBalance || 0),
          totalEarnings: Number(parsed.totalEarnings || 0),
          referralBonusTotal: Number(parsed.referralBonusTotal || 0),
          plans: Array.isArray(parsed.plans) && parsed.plans.length > 0 ? parsed.plans : cachedPlans,
          platformSettings: parsed.platformSettings
            ? { ...DEFAULT_PLATFORM_SETTINGS, ...parsed.platformSettings }
            : DEFAULT_PLATFORM_SETTINGS,
          banners: Array.isArray(parsed.banners) ? parsed.banners : [],
          depositRequests: Array.isArray(parsed.depositRequests) ? parsed.depositRequests : [],
          withdrawRequests: Array.isArray(parsed.withdrawRequests) ? parsed.withdrawRequests : [],
          activeInvestments: Array.isArray(parsed.activeInvestments) ? parsed.activeInvestments : [],
          dailyClaims: Array.isArray(parsed.dailyClaims) ? parsed.dailyClaims : [],
          transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
          notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
          referrals: Array.isArray(parsed.referrals) ? parsed.referrals : [],
          tickets: Array.isArray(parsed.tickets) ? parsed.tickets : [],
        };
      }
    }
  } catch {
    // ignore corrupt user cache
  }

  return {
    ...EMPTY_STATE,
    plans: cachedPlans,
  };
}

function clearFastUserCache() {
  try {
    localStorage.removeItem(FAST_USER_CACHE_KEY);
  } catch {
    // ignore storage errors
  }
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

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

function formatFutureDate(days: number): string {
  const d = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  return d.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
}

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`;
}

function generateMemberIdentifiers(name: string) {
  const suffix = String(Math.floor(1000 + Math.random() * 8999));
  const memberId = `TKI2026${suffix}`;
  const cleanFirst = (name.split(' ')[0] || 'USER')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 10) || 'USER';
  const referralCode = `TKI-${cleanFirst}-${suffix}`;
  return { memberId, referralCode };
}

function mapFirebaseAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Please sign in.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Invalid email or password. Please check and try again.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method). Enable Email/Password or use Google Sign-In below.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before completing.';
    default:
      return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
  }
}

function mapFirestoreActionError(err: unknown, fallback: string): string {
  const code = (err as { code?: string })?.code || '';
  if (code === 'permission-denied') {
    return `${fallback} (Access denied by security rules — please verify your details or try again.)`;
  }
  if (code === 'unavailable' || code === 'deadline-exceeded') {
    return 'Network timeout while reaching Firebase. Please check your connection and try again.';
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

function logMutationDiagnostic(err: unknown, operationType: OperationType, path: string) {
  console.error(
    'Firestore Mutation Error:',
    JSON.stringify({
      error: err instanceof Error ? err.message : String(err),
      operationType,
      path,
      userId: auth.currentUser?.uid || null,
    })
  );
}

async function ensureUserProvisioned(
  user: User,
  overrides?: { name?: string; phone?: string; referralCodeInput?: string }
) {
  const userRef = doc(db, 'users', user.uid);
  const existingSnap = await getDoc(userRef);
  if (existingSnap.exists()) return;

  const displayName = (overrides?.name || user.displayName || 'Tk Invest Member').trim().slice(0, 80);
  const email = (user.email || 'member@tkinvest.bd').trim().slice(0, 120);
  const phone = (overrides?.phone || user.phoneNumber || '').trim().slice(0, 32);
  const { memberId, referralCode } = generateMemberIdentifiers(displayName);
  const cleanRefCode = overrides?.referralCodeInput?.trim().toUpperCase().slice(0, 40) || '';

  let validReferrer: { ownerUid: string; code: string } | null = null;
  let configuredBonus = 100;
  let referralEnabled = true;

  try {
    const cfgSnap = await getDoc(doc(db, 'platformSettings', 'config'));
    if (cfgSnap.exists()) {
      const cfg = cfgSnap.data();
      if (typeof cfg.referralBonusAmount === 'number') configuredBonus = cfg.referralBonusAmount;
      if (typeof cfg.referralEnabled === 'boolean') referralEnabled = cfg.referralEnabled;
    }
  } catch {
    // use default bonus
  }

  if (referralEnabled && cleanRefCode && /^TKI-[A-Z0-9-]+$/.test(cleanRefCode)) {
    try {
      const refCodeSnap = await getDoc(doc(db, 'referralCodes', cleanRefCode));
      if (refCodeSnap.exists()) {
        const data = refCodeSnap.data() as { ownerUid: string; code: string };
        if (data.ownerUid && data.ownerUid !== user.uid) {
          validReferrer = data;
        }
      }
    } catch {
      // ignore invalid lookup
    }
  }

  const safeDisplayName = displayName.length >= 2 ? displayName : 'Tk Invest Member';

  const batch = writeBatch(db);
  batch.set(userRef, {
    uid: user.uid,
    name: safeDisplayName,
    email,
    phone,
    memberId,
    tier: 'Standard Member',
    role: 'member',
    verified: false,
    blocked: false,
    avatar: '/assets/crops/avatar.png',
    referralCode,
    ...(validReferrer ? { referredByCode: validReferrer.code } : {}),
    walletBalance: 0,
    totalEarnings: 0,
    referralBonusTotal: 0,
    pinEnabled: true,
    twoFactorEnabled: false,
    pushNotifications: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'referralCodes', referralCode), {
    code: referralCode,
    ownerUid: user.uid,
    memberId,
    createdAt: serverTimestamp(),
  });

  const notifId = makeId('notif');
  batch.set(doc(db, 'notifications', notifId), {
    id: notifId,
    userId: user.uid,
    title: 'Welcome to Tk Invest',
    message: `Account ${memberId} created. Submit a deposit request when ready to allocate funds.`,
    type: 'welcome',
    read: false,
    targetTab: 'home',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  if (validReferrer) {
    batch.set(doc(db, 'referrals', user.uid), {
      id: user.uid,
      referrerUid: validReferrer.ownerUid,
      referredUid: user.uid,
      referredName: safeDisplayName,
      referredMemberId: memberId,
      referralCode: validReferrer.code,
      bonusAmount: configuredBonus,
      status: 'Pending',
      createdAt: serverTimestamp(),
    });
  }

  await batch.commit();
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(() => loadInitialAppState());
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [authView, setAuthView] = useState<AuthView>('login');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const provisionAttemptedRef = useRef<Set<string>>(new Set());
  const [serverOffsetMs, setServerOffsetMs] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('tki_srv_offset') || '0');
      return Number.isFinite(saved) ? saved : 0;
    } catch {
      return 0;
    }
  });

  const openAuthModal = (view: AuthView = 'login') => {
    setAuthView(view);
    setAuthModalOpen(true);
  };

  const closeAuthModal = () => {
    setAuthModalOpen(false);
  };
  const inFlightRef = useRef({
    deposit: false,
    withdraw: false,
    invest: false,
    dailyClaim: false,
    ticket: false,
  });

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
  };

  // Persist public plans catalog immediately when updated
  useEffect(() => {
    try {
      localStorage.setItem(FAST_PUBLIC_CACHE_KEY, JSON.stringify({ plans: state.plans }));
    } catch {
      // ignore quota errors
    }
  }, [state.plans]);

  // Auth Readiness Gate (non-blocking: immediately unlocks live listeners without sequential getDoc)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      if (!user) {
        clearFastUserCache();
        setFirebaseUser(null);
        setState((prev) => ({
          ...EMPTY_STATE,
          plans: prev.plans,
          authReady: true,
          isAuthenticated: false,
        }));
        return;
      }

      setFirebaseUser(user);
      setState((prev) => {
        const sameCachedUser = prev.profile.uid === user.uid;
        const base = sameCachedUser
          ? prev
          : {
              ...EMPTY_STATE,
              plans: prev.plans,
            };
        return {
          ...base,
          authReady: true,
          isAuthenticated: true,
          profile: {
            ...base.profile,
            uid: user.uid,
            email: user.email || base.profile.email,
            emailVerified: user.emailVerified,
          },
        };
      });
    });
    return unsub;
  }, []);

  const uid = firebaseUser?.uid || '';

  // Persist compact user state snapshot for instant 0ms hydration on reload
  useEffect(() => {
    if (!uid || !state.isAuthenticated || state.profile.uid !== uid) return;
    const timer = window.setTimeout(() => {
      try {
        const compactDeposits = state.depositRequests.slice(0, 20).map((d) => ({
          ...d,
          screenshotDataUrl: '',
        }));
        localStorage.setItem(
          FAST_USER_CACHE_KEY,
          JSON.stringify({
            uid,
            profile: state.profile,
            walletBalance: state.walletBalance,
            totalEarnings: state.totalEarnings,
            referralBonusTotal: state.referralBonusTotal,
            plans: state.plans,
            platformSettings: state.platformSettings,
            banners: state.banners,
            depositRequests: compactDeposits,
            withdrawRequests: state.withdrawRequests.slice(0, 20),
            activeInvestments: state.activeInvestments.slice(0, 30),
            dailyClaims: state.dailyClaims.slice(0, 40),
            transactions: state.transactions.slice(0, 30),
            notifications: state.notifications.slice(0, 25),
            referrals: state.referrals.slice(0, 25),
            tickets: state.tickets.slice(0, 15),
          })
        );
      } catch {
        // ignore storage quota errors
      }
    }, 150);
    return () => window.clearTimeout(timer);
  }, [
    uid,
    state.isAuthenticated,
    state.profile,
    state.walletBalance,
    state.totalEarnings,
    state.referralBonusTotal,
    state.plans,
    state.platformSettings,
    state.banners,
    state.depositRequests,
    state.withdrawRequests,
    state.activeInvestments,
    state.dailyClaims,
    state.transactions,
    state.notifications,
    state.referrals,
    state.tickets,
  ]);

  // Public Dynamic Investment Plans Catalog (live for visitors & signed-in members)
  useEffect(() => {
    const unsub = onSnapshot(
      query(collection(db, 'investmentPlans'), limit(50)),
      (snap) => {
        const merged = new Map<string, InvestmentPlan>();
        INVESTMENT_PLANS.forEach((p) => merged.set(p.id, { ...p, active: true }));

        snap.docs.forEach((docSnap) => {
          const d = docSnap.data();
          const planId = String(d.id || docSnap.id);
          const fallback = merged.get(planId);
          merged.set(planId, {
            id: planId,
            title: String(d.title || fallback?.title || 'Investment Plan'),
            investAmount: Number(d.investAmount ?? fallback?.investAmount ?? 500),
            estimatedAnnualReturn: String(d.estimatedAnnualReturn || fallback?.estimatedAnnualReturn || '8%–12% p.a.'),
            estimatedPayoutMin: Number(d.estimatedPayoutMin ?? fallback?.estimatedPayoutMin ?? 520),
            estimatedPayoutMax: Number(d.estimatedPayoutMax ?? fallback?.estimatedPayoutMax ?? 540),
            durationDays: Number(d.durationDays ?? fallback?.durationDays ?? 180),
            backingAsset: (d.backingAsset || fallback?.backingAsset || 'Gold') as InvestmentPlan['backingAsset'],
            riskLevel: (d.riskLevel || fallback?.riskLevel || 'Moderate') as InvestmentPlan['riskLevel'],
            managementFeePercent: Number(d.managementFeePercent ?? fallback?.managementFeePercent ?? 0.75),
            lockInTerms: String(d.lockInTerms || fallback?.lockInTerms || ''),
            riskDisclosure: String(d.riskDisclosure || fallback?.riskDisclosure || ''),
            conditions: Array.isArray(d.conditions) ? d.conditions : (fallback?.conditions || []),
            image: String(d.image || fallback?.image || '/assets/crops/plan_gold.png'),
            popular: Boolean(d.popular),
            active: d.active !== false,
            termsApproved: Boolean(d.termsApproved ?? true),
            description: String(d.description || fallback?.description || ''),
          });
        });

        const loaded = Array.from(merged.values())
          .filter((p) => p.active !== false)
          .sort((a, b) => a.investAmount - b.investAmount);
        setState((prev) => ({ ...prev, plans: loaded }));
      },
      () => {
        // keep fallback catalog if offline
      }
    );
    return unsub;
  }, []);

  // Live Firestore Listeners gated on authReady && uid
  useEffect(() => {
    if (!state.authReady || !uid) return;

    const unsubs: (() => void)[] = [];

    // 1. User Profile & Wallet Balance (auto-provisions only if server confirms doc does not exist)
    unsubs.push(
      onSnapshot(
        doc(db, 'users', uid),
        { includeMetadataChanges: true },
        (snap) => {
          if (!snap.exists()) {
            if (!snap.metadata.fromCache && auth.currentUser?.uid === uid && !provisionAttemptedRef.current.has(uid)) {
              provisionAttemptedRef.current.add(uid);
              void ensureUserProvisioned(auth.currentUser).catch((err) =>
                console.error('User provisioning error:', err)
              );
            }
            return;
          }
          const d = snap.data();
          setState((prev) => ({
            ...prev,
            profile: {
              uid: d.uid,
              name: d.name,
              memberId: d.memberId,
              tier: d.tier,
              role: d.role,
              verified: Boolean(d.verified),
              blocked: Boolean(d.blocked),
              emailVerified: Boolean(auth.currentUser?.emailVerified),
              phone: d.phone || '',
              email: d.email || '',
              avatar: d.avatar || '/assets/crops/avatar.png',
              referralCode: d.referralCode,
              referredByCode: d.referredByCode,
              pinEnabled: Boolean(d.pinEnabled),
              twoFactorEnabled: Boolean(d.twoFactorEnabled),
              pushNotifications: Boolean(d.pushNotifications),
            },
            walletBalance: Number(d.walletBalance || 0),
            totalEarnings: Number(d.totalEarnings || 0),
            referralBonusTotal: Number(d.referralBonusTotal || 0),
          }));
        },
        (error) => handleFirestoreError(error, OperationType.GET, `users/${uid}`)
      )
    );

    // 1c. Platform Settings
    unsubs.push(
      onSnapshot(
        doc(db, 'platformSettings', 'config'),
        (snap) => {
          if (!snap.exists()) return;
          const d = snap.data() as PlatformSettings;
          setState((prev) => ({
            ...prev,
            platformSettings: { ...DEFAULT_PLATFORM_SETTINGS, ...d },
          }));
        },
        () => {
          // keep defaults
        }
      )
    );

    // 1d. Active Banners & Announcements
    unsubs.push(
      onSnapshot(
        query(collection(db, 'banners'), limit(20)),
        (snap) => {
          const items: BannerItem[] = snap.docs
            .map((docSnap) => {
              const d = docSnap.data();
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
            .filter((b) => b.active)
            .sort((a, b) => b.createdAtMs - a.createdAtMs);
          setState((prev) => ({ ...prev, banners: items }));
        },
        () => {
          // ignore
        }
      )
    );

    // 2. Deposit Requests
    unsubs.push(
      onSnapshot(
        query(collection(db, 'depositRequests'), where('userId', '==', uid), limit(50)),
        (snap) => {
          const items: DepositRequestItem[] = snap.docs
            .map((docSnap) => {
              const d = docSnap.data();
              const ms = toMillis(d.createdAt);
              return {
                id: d.id,
                userId: d.userId,
                paymentMethod: d.paymentMethod,
                senderAccount: d.senderAccount,
                transactionId: d.transactionId,
                amount: Number(d.amount),
                screenshotDataUrl: d.screenshotDataUrl,
                screenshotName: d.screenshotName,
                note: d.note,
                adminNote: d.adminNote,
                status: d.status,
                date: formatTs(d.createdAt),
                createdAtMs: ms,
              };
            })
            .sort((a, b) => b.createdAtMs - a.createdAtMs);
          setState((prev) => ({ ...prev, depositRequests: items }));
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'depositRequests')
      )
    );

    // 3. Withdraw Requests
    unsubs.push(
      onSnapshot(
        query(collection(db, 'withdrawRequests'), where('userId', '==', uid), limit(50)),
        (snap) => {
          const items: WithdrawRequestItem[] = snap.docs
            .map((docSnap) => {
              const d = docSnap.data();
              const ms = toMillis(d.createdAt);
              return {
                id: d.id,
                userId: d.userId,
                paymentMethod: d.paymentMethod,
                accountNumber: d.accountNumber,
                bankName: d.bankName,
                accountHolderName: d.accountHolderName,
                branchOrRouting: d.branchOrRouting,
                payoutReference: d.payoutReference,
                adminNote: d.adminNote,
                amount: Number(d.amount),
                status: d.status,
                date: formatTs(d.createdAt),
                createdAtMs: ms,
              };
            })
            .sort((a, b) => b.createdAtMs - a.createdAtMs);
          setState((prev) => ({ ...prev, withdrawRequests: items }));
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'withdrawRequests')
      )
    );

    // 4. Investments
    unsubs.push(
      onSnapshot(
        query(collection(db, 'investments'), where('userId', '==', uid), limit(50)),
        (snap) => {
          const items: ActiveInvestment[] = snap.docs
            .map((docSnap) => {
              const d = docSnap.data();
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
                lastClaimId: d.lastClaimId,
                lastClaimAtMs: d.lastClaimAt ? toMillis(d.lastClaimAt) : undefined,
                createdAtMs: toMillis(d.createdAt),
              };
            })
            .sort((a, b) => b.createdAtMs - a.createdAtMs);
          setState((prev) => ({ ...prev, activeInvestments: items }));
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'investments')
      )
    );

    // 4b. Daily Income Claims
    unsubs.push(
      onSnapshot(
        query(collection(db, 'dailyClaims'), where('userId', '==', uid), limit(100)),
        (snap) => {
          const items: DailyClaimItem[] = snap.docs
            .map((docSnap) => {
              const d = docSnap.data();
              return {
                id: d.id,
                userId: d.userId,
                investmentId: d.investmentId,
                planId: d.planId,
                planTitle: d.planTitle,
                claimDay: typeof d.claimDay === 'number' ? d.claimDay : undefined,
                claimDate: d.claimDate,
                amount: Number(d.amount),
                createdAtMs: toMillis(d.createdAt),
              };
            })
            .sort((a, b) => b.createdAtMs - a.createdAtMs);
          setState((prev) => ({ ...prev, dailyClaims: items }));
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'dailyClaims')
      )
    );

    // 5. Transactions
    unsubs.push(
      onSnapshot(
        query(collection(db, 'transactions'), where('userId', '==', uid), limit(50)),
        (snap) => {
          const items: TransactionItem[] = snap.docs
            .map((docSnap) => {
              const d = docSnap.data();
              return {
                id: d.id,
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
          setState((prev) => ({ ...prev, transactions: items }));
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'transactions')
      )
    );

    // 6. Referrals
    unsubs.push(
      onSnapshot(
        query(collection(db, 'referrals'), where('referrerUid', '==', uid), limit(50)),
        (snap) => {
          const items: ReferralFriend[] = snap.docs
            .map((docSnap) => {
              const d = docSnap.data();
              return {
                id: d.id,
                name: d.referredName,
                memberId: d.referredMemberId,
                joinedDate: formatTs(d.createdAt).split(' · ')[0],
                bonusEarned: Number(d.bonusAmount),
                status: d.status,
                createdAtMs: toMillis(d.createdAt),
              };
            })
            .sort((a, b) => b.createdAtMs - a.createdAtMs);
          setState((prev) => ({ ...prev, referrals: items }));
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'referrals')
      )
    );

    // 7. Notifications
    unsubs.push(
      onSnapshot(
        query(collection(db, 'notifications'), where('userId', '==', uid), limit(50)),
        (snap) => {
          const items: NotificationItem[] = snap.docs
            .map((docSnap) => {
              const d = docSnap.data();
              return {
                id: d.id,
                title: d.title,
                message: d.message,
                type: d.type,
                time: formatTs(d.createdAt),
                read: Boolean(d.read),
                targetTab: d.targetTab,
                createdAtMs: toMillis(d.createdAt),
              };
            })
            .sort((a, b) => b.createdAtMs - a.createdAtMs);
          setState((prev) => ({ ...prev, notifications: items }));
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'notifications')
      )
    );

    // 8. Support Tickets + Subcollection Messages
    const msgUnsubs = new Map<string, () => void>();
    const ticketMessagesMap = new Map<string, SupportMessage[]>();

    unsubs.push(
      onSnapshot(
        query(collection(db, 'supportTickets'), where('userId', '==', uid), limit(25)),
        (snap) => {
          const baseTickets: SupportTicket[] = snap.docs
            .map((docSnap) => {
              const d = docSnap.data();
              return {
                id: d.id,
                subject: d.subject,
                category: d.category,
                status: d.status,
                createdAt: formatTs(d.createdAt).split(' · ')[0],
                createdAtMs: toMillis(d.createdAt),
                messages: ticketMessagesMap.get(d.id) || [],
              };
            })
            .sort((a, b) => b.createdAtMs - a.createdAtMs);

          snap.docs.forEach((docSnap) => {
            const ticketId = docSnap.id;
            if (!msgUnsubs.has(ticketId)) {
              const unsubMsg = onSnapshot(
                query(collection(db, 'supportTickets', ticketId, 'messages'), limit(50)),
                (msgSnap) => {
                  const msgs: SupportMessage[] = msgSnap.docs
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
                  ticketMessagesMap.set(ticketId, msgs);
                  setState((prev) => ({
                    ...prev,
                    tickets: prev.tickets.map((t) => (t.id === ticketId ? { ...t, messages: msgs } : t)),
                  }));
                },
                (error) => handleFirestoreError(error, OperationType.LIST, `supportTickets/${ticketId}/messages`)
              );
              msgUnsubs.set(ticketId, unsubMsg);
            }
          });

          setState((prev) => ({ ...prev, tickets: baseTickets }));
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'supportTickets')
      )
    );

    return () => {
      unsubs.forEach((fn) => fn());
      msgUnsubs.forEach((fn) => fn());
    };
  }, [state.authReady, uid]);

  const checkIsAdminUser = async (user: User): Promise<boolean> => {
    const normalized = (user.email || '').trim().toLowerCase();
    if (
      user.emailVerified &&
      (normalized === 'support.rjworld@gmail.com' || normalized === 'frofficialbd1@gmail.com')
    ) {
      return true;
    }
    try {
      await getDocFromServer(doc(db, 'admins', user.uid));
      return true;
    } catch {
      return normalized === 'support.rjworld@gmail.com' || normalized === 'frofficialbd1@gmail.com';
    }
  };

  const login = async (email: string, password: string): Promise<ActionResult> => {
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      const isAdmin = await checkIsAdminUser(cred.user);
      setAuthModalOpen(false);
      setActiveTab('home');
      if (!isAdmin) {
        showToast('Signed in successfully!');
      }
      return { ok: true, message: 'Signed in.', isAdmin };
    } catch (err) {
      return { ok: false, message: mapFirebaseAuthError(err) };
    }
  };

  const loginWithGoogle = async (): Promise<ActionResult> => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const isAdmin = await checkIsAdminUser(cred.user);
      setAuthModalOpen(false);
      setActiveTab('home');
      if (!isAdmin) {
        showToast('Signed in with Google!');
      }
      return { ok: true, message: 'Signed in with Google.', isAdmin };
    } catch (err) {
      return { ok: false, message: mapFirebaseAuthError(err) };
    }
  };

  const register = async ({
    name,
    email,
    phone,
    password,
    referralCode,
  }: RegisterPayload): Promise<ActionResult> => {
    if (name.trim().length < 2 || !email.trim() || password.length < 6) {
      return { ok: false, message: 'Enter full name (min 2 chars), email, and password (min 6 chars).' };
    }
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateAuthProfile(cred.user, { displayName: name.trim().slice(0, 80) });
      await ensureUserProvisioned(cred.user, {
        name: name.trim(),
        phone: phone.trim(),
        referralCodeInput: referralCode,
      });
      try {
        await sendEmailVerification(cred.user);
      } catch {
        // non-blocking verification email
      }
      setAuthModalOpen(false);
      setActiveTab('home');
      showToast(`Account created! Welcome, ${name.trim()}.`);
      return { ok: true, message: 'Account created.' };
    } catch (err) {
      return { ok: false, message: mapFirebaseAuthError(err) };
    }
  };

  const sendPasswordReset = async (email: string): Promise<ActionResult> => {
    if (!email.trim()) {
      return { ok: false, message: 'Please enter your registered email address.' };
    }
    try {
      await sendPasswordResetEmail(auth, email.trim());
      showToast('Password reset link sent to your email!');
      return { ok: true, message: 'Reset email sent.' };
    } catch (err) {
      return { ok: false, message: mapFirebaseAuthError(err) };
    }
  };

  const resendVerificationEmail = async () => {
    if (!auth.currentUser) return;
    try {
      await sendEmailVerification(auth.currentUser);
      showToast('Verification link sent to your email.');
    } catch (err) {
      showToast(mapFirebaseAuthError(err), 'error');
    }
  };

  const logout = async (view: AuthView = 'login') => {
    clearFastUserCache();
    setAuthView(view);
    setAuthModalOpen(false);
    setActiveTab('home');
    await signOut(auth);
    showToast('Signed out safely.');
  };

  const submitDepositRequest = async ({
    amount,
    method,
    senderAccount,
    transactionId,
    screenshotDataUrl,
    screenshotName,
    note,
  }: DepositPayload): Promise<ActionResult> => {
    if (!uid) return { ok: false, message: 'Please sign in first.' };
    if (state.profile.blocked) {
      return { ok: false, message: 'Your account is currently blocked by an administrator.' };
    }
    if (inFlightRef.current.deposit) {
      return { ok: false, message: 'Deposit submission is already in progress. Please wait.' };
    }

    const minDep = Math.max(100, state.platformSettings.minDepositAmount || 100);
    if (!Number.isFinite(amount) || amount < minDep || amount > 500000) {
      return { ok: false, message: `Deposit amount must be between ৳${minDep.toLocaleString()} and ৳500,000.` };
    }
    const cleanSender = senderAccount.trim().slice(0, 64);
    const cleanTrx = transactionId.trim().toUpperCase().slice(0, 64);
    if (cleanSender.length < 4 || cleanTrx.length < 4) {
      return { ok: false, message: 'Enter valid sender account/number and transaction ID (min 4 chars).' };
    }
    const methodSlug = method.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    const cleanTrxAlnum = cleanTrx.replace(/[^A-Z0-9_-]/g, '');
    if (cleanTrxAlnum.length < 4) {
      return { ok: false, message: 'Transaction ID must include at least 4 letters or numbers.' };
    }
    const trxLockId = `${methodSlug}_${cleanTrxAlnum}`.slice(0, 96);

    if (!screenshotDataUrl || screenshotDataUrl.length < 10 || screenshotDataUrl.length > 260000) {
      return { ok: false, message: 'Please upload a payment screenshot (max ~250KB compressed).' };
    }

    const duplicateLocal = state.depositRequests.some(
      (d) =>
        d.status !== 'Rejected' &&
        d.paymentMethod === method &&
        d.transactionId.trim().toUpperCase() === cleanTrx
    );
    if (duplicateLocal) {
      return { ok: false, message: `Transaction ID ${cleanTrx} for ${method} has already been submitted.` };
    }

    inFlightRef.current.deposit = true;
    const reqId = makeId('dep');
    const txId = makeId('tx');
    const notifId = makeId('notif');

    try {
      const existingLock = await getDocFromServer(doc(db, 'depositTrxLocks', trxLockId));
      if (existingLock.exists()) {
        return {
          ok: false,
          message: `Transaction ID ${cleanTrx} (${method}) has already been used. Duplicate submissions are blocked.`,
        };
      }

      const batch = writeBatch(db);

      batch.set(doc(db, 'depositRequests', reqId), {
        id: reqId,
        userId: uid,
        memberId: state.profile.memberId,
        userName: state.profile.name.slice(0, 80),
        paymentMethod: method,
        senderAccount: cleanSender,
        transactionId: cleanTrx,
        amount: Number(amount),
        screenshotDataUrl,
        screenshotName: (screenshotName || 'receipt.jpg').slice(0, 120),
        note: (note || '').trim().slice(0, 240),
        status: 'Pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'depositTrxLocks', trxLockId), {
        id: trxLockId,
        requestId: reqId,
        userId: uid,
        paymentMethod: method,
        transactionId: cleanTrx,
        createdAt: serverTimestamp(),
      });

      batch.set(doc(db, 'transactions', txId), {
        id: txId,
        userId: uid,
        reference: cleanTrx,
        type: 'deposit',
        title: `Deposit Request via ${method}`,
        method: `${method} · ${cleanSender}`.slice(0, 80),
        amount: Number(amount),
        isCredit: true,
        status: 'Pending',
        note: 'Awaiting server/admin verification before wallet credit',
        relatedDocId: reqId,
        createdAt: serverTimestamp(),
      });

      batch.set(doc(db, 'notifications', notifId), {
        id: notifId,
        userId: uid,
        title: 'Deposit Request Submitted',
        message: `৳${Number(amount).toLocaleString()} deposit (${cleanTrx}) is Pending verification.`,
        type: 'deposit',
        read: false,
        targetTab: 'transaction',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      showToast('Deposit request submitted (Pending verification).');
      return { ok: true, message: 'Deposit request submitted.' };
    } catch (err) {
      logMutationDiagnostic(err, OperationType.WRITE, `depositRequests/${reqId}`);
      const code = (err as { code?: string })?.code || '';
      if (code === 'permission-denied') {
        return {
          ok: false,
          message: `This Transaction ID (${cleanTrx}) may already be registered or your account is restricted.`,
        };
      }
      return { ok: false, message: mapFirestoreActionError(err, 'Failed to submit deposit request.') };
    } finally {
      inFlightRef.current.deposit = false;
    }
  };

  const submitWithdrawRequest = async ({
    amount,
    method,
    accountNumber,
    bankName,
    accountHolderName,
    branchOrRouting,
  }: WithdrawPayload): Promise<ActionResult> => {
    if (!uid) return { ok: false, message: 'Please sign in first.' };
    if (state.profile.blocked) {
      return { ok: false, message: 'Your account is currently blocked by an administrator.' };
    }
    if (inFlightRef.current.withdraw) {
      return { ok: false, message: 'Withdrawal request is already being processed. Please wait.' };
    }

    const minWdr = Math.max(200, state.platformSettings.minWithdrawAmount || 200);
    if (!Number.isFinite(amount) || amount < minWdr || amount > 500000) {
      return { ok: false, message: `Withdrawal amount must be between ৳${minWdr.toLocaleString()} and ৳500,000.` };
    }
    const cleanAcct = accountNumber.trim().slice(0, 80);
    if (cleanAcct.length < 4) {
      return { ok: false, message: 'Enter a valid receiving account number.' };
    }
    if (method === 'Bank Transfer' && (!bankName?.trim() || !accountHolderName?.trim())) {
      return { ok: false, message: 'Please enter bank name and account holder name.' };
    }

    inFlightRef.current.withdraw = true;
    const reqId = makeId('wdr');
    const txId = makeId('tx');
    const notifId = makeId('notif');
    const ref = `TKI-WDR-${Math.floor(10000 + Math.random() * 89999)}`;

    try {
      const [userSnap, wdrSnap, refSnap] = await Promise.all([
        getDocFromServer(doc(db, 'users', uid)),
        getDocs(query(collection(db, 'withdrawRequests'), where('userId', '==', uid), limit(50))),
        getDocs(query(collection(db, 'referrals'), where('referrerUid', '==', uid), limit(1))),
      ]);

      const qualifyingReferralId = refSnap.docs[0]?.id || state.referrals[0]?.id || '';
      if (!qualifyingReferralId) {
        return {
          ok: false,
          message:
            'উইড্র করতে হলে অন্তত ১টি রেফারেল থাকতে হবে। অনুগ্রহ করে আপনার রেফারেল কোড শেয়ার করে ১ জন বন্ধুকে জয়েন করান।',
        };
      }

      if (!userSnap.exists()) {
        return { ok: false, message: 'Account profile not found.' };
      }
      const userData = userSnap.data();
      if (userData.blocked) {
        return { ok: false, message: 'Your account is currently blocked by an administrator.' };
      }
      const freshBalance = Number(userData.walletBalance || 0);
      const serverPendingTotal = wdrSnap.docs
        .map((d) => d.data())
        .filter((w) => w.status === 'Pending')
        .reduce((sum, w) => sum + Number(w.amount || 0), 0);
      const availableForWithdraw = Math.max(0, Number((freshBalance - serverPendingTotal).toFixed(2)));

      if (amount > availableForWithdraw) {
        return {
          ok: false,
          message: `Insufficient available balance (৳${availableForWithdraw.toLocaleString()} available after pending requests).`,
        };
      }

      const batch = writeBatch(db);

      batch.set(doc(db, 'withdrawRequests', reqId), {
        id: reqId,
        userId: uid,
        memberId: String(userData.memberId || state.profile.memberId),
        userName: String(userData.name || state.profile.name).slice(0, 80),
        paymentMethod: method,
        accountNumber: cleanAcct,
        qualifyingReferralId,
        ...(method === 'Bank Transfer'
          ? {
              bankName: (bankName || '').trim().slice(0, 80),
              accountHolderName: (accountHolderName || '').trim().slice(0, 80),
              branchOrRouting: (branchOrRouting || '').trim().slice(0, 80),
            }
          : {}),
        amount: Number(amount),
        status: 'Pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'transactions', txId), {
        id: txId,
        userId: uid,
        reference: ref,
        type: 'withdraw',
        title: `Withdraw Request to ${method}`,
        method: (
          method === 'Bank Transfer' && bankName
            ? `${bankName.trim()} · ${cleanAcct}`
            : `${method} · ${cleanAcct}`
        ).slice(0, 80),
        amount: Number(amount),
        isCredit: false,
        status: 'Pending',
        note: 'Awaiting payout verification',
        relatedDocId: reqId,
        createdAt: serverTimestamp(),
      });

      batch.set(doc(db, 'notifications', notifId), {
        id: notifId,
        userId: uid,
        title: 'Withdraw Request Submitted',
        message: `৳${Number(amount).toLocaleString()} withdrawal to ${method} (${cleanAcct}) is Pending review.`,
        type: 'withdraw',
        read: false,
        targetTab: 'transaction',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      showToast('Withdraw request submitted (Pending review).');
      return { ok: true, message: 'Withdraw request submitted.' };
    } catch (err) {
      logMutationDiagnostic(err, OperationType.WRITE, `withdrawRequests/${reqId}`);
      return { ok: false, message: mapFirestoreActionError(err, 'Failed to submit withdrawal request.') };
    } finally {
      inFlightRef.current.withdraw = false;
    }
  };

  const investInPlan = async (planId: string): Promise<ActionResult> => {
    if (!uid) return { ok: false, message: 'Please sign in first.' };
    if (state.profile.blocked) {
      return { ok: false, message: 'Your account is currently blocked by an administrator.' };
    }
    if (inFlightRef.current.invest) {
      return { ok: false, message: 'Plan subscription is already in progress. Please wait.' };
    }

    const fallbackPlan = state.plans.find((p) => p.id === planId);
    if (!fallbackPlan) return { ok: false, message: 'Investment plan is unavailable.' };

    inFlightRef.current.invest = true;
    const invId = makeId('inv');
    const txId = makeId('tx');
    const notifId = makeId('notif');
    const ref = `TKI-INV-${Math.floor(10000 + Math.random() * 89999)}`;

    try {
      const committedTitle = await runTransaction(db, async (tx) => {
        const userRef = doc(db, 'users', uid);
        const planRef = doc(db, 'investmentPlans', planId);

        const [userSnap, planSnap] = await Promise.all([tx.get(userRef), tx.get(planRef)]);
        if (!userSnap.exists()) {
          throw new Error('User wallet profile not found.');
        }
        const userData = userSnap.data();
        if (userData.blocked) {
          throw new Error('Your account is currently blocked by an administrator.');
        }

        let activePlan = fallbackPlan;
        if (planSnap.exists()) {
          const p = planSnap.data();
          if (p.active === false) {
            throw new Error('This investment plan is currently paused by administration.');
          }
          activePlan = {
            ...fallbackPlan,
            id: p.id || fallbackPlan.id,
            title: String(p.title || fallbackPlan.title),
            investAmount: Number(p.investAmount ?? fallbackPlan.investAmount),
            estimatedAnnualReturn: String(p.estimatedAnnualReturn || fallbackPlan.estimatedAnnualReturn),
            estimatedPayoutMin: Number(p.estimatedPayoutMin ?? fallbackPlan.estimatedPayoutMin),
            estimatedPayoutMax: Number(p.estimatedPayoutMax ?? fallbackPlan.estimatedPayoutMax),
            durationDays: Number(p.durationDays ?? fallbackPlan.durationDays),
            managementFeePercent: Number(p.managementFeePercent ?? fallbackPlan.managementFeePercent),
            image: String(p.image || fallbackPlan.image),
          };
        }

        const freshBalance = Number(userData.walletBalance || 0);
        if (freshBalance < activePlan.investAmount) {
          throw new Error(
            `Insufficient wallet balance. You need ৳${activePlan.investAmount.toLocaleString()} (verified balance: ৳${freshBalance.toLocaleString()}).`
          );
        }

        const newBalance = Number((freshBalance - activePlan.investAmount).toFixed(2));
        const startDate = new Date().toLocaleDateString('en-US', {
          month: 'short',
          day: '2-digit',
          year: 'numeric',
        });
        const maturityDate = formatFutureDate(activePlan.durationDays);

        tx.update(userRef, {
          walletBalance: newBalance,
          lastInvestmentId: invId,
          updatedAt: serverTimestamp(),
        });

        tx.set(doc(db, 'investments', invId), {
          id: invId,
          userId: uid,
          planId: activePlan.id,
          planTitle: activePlan.title,
          investAmount: activePlan.investAmount,
          estimatedReturnMin: activePlan.estimatedPayoutMin,
          estimatedReturnMax: activePlan.estimatedPayoutMax,
          durationDays: activePlan.durationDays,
          managementFeePercent: activePlan.managementFeePercent,
          termsAccepted: true,
          startDate,
          maturityDate,
          progressPercent: 5,
          status: 'Active',
          image: activePlan.image,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        tx.set(doc(db, 'transactions', txId), {
          id: txId,
          userId: uid,
          reference: ref,
          type: 'invest',
          title: activePlan.title,
          method: 'Wallet Balance',
          amount: activePlan.investAmount,
          isCredit: false,
          status: 'Completed',
          note: `${activePlan.durationDays}-Day cycle · Est. ${activePlan.estimatedAnnualReturn} (variable, fee ${activePlan.managementFeePercent}%)`,
          relatedDocId: invId,
          createdAt: serverTimestamp(),
        });

        tx.set(doc(db, 'notifications', notifId), {
          id: notifId,
          userId: uid,
          title: 'Plan Subscription Confirmed',
          message: `৳${activePlan.investAmount.toLocaleString()} allocated to ${activePlan.title}.`,
          type: 'investment',
          read: false,
          targetTab: 'home',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        return { title: activePlan.title, amount: activePlan.investAmount };
      });

      showToast(`Subscribed to ${committedTitle.title} (৳${committedTitle.amount.toLocaleString()})!`);
      return { ok: true, message: 'Investment activated.' };
    } catch (err) {
      logMutationDiagnostic(err, OperationType.WRITE, `investments/${invId}`);
      return { ok: false, message: mapFirestoreActionError(err, 'Failed to activate investment plan.') };
    } finally {
      inFlightRef.current.invest = false;
    }
  };

  const isInvestmentClaimedToday = (inv: ActiveInvestment): boolean => {
    if (inv.status !== 'Active') return false;
    const approxServerNow = Date.now() + serverOffsetMs;
    if (inv.lastClaimAtMs && isSameBdtDay(inv.lastClaimAtMs, approxServerNow)) {
      return true;
    }
    return state.dailyClaims.some(
      (c) => c.investmentId === inv.id && isSameBdtDay(c.createdAtMs, approxServerNow)
    );
  };

  const claimDailyIncome = async (investmentId?: string): Promise<ActionResult> => {
    if (!uid) return { ok: false, message: 'Please sign in first.' };
    if (state.profile.blocked) {
      return { ok: false, message: 'Your account is currently blocked by an administrator.' };
    }
    if (inFlightRef.current.dailyClaim) {
      return { ok: false, message: 'Daily reward claim is already in progress. Please wait.' };
    }

    const activeList = investmentId
      ? state.activeInvestments.filter((inv) => inv.id === investmentId && inv.status === 'Active')
      : state.activeInvestments.filter((inv) => inv.status === 'Active');

    if (activeList.length === 0) {
      return { ok: false, message: 'You have no active plans available to claim today.' };
    }

    const approxServerNow = Date.now() + serverOffsetMs;
    const { claimDate } = getBdtTodayInfo(approxServerNow);
    const pendingList = activeList.filter(
      (inv) => !isInvestmentClaimedToday(inv) && getInvestmentDailyClaimAmount(inv) > 0
    );

    if (pendingList.length === 0) {
      return { ok: false, message: "Today's reward has already been claimed for your active plans." };
    }

    inFlightRef.current.dailyClaim = true;
    let totalCredited = 0;
    let claimedCount = 0;
    let latestBalance = state.walletBalance;
    let lastPlanTitle = '';
    let lastClaimedInvId = '';

    try {
      for (const inv of pendingList) {
        const claimId = makeId('clm');
        const txId = makeId('tx');
        const notifId = makeId('notif');
        const ref = `TKI-DAY-${Math.floor(10000 + Math.random() * 89999)}`;

        const txResult = await runTransaction(db, async (tx) => {
          const userRef = doc(db, 'users', uid);
          const invRef = doc(db, 'investments', inv.id);
          const claimRef = doc(db, 'dailyClaims', claimId);

          const [userSnap, invSnap] = await Promise.all([
            tx.get(userRef),
            tx.get(invRef),
          ]);

          if (!userSnap.exists()) {
            throw new Error('User wallet profile not found.');
          }
          const userData = userSnap.data();
          if (userData.blocked) {
            throw new Error('Your account is currently blocked by an administrator.');
          }
          if (!invSnap.exists()) return null;
          const invData = invSnap.data();
          if (invData.status !== 'Active') return null;

          const claimAmount = getInvestmentDailyClaimAmount({
            investAmount: Number(invData.investAmount || inv.investAmount),
            estimatedReturnMin: Number(invData.estimatedReturnMin || inv.estimatedReturnMin),
            estimatedReturnMax: Number(invData.estimatedReturnMax || inv.estimatedReturnMax),
            durationDays: Number(invData.durationDays || inv.durationDays),
          });
          if (claimAmount <= 0) return null;

          const freshBalance = Number(userData.walletBalance || 0);
          const freshEarnings = Number(userData.totalEarnings || 0);
          const newBalance = Math.round((freshBalance + claimAmount) * 100) / 100;
          const newEarnings = Math.round((freshEarnings + claimAmount) * 100) / 100;
          const safePlanTitle = String(invData.planTitle || inv.planTitle).slice(0, 80);

          tx.update(invRef, {
            lastClaimId: claimId,
            lastClaimAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          tx.set(claimRef, {
            id: claimId,
            userId: uid,
            investmentId: inv.id,
            planId: String(invData.planId || inv.planId),
            planTitle: safePlanTitle,
            claimDate,
            amount: claimAmount,
            createdAt: serverTimestamp(),
          });

          tx.update(userRef, {
            walletBalance: newBalance,
            totalEarnings: newEarnings,
            lastClaimId: claimId,
            updatedAt: serverTimestamp(),
          });

          tx.set(doc(db, 'transactions', txId), {
            id: txId,
            userId: uid,
            reference: ref,
            type: 'profit',
            title: `${safePlanTitle} · Daily Reward`.slice(0, 120),
            method: 'Daily Reward Claim',
            amount: claimAmount,
            isCredit: true,
            status: 'Completed',
            note: `Today's reward credited (${claimDate})`,
            relatedDocId: claimId,
            createdAt: serverTimestamp(),
          });

          tx.set(doc(db, 'notifications', notifId), {
            id: notifId,
            userId: uid,
            title: "Today's Reward Credited",
            message: `৳${claimAmount.toLocaleString()} reward from ${safePlanTitle} added to your wallet.`,
            type: 'investment',
            read: false,
            targetTab: 'home',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          return { claimAmount, newBalance, safePlanTitle };
        });

        if (txResult && txResult.claimAmount > 0) {
          totalCredited = Math.round((totalCredited + txResult.claimAmount) * 100) / 100;
          latestBalance = txResult.newBalance;
          lastPlanTitle = txResult.safePlanTitle;
          lastClaimedInvId = inv.id;
          claimedCount += 1;
        }
      }

      if (claimedCount === 0) {
        return { ok: false, message: "Today's reward has already been claimed." };
      }

      // Sync exact server timestamp offset so UI matches Firestore server BDT calendar day
      if (lastClaimedInvId) {
        try {
          const freshInvSnap = await getDocFromServer(doc(db, 'investments', lastClaimedInvId));
          const srvTs = freshInvSnap.data()?.lastClaimAt;
          if (srvTs instanceof Timestamp) {
            const nextOffset = srvTs.toMillis() - Date.now();
            setServerOffsetMs(nextOffset);
            try {
              localStorage.setItem('tki_srv_offset', String(nextOffset));
            } catch {
              // ignore storage errors
            }
          }
        } catch {
          // non-fatal
        }
      }

      const claimedPlanLabel =
        claimedCount === 1 ? lastPlanTitle : `${claimedCount} Active Plans`;

      showToast(
        `Reward +৳${totalCredited.toLocaleString('en-US', { minimumFractionDigits: 2 })} added to your wallet!`
      );
      return {
        ok: true,
        message: `Credited ৳${totalCredited.toLocaleString()} from ${claimedPlanLabel}.`,
        creditedAmount: totalCredited,
        claimedCount,
        newWalletBalance: latestBalance,
        claimedPlanTitle: claimedPlanLabel,
      };
    } catch (err) {
      logMutationDiagnostic(err, OperationType.WRITE, 'dailyClaims');
      const code = (err as { code?: string })?.code || '';
      if (code === 'permission-denied') {
        return {
          ok: false,
          message: "Unable to claim today's reward. This plan may already be claimed today or its cycle is inactive.",
        };
      }
      return { ok: false, message: mapFirestoreActionError(err, "Failed to claim today's reward.") };
    } finally {
      inFlightRef.current.dailyClaim = false;
    }
  };

  const markNotificationRead = async (id: string) => {
    if (!uid) return;
    try {
      await updateDoc(doc(db, 'notifications', id), {
        read: true,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      logMutationDiagnostic(err, OperationType.UPDATE, `notifications/${id}`);
    }
  };

  const markAllNotificationsRead = async () => {
    if (!uid) return;
    const unread = state.notifications.filter((n) => !n.read);
    if (unread.length === 0) return;
    const batch = writeBatch(db);
    unread.forEach((n) => {
      batch.update(doc(db, 'notifications', n.id), {
        read: true,
        updatedAt: serverTimestamp(),
      });
    });
    try {
      await batch.commit();
    } catch (err) {
      logMutationDiagnostic(err, OperationType.UPDATE, 'notifications');
    }
  };

  const createSupportTicket = async (
    subject: string,
    category: string,
    message: string
  ): Promise<ActionResult> => {
    if (!uid) return { ok: false, message: 'Please sign in first.' };
    if (state.profile.blocked) {
      return { ok: false, message: 'Your account is currently blocked by an administrator.' };
    }
    if (inFlightRef.current.ticket) {
      return { ok: false, message: 'Ticket submission is already in progress.' };
    }
    const cleanSubject = subject.trim().slice(0, 120);
    const cleanMsg = message.trim().slice(0, 1000);
    if (cleanSubject.length < 3 || cleanMsg.length < 1) {
      return { ok: false, message: 'Please enter a valid subject (min 3 chars) and message.' };
    }

    inFlightRef.current.ticket = true;
    const ticketId = makeId('TCK');
    const msgId = makeId('msg');
    const batch = writeBatch(db);

    batch.set(doc(db, 'supportTickets', ticketId), {
      id: ticketId,
      userId: uid,
      memberId: state.profile.memberId,
      subject: cleanSubject,
      category: category.slice(0, 60),
      status: 'Open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'supportTickets', ticketId, 'messages', msgId), {
      id: msgId,
      ticketId,
      userId: uid,
      sender: 'user',
      text: cleanMsg,
      createdAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      showToast(`Support ticket ${ticketId} submitted!`);
      return { ok: true, message: 'Ticket created.' };
    } catch (err) {
      logMutationDiagnostic(err, OperationType.WRITE, `supportTickets/${ticketId}`);
      return { ok: false, message: mapFirestoreActionError(err, 'Failed to submit support ticket.') };
    } finally {
      inFlightRef.current.ticket = false;
    }
  };

  const replyToTicket = async (ticketId: string, text: string) => {
    if (!uid || !text.trim()) return;
    if (state.profile.blocked) {
      showToast('Account access is restricted.', 'error');
      return;
    }
    const msgId = makeId('msg');
    const batch = writeBatch(db);

    batch.set(doc(db, 'supportTickets', ticketId, 'messages', msgId), {
      id: msgId,
      ticketId,
      userId: uid,
      sender: 'user',
      text: text.trim().slice(0, 1000),
      createdAt: serverTimestamp(),
    });

    batch.update(doc(db, 'supportTickets', ticketId), {
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
    } catch (err) {
      logMutationDiagnostic(err, OperationType.WRITE, `supportTickets/${ticketId}/messages/${msgId}`);
      showToast(mapFirestoreActionError(err, 'Failed to send reply.'), 'error');
    }
  };

  const updateProfile = async (updates: Partial<UserProfile>) => {
    if (!uid) return;
    if (state.profile.blocked) {
      showToast('Account access is restricted.', 'error');
      return;
    }
    const allowed: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (typeof updates.name === 'string' && updates.name.trim().length >= 2) {
      allowed.name = updates.name.trim().slice(0, 80);
    }
    if (typeof updates.phone === 'string') {
      allowed.phone = updates.phone.trim().slice(0, 32);
    }
    if (typeof updates.pinEnabled === 'boolean') allowed.pinEnabled = updates.pinEnabled;
    if (typeof updates.twoFactorEnabled === 'boolean') allowed.twoFactorEnabled = updates.twoFactorEnabled;
    if (typeof updates.pushNotifications === 'boolean') allowed.pushNotifications = updates.pushNotifications;

    try {
      await updateDoc(doc(db, 'users', uid), allowed);
      showToast('Account settings saved to Firebase!');
    } catch (err) {
      logMutationDiagnostic(err, OperationType.UPDATE, `users/${uid}`);
      showToast(mapFirestoreActionError(err, 'Failed to save account settings.'), 'error');
    }
  };

  return (
    <AppContext.Provider
      value={{
        state,
        activeTab,
        setActiveTab,
        authView,
        setAuthView,
        authModalOpen,
        openAuthModal,
        closeAuthModal,
        toast,
        showToast,
        login,
        loginWithGoogle,
        register,
        sendPasswordReset,
        resendVerificationEmail,
        logout,
        submitDepositRequest,
        submitWithdrawRequest,
        investInPlan,
        claimDailyIncome,
        isInvestmentClaimedToday,
        markNotificationRead,
        markAllNotificationsRead,
        createSupportTicket,
        replyToTicket,
        updateProfile,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
