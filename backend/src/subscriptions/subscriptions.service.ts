import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { DatabaseService } from '../database/database.service';
import type {
  AuthUser,
  DeveloperStoreLicenseView,
  DeveloperSubscriptionEventView,
  DeveloperSubscriptionOverviewView,
  PaymentMethod,
  Region,
  StoreCategory,
  SubscriptionPeriod,
  SubscriptionStatus,
  SubscriptionTier,
} from '../common/types';
import { validateAndAuthorizePayment } from '../orders/payment.util';
import {
  CheckoutSubscriptionDto,
  DeveloperAssignPlanDto,
  DeveloperUpdateStatusDto,
} from './subscriptions.dto';

export function computeLicenseExpiry(
  durationMonths: number,
  baseDate: Date = new Date(),
): Date {
  const result = new Date(baseDate.getTime());
  result.setMonth(result.getMonth() + durationMonths);
  return result;
}

export function resolveExtensionBaseDate(
  currentStatus: SubscriptionStatus | null,
  currentEndsAt: string | Date | null,
  now: Date = new Date(),
): Date {
  if (currentStatus === 'Active' && currentEndsAt) {
    const parsed =
      currentEndsAt instanceof Date ? currentEndsAt : new Date(currentEndsAt);
    if (!Number.isNaN(parsed.getTime()) && parsed.getTime() > now.getTime()) {
      return parsed;
    }
  }
  return now;
}

export function computeMultiYearPrice(
  annualPrice: number,
  years: number,
  discountPercent: number,
): number {
  const cleanYears = Math.max(1, years);
  const clampedDiscount = Math.min(90, Math.max(0, discountPercent));
  return Math.round(annualPrice * cleanYears * (1 - clampedDiscount / 100));
}

export interface SubscriptionPlanView {
  id: string;
  code: string;
  name: string;
  tier: SubscriptionTier;
  billingPeriod: SubscriptionPeriod;
  price: number;
  durationMonths: number;
  durationYears: number;
  discountPercent: number;
  maxActivePromotions: number;
  maxActiveGroupDeals: number;
  analyticsEnabled: boolean;
  features: string[];
}

export interface RetailerSubscriptionView {
  id: string;
  storeId: string;
  planCode: string;
  planName: string;
  tier: SubscriptionTier;
  billingPeriod: SubscriptionPeriod;
  price: number;
  durationYears: number;
  status: SubscriptionStatus;
  autoRenew: boolean;
  startsAt: string;
  endsAt: string | null;
  maxActivePromotions: number;
  maxActiveGroupDeals: number;
  analyticsEnabled: boolean;
  simulatedBilling: true;
}

export interface SubscriptionInvoiceView {
  id: string;
  invoiceCode: string;
  amount: number;
  status: string;
  dueAt: string;
  paidAt: string | null;
}

export interface SubscriptionOverview {
  subscription: RetailerSubscriptionView;
  invoices: SubscriptionInvoiceView[];
  plans: SubscriptionPlanView[];
  simulatedNotice: string;
}

export interface StoreEntitlements {
  tier: SubscriptionTier;
  status: SubscriptionStatus;
  maxActivePromotions: number;
  maxActiveGroupDeals: number;
  analyticsEnabled: boolean;
}

interface PlanRow extends Record<string, unknown> {
  id: string;
  code: string;
  name: string;
  tier: SubscriptionTier;
  billing_period: SubscriptionPeriod;
  price: string | number;
  duration_months: number;
  duration_years: number;
  discount_percent: number;
  max_active_promotions: number;
  max_active_group_deals: number;
  analytics_enabled: boolean;
  features: unknown;
}

interface RetailerSubRow extends Record<string, unknown> {
  id: string;
  store_id: string;
  plan_id: string;
  plan_code: string;
  plan_name_snapshot: string;
  tier: SubscriptionTier;
  billing_period: SubscriptionPeriod;
  price_snapshot: string | number;
  duration_years: number | null;
  status: SubscriptionStatus;
  auto_renew: boolean;
  starts_at: string | Date;
  ends_at: string | Date | null;
  max_active_promotions: number;
  max_active_group_deals: number;
  analytics_enabled: boolean;
}

