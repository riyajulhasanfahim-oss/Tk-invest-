# Tk Invest Security Specification

## 1. Data Invariants
1. **User Identity & Wallet Isolation**: A user may only read their own `users/{uid}` document. Users may initialize `users/{uid}` at registration ONLY with `walletBalance == 0`, `totalEarnings == 0`, `referralBonusTotal == 0`, `role == 'member'`, `tier == 'Standard Member'`, and `verified == false`.
2. **Wallet Balance Tampering Prevention**: Users cannot arbitrarily increase `walletBalance`, `totalEarnings`, or `referralBonusTotal` via client writes. Non-admin wallet updates are strictly limited to: (a) atomic debit (`existing.walletBalance - planAmount` within float tolerance) coupled via `getAfter()` to a new `investments/{investmentId}` doc, or (b) atomic daily income credit (`existing.walletBalance + dailyAmount`) coupled via `getAfter()` to a `dailyClaims/{claimId}` document paired with an atomic `investments/{investmentId}` update (`lastClaimAt == request.time`, `lastClaimId == claimId`) gated by `isNewerBdtDay(existing.lastClaimAt, request.time)`.
3. **Deposit & Withdraw Pending Lock**: Users can only create `depositRequests` and `withdrawRequests` with `status == 'Pending'`. Users can never update, approve, or delete deposit or withdrawal requests.
4. **Duplicate Transaction ID Lock**: Each deposit request atomically claims a unique `depositTrxLocks/{method_trxId}` record (`create` only, no overwrite) linked via `existsAfter()` to the user's `depositRequests` document, preventing duplicate submissions across accounts.
5. **Withdrawal Balance & Referral Check**: A `withdrawRequests` document can only be created if `get(/databases/$(database)/documents/users/$(uid)).data.walletBalance >= incoming().amount` AND the requester provides a valid `qualifyingReferralId` pointing to an existing `referrals/{qualifyingReferralId}` record where `referrerUid == request.auth.uid` and `referredUid != request.auth.uid` (at least 1 referral required to withdraw).
6. **Immutable Transaction Ledger**: Users cannot update or delete `transactions`. Client creation of `transactions` is restricted exclusively to atomic pairing (`existsAfter`) with a newly created `depositRequests` (`Pending`), `withdrawRequests` (`Pending`), `investments` (`Completed`), or `dailyClaims` (`profit` / `Completed`) document—never arbitrary unbacked `profit` or `referral` credits.
7. **Master Gate on Ticket Messages**: `supportTickets/{ticketId}/messages/{messageId}` checks `get(/databases/$(database)/documents/supportTickets/$(ticketId)).data.userId == request.auth.uid` (or `isAdmin()` for `'agent'` replies).
8. **Temporal Integrity**: Every `createdAt` and `updatedAt` timestamp must equal `request.time`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return `PERMISSION_DENIED`)
1. **Self-Credit Wallet**: `PATCH /users/uid_A` `{ "walletBalance": 999999 }` -> Denied (wallet increase forbidden for non-admin).
2. **Self-Register with Free Balance**: `POST /users/uid_A` `{ "walletBalance": 5000, "role": "admin" }` -> Denied (must start at 0 and `'member'`).
3. **Self-Approve Deposit**: `POST /depositRequests/req1` `{ "status": "Approved", "amount": 5000 }` -> Denied (status must be `'Pending'`).
4. **Update Own Deposit to Approved**: `PATCH /depositRequests/req1` `{ "status": "Approved" }` -> Denied (updates forbidden for non-admin).
5. **Duplicate Deposit TrxID Replay**: `POST /depositTrxLocks/bKash_TRX123` when `bKash_TRX123` already exists -> Denied (document already exists; update forbidden).
6. **Overdraw Withdrawal**: `POST /withdrawRequests/w1` `{ "amount": 10000 }` when `walletBalance == 500` -> Denied (rule `get()` checks balance).
7. **Self-Approve Withdrawal**: `PATCH /withdrawRequests/w1` `{ "status": "Approved" }` -> Denied.
8. **Fake Profit Transaction**: `POST /transactions/tx1` `{ "type": "profit", "amount": 10000, "isCredit": true }` -> Denied (no linked deposit/withdraw/investment doc and `'profit'` disallowed for non-admin).
9. **Investment Without Atomic Debit**: `POST /investments/inv1` `{ "investAmount": 500 }` without decreasing `users/{uid}.walletBalance` in the same transaction -> Denied (`getAfter` mismatch).
10. **PII Cross-User Read**: User B calls `GET /users/uid_A` -> Denied (`isOwner` fails).
11. **Blanket List Query Scraping**: User B calls `LIST /depositRequests` without `where('userId', '==', uid_B)` -> Denied (`resource.data.userId == request.auth.uid`).
12. **Shadow Field Injection**: `PATCH /users/uid_A` `{ "name": "Fahim", "verified": true }` -> Denied (`affectedKeys().hasOnly(...)`).
13. **Admin Email Spoof Without Verification**: User with `token.email` matching an admin email (`frofficialbd1@gmail.com` or `support.rjworld@gmail.com`) and `email_verified == false` attempts admin update -> Denied (`email_verified == true` enforced).
14. **Unapproved Plan Terms**: Admin attempts `POST /investmentPlans/p1` with `termsApproved: false` -> Denied (`termsApproved == true` required).
