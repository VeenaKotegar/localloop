# LOCALLOOP — Extension Implementation Plan

> **Purpose:** Extend the existing `VeenaKotegar/localloop` application using the handwritten extension notes and the LOCALLOOP product/marketplace overview image. This is an implementation plan, not a replacement architecture.
>
> **Repository reviewed:** `https://github.com/VeenaKotegar/localloop`  
> **Current branch observed:** `main`  
> **Document status:** Proposed extension specification. Verify the current branch before coding because the repository may change.

---

## 1. Executive summary

LOCALLOOP already has a substantial neighbourhood marketplace. The extension should focus on turning it into a stronger **local business discovery, promotion, group-buying and retailer monetisation platform**.

The existing application already supports:
- Customer and retailer accounts with JWT role separation.
- Stores and products, retailer product CRUD, image uploads and stock visibility.
- Search, category/region filtering and Nearby Stock Radar.
- Split-store cart, pickup/delivery checkout, order lifecycle and simulated payment states.
- FIND IT FOR ME enquiries and retailer quotes.
- Store offers, Store of the Day, loyalty, feedback, demand prediction and chatbot.

Do **not** rebuild these modules. Extend and reuse them.

### Recommended extension priorities

| Priority | Extension | Why |
|---|---|---|
| P0 | Retailer subscription plans and account billing | Makes the proposed business model concrete |
| P0 | Store/brand promotion campaigns with locality targeting | Supports new and existing brands reaching new neighbourhoods |
| P0 | Delivery commission and retailer settlement ledger | Adds transparent monetisation to completed delivery orders |
| P1 | Neighbourhood group deals | Converts the overview's group-deal value proposition into a usable feature |
| P1 | Improved comparison and reverse product search | Makes product discovery more useful |
| P1 | Phone/call ordering improvements | Supports customers who prefer speaking to a shop |
| P2 | Brand identity/profile and branch/location management | Supports brands with more than one outlet |
| P2 | Visual/pattern recognition search | Potentially useful, but the handwritten requirement needs confirmation before choosing an implementation |

---

## 2. Source interpretation and assumptions

This plan uses two supplied design references:

1. **Handwritten notes:** appear to mention region-based discovery, reverse search, previously stored/local information, account/options, logo, promotion of a new brand into a new location or an existing brand into another location, delivery billing/commission, and a one-year subscription.
2. **LOCALLOOP overview image:** describes local discovery, Nearby Stock Radar, Neighbourhood Group Deals, phone-call ordering, real-time stock information, retailer subscriptions, order commission, store promotions, group deals and catalogue setup.

Some handwriting is not fully legible. The following interpretations are therefore deliberately marked as proposals:
- “Reverse search” is treated as a search flow that starts from a product/photo or a product description and finds matching listings. Confirm whether image search is intended.
- “Pattern recognition” may mean visual/product recognition. Do not start a computer-vision model until the expected input and output are confirmed.
- “Previously stored from local loop” may mean recent searches, saved products, or previously viewed local listings. This plan proposes recent searches and saved products as separate optional features.
- “Hello → options” is treated as a welcome/onboarding screen with role-aware actions; confirm if it refers to a chatbot greeting instead.

Do not silently treat these uncertain interpretations as approved requirements.

---

## 3. Existing architecture — preserve it

The repository README and implementation guide describe this stack:

| Layer | Existing technology | Extension approach |
|---|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS | Add screens/components to the existing frontend |
| Backend | NestJS 11, TypeScript, REST API | Add focused NestJS modules and extend existing services |
| Database | PostgreSQL / Supabase | Add forward-only SQL migrations |
| Authentication | JWT, `AuthGuard`, `RolesGuard`, customer/retailer roles | Reuse existing guards; add admin capability only if an admin workflow is approved |
| Image storage | Supabase Storage with local fallback | Reuse storage service for campaign and brand assets |
| UI design | Eucalyptus & Sand palette | Keep the current design system and shared components |

