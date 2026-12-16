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
  PaymentMethod,
  SubscriptionPeriod,
  SubscriptionStatus,
  SubscriptionTier,
} from '../common/types';
import { validateAndAuthorizePayment } from '../orders/payment.util';
import { CheckoutSubscriptionDto } from './subscriptions.dto';

export interface SubscriptionPlanView {
  id: string;
  code: string;
  name: string;
  tier: SubscriptionTier;
  billingPeriod: SubscriptionPeriod;
  price: number;
  durationMonths: number;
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
    return {
      id: row.id,
      code: row.code,
      name: row.name,
      tier: row.tier,
      billingPeriod: row.billing_period,
      price: Number(row.price),
      durationMonths: Number(row.duration_months),
      maxActivePromotions: Number(row.max_active_promotions),
      maxActiveGroupDeals: Number(row.max_active_group_deals),
      analyticsEnabled: Boolean(row.analytics_enabled),
      features: rawFeatures.map((item) => String(item)),
    };
  }

  async listPlans(): Promise<SubscriptionPlanView[]> {
    const res = await this.db.query<PlanRow>(
      `SELECT id, code, name, tier, billing_period, price, duration_months,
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
      `SELECT rs.*, sp.code AS plan_code, sp.max_active_promotions, sp.max_active_group_deals, sp.analytics_enabled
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
        `SELECT rs.*, sp.code AS plan_code, sp.max_active_promotions, sp.max_active_group_deals, sp.analytics_enabled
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
}