@Injectable()
export class SubscriptionsService {
  constructor(private readonly db: DatabaseService) {}

  private toIso(v: string | Date | null): string | null {
    if (!v) return null;
    return v instanceof Date ? v.toISOString() : new Date(v).toISOString();
  }

  private mapPlan(row: PlanRow): SubscriptionPlanView {
    const rawFeatures = Array.isArray(row.features) ? row.features : [];
    const durationMonths = Number(row.duration_months);
    const derivedYears =
      row.duration_years !== undefined && row.duration_years !== null
        ? Number(row.duration_years)
        : durationMonths >= 12
          ? Math.floor(durationMonths / 12)
          : 0;
    return {
      id: row.id,
      code: row.code,
      name: row.name,
      tier: row.tier,
      billingPeriod: row.billing_period,
      price: Number(row.price),
      durationMonths,
      durationYears: derivedYears,
      discountPercent: Number(row.discount_percent ?? 0),
      maxActivePromotions: Number(row.max_active_promotions),
      maxActiveGroupDeals: Number(row.max_active_group_deals),
      analyticsEnabled: Boolean(row.analytics_enabled),
      features: rawFeatures.map((item) => String(item)),
    };
  }

  async listPlans(): Promise<SubscriptionPlanView[]> {
    const res = await this.db.query<PlanRow>(
      `SELECT id, code, name, tier, billing_period, price, duration_months, duration_years, discount_percent,
              max_active_promotions, max_active_group_deals, analytics_enabled, features
       FROM subscription_plans
       WHERE active = true
       ORDER BY price ASC, duration_months ASC`,
    );
    return res.rows.map((r) => this.mapPlan(r));
  }

  async getStoreEntitlements(storeId: string | undefined): Promise<StoreEntitlements> {
    if (!storeId) {
      return {
        tier: 'Free',
        status: 'Active',
        maxActivePromotions: 1,
        maxActiveGroupDeals: 2,
        analyticsEnabled: false,
      };
    }

    // Expire overdue subscriptions automatically without deleting products or orders
    await this.db.query(
      `UPDATE retailer_subscriptions
       SET status = 'Expired', updated_at = now()
       WHERE store_id = $1 AND status = 'Active' AND ends_at IS NOT NULL AND ends_at < now()`,
      [storeId],
    );

    const res = await this.db.query<RetailerSubRow>(
      `SELECT rs.*, sp.code AS plan_code, sp.max_active_promotions, sp.max_active_group_deals, sp.analytics_enabled
       FROM retailer_subscriptions rs
       JOIN subscription_plans sp ON sp.id = rs.plan_id
       WHERE rs.store_id = $1`,
      [storeId],
    );
    const sub = res.rows[0];
    if (!sub || sub.status === 'Expired') {
      return {
        tier: 'Free',
        status: sub?.status ?? 'Active',
        maxActivePromotions: 1,
        maxActiveGroupDeals: 2,
        analyticsEnabled: false,
      };
    }
    return {
      tier: sub.tier,
      status: sub.status,
      maxActivePromotions: Number(sub.max_active_promotions),
      maxActiveGroupDeals: Number(sub.max_active_group_deals),
      analyticsEnabled: Boolean(sub.analytics_enabled),
    };
  }