Relevant existing paths documented by the repository:
- `backend/src/auth/`
- `backend/src/stores/`
- `backend/src/products/`
- `backend/src/orders/`
- `backend/src/cart/`
- `backend/src/requests/`
- `backend/src/loyalty/`
- `backend/src/feedback/`
- `backend/src/chatbot/`
- `frontend/src/api/client.ts`
- `frontend/src/pages/CustomerDashboard.tsx`
- `frontend/src/pages/RetailerDashboard.tsx`
- `frontend/src/types.ts`
- `supabase/migrations/`

The repository README documents a monorepo with `backend/` and `frontend/` npm workspaces. Keep that arrangement.

---

## 4. Feature-by-feature implementation

### 4.1 Region and locality discovery

**Current state:** Region filtering already exists for `Bangalore City` and `Bengaluru Rural`. Store and product APIs accept region filters, and the frontend has a `Region` type.

**Extension:**
- Retain the current region filters.
- Add locality/pincode filtering consistently to store search, product search, stock radar and promotion targeting.
- Avoid hard-coding new regions in multiple frontend components. Load available regions/localities from the backend or a controlled configuration table.
- Keep existing Bengaluru demo data working.
- Add a clear “All areas” option.

**Suggested API additions/changes:**
- Extend `GET /api/stores` with `locality`, `pincode`, and optional `search`.
- Extend `GET /api/products` and `GET /api/products/radar` with `locality` and `pincode`.
- Add `GET /api/locations` to return supported regions/localities/pincodes if the team wants dynamic location lists.

**Acceptance criteria:**
- A customer can filter by region and locality.
- Product results, store results and stock radar use the same location filter.
- Existing Bangalore City/Bengaluru Rural behaviour and demo login continue to work.

### 4.2 Product comparison

**Current state:** Nearby Stock Radar already compares nearby shops for a searched item, including distance, stock and selling price.

**Extension:**
- Add a dedicated comparison view from search/radar results.
- Compare the same or equivalent product across stores using:
  - Store name and locality
  - Distance
  - Selling price and MRP/savings
  - Available stock
  - Store rating/feedback summary, if available
  - Pickup/delivery availability
  - Last stock update time, once that timestamp is reliably maintained
- Sort by lowest price, nearest store, highest available stock or rating.
- Clearly distinguish exact product/variant matches from approximate matches.

**Acceptance criteria:**
- Comparison never mixes different pack sizes or variants without labelling them.
- Out-of-stock listings remain visible only when the user chooses to include them.
- All prices and stock values come from the API, not frontend estimates.

### 4.3 Reverse search and visual/pattern recognition

**Current state:** Text/product search and product photos exist. The repository documentation does not establish that reverse-image search or computer-vision recognition exists.

**Proposed first release — safe, low-complexity version:**
1. Add “Search by photo” entry point in the customer search UI.
2. Let the customer upload or capture a product image.
3. Store/process the image securely; validate file type and size.
4. Initially use a provider-independent search adapter interface. Do not tie the application to a paid AI service in the first implementation.
5. If no recognition provider is configured, show a clear fallback: ask the customer to enter product name/category or use the existing FIND IT FOR ME flow.
6. Return candidate products with a confidence label and let the customer confirm the match.

**Later computer-vision option:**
- Extract image embeddings using a selected image-embedding model/service.
- Compare against product image embeddings stored for catalog items.
- Filter candidates by region/locality and current stock.
- Re-index embeddings when a retailer changes a product photo.
- Keep image search optional; normal text search must work without it.

**Important:** Do not claim “pattern recognition” is implemented until a real recognition/search pipeline and evaluation dataset exist. Confirm whether “reverse search” means image-to-product search, barcode search, or searching by a saved product reference.

**Acceptance criteria:**
- Unsupported files are rejected.
- Image upload does not expose private storage credentials.
- Search results show confidence/match status and allow manual correction.
- Existing text search is unaffected when image recognition is unavailable.

### 4.4 Recently viewed and saved local products

**Current state:** Product catalogue and customer accounts exist. Persistent saved-product/recent-search features are not confirmed by the reviewed README.

