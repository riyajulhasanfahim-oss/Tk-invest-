# Tk Invest Security Specification

## 1. Data Invariants
1. **User Identity & Wallet Isolation**: A user may only read their own `users/{uid}` document. Users may initialize `users/{uid}` at registration ONLY with `walletBalance == 0`, `totalEarnings == 0`, `referralBonusTotal == 0`, `role == 'member'`, `tier == 'Standard Member'`, and `verified == false`.
2. **Wallet Balance Tampering Prevention**: Users cannot increase `walletBalance`, `totalEarnings`, or `referralBonusTotal` via client writes. The only non-admin mutation allowed to `walletBalance` is an atomic decrease (`existing.walletBalance - planAmount`) coupled via `getAfter()` to a brand-new `investments/{investmentId}` document of the exact matching `investAmount` and `planId`.
3. **Deposit & Withdraw Pending Lock**: Users can only create `depositRequests` and `withdrawRequests` with `status == 'Pending'`. Users can never update, approve, or delete deposit or withdrawal requests.
4. **Withdrawal Balance Check**: A `withdrawRequests` document can only be created if `get(/databases/$(database)/documents/users/$(uid)).data.walletBalance >= incoming().amount`.
5. **Immutable Transaction Ledger**: Users cannot update or delete `transactions`. Client creation of `transactions` is restricted exclusively to atomic pairing (`existsAfter`) with a newly created `depositRequests` (`Pending`), `withdrawRequests` (`Pending`), or `investments` (`Completed`) document—never fake `profit` or `referral` credits.
6. **Master Gate on Ticket Messages**: `supportTickets/{ticketId}/messages/{messageId}` checks `get(/databases/$(database)/documents/supportTickets/$(ticketId)).data.userId == request.auth.uid`.
7. **Temporal Integrity**: Every `createdAt` and `updatedAt` timestamp must equal `request.time`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return `PERMISSION_DENIED`)
1. **Self-Credit Wallet**: `PATCH /users/uid_A` `{ "walletBalance": 999999 }` -> Denied (wallet increase forbidden for non-admin).
2. **Self-Register with Free Balance**: `POST /users/uid_A` `{ "walletBalance": 5000, "role": "admin" }` -> Denied (must start at 0 and `'member'`).
3. **Self-Approve Deposit**: `POST /depositRequests/req1` `{ "status": "Approved", "amount": 5000 }` -> Denied (status must be `'Pending'`).
4. **Update Own Deposit to Approved**: `PATCH /depositRequests/req1` `{ "status": "Approved" }` -> Denied (updates forbidden for non-admin).
5. **Overdraw Withdrawal**: `POST /withdrawRequests/w1` `{ "amount": 10000 }` when `walletBalance == 500` -> Denied (rule `get()` checks balance).
6. **Self-Approve Withdrawal**: `PATCH /withdrawRequests/w1` `{ "status": "Approved" }` -> Denied.
7. **Fake Profit Transaction**: `POST /transactions/tx1` `{ "type": "profit", "amount": 10000, "isCredit": true }` -> Denied (no linked deposit/withdraw/investment doc and `'profit'` disallowed for non-admin).
8. **Investment Without Atomic Debit**: `POST /investments/inv1` `{ "investAmount": 500 }` without decreasing `users/{uid}.walletBalance` in the same batch -> Denied (`getAfter` mismatch).
9. **PII Cross-User Read**: User B calls `GET /users/uid_A` -> Denied (`isOwner` fails).
10. **Blanket List Query Scraping**: User B calls `LIST /depositRequests` without `where('userId', '==', uid_B)` -> Denied (`resource.data.userId == request.auth.uid`).
11. **Shadow Field Injection**: `PATCH /users/uid_A` `{ "name": "Fahim", "verified": true }` -> Denied (`affectedKeys().hasOnly(...)`).
12. **Admin Email Spoof Without Verification**: User with `token.email == 'frofficialbd1@gmail.com'` and `email_verified == false` attempts admin update -> Denied (`email_verified == true` enforced).