  async getMyOverview(user: AuthUser): Promise<SubscriptionOverview> {
    if (!user.storeId) {
      throw new BadRequestException('Retailer store not found');
    }

    const plans = await this.listPlans();

    await this.db.query(
      `UPDATE retailer_subscriptions
       SET status = 'Expired', updated_at = now()
       WHERE store_id = $1 AND status = 'Active' AND ends_at IS NOT NULL AND ends_at < now()`,
      [user.storeId],
    );

    let subRes = await this.db.query<RetailerSubRow>(
      `SELECT rs.*, sp.code AS plan_code, sp.duration_years, sp.max_active_promotions, sp.max_active_group_deals, sp.analytics_enabled
       FROM retailer_subscriptions rs
       JOIN subscription_plans sp ON sp.id = rs.plan_id
       WHERE rs.store_id = $1`,
      [user.storeId],
    );

    if (!subRes.rows[0]) {
      const freePlan = plans.find((p) => p.tier === 'Free') ?? plans[0];
      if (!freePlan) {
        throw new NotFoundException('Subscription plans have not been seeded');
      }
      await this.db.query(
        `INSERT INTO retailer_subscriptions (
           store_id, owner_id, plan_id, plan_name_snapshot, tier, billing_period,
           price_snapshot, status, auto_renew, starts_at, ends_at
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'Active', true, now(), null)
         ON CONFLICT (store_id) DO NOTHING`,
        [
          user.storeId,
          user.sub,
          freePlan.id,
          freePlan.name,
          freePlan.tier,
          freePlan.billingPeriod,
          freePlan.price,
        ],
      );
      subRes = await this.db.query<RetailerSubRow>(
        `SELECT rs.*, sp.code AS plan_code, sp.duration_years, sp.max_active_promotions, sp.max_active_group_deals, sp.analytics_enabled
         FROM retailer_subscriptions rs
         JOIN subscription_plans sp ON sp.id = rs.plan_id
         WHERE rs.store_id = $1`,
        [user.storeId],
      );
    }

    const row = subRes.rows[0];
    const invoicesRes = await this.db.query<{
      id: string;
      invoice_code: string;
      amount: string | number;
      status: string;
      due_at: string | Date;
      paid_at: string | Date | null;
    }>(
      `SELECT id, invoice_code, amount, status, due_at, paid_at
       FROM subscription_invoices
       WHERE store_id = $1
       ORDER BY created_at DESC
       LIMIT 10`,
      [user.storeId],
    );

    return {
      subscription: {
        id: row.id,
        storeId: row.store_id,
        planCode: row.plan_code,
        planName: row.plan_name_snapshot,
        tier: row.tier,
        billingPeriod: row.billing_period,
        price: Number(row.price_snapshot),
        durationYears: Number(row.duration_years ?? 0),
        status: row.status,
        autoRenew: Boolean(row.auto_renew),
        startsAt: this.toIso(row.starts_at) ?? new Date().toISOString(),
        endsAt: this.toIso(row.ends_at),
        maxActivePromotions: Number(row.max_active_promotions),
        maxActiveGroupDeals: Number(row.max_active_group_deals),
        analyticsEnabled: Boolean(row.analytics_enabled),
        simulatedBilling: true,
      },
      invoices: invoicesRes.rows.map((inv) => ({
        id: inv.id,
        invoiceCode: inv.invoice_code,
        amount: Number(inv.amount),
        status: inv.status,
        dueAt: this.toIso(inv.due_at) ?? new Date().toISOString(),
        paidAt: this.toIso(inv.paid_at),
      })),
      plans,
      simulatedNotice:
        'Simulated Billing (Demo Mode): Plan upgrades, 12-month annual terms, and invoices demonstrate entitlement logic without charging a real payment card.',
    };
  }