**Proposed extension:**
- “Recently viewed” products.
- “Saved products” / wishlist.
- Recent searches, with a clear-history action.
- Re-run a saved search using the customer’s current selected locality.
- Do not save sensitive information in search history.

**Suggested table:**
- `customer_saved_products`: `id`, `customer_id`, `product_id`, `created_at`, unique `(customer_id, product_id)`.
- Optional `customer_recent_searches`: `id`, `customer_id`, `query`, `category`, `region`, `locality`, `created_at`.

**Acceptance criteria:**
- Customers only see and modify their own saved items/history.
- Deleted products render a safe unavailable state.
- A customer can remove a saved item.

### 4.5 Account, welcome and brand identity

**Current state:** Customer and retailer registration/login, role-specific dashboards and store profile data already exist.

**Extension:**
- Keep one account per user; do not create separate logins for every store branch.
- Add a brand profile linked to a retailer/business owner.
- Add logo, brand name, description, category, contact details and official links (optional).
- Add branch/store locations under the brand profile if multi-branch operation is approved.
- Keep store-level stock, prices and orders separate for each branch.
- Add a simple welcome/onboarding page with existing actions: Customer login/register, Retailer login/register, and demo access.
- A brand logo upload must use the existing safe upload/storage pattern.

**Possible data model:**
- `brands`: owner/profile reference, name, slug, logo URL, description, status, timestamps.
- `brand_locations`: brand ID, store ID, locality/region/pincode, status.
- A brand may have multiple stores; each store continues to own its products and orders.

**Acceptance criteria:**
- Existing retailers without a brand profile continue to work.
- One brand can link to multiple stores without merging their inventory.
- Only an authorised owner/admin can edit a brand profile.

### 4.6 Brand and store promotion campaigns

**Current state:** Store offers and Store of the Day exist. A full campaign manager with audience targeting, approval, scheduling and billing is not confirmed.

**Extension:**
- Retailers create promotion campaigns for:
  - A new brand entering a locality.
  - An existing brand opening/promoting a new branch.
  - A single store promotion.
  - A selected product/category promotion.
- Campaign fields:
  - Title, description, image/banner
  - Campaign type
  - Brand/store/product association
  - Target region, locality and optional pincode
  - Start/end date and time
  - Budget or fixed campaign fee
  - Status: `Draft`, `PendingApproval`, `Scheduled`, `Active`, `Paused`, `Completed`, `Rejected`
  - Impression/click counters, if analytics are implemented
- Show active campaigns only to customers matching the campaign’s target area and dates.
- Add a campaign preview before submission.
- If admin approval is required, provide a small admin review workflow rather than allowing unreviewed paid placement.

**Suggested API:**
- `POST /api/promotions`
- `GET /api/promotions/eligible` (customer-facing, location-filtered)
- `GET /api/promotions/mine` (retailer)
- `PATCH /api/promotions/:id`
- `POST /api/promotions/:id/submit`
- Optional admin endpoints for approve/reject/pause.

**Acceptance criteria:**
- Campaign dates and target area are enforced by the backend.
- Retailers cannot edit another retailer’s campaigns.
- A campaign cannot be shown outside its configured region/locality.
- Expired or rejected campaigns are not shown as active.

### 4.7 Neighbourhood Group Deals

**Current state:** The overview image lists Group Deals as a key value proposition. The project plan lists group deals as a later roadmap item; they are not established as an existing completed feature.

**Extension flow:**
1. Retailer creates a group deal for one of their products.
2. Retailer sets minimum participants/quantity, discounted price, maximum quantity, start/end time and fulfilment mode.
3. Customer joins the deal and selects quantity.
4. The UI shows current participant count and whether the minimum target is reached.
5. When the target is reached before expiry, the deal becomes `Successful`.
6. If the target is not reached by expiry, the deal becomes `Expired` and any reserved stock/payment authorisations are safely released/refunded according to the payment model.
7. Successful participants proceed to the existing order/checkout flow.

**Suggested tables:**
- `group_deals`: store/product, title, normal price, deal price, min participants/quantity, max quantity, start/end, status, creator, timestamps.
- `group_deal_participants`: deal, customer, quantity, joined time, status; unique participation rule to be defined.
- Optional `group_deal_events` for audit history.

