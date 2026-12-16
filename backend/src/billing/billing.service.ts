import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { DatabaseService } from '../database/database.service';
import type { AuthUser, LedgerEntryType } from '../common/types';

export interface BillingSummaryView {
  storeId: string;
  storeName: string;
  commissionRatePercent: number;
  deliveryBaseFee: number;
  commissionScope: 'DELIVERY_ONLY' | 'ALL_COMPLETED';
  grossOrderValue: number;
  totalDiscounts: number;
  totalDeliveryFees: number;
  totalCommission: number;
  totalRefunds: number;
  netPayableToRetailer: number;
  settledTotal: number;
  unsettledBalance: number;
  simulatedNotice: string;
}

export interface PlatformLedgerEntryView {
  id: string;
  orderId: string | null;
  orderCode: string | null;
  entryType: LedgerEntryType;
  grossAmount: number;
  commissionAmount: number;
  netAmount: number;
  description: string;
  simulated: boolean;
  createdAt: string;
}

export interface RetailerSettlementView {
  id: string;
  periodLabel: string;
  grossAmount: number;
  commissionAmount: number;
  adjustmentsAmount: number;
  netAmount: number;
  status: string;
  reference: string;
  createdAt: string;
}

@Injectable()
export class BillingService {
  constructor(private readonly db: DatabaseService) {}

  private toIso(v: string | Date): string {
    return v instanceof Date ? v.toISOString() : new Date(v).toISOString();
  }

  async getSummary(user: AuthUser): Promise<BillingSummaryView> {
    if (!user.storeId) {
      throw new BadRequestException('Retailer store not found');
    }

    const [storeRes, settingsRes, ordersAggRes, ledgerAggRes, settledAggRes] =
      await Promise.all([
        this.db.query<{ name: string }>('SELECT name FROM stores WHERE id = $1', [
          user.storeId,
        ]),
        this.db.query<{
          commission_rate: string | number;
          delivery_base_fee: string | number;
          commission_scope: 'DELIVERY_ONLY' | 'ALL_COMPLETED';
        }>('SELECT commission_rate, delivery_base_fee, commission_scope FROM platform_settings WHERE id = 1'),
        this.db.query<{
          gross_total: string | number;
          discounts_total: string | number;
          delivery_fees_total: string | number;
        }>(
          `SELECT COALESCE(SUM(total), 0) AS gross_total,
                  COALESCE(SUM(discount_amount), 0) AS discounts_total,
                  COALESCE(SUM(delivery_fee), 0) AS delivery_fees_total
           FROM orders
           WHERE store_id = $1 AND status = 'Completed'`,
          [user.storeId],
        ),
        this.db.query<{
          commission_total: string | number;
          refund_total: string | number;
          net_ledger: string | number;
        }>(
          `SELECT
             COALESCE(SUM(commission_amount) FILTER (WHERE entry_type = 'COMMISSION_DEBIT'), 0) AS commission_total,
             COALESCE(SUM(ABS(net_amount)) FILTER (WHERE entry_type = 'REFUND_REVERSAL'), 0) AS refund_total,
             COALESCE(SUM(net_amount), 0) AS net_ledger
           FROM platform_ledger
           WHERE store_id = $1`,
          [user.storeId],
        ),
        this.db.query<{ settled_total: string | number }>(
          `SELECT COALESCE(SUM(net_amount), 0) AS settled_total
           FROM retailer_settlements
           WHERE store_id = $1`,
          [user.storeId],
        ),
      ]);

    const settings = settingsRes.rows[0] ?? {
      commission_rate: 0.05,
      delivery_base_fee: 25,
      commission_scope: 'DELIVERY_ONLY' as const,
    };

    const grossOrderValue =
      Math.round(Number(ordersAggRes.rows[0]?.gross_total ?? 0) * 100) / 100;
    const totalDiscounts =
      Math.round(Number(ordersAggRes.rows[0]?.discounts_total ?? 0) * 100) / 100;
    const totalDeliveryFees =
      Math.round(Number(ordersAggRes.rows[0]?.delivery_fees_total ?? 0) * 100) / 100;
    const totalCommission =
      Math.round(Number(ledgerAggRes.rows[0]?.commission_total ?? 0) * 100) / 100;
    const totalRefunds =
      Math.round(Number(ledgerAggRes.rows[0]?.refund_total ?? 0) * 100) / 100;
    const settledTotal =
      Math.round(Number(settledAggRes.rows[0]?.settled_total ?? 0) * 100) / 100;
    const netPayableToRetailer =
      Math.round(Number(ledgerAggRes.rows[0]?.net_ledger ?? 0) * 100) / 100;

    return {
      storeId: user.storeId,
      storeName: storeRes.rows[0]?.name ?? user.storeName ?? 'My Shop',
      commissionRatePercent: Math.round(Number(settings.commission_rate) * 10000) / 100,
      deliveryBaseFee: Number(settings.delivery_base_fee),
      commissionScope: settings.commission_scope,
      grossOrderValue,
      totalDiscounts,
      totalDeliveryFees,
      totalCommission,
      totalRefunds,
      netPayableToRetailer: Math.max(0, netPayableToRetailer),
      settledTotal,
      unsettledBalance: Math.max(
        0,
        Math.round((netPayableToRetailer - settledTotal) * 100) / 100,
      ),
      simulatedNotice:
        'Simulated Settlement Ledger (Demo Mode): Commissions and payout statements reflect configured platform rules and demo checkout orders, not real bank transfers.',
    };
  }