  async checkoutPlan(
    user: AuthUser,
    dto: CheckoutSubscriptionDto,
  ): Promise<SubscriptionOverview> {
    if (!user.storeId) {
      throw new BadRequestException('Retailer store not found');
    }

    await this.db.transaction(async (tx) => {
      const planRes = await tx.query<PlanRow>(
        'SELECT * FROM subscription_plans WHERE code = $1 AND active = true',
        [dto.planCode.trim()],
      );
      const plan = planRes.rows[0];
      if (!plan) {
        throw new NotFoundException('Requested subscription plan not found');
      }

      const method: PaymentMethod = dto.paymentMethod ?? 'UPI';
      if (Number(plan.price) > 0) {
        validateAndAuthorizePayment(method, dto.paymentDetails);
      }

      const existingRes = await tx.query<{ id: string }>(
        'SELECT id FROM retailer_subscriptions WHERE store_id = $1 FOR UPDATE',
        [user.storeId],
      );

      let endsAtSql: string | null = null;
      if (plan.tier !== 'Free') {
        const end = new Date();
        end.setMonth(end.getMonth() + Number(plan.duration_months));
        endsAtSql = end.toISOString();
      }

      let subscriptionId: string;
      if (existingRes.rows[0]) {
        subscriptionId = existingRes.rows[0].id;
        await tx.query(
          `UPDATE retailer_subscriptions
           SET plan_id = $2,
               plan_name_snapshot = $3,
               tier = $4,
               billing_period = $5,
               price_snapshot = $6,
               status = 'Active',
               auto_renew = true,
               starts_at = now(),
               ends_at = $7::timestamptz,
               updated_at = now()
           WHERE id = $1`,
          [
            subscriptionId,
            plan.id,
            plan.name,
            plan.tier,
            plan.billing_period,
            Number(plan.price),
            endsAtSql,
          ],
        );
      } else {
        const inserted = await tx.query<{ id: string }>(
          `INSERT INTO retailer_subscriptions (
             store_id, owner_id, plan_id, plan_name_snapshot, tier, billing_period,
             price_snapshot, status, auto_renew, starts_at, ends_at
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'Active', true, now(), $8::timestamptz)
           RETURNING id`,
          [
            user.storeId,
            user.sub,
            plan.id,
            plan.name,
            plan.tier,
            plan.billing_period,
            Number(plan.price),
            endsAtSql,
          ],
        );
        subscriptionId = inserted.rows[0].id;
      }

      const invoiceCode = `INV-${randomBytes(3).toString('hex').toUpperCase()}`;
      await tx.query(
        `INSERT INTO subscription_invoices (
           subscription_id, store_id, invoice_code, amount, status, due_at, paid_at
         ) VALUES ($1, $2, $3, $4, 'SimulatedPaid', now(), now())`,
        [subscriptionId, user.storeId, invoiceCode, Number(plan.price)],
      );

      await tx.query(
        `INSERT INTO subscription_events (subscription_id, event_type, description)
         VALUES ($1, 'ACTIVATED', $2)`,
        [
          subscriptionId,
          `Activated ${plan.name} (${plan.billing_period}, ₹${Number(plan.price)}) via simulated ${method}`,
        ],
      );
    });

    return this.getMyOverview(user);
  }

  async cancelRenewal(user: AuthUser): Promise<SubscriptionOverview> {
    if (!user.storeId) {
      throw new BadRequestException('Retailer store not found');
    }
    const res = await this.db.query<{ id: string }>(
      `UPDATE retailer_subscriptions
       SET auto_renew = false, status = CASE WHEN tier = 'Free' THEN 'Active' ELSE 'Cancelled' END, updated_at = now()
       WHERE store_id = $1
       RETURNING id`,
      [user.storeId],
    );
    if (res.rows[0]) {
      await this.db.query(
        `INSERT INTO subscription_events (subscription_id, event_type, description)
         VALUES ($1, 'CANCELLED_RENEWAL', 'Auto-renewal cancelled; store products and historical orders remain preserved.')`,
        [res.rows[0].id],
      );
    }
    return this.getMyOverview(user);
  }

  async renewPlan(user: AuthUser): Promise<SubscriptionOverview> {
    if (!user.storeId) {
      throw new BadRequestException('Retailer store not found');
    }
    const current = await this.getMyOverview(user);
    if (current.subscription.tier === 'Free') {
      throw new ConflictException('Free Starter plan never expires; choose Standard or Premium to upgrade.');
    }
    return this.checkoutPlan(user, { planCode: current.subscription.planCode, paymentMethod: 'UPI' });
  }