**Suggested API:**
- `POST /api/group-deals` — retailer creates.
- `GET /api/group-deals` — customer discovers active deals by region/locality/category.
- `GET /api/group-deals/:id` — deal details.
- `POST /api/group-deals/:id/join` — customer joins.
- `DELETE /api/group-deals/:id/leave` — customer leaves before lock/closure.
- `GET /api/group-deals/mine` — retailer manages their deals.

**Important implementation rules:**
- Use PostgreSQL transactions and row locks to prevent oversubscription.
- Do not reserve stock for every interested user indefinitely. Define a clear join/commit window.
- Calculate deal success on the server.
- Use the existing order/payment records where possible; do not create a second unrelated checkout system.
- Do not promise a discount until the group target is met and the order is confirmed.

**Acceptance criteria:**
- Two customers joining concurrently cannot exceed the deal quantity.
- A user cannot join the same deal multiple times unless quantity updates are explicitly supported.
- Expired deals cannot accept new participants.
- Deal orders obey the existing retailer ownership and stock rules.

### 4.8 Phone-call ordering

**Current state:** Stores already expose phone information and customers can contact stores; a dedicated order-by-phone workflow is not confirmed.

**Extension:**
- Add a prominent “Call Store” action on store/product/radar cards using the store’s verified phone number.
- On supported devices, use a `tel:` link; on desktop, display the number and copy action.
- Add optional “I called this store” / “Request a callback” flow only if the business wants order tracking for phone orders.
- If retailers manually create phone orders, record `order_source = 'PHONE'` and capture customer consent/contact details.
- A phone order must still pass through stock validation and the same order lifecycle.

**Acceptance criteria:**
- Missing phone numbers do not render broken call buttons.
- Phone orders, if enabled, are visible in the retailer order inbox and stock is reserved atomically.
- Do not mark a phone call as a confirmed order automatically.

### 4.9 Delivery billing and commission

**Current state:** Checkout supports Pickup/Delivery and payment status is simulated. A platform commission/settlement ledger is not confirmed.

**Extension:**
- Define the commission policy before coding:
  - Commission basis: completed delivery order only, or all completed orders?
  - Percentage or fixed amount?
  - Who pays delivery charge?
  - Does commission apply before or after discounts/tax?
  - How are cancelled/rejected/refunded orders handled?
- Add a configurable commission rate, initially controlled by platform/admin configuration.
- Calculate commission server-side when an order reaches `Completed`.
- Create an immutable ledger entry; do not calculate historic commission using a rate that may later change.
- Show retailer statements: gross order value, discounts, delivery fee, commission, refunds/adjustments, net payable.
- Because the current payment gateway is simulated, label settlements as simulated until a real payment provider and payout process are integrated.

**Suggested fields/tables:**
- `orders`: add `order_source`, `delivery_fee`, `commission_rate_snapshot`, `commission_amount`, `net_retailer_amount` only if the team chooses to store a denormalised snapshot on the order.
- `platform_ledger`: immutable entries for commission, refunds, adjustments and settlements.
- `retailer_settlements`: period, gross, commission, adjustments, net amount, status, reference, timestamps.
- `platform_settings` or a versioned commission policy table.

**Suggested API:**
- `GET /api/retailer/billing/summary`
- `GET /api/retailer/billing/ledger`
- `GET /api/retailer/billing/statements`
- Admin-only commission configuration endpoints, if admin role is implemented.

**Acceptance criteria:**
- Commission is recorded once only for an eligible completed order.
- Rejected/cancelled orders do not create commission.
- Refunds create compensating ledger entries; they do not delete historical entries.
- Retailer cannot read another retailer’s billing data.
- Every amount is calculated and rounded on the backend.

### 4.10 Retailer subscription plans — monthly and annual

**Current state:** The overview proposes retailer subscriptions around ₹299–₹699/month. The handwritten note appears to request a one-year subscription. Existing project documentation discusses a free starter and premium retailer plan, but a working subscription billing module is not confirmed.

