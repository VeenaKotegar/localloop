# Phase 05 — Invite & Referral Code (New User Gets Up to 200 Coins on 1st Order) — Context

Status: **Discussed & Clarified (Updated for Invite Code 200-Coin 1st Order Flow)**

---

## Locked Architectural Decisions

- **D1 — Invite Code Sharing + Dual Application Paths**:
  - Existing customers can **send/share a personal Invite / Referral Code & Invite Link** (`/?invite=LOOP-...`) from their **Coins** tab (`CustomerDashboard`).
  - New shoppers can apply a friend's invite code **either during Customer Sign Up (`AuthModal` / auto-filled from `?invite=`) OR inside the 1st-Order Checkout Cart Drawer (`CustomerCartDrawer`)**.
  - Mutual exclusion & 1st-order enforcement:
    - Only `role = 'customer'` accounts generate or redeem customer invite codes.
    - At most **one** invite attribution per referee (`UNIQUE (referee_id)` in `customer_referrals`).
    - Self-referral is rejected (`400 Bad Request`).
    - Applying a code at checkout fails if the customer already has any non-cancelled/non-rejected prior order or already has an `Awarded` referral.

- **D2 — New User Gets Up to 200 Coins on 1st Order (`₹200+` = Full `200 Coins`)**:
  - Formula (`calculateInviteFirstOrderBonus(qualifyingTotal)`):
    - `qualifyingTotal >= 200` → full **`200 Coins`** (`1 Coin = ₹1`)
    - `0 < qualifyingTotal < 200` → `Math.floor(qualifyingTotal)` coins (up to `200 Coins`, preventing tiny ₹20–₹30 orders from minting ₹200 of free credit).
  - Stacks independently with standard **LOCALLOOP Loyalty Coins** (`FLOOR(total / 50)` + `+100` on orders `>= ₹15,000`).

- **D3 — Two-Sided Atomic Completion Payout**:
  - **Invited New User (Referee)**: receives `refereeBonusCoins` (up to **200 Coins**) when their **1st qualifying order** reaches **`Completed`** status.
  - **Inviter (Referrer)**: receives **`+50 Coins`** when the invited shopper's 1st order reaches **`Completed`** status.
  - Executed atomically inside `OrdersService.transitionOrderStatus(..., 'Completed')` under row-level locks (`FOR UPDATE`) updating `customer_referrals.status = 'Awarded'`.
  - If the 1st order is `Cancelled` or `Rejected` prior to completion, `customer_referrals` reverts from `'PendingOrder'` back to `'Registered'` so the new user keeps their 1st-order invite eligibility for their next order.

- **D4 — Personal Invite Code & Ready-to-Share Message**:
  - Auto-generated unique uppercase code per customer stored in `profiles.referral_code` (e.g., `LOOP-KARTHIK`, `LOOP-MEENA` for seeded demo accounts, `LOOP-<FIRSTNAME><4CHAR>` for new registrations).
  - **Send Invite** panel in Customer **Coins** tab shows:
    - Personal invite code with **Copy Code** button
    - **Copy Invite Link & Message** button (`Use my LOCALLOOP invite code <CODE> on <origin>/?invite=<CODE> to get up to 200 Coins on your 1st order!`)
    - Live list of invited shoppers and payout statuses (`Registered` / `PendingOrder` / `Awarded`).

---

## Excluded Alternatives
- `20%` scaled formula requiring `₹1,000+` just to hit 200 coins (replaced at user request with full **200 Coins** once `1st order >= ₹200`).
- Instant credit on `Pending` checkout before completion (excluded to avoid cancellation abuse).
- Anonymous single promo code without tracking who sent the invite.

---

## Anticipated Files & Database Changes
- `supabase/migrations/006_referral_codes.sql` & `supabase/migrations/007_referral_rls.sql`
- `backend/src/database/database.service.ts` & `docker-compose.yml`
- `backend/src/common/types.ts` & `frontend/src/types.ts`
- `backend/src/auth/{auth.dto.ts,auth.service.ts}`
- `backend/src/loyalty/{loyalty.dto.ts,loyalty.service.ts,loyalty.controller.ts}`
- `backend/src/orders/{orders.dto.ts,orders.service.ts,orders.logic.spec.ts}`
- `backend/src/database/seed.service.ts`
- `backend/test/app.e2e-spec.ts`
- `frontend/src/api/client.ts`, `frontend/src/App.tsx`, `frontend/src/pages/LandingPage.tsx`, `frontend/src/components/AuthModal.tsx`, `frontend/src/components/CustomerCartDrawer.tsx`, `frontend/src/pages/CustomerDashboard.tsx`, `README.md`