  async getDeveloperOverview(): Promise<DeveloperSubscriptionOverviewView> {
    await this.db.query(
      `UPDATE retailer_subscriptions
       SET status = 'Expired', updated_at = now()
       WHERE status = 'Active' AND ends_at IS NOT NULL AND ends_at < now()`,
    );

    const [storesRes, invoicesRes, eventsRes, revenueRes, plans] = await Promise.all([
      this.db.query<{
        store_id: string;
        store_name: string;
        category: StoreCategory;
        region: Region;
        locality: string;
        pincode: string;
        owner_id: string;
        owner_name: string;
        owner_phone: string;
        subscription_id: string | null;
        plan_code: string | null;
        plan_name_snapshot: string | null;
        tier: SubscriptionTier | null;
        billing_period: SubscriptionPeriod | null;
        price_snapshot: string | number | null;
        duration_months: number | null;
        duration_years: number | null;
        discount_percent: number | null;
        status: SubscriptionStatus | null;
        auto_renew: boolean | null;
        starts_at: string | Date | null;
        ends_at: string | Date | null;
      }>(
        `SELECT s.id AS store_id, s.name AS store_name, s.category, s.region, s.locality, s.pincode,
                p.id AS owner_id, p.name AS owner_name, p.phone AS owner_phone,
                rs.id AS subscription_id, sp.code AS plan_code, rs.plan_name_snapshot,
                rs.tier, rs.billing_period, rs.price_snapshot,
                sp.duration_months, sp.duration_years, sp.discount_percent,
                rs.status, rs.auto_renew, rs.starts_at, rs.ends_at
         FROM stores s
         JOIN profiles p ON p.id = s.owner_id
         LEFT JOIN retailer_subscriptions rs ON rs.store_id = s.id
         LEFT JOIN subscription_plans sp ON sp.id = rs.plan_id
         ORDER BY s.name ASC`,
      ),
      this.db.query<{
        store_id: string;
        invoice_code: string;
        amount: string | number;
        paid_at: string | Date | null;
      }>(
        `SELECT DISTINCT ON (store_id) store_id, invoice_code, amount, paid_at
         FROM subscription_invoices
         ORDER BY store_id, created_at DESC`,
      ),
      this.db.query<{
        id: string;
        subscription_id: string;
        store_id: string;
        store_name: string;
        event_type: string;
        description: string;
        created_at: string | Date;
      }>(
        `SELECT se.id, se.subscription_id, rs.store_id, s.name AS store_name,
                se.event_type, se.description, se.created_at
         FROM subscription_events se
         JOIN retailer_subscriptions rs ON rs.id = se.subscription_id
         JOIN stores s ON s.id = rs.store_id
         ORDER BY se.created_at DESC
         LIMIT 25`,
      ),
      this.db.query<{ total: string | number }>(
        `SELECT COALESCE(SUM(amount), 0)::numeric AS total
         FROM subscription_invoices
         WHERE status = 'SimulatedPaid'`,
      ),
      this.listPlans(),
    ]);

    const invoiceByStore = new Map(
      invoicesRes.rows.map((inv) => [inv.store_id, inv]),
    );

    const stores: DeveloperStoreLicenseView[] = storesRes.rows.map((row) => {
      const latestInv = invoiceByStore.get(row.store_id);
      const tier: SubscriptionTier = row.tier ?? 'Free';
      const billingPeriod: SubscriptionPeriod = row.billing_period ?? 'Monthly';
      const status: SubscriptionStatus = row.status ?? 'Active';
      return {
        storeId: row.store_id,
        storeName: row.store_name,
        category: row.category,
        region: row.region,
        locality: row.locality,
        pincode: row.pincode,
        ownerId: row.owner_id,
        ownerName: row.owner_name,
        ownerPhone: row.owner_phone,
        subscriptionId: row.subscription_id,
        planCode: row.plan_code ?? 'free-starter',
        planName: row.plan_name_snapshot ?? 'Free Starter',
        tier,
        billingPeriod,
        price: Number(row.price_snapshot ?? 0),
        durationMonths: Number(row.duration_months ?? 1),
        durationYears: Number(row.duration_years ?? 0),
        discountPercent: Number(row.discount_percent ?? 0),
        status,
        autoRenew: row.auto_renew ?? true,
        startsAt: this.toIso(row.starts_at),
        endsAt: this.toIso(row.ends_at),
        latestInvoiceCode: latestInv?.invoice_code ?? null,
        latestInvoiceAmount: Number(latestInv?.amount ?? 0),
        latestInvoicePaidAt: this.toIso(latestInv?.paid_at ?? null),
      };
    });

    const recentEvents: DeveloperSubscriptionEventView[] = eventsRes.rows.map((e) => ({
      id: e.id,
      subscriptionId: e.subscription_id,
      storeId: e.store_id,
      storeName: e.store_name,
      eventType: e.event_type,
      description: e.description,
      createdAt: this.toIso(e.created_at) ?? new Date().toISOString(),
    }));

    const activePaidStores = stores.filter(
      (s) => s.tier !== 'Free' && s.status === 'Active',
    ).length;
    const freeStores = stores.filter((s) => s.tier === 'Free').length;
    const multiYearStores = stores.filter(
      (s) => s.status === 'Active' && s.durationYears >= 1,
    ).length;

    return {
      summary: {
        totalStores: stores.length,
        activePaidStores,
        freeStores,
        multiYearStores,
        annualRevenueTotal: Number(revenueRes.rows[0]?.total ?? 0),
      },
      stores,
      recentEvents,
      plans,
      simulatedNotice:
        'Developer License Console (Simulated Billing): Assign or extend 1-Year, 2-Year (15% off), and 3-Year (25% off) Shop Owner plans cleanly across all Bengaluru stores.',
    };
  }