**Extension:**
- Support monthly and annual billing periods.
- Define plans with clear feature entitlements, e.g.:
  - Free: basic store listing and product catalogue.
  - Standard: enhanced analytics and a limited number of promotions.
  - Premium: more promotion slots, campaign analytics and advanced retailer tools.
- Do not hard-code prices or promise the poster's prices as final. Make plan price/configuration admin-controlled.
- Track subscription status: `Trial`, `Active`, `PastDue`, `Expired`, `Cancelled`.
- Store start/end dates, plan snapshot, billing period, invoice/payment reference and renewal preference.
- Do not automatically charge or claim payment success unless a real payment provider webhook confirms it.
- Provide renewal reminders and a grace-period policy.
- Prevent downgrade/expiry from deleting retailer products or order history; only disable paid entitlements.

**Suggested tables:**
- `subscription_plans`: name, billing period, price, feature entitlements, active flag.
- `retailer_subscriptions`: retailer/store/brand owner, plan snapshot, status, starts_at, ends_at, renewal flag.
- `subscription_invoices`: subscription, amount, status, due/paid dates, provider reference.
- `subscription_events`: status changes and audit trail.

**Suggested API:**
- `GET /api/subscriptions/plans`
- `GET /api/subscriptions/mine`
- `POST /api/subscriptions/checkout`
- `POST /api/subscriptions/cancel-renewal`
- `POST /api/subscriptions/renew`
- Payment-provider webhook endpoint only after selecting and configuring a provider.

**Acceptance criteria:**
- A retailer can view plan details and current expiry.
- Annual subscriptions last 12 months from confirmed activation.
- Expired subscriptions do not erase data.
- Paid entitlements are checked server-side, not only hidden in the UI.
- Payment status is verified by provider callback in production.

---

## 5. Suggested database migration plan

Do not edit old migrations that may already have run in a deployed database. Add new sequential migration files, for example:

1. `004_locality_search_and_saved_items.sql`
2. `005_brand_profiles_and_locations.sql`
3. `006_promotions_campaigns.sql`
4. `007_group_deals.sql`
5. `008_subscription_billing.sql`
6. `009_commission_and_settlement_ledger.sql`
7. `010_search_metadata_and_image_index.sql` (only if visual search is approved)

Migration names/order should be adjusted to the repository's actual migration runner before implementation.

### Database safety rules
- Add foreign keys and indexes for every new relationship/filter.
- Add unique constraints for duplicate joins, subscriptions and idempotency keys.
- Add check constraints for non-negative prices, quantities, budgets and commission rates.
- Use `timestamptz` and store UTC timestamps.
- Apply Row Level Security policies consistent with existing migrations.
- Never store raw card data, UPI PINs, passwords or payment credentials.
- Keep a migration rollback/recovery note for destructive or data-transforming changes.
- Test migrations against both the embedded PGlite test path (where supported) and PostgreSQL/Supabase.

---

## 6. Backend module plan

Add focused modules only when the feature is ready:

| Proposed module | Responsibility | Reuse |
|---|---|---|
| `brands/` | Brand profile and branch relationships | Existing auth and stores |
| `promotions/` | Campaign creation, targeting, approval, eligibility | Existing stores/products/uploads |
| `group-deals/` | Deal lifecycle, participants, stock/checkout integration | Existing products, orders, database transactions |
| `subscriptions/` | Plans, subscription state, invoices and entitlements | Existing retailer identity |
| `billing/` | Commission calculation, ledger and retailer statements | Existing orders/payment status |
| `search/` (optional) | Search orchestration, saved search and image-search adapter | Existing products/radar |

Update `backend/src/app.module.ts` only as each module is added. Keep business logic in services and validation in DTOs. Controllers should remain thin.

---

## 7. Frontend implementation plan

### Customer experience
- Search page: text search, region/locality filters, comparison entry point and optional photo search.
- Comparison view: comparable product rows/cards with price, distance, stock and store details.
- Saved items and recently viewed section.
- Promotion feed: campaigns eligible for the selected locality.
- Group Deals page/section: deal progress, participants/quantity, expiry and join action.
- Store card: verified phone call action.
- Preserve current cart, checkout, orders and loyalty flows.

