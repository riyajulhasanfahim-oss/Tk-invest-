export type NavTab = 'home' | 'transaction' | 'referral' | 'support' | 'settings';

export type AuthView = 'login' | 'register' | 'forgot';

export type PaymentMethod = 'bKash' | 'Nagad' | 'Rocket' | 'Bank Transfer';

export type TransactionType = 'deposit' | 'withdraw' | 'invest' | 'profit' | 'referral';

export type TransactionStatus = 'Completed' | 'Pending' | 'Rejected';

export type RiskLevel = 'Low–Moderate' | 'Moderate' | 'Moderate–High';

export interface InvestmentPlan {
  id: string;
  title: string;
  investAmount: number;
  estimatedAnnualReturn: string;
  estimatedPayoutMin: number;
  estimatedPayoutMax: number;
  durationDays: number;
  backingAsset: 'Gold' | 'Silver' | 'Land' | 'Flat';
  riskLevel: RiskLevel;
  managementFeePercent: number;
  lockInTerms: string;
  riskDisclosure: string;
  conditions: string[];
  image: string;
  popular?: boolean;
  active?: boolean;
  termsApproved?: boolean;
  description: string;
}

export interface ActiveInvestment {
  id: string;
  userId: string;
  planId: string;
  planTitle: string;
  investAmount: number;
  estimatedReturnMin: number;
  estimatedReturnMax: number;
  durationDays: number;
  managementFeePercent: number;
  startDate: string;
  maturityDate: string;
  progressPercent: number;
  status: 'Active' | 'Matured' | 'Redeemed';
  image: string;
  lastClaimId?: string;
  lastClaimAtMs?: number;
  createdAtMs: number;
}

export interface DailyClaimItem {
  id: string;
  userId: string;
  investmentId: string;
  planId: string;
  planTitle: string;
  claimDay?: number;
  claimDate: string;
  amount: number;
  createdAtMs: number;
}

export interface DepositRequestItem {
  id: string;
  userId: string;
  memberId?: string;
  userName?: string;
  paymentMethod: PaymentMethod;
  senderAccount: string;
  transactionId: string;
  amount: number;
  screenshotDataUrl: string;
  screenshotName: string;
  note?: string;
  adminNote?: string;
  reviewedBy?: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  date: string;
  createdAtMs: number;
}

export interface WithdrawRequestItem {
  id: string;
  userId: string;
  memberId?: string;
  userName?: string;
  paymentMethod: PaymentMethod;
  accountNumber: string;
  bankName?: string;
  accountHolderName?: string;
  branchOrRouting?: string;
  payoutReference?: string;
  adminNote?: string;
  reviewedBy?: string;
  amount: number;
  status: 'Pending' | 'Approved' | 'Rejected';
  date: string;
  createdAtMs: number;
}

export interface AssetInfo {
  id: 'gold' | 'silver' | 'land' | 'flat';
  name: string;
  image: string;
  allocationPercent: number;
  historicalAnnualRange: string;
  riskProfile: RiskLevel;
  valuationBasis: string;
  liquidityProfile: string;
  summary: string;
  highlights: string[];
  riskNote: string;
}

export interface TransactionItem {
  id: string;
  userId?: string;
  reference: string;
  type: TransactionType;
  title: string;
  method: string;
  amount: number;
  isCredit: boolean;
  date: string;
  status: TransactionStatus;
  note?: string;
  relatedDocId?: string;
  createdAtMs: number;
}

export interface NotificationItem {
  id: string;
  userId?: string;
  title: string;
  message: string;
  type: 'welcome' | 'deposit' | 'withdraw' | 'investment' | 'referral' | 'system';
  time: string;
  read: boolean;
  targetTab?: NavTab;
  createdAtMs: number;
}

export interface ReferralFriend {
  id: string;
  referrerUid?: string;
  referredUid?: string;
  name: string;
  memberId: string;
  referralCode?: string;
  joinedDate: string;
  bonusEarned: number;
  status: 'Pending' | 'Verified' | 'Credited';
  createdAtMs: number;
}

export interface SupportMessage {
  id: string;
  sender: 'user' | 'agent';
  text: string;
  time: string;
  createdAtMs: number;
}

export interface SupportTicket {
  id: string;
  userId?: string;
  memberId?: string;
  subject: string;
  category: string;
  status: 'Open' | 'Resolved';
  createdAt: string;
  createdAtMs: number;
  messages: SupportMessage[];
}

export interface UserProfile {
  uid: string;
  name: string;
  memberId: string;
  tier: string;
  role: 'member' | 'admin';
  verified: boolean;
  blocked?: boolean;
  emailVerified: boolean;
  phone: string;
  email: string;
  avatar: string;
  referralCode: string;
  referredByCode?: string;
  pinEnabled: boolean;
  twoFactorEnabled: boolean;
  pushNotifications: boolean;
}

export interface AdminUserRecord extends UserProfile {
  walletBalance: number;
  totalEarnings: number;
  referralBonusTotal: number;
  joinedDate: string;
  createdAtMs: number;
}

export interface PlatformSettings {
  siteName: string;
  tagline: string;
  supportPhone: string;
  supportEmail: string;
  maintenanceMode: boolean;
  referralBonusAmount: number;
  referralEnabled: boolean;
  minDepositAmount: number;
  minWithdrawAmount: number;
  bkashNumber: string;
  nagadNumber: string;
  rocketNumber: string;
  bankName: string;
  bankAccountNumber: string;
  bankAccountName: string;
  bkashEnabled: boolean;
  nagadEnabled: boolean;
  rocketEnabled: boolean;
  bankEnabled: boolean;
  updatedBy?: string;
}

export interface BannerItem {
  id: string;
  title: string;
  message: string;
  badge: string;
  tone: 'info' | 'success' | 'warning';
  active: boolean;
  createdAtMs: number;
}

export interface AdminLogItem {
  id: string;
  adminUid: string;
  adminEmail: string;
  category: 'auth' | 'users' | 'deposits' | 'withdrawals' | 'investments' | 'referrals' | 'support' | 'settings';
  action: string;
  targetId: string;
  details: string;
  date: string;
  createdAtMs: number;
}

export interface AppState {
  authReady: boolean;
  isAuthenticated: boolean;
  profile: UserProfile;
  walletBalance: number;
  totalEarnings: number;
  referralBonusTotal: number;
  plans: InvestmentPlan[];
  platformSettings: PlatformSettings;
  banners: BannerItem[];
  depositRequests: DepositRequestItem[];
  withdrawRequests: WithdrawRequestItem[];
  activeInvestments: ActiveInvestment[];
  dailyClaims: DailyClaimItem[];
  transactions: TransactionItem[];
  notifications: NotificationItem[];
  referrals: ReferralFriend[];
  tickets: SupportTicket[];
}