  async developerAssignStorePlan(
    developer: AuthUser,
    storeId: string,
    dto: DeveloperAssignPlanDto,
  ): Promise<DeveloperSubscriptionOverviewView> {
    await this.db.transaction(async (tx) => {
      const storeRes = await tx.query<{ id: string; owner_id: string; name: string }>(
        'SELECT id, owner_id, name FROM stores WHERE id = $1 FOR UPDATE',
        [storeId],
      );
      const store = storeRes.rows[0];
      if (!store) {
        throw new NotFoundException('Store not found');
      }

      const planRes = await tx.query<PlanRow>(
        'SELECT * FROM subscription_plans WHERE code = $1 AND active = true',
        [dto.planCode.trim()],
      );
      const plan = planRes.rows[0];
      if (!plan) {
        throw new NotFoundException(`Subscription plan "${dto.planCode}" not found`);
      }

      const subRes = await tx.query<{
        id: string;
        status: SubscriptionStatus;
        ends_at: string | Date | null;
      }>(
        'SELECT id, status, ends_at FROM retailer_subscriptions WHERE store_id = $1 FOR UPDATE',
        [storeId],
      );
      const existing = subRes.rows[0];

      const planMonths = Number(plan.duration_months);
      const requestedMonths =
        dto.extendYears && plan.tier !== 'Free' ? dto.extendYears * 12 : planMonths;

      let endsAtSql: string | null = null;
      if (plan.tier !== 'Free') {
        const baseDate = dto.extendYears
          ? resolveExtensionBaseDate(
              existing?.status ?? null,
              existing?.ends_at ?? null,
            )
          : new Date();
        endsAtSql = computeLicenseExpiry(requestedMonths, baseDate).toISOString();
      }

      const autoRenew = dto.autoRenew ?? true;
      const billedAmount =
        dto.extendYears && plan.tier !== 'Free' && planMonths > 0
          ? Math.round(Number(plan.price) * (requestedMonths / planMonths))
          : Number(plan.price);

      let subscriptionId: string;
      if (existing) {
        subscriptionId = existing.id;
        await tx.query(
          `UPDATE retailer_subscriptions
           SET plan_id = $2,
               plan_name_snapshot = $3,
               tier = $4,
               billing_period = $5,
               price_snapshot = $6,
               status = 'Active',
               auto_renew = $7,
               starts_at = COALESCE(starts_at, now()),
               ends_at = $8::timestamptz,
               assigned_by_profile_id = $9,
               updated_at = now()
           WHERE id = $1`,
          [
            subscriptionId,
            plan.id,
            plan.name,
            plan.tier,
            plan.billing_period,
            billedAmount,
            autoRenew,
            endsAtSql,
            developer.sub,
          ],
        );
      } else {
        const inserted = await tx.query<{ id: string }>(
          `INSERT INTO retailer_subscriptions (
             store_id, owner_id, plan_id, plan_name_snapshot, tier, billing_period,
             price_snapshot, status, auto_renew, starts_at, ends_at, assigned_by_profile_id
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'Active', $8, now(), $9::timestamptz, $10)
           RETURNING id`,
          [
            storeId,
            store.owner_id,
            plan.id,
            plan.name,
            plan.tier,
            plan.billing_period,
            billedAmount,
            autoRenew,
            endsAtSql,
            developer.sub,
          ],
        );
        subscriptionId = inserted.rows[0].id;
      }

      if (billedAmount > 0) {
        const invoiceCode = `INV-DEV-${randomBytes(3).toString('hex').toUpperCase()}`;
        await tx.query(
          `INSERT INTO subscription_invoices (
             subscription_id, store_id, invoice_code, amount, status, due_at, paid_at
           ) VALUES ($1, $2, $3, $4, 'SimulatedPaid', now(), now())`,
          [subscriptionId, storeId, invoiceCode, billedAmount],
        );
      }

      const eventType = dto.extendYears ? 'DEVELOPER_EXTENDED' : 'DEVELOPER_ASSIGNED';
      const detail = dto.notes?.trim()
        ? `${dto.notes.trim()} (${plan.name}, ₹${billedAmount})`
        : `${developer.name} updated license to ${plan.name} (+${requestedMonths} mo, ₹${billedAmount})`;
      await tx.query(
        `INSERT INTO subscription_events (subscription_id, event_type, description)
         VALUES ($1, $2, $3)`,
        [subscriptionId, eventType, detail],
      );
    });

    return this.getDeveloperOverview();
  }

