# Security Summary

**Reviewed Files**: 22
**Issues Resolved**: 6

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Duplicate Deposit Replay | `firestore.rules` & `src/context/AppContext.tsx` | 510 / 858 | Deposit requests could be submitted repeatedly with the same payment transaction ID across requests or accounts. | High | Fixed | Added `/depositTrxLocks/{trxKey}` write-once lock collection in `firestore.rules` (atomically paired via `existsAfter`/`getAfter` with `depositRequests`) and client pre-checks + in-flight locking in `submitDepositRequest`. |
| Race Conditions on Financial Operations | `src/context/AdminContext.tsx` & `src/context/AppContext.tsx` | 732 / 1110 | Balance updates during plan allocation and admin approvals/settlements/referral credits read state or documents outside an optimistic lock (`writeBatch`). | High | Fixed | Converted `investInPlan`, `approveDeposit`, `rejectDeposit`, `approveWithdrawal`, `rejectWithdrawal`, `markInvestmentMatured`, `settleInvestment`, and `creditReferralBonus` to atomic Firestore `runTransaction` operations asserting current status and balance inside the transaction. |
| Stale Balance Check on Withdrawal | `src/context/AppContext.tsx` | 995 | Withdrawal availability used cached React state rather than fresh server wallet and pending request totals. | Medium | Fixed | Added `getDocFromServer` user fetch and server-queried pending withdrawal aggregation alongside `inFlightRef` double-submit locking and `firestore.rules` balance enforcement. |
| Unhandled Rejection in User Mutations | `src/context/AppContext.tsx` | 909 | Failed deposit, withdraw, investment, or support mutations called a throwing error wrapper, leaving loading spinners stuck or triggering error boundaries instead of returning inline errors. | Medium | Fixed | Logged diagnostic metadata safely via `logMutationDiagnostic` and returned structured `{ ok: false, message }` / toast errors across all form mutations, plus added `blocked` guards on ticket replies and profile updates. |
| Audit Log ID Mismatch on Banner Delete | `src/context/AdminContext.tsx` | 1351 | `deleteBanner` generated two different IDs for the document path and payload `id` field, violating `incoming().id == logId`. | Low | Fixed | Generated a single `logId` reused for both the Firestore path and log payload. |
| Misleading Reserve Figures & Missing Legal Docs | `src/data/initialData.ts` & `src/components/LegalModal.tsx` | 161 / 1 | Asset metadata displayed unverified BDT reserve totals, occupancy stats, and entity names, while registration/dashboard lacked full legal documents. | Medium | Fixed | Replaced placeholder figures with transparent valuation basis and liquidity terms, and added `LegalModal` with Risk Disclosure, Investment Terms, Terms of Service, and Privacy Policy. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Role & Admin Access Control | `firestore.rules` | `isAdmin()` checks `/admins/{uid}` or verified primary admin email claim; `/admins` is strictly server-read/never client-writable; user `role`, `tier`, `verified`, `blocked`, and `walletBalance` cannot be self-elevated. |
| Immutable Financial Ledger | `firestore.rules` | `/transactions` prevents `delete` globally, restricts user creates to atomic `existsAfter`/`getAfter` matches against `depositRequests`, `withdrawRequests`, or `investments`, and blocks any user edits. |
| User Data Isolation | `firestore.rules` | Member profiles, deposit screenshots, withdrawal accounts, active investments, notifications, and support tickets enforce `isOwner(userId) || isAdmin()`, with no public list queries on PII collections. |
| Plan Terms Integrity | `firestore.rules` & `src/context/AdminContext.tsx` | Active investment creation validates principal, duration, and fee against `/investmentPlans/{planId}` via `matchesPlanCatalog`, and admins must confirm `termsApproved` before publishing plans. |
| Dependency Security | `package.json` & `bun.lock` | `bun audit` verified 0 known vulnerabilities across all 443 installed packages. |

---