  async getLedger(user: AuthUser): Promise<PlatformLedgerEntryView[]> {
    if (!user.storeId) {
      throw new BadRequestException('Retailer store not found');
    }
    const res = await this.db.query<{
      id: string;
      order_id: string | null;
      order_code: string | null;
      entry_type: LedgerEntryType;
      gross_amount: string | number;
      commission_amount: string | number;
      net_amount: string | number;
      description: string;
      simulated: boolean;
      created_at: string | Date;
    }>(
      `SELECT pl.*, o.order_code
       FROM platform_ledger pl
       LEFT JOIN orders o ON o.id = pl.order_id
       WHERE pl.store_id = $1
       ORDER BY pl.created_at DESC
       LIMIT 60`,
      [user.storeId],
    );
    return res.rows.map((r) => ({
      id: r.id,
      orderId: r.order_id,
      orderCode: r.order_code,
      entryType: r.entry_type,
      grossAmount: Number(r.gross_amount),
      commissionAmount: Number(r.commission_amount),
      netAmount: Number(r.net_amount),
      description: r.description,
      simulated: Boolean(r.simulated),
      createdAt: this.toIso(r.created_at),
    }));
  }

  async getStatements(user: AuthUser): Promise<RetailerSettlementView[]> {
    if (!user.storeId) {
      throw new BadRequestException('Retailer store not found');
    }
    const res = await this.db.query<{
      id: string;
      period_label: string;
      gross_amount: string | number;
      commission_amount: string | number;
      adjustments_amount: string | number;
      net_amount: string | number;
      status: string;
      reference: string;
      created_at: string | Date;
    }>(
      `SELECT * FROM retailer_settlements
       WHERE store_id = $1
       ORDER BY created_at DESC`,
      [user.storeId],
    );
    return res.rows.map((r) => ({
      id: r.id,
      periodLabel: r.period_label,
      grossAmount: Number(r.gross_amount),
      commissionAmount: Number(r.commission_amount),
      adjustmentsAmount: Number(r.adjustments_amount),
      netAmount: Number(r.net_amount),
      status: r.status,
      reference: r.reference,
      createdAt: this.toIso(r.created_at),
    }));
  }