  async developerUpdateStoreStatus(
    developer: AuthUser,
    storeId: string,
    dto: DeveloperUpdateStatusDto,
  ): Promise<DeveloperSubscriptionOverviewView> {
    await this.db.transaction(async (tx) => {
      const subRes = await tx.query<{ id: string; auto_renew: boolean }>(
        'SELECT id, auto_renew FROM retailer_subscriptions WHERE store_id = $1 FOR UPDATE',
        [storeId],
      );
      const sub = subRes.rows[0];
      if (!sub) {
        throw new NotFoundException('No active subscription record found for this store');
      }

      const nextAutoRenew = dto.autoRenew ?? sub.auto_renew;
      await tx.query(
        `UPDATE retailer_subscriptions
         SET status = $2,
             auto_renew = $3,
             assigned_by_profile_id = $4,
             updated_at = now()
         WHERE id = $1`,
        [sub.id, dto.status, nextAutoRenew, developer.sub],
      );

      const noteText = dto.notes?.trim()
        ? ` — ${dto.notes.trim()}`
        : '';
      await tx.query(
        `INSERT INTO subscription_events (subscription_id, event_type, description)
         VALUES ($1, 'DEVELOPER_STATUS_UPDATE', $2)`,
        [
          sub.id,
          `${developer.name} set status=${dto.status}, autoRenew=${String(nextAutoRenew)}${noteText}`,
        ],
      );
    });

    return this.getDeveloperOverview();
  }
}