### Retailer experience
- Brand profile and logo settings.
- Branch/store management if multi-location brands are approved.
- Promotions tab: create, preview, schedule, pause and inspect campaigns.
- Group Deals tab: create deal, monitor progress and view joined customers.
- Subscription tab: plan, billing period, renewal/expiry and invoices.
- Billing tab: completed orders, commission, adjustments and net settlement.
- Keep existing Home, Products, Orders, Prediction, Feedback and Pricing/Tools tabs.

### Shared UI rules
- Continue using the Eucalyptus & Sand theme.
- Reuse current form controls, cards, modal patterns and API client.
- Include loading, empty, error and success states.
- Ensure mobile layouts work for small shop owners and customers.
- Do not display made-up KPIs or fake payment/settlement success.

---

## 8. API and access-control rules

| User | Allowed actions |
|---|---|
| Public/customer | Browse eligible stores/products/promotions/group deals; compare listings |
| Customer | Save products, join/leave eligible group deals, place orders, view own history |
| Retailer | Manage own store/brand, products, promotions, group deals, subscription and own billing |
| Admin (optional, if built) | Approve campaigns, configure plans/commission, review disputes and platform reports |

Every endpoint must validate ownership in the backend. Hiding a button in React is not access control.

Use existing JWT guards and role decorators. If an admin role is added, update the role model, guards, registration policy and tests deliberately; never allow public self-registration as admin.

---

## 9. Phased delivery sequence

### Phase 0 — Baseline and decisions
- Pull latest `main`.
- Run install, typecheck, unit tests, E2E tests and production build.
- Record baseline failures before changes.
- Confirm the unclear handwritten requirements and final pricing/commission policies.
- Take a database backup before applying migrations.

**Exit condition:** baseline is reproducible and requirements are approved.

### Phase 1 — Search and discovery improvements
- Add locality/pincode filters consistently.
- Build comparison UI on top of Nearby Stock Radar.
- Add saved products/recent searches if approved.
- Add call-store action using verified phone numbers.

**Exit condition:** discovery works with existing catalogue and location filters.

### Phase 2 — Brand identity and promotion
- Add brand profiles and optional multi-branch mapping.
- Add promotion campaign CRUD and locality targeting.
- Add campaign eligibility, scheduling and approval if required.

**Exit condition:** a retailer can promote a brand/store in a selected locality and customers in that locality can discover it.

### Phase 3 — Neighbourhood Group Deals
- Add deal and participant tables.
- Implement concurrency-safe join/leave/close operations.
- Integrate successful deals with existing order/checkout logic.
- Test stock and payment rollback paths.

**Exit condition:** concurrent participation cannot oversell and expired deals cannot be joined.

### Phase 4 — Subscription and commission billing
- Add monthly/annual plans and subscription lifecycle.
- Add immutable commission ledger and retailer statements.
- Integrate a real payment provider only after credentials, webhook verification and refund policy are ready.
- Until then, label all payment/settlement flows as test or simulated.

**Exit condition:** subscription entitlements and commission statements are reproducible and auditable.

### Phase 5 — Visual search (optional)
- Confirm image-search requirement.
- Select recognition/embedding approach and data/privacy rules.
- Build a small labelled evaluation dataset.
- Implement adapter, indexing and confidence-based results.
- Compare accuracy against normal text search.

**Exit condition:** measured results are useful and fallback behaviour is reliable.

---

## 10. Testing checklist

### Regression tests — must continue passing
- [ ] Customer and retailer login/role isolation.
- [ ] Product CRUD and image upload.
- [ ] Region/category/product search and Nearby Stock Radar.
- [ ] Cart, multi-store split checkout and idempotency.
- [ ] Atomic stock reservation, acceptance, rejection and cancellation.
- [ ] Payment status and Loyalty Coin earning/refund.
- [ ] FIND IT FOR ME and retailer replies.
- [ ] Feedback, chatbot, demand prediction and demo reset.