  async generateSimulatedStatement(user: AuthUser): Promise<RetailerSettlementView> {
    if (!user.storeId) {
      throw new BadRequestException('Retailer store not found');
    }

    return this.db.transaction(async (tx) => {
      await tx.query('SELECT id FROM stores WHERE id = $1 FOR UPDATE', [user.storeId]);

      const [ledgerAggRes, settledAggRes] = await Promise.all([
        tx.query<{
          gross_total: string | number;
          commission_total: string | number;
          refund_total: string | number;
          net_ledger: string | number;
        }>(
          `SELECT
             COALESCE(SUM(gross_amount) FILTER (WHERE entry_type = 'ORDER_CREDIT'), 0) AS gross_total,
             COALESCE(SUM(commission_amount) FILTER (WHERE entry_type = 'COMMISSION_DEBIT'), 0) AS commission_total,
             COALESCE(SUM(ABS(net_amount)) FILTER (WHERE entry_type = 'REFUND_REVERSAL'), 0) AS refund_total,
             COALESCE(SUM(net_amount), 0) AS net_ledger
           FROM platform_ledger
           WHERE store_id = $1`,
          [user.storeId],
        ),
        tx.query<{ settled_total: string | number }>(
          `SELECT COALESCE(SUM(net_amount), 0) AS settled_total
           FROM retailer_settlements
           WHERE store_id = $1`,
          [user.storeId],
        ),
      ]);

      const netLedger =
        Math.round(Number(ledgerAggRes.rows[0]?.net_ledger ?? 0) * 100) / 100;
      const settledTotal =
        Math.round(Number(settledAggRes.rows[0]?.settled_total ?? 0) * 100) / 100;
      const unsettledBalance = Math.max(
        0,
        Math.round((netLedger - settledTotal) * 100) / 100,
      );

      if (unsettledBalance <= 0) {
        throw new ConflictException(
          'No unsettled completed order balance available for statement generation',
        );
      }
      const ref = `SIM-STL-${randomBytes(3).toString('hex').toUpperCase()}`;
      const period = new Date().toLocaleDateString('en-IN', {
        month: 'short',
        year: 'numeric',
      });

      const inserted = await tx.query<{
        id: string;
        period_label: string;
        gross_amount: string | number;
        commission_amount: string | number;
        adjustments_amount: string | number;
        net_amount: string | number;
        status: string;
        reference: string;
        created_at: string | Date;
      }>(
        `INSERT INTO retailer_settlements (
           store_id, period_label, gross_amount, commission_amount,
           adjustments_amount, net_amount, status, reference
         ) VALUES ($1, $2, $3, $4, $5, $6, 'SimulatedSettled', $7)
         RETURNING *`,
        [
          user.storeId,
          `${period} Cycle`,
          unsettledBalance,
          0,
          0,
          unsettledBalance,
          ref,
        ],
      );
      const r = inserted.rows[0];
      return {
        id: r.id,
        periodLabel: r.period_label,
        grossAmount: Number(r.gross_amount),
        commissionAmount: Number(r.commission_amount),
        adjustmentsAmount: Number(r.adjustments_amount),
        netAmount: Number(r.net_amount),
        status: r.status,
        reference: r.reference,
        createdAt: this.toIso(r.created_at),
      };
    });
  }

  async recordRefundAdjustment(
    user: AuthUser,
    orderId: string,
  ): Promise<PlatformLedgerEntryView[]> {
    if (!user.storeId) {
      throw new BadRequestException('Retailer store not found');
    }

    await this.db.transaction(async (tx) => {
      const orderRes = await tx.query<{
        id: string;
        order_code: string;
        store_id: string;
        total: string | number;
        commission_amount: string | number;
        status: string;
      }>(
        `SELECT id, order_code, store_id, total, commission_amount, status
         FROM orders WHERE id = $1 FOR UPDATE`,
        [orderId],
      );
      const order = orderRes.rows[0];
      if (!order) throw new NotFoundException('Order not found');
      if (order.store_id !== user.storeId) {
        throw new ForbiddenException('You can only issue adjustments for your own store orders');
      }
      if (order.status !== 'Completed') {
        throw new ConflictException('Compensating ledger adjustments apply only to Completed orders');
      }

      const existingRev = await tx.query<{ id: string }>(
        `SELECT id FROM platform_ledger WHERE order_id = $1 AND entry_type = 'REFUND_REVERSAL'`,
        [order.id],
      );
      if (existingRev.rows[0]) {
        throw new ConflictException('Refund reversal already recorded for this order');
      }

      const orderNet = Number(order.total);
      const commission = Number(order.commission_amount);
      const reversalNet = Math.round((commission - orderNet) * 100) / 100;

      await tx.query(
        `INSERT INTO platform_ledger (
           store_id, order_id, entry_type, gross_amount, commission_amount,
           net_amount, description, simulated
         ) VALUES ($1, $2, 'REFUND_REVERSAL', $3, $4, $5, $6, true)`,
        [
          user.storeId,
          order.id,
          -orderNet,
          -commission,
          reversalNet,
          `Simulated refund reversal for ${order.order_code} (reverses ₹${orderNet} gross and ₹${commission} commission)`,
        ],
      );

      await tx.query(
        `UPDATE orders SET payment_status = 'Refunded', updated_at = now() WHERE id = $1`,
        [order.id],
      );
    });

    return this.getLedger(user);
  }
}