## PoC Verification

### 1. Duplicate Deposit Transaction ID Replay
#### Summary
| Field | Value |
|---|---|
| Issue Type | Financial Integrity / Replay Prevention |
| Impact | High |
| Affected File | `firestore.rules:510`, `src/context/AppContext.tsx:858` |
| Test Scenario | Two rapid submissions (or two separate accounts) attempting to submit `bKash` deposit with transaction ID `BKS992814`. |

#### How It Was Fixed
A deterministic lock document (`BKASH_BKS992814`) in `/depositTrxLocks/{trxKey}` is created atomically in the same batch as the `depositRequests` document. Security rules allow `create` only with a matching `depositRequests` document and strictly forbid updates (`allow update: if false`).

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | First request enters `submitDepositRequest` | Normalized to `BKASH_BKS992814` |
| 2 | `getDocFromServer` confirms lock does not exist; `writeBatch` writes `depositRequests/{reqId}` and `depositTrxLocks/BKASH_BKS992814` | First deposit recorded as `Pending` |
| 3 | Second request attempts to submit `BKS992814` (concurrently or from another account) | Blocked by `inFlightRef`, `getDocFromServer` lock check, or Firestore Rule `allow update: if false` (`PERMISSION_DENIED`) |

#### Conclusion
**Fix Verified** - Duplicate claims using the same payment method and transaction ID cannot create multiple pending deposits unless an administrator explicitly rejects and clears the prior claim.

---

### 2. Concurrent Admin Approval / Double-Credit Race
#### Summary
| Field | Value |
|---|---|
| Issue Type | Optimistic Concurrency / Double-Spend |
| Impact | High |
| Affected File | `src/context/AdminContext.tsx:732` |
| Test Scenario | Two admin sessions (or rapid double-clicks) attempting to approve the same pending deposit or settle the same investment simultaneously. |

#### How It Was Fixed
Replaced `getDocFromServer` + `writeBatch` with `runTransaction(db, async (tx) => ...)` reading the request/investment document inside the transaction and asserting `status === 'Pending'` (or `!== 'Redeemed'`) before mutating `walletBalance`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | First admin call enters `runTransaction` in `approveDeposit` | Reads `depositRequests/{id}` (`Pending`) and `users/{uid}` |
| 2 | Transaction commits `status: 'Approved'` and increments `walletBalance` atomically | Wallet credited once |
| 3 | Concurrent second call retries or reads updated `status: 'Approved'` inside `runTransaction` (and rule `existing().status == 'Pending'`) | Rejected with `"Deposit request has already been processed."` |

#### Conclusion
**Fix Verified** - Atomic Firestore transactions and server-side state rules ensure deposits, withdrawals, settlements, and referral bonuses can never be applied more than once.

---

### 3. Mutation Error Handling on Blocked or Invalid Writes
#### Summary
| Field | Value |
|---|---|
| Issue Type | Availability / Form Error Recovery |
| Impact | Medium |
| Affected File | `src/context/AppContext.tsx:909` |
| Test Scenario | Blocked user or stale session submitting a deposit, withdrawal, or investment request. |

#### How It Was Fixed
Replaced re-throwing `handleFirestoreError` in interactive form mutations with `logMutationDiagnostic` + `mapFirestoreActionError`, returning `{ ok: false, message }` and releasing `inFlightRef` in `finally`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | User triggers `submitDepositRequest`, `submitWithdrawRequest`, or `investInPlan` | `inFlightRef` lock engaged |
| 2 | Firestore rules or pre-check rejects the operation | `catch` logs structured diagnostic and returns `{ ok: false, message }` |
| 3 | `finally` releases `inFlightRef`; UI clears spinner (`setSubmitting(false)`) and displays inline error banner | **Handled Safely** |

#### Conclusion
**Fix Verified** - Failed financial form submissions recover gracefully with actionable feedback instead of crashing or leaving submit buttons locked.