### New feature tests
- [ ] Locality filter returns only matching listings.
- [ ] Comparison labels different variants correctly.
- [ ] Saved products are private to the customer.
- [ ] Retailer cannot edit another brand or campaign.
- [ ] Campaign is shown only in target area and active date range.
- [ ] Expired/rejected campaigns are not displayed.
- [ ] Group deal concurrent joins cannot exceed capacity.
- [ ] Group deal expiry releases any held resources correctly.
- [ ] Annual subscription expiry is calculated from confirmed activation.
- [ ] Expired subscription removes paid entitlements without deleting data.
- [ ] Commission is posted once for an eligible completed order.
- [ ] Cancellation/refund creates a compensating ledger entry.
- [ ] Retailer billing endpoints enforce store/owner isolation.
- [ ] Image search safely rejects unsupported file types and has a working text fallback.

### Commands documented by the repository
```bash
npm install
npm run typecheck
npm test
npm run test:e2e
npm run build
```

Run the repository's existing checks before and after each phase. Add tests with the feature; do not postpone all testing until the end.

---

## 11. Business rules that must be decided before billing code

The overview image contains example business-plan figures. Treat them as planning estimates, not approved production prices.

| Decision | Proposed default for discussion |
|---|---|
| Subscription periods | Monthly and annual |
| Annual duration | 12 months from confirmed payment |
| Free tier | Basic listing and core order handling |
| Paid tiers | Additional promotion/analytics entitlements |
| Commission | Configurable rate, charged only on eligible completed orders |
| Delivery fee | Display separately from product subtotal and platform commission |
| Refunds | Reverse commission through a ledger adjustment |
| Campaign billing | Fixed fee or budget-based; do not double-charge the same promotion |
| Group deal price | Retailer-defined with backend validation against normal price |

The overview suggests example subscription, commission, promotion and group-deal price ranges. Confirm actual amounts with the project owner before making them live.

---

## 12. Risks and safeguards

| Risk | Safeguard |
|---|---|
| Scope becomes too large | Implement in phases; do not start visual AI before core billing/deals |
| Existing features break | Regression suite and additive migrations |
| Incorrect stock during group deals | Database transactions, row locks and constraints |
| Wrong commission calculation | Immutable order-rate snapshot and append-only ledger |
| Subscription payment spoofing | Verify provider webhooks; never trust frontend success |
| Promotion abuse | Approval, campaign limits, expiry and reporting |
| Location mismatch | One consistent region/locality filter contract |
| Sensitive customer data exposure | Ownership checks, RLS, minimal data and secure storage |
| Confusing demo data with real business | Label demo payments and seeded records clearly |

---

## 13. Definition of done

An extension is complete only when:
1. Its requirement is approved and documented.
2. Database migration and RLS/ownership rules are implemented.
3. Backend DTOs, services, controllers and API tests are complete.
4. Frontend flows include loading, empty, validation and error states.
5. Existing marketplace flows still pass regression tests.
6. The feature works on mobile and desktop.
7. Documentation and demo walkthrough are updated.
8. No simulated payment or forecast is presented as a real transaction or guaranteed result.

---

## 14. Open questions to confirm

Resolve these before implementing the uncertain parts:

1. Does **reverse search** mean searching by uploaded product photo, barcode, or a saved product/listing?
2. Does **pattern recognition** specifically mean AI image recognition, or is it a different kind of pattern matching?
3. Does “previously stored” mean recent searches, saved products, or recently viewed items?
4. Should a brand owner be able to manage multiple store branches under one brand account?
5. Should delivery commission apply only to completed delivery orders, or to all completed orders?
6. What are the approved monthly and annual subscription prices and the features in each plan?
7. Should paid promotions require admin approval?
8. Should phone ordering only open the phone dialler, or should retailers also be able to create and track phone orders inside LOCALLOOP?

**Recommended build order:** locality/search comparison → brand and promotion management → group deals → subscriptions → commission/settlements → optional visual search. This sequence adds value while reusing the current working marketplace and avoids making AI or payment-provider integration a blocker.
