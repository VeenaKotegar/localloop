import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomInt } from 'node:crypto';
import { DatabaseService } from '../database/database.service';
import type {
  AuthUser,
  DbRunner,
  OrderMode,
  OrderSource,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from '../common/types';
import {
  CheckoutDto,
  CreatePhoneOrderDto,
  RequestCallbackDto,
  UpdateCallbackStatusDto,
  UpdateOrderStatusDto,
} from './orders.dto';
import { validateAndAuthorizePayment } from './payment.util';
import {
  LOYALTY_COINS_PER_RUPEE,
  resolveCoinRedemption,
  validateRequestedCoinBlock,
} from '../common/loyalty.util';

export interface OrderLineItemView {
  id: string;
  productId: string | null;
  productName: string;
  variant: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
}

export interface OrderView {
  id: string;
  orderCode: string;
  storeId: string;
  storeName: string;
  storeLocality: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  total: number;
  discountAmount: number;
  coinsRedeemed: number;
  deliveryFee: number;
  commissionAmount: number;
  netRetailerAmount: number;
  orderSource: OrderSource;
  mode: OrderMode;
  address: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentReference: string | null;
  status: OrderStatus;
  rejectionReason: string | null;
  pointsEarned: number;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  items: OrderLineItemView[];
}

export interface RetailerOrdersSummary {
  orders: OrderView[];
  pendingCount: number;
  activeCount: number;
  todayRevenue: number;
  repeatCustomersCount: number;
}

export interface SkuDemandForecast {
  productId: string;
  productName: string;
  variant: string;
  category: string;
  currentAvailable: number;
  historicalSales: number;
  predictedNextMonthQty: number;
  recommendedRestockQty: number;
  projectedRevenue: number;
  urgency: 'Restock Now' | 'Monitor' | 'Healthy';
}

export interface NextMonthPredictionView {
  storeName: string;
  basedOnOrdersCount: number;
  historicalUnitsSold: number;
  predictedNextMonthOrders: number;
  confidenceMinOrders: number;
  confidenceMaxOrders: number;
  predictedNextMonthRevenue: number;
  predictedNextMonthProfit: number;
  growthTrendPercent: number;
  pickupSharePercent: number;
  topPaymentMethod: PaymentMethod;
  skuForecasts: SkuDemandForecast[];
}

interface OrderRow extends Record<string, unknown> {
  id: string;
  order_code: string;
  store_id: string;
  store_name: string;
  store_locality: string;
  customer_id: string;
  customer_name: string;
  customer_phone: string;
  total: string | number;
  discount_amount: string | number;
  coins_redeemed: number;
  delivery_fee: string | number;
  commission_rate_snapshot: string | number;
  commission_amount: string | number;
  net_retailer_amount: string | number;
  order_source: OrderSource;
  mode: OrderMode;
  address: string;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  payment_reference: string | null;
  status: OrderStatus;
  rejection_reason: string | null;
  points_earned: number;
  created_at: string | Date;
  updated_at: string | Date;
  completed_at: string | Date | null;
}

interface OrderItemRow extends Record<string, unknown> {
  id: string;
  order_id: string;
  product_id: string | null;
  product_name: string;
  variant: string;
  qty: number;
  unit_price: string | number;
}

interface LockedCartProductRow extends Record<string, unknown> {
  cart_qty: number;
  product_id: string;
  store_id: string;
  name: string;
  variant: string;
  price: string | number;
  stock: number;
  reserved: number;
  available: boolean;
}

/**
 * Loyalty Coin Rule (10 Loyalty Coins = ₹1):
 * - Orders below ₹50 earn 0 coins.
 * - Orders >= ₹50 earn 1 Loyalty Coin per ₹50 spent (FLOOR(total / 50)).
 * - Single orders >= ₹15,000 earn an extra +100 bonus Loyalty Coins.
 */
export function calculateOrderLoyaltyPoints(total: number): number {
  if (!Number.isFinite(total) || total < 50) {
    return 0;
  }
  const baseCoins = Math.floor(total / 50);
  const bulkBonus = total >= 15000 ? 100 : 0;
  return baseCoins + bulkBonus;
}

/**
 * Invite 1st-Order Referral Bonus (up to 200 Coins = ₹20 value):
 * - Invited new shoppers earn full 200 Coins (worth ₹20) on a 1st Completed order >= ₹200.
 * - Below ₹200, earns FLOOR(total) coins capped below order value.
 */
export function calculateInviteFirstOrderBonus(total: number): number {
  if (!Number.isFinite(total) || total <= 0) {
    return 0;
  }
  return total >= 200 ? 200 : Math.floor(total);
}

export interface PhoneCallbackView {
  id: string;
  storeId: string;
  storeName: string;
  storePhone: string | null;
  customerId: string;
  customerName: string;
  customerPhone: string;
  notes: string;
  status: string;
  createdAt: string;
}

@Injectable()
export class OrdersService {
  constructor(private readonly db: DatabaseService) {}

  private toIso(value: string | Date | null): string | null {
    if (!value) {
      return null;
    }
    return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
  }

  private async hydrateOrders(runner: DbRunner, orderRows: OrderRow[]): Promise<OrderView[]> {
    if (orderRows.length === 0) {
      return [];
    }
    const ids = orderRows.map((o) => o.id);
    const itemRes = await runner.query<OrderItemRow>(
      `SELECT id, order_id, product_id, product_name, variant, qty, unit_price
       FROM order_items
       WHERE order_id = ANY($1::uuid[])
       ORDER BY id ASC`,
      [ids],
    );

    const itemsByOrder = new Map<string, OrderLineItemView[]>();
    for (const row of itemRes.rows) {
      const unitPrice = Number(row.unit_price);
      const qty = Number(row.qty);
      const list = itemsByOrder.get(row.order_id) ?? [];
      list.push({
        id: row.id,
        productId: row.product_id,
        productName: row.product_name,
        variant: row.variant,
        qty,
        unitPrice,
        lineTotal: Math.round(unitPrice * qty * 100) / 100,
      });
      itemsByOrder.set(row.order_id, list);
    }

    return orderRows.map((o) => ({
      id: o.id,
      orderCode: o.order_code,
      storeId: o.store_id,
      storeName: o.store_name,
      storeLocality: o.store_locality,
      customerId: o.customer_id,
      customerName: o.customer_name,
      customerPhone: o.customer_phone,
      total: Number(o.total),
      discountAmount: Number(o.discount_amount ?? 0),
      coinsRedeemed: Number(o.coins_redeemed ?? 0),
      deliveryFee: Number(o.delivery_fee ?? 0),
      commissionAmount: Number(o.commission_amount ?? 0),
      netRetailerAmount: Number(o.net_retailer_amount ?? Number(o.total)),
      orderSource: o.order_source ?? 'WEB',
      mode: o.mode,
      address: o.address,
      paymentMethod: o.payment_method ?? 'COD',
      paymentStatus: o.payment_status ?? 'Pending',
      paymentReference: o.payment_reference ?? null,
      status: o.status,
      rejectionReason: o.rejection_reason,
      pointsEarned: Number(o.points_earned),
      createdAt: this.toIso(o.created_at) ?? new Date().toISOString(),
      updatedAt: this.toIso(o.updated_at) ?? new Date().toISOString(),
      completedAt: this.toIso(o.completed_at),
      items: itemsByOrder.get(o.id) ?? [],
    }));
  }

  private async fetchOrdersByIds(runner: DbRunner, ids: string[]): Promise<OrderView[]> {
    const res = await runner.query<OrderRow>(
      `SELECT o.*, s.name AS store_name, s.locality AS store_locality,
              p.name AS customer_name, p.phone AS customer_phone
       FROM orders o
       JOIN stores s ON s.id = o.store_id
       JOIN profiles p ON p.id = o.customer_id
       WHERE o.id = ANY($1::uuid[])
       ORDER BY o.created_at DESC`,
      [ids],
    );
    return this.hydrateOrders(runner, res.rows);
  }

  async checkout(customer: AuthUser, dto: CheckoutDto): Promise<OrderView[]> {
    if (dto.mode === 'Delivery' && (!dto.address || dto.address.trim().length < 5)) {
      throw new BadRequestException('Delivery address must be at least 5 characters');
    }

    const paymentMethod: PaymentMethod = dto.paymentMethod ?? 'COD';
    const paymentAuth = validateAndAuthorizePayment(paymentMethod, dto.paymentDetails);
    const requestedCoins = validateRequestedCoinBlock(dto.coinsToUse ?? 0);

    const addressText =
      dto.mode === 'Pickup'
        ? dto.address?.trim() || `Counter Pickup (${customer.locality})`
        : dto.address!.trim();

    return this.db.transaction(async (tx) => {
      if (dto.idempotencyKey && dto.idempotencyKey.trim()) {
        const existing = await tx.query<{ id: string }>(
          `SELECT id FROM orders
           WHERE customer_id = $1 AND idempotency_key = $2
           ORDER BY created_at DESC`,
          [customer.sub, dto.idempotencyKey.trim()],
        );
        if (existing.rows.length > 0) {
          return this.fetchOrdersByIds(
            tx,
            existing.rows.map((r) => r.id),
          );
        }
      }

      const cartRes = await tx.query<{ product_id: string; qty: number }>(
        `SELECT product_id, qty FROM cart_items
         WHERE customer_id = $1
         ORDER BY product_id ASC`,
        [customer.sub],
      );
      if (cartRes.rows.length === 0) {
        throw new BadRequestException('Your cart is empty');
      }

      const productIds = cartRes.rows.map((r) => r.product_id);
      const lockedRes = await tx.query<LockedCartProductRow>(
        `SELECT ci.qty AS cart_qty, p.id AS product_id, p.store_id, p.name, p.variant,
                p.price, p.stock, p.reserved, p.available
         FROM products p
         JOIN cart_items ci ON ci.product_id = p.id AND ci.customer_id = $1
         WHERE p.id = ANY($2::uuid[])
         ORDER BY p.id ASC
         FOR UPDATE OF p`,
        [customer.sub, productIds],
      );

      if (lockedRes.rows.length !== cartRes.rows.length) {
        throw new NotFoundException('One or more items in your cart are no longer listed');
      }

      const byStore = new Map<string, LockedCartProductRow[]>();
      for (const item of lockedRes.rows) {
        const available = item.available ? Number(item.stock) - Number(item.reserved) : 0;
        const qty = Number(item.cart_qty);
        if (!item.available || available < qty) {
          throw new ConflictException(
            available <= 0
              ? `${item.name} is out of stock`
              : `Only ${available} left for ${item.name}`,
          );
        }
        const list = byStore.get(item.store_id) ?? [];
        list.push(item);
        byStore.set(item.store_id, list);
      }

      const storeEntries = Array.from(byStore.entries()).map(([storeId, storeItems]) => {
        const gross =
          Math.round(
            storeItems.reduce((sum, i) => sum + Number(i.price) * Number(i.cart_qty), 0) * 100,
          ) / 100;
        return { storeId, storeItems, gross };
      });

      const grandGross = storeEntries.reduce((sum, s) => sum + s.gross, 0);

      // Lock customer profile upfront for loyalty balance checks and 1st-order invite attribution
      await tx.query('SELECT id FROM profiles WHERE id = $1 FOR UPDATE', [customer.sub]);

      const priorOrdersRes = await tx.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt
         FROM orders
         WHERE customer_id = $1 AND status IN ('Pending', 'Accepted', 'Ready', 'Completed')`,
        [customer.sub],
      );
      const priorOrderCount = Number(priorOrdersRes.rows[0]?.cnt ?? 0);

      const inviteCode = dto.referralCode?.trim().toUpperCase() ?? '';
      if (inviteCode.length > 0) {
        if (priorOrderCount > 0) {
          throw new ConflictException('Invite codes can only be applied on your 1st order');
        }
        const referrerRes = await tx.query<{
          id: string;
          role: string;
          referral_code: string | null;
        }>(
          'SELECT id, role, referral_code FROM profiles WHERE UPPER(referral_code) = $1',
          [inviteCode],
        );
        const referrer = referrerRes.rows[0];
        if (!referrer || referrer.role !== 'customer' || !referrer.referral_code) {
          throw new BadRequestException('Invalid invite or referral code');
        }
        if (referrer.id === customer.sub) {
          throw new BadRequestException('You cannot apply your own invite code');
        }

        const existingRefRes = await tx.query<{
          id: string;
          referrer_id: string;
          status: string;
        }>(
          'SELECT id, referrer_id, status FROM customer_referrals WHERE referee_id = $1 FOR UPDATE',
          [customer.sub],
        );
        const existingRef = existingRefRes.rows[0];
        if (existingRef) {
          if (existingRef.status !== 'Registered') {
            throw new ConflictException('Referral bonus is already linked or awarded');
          }
          if (existingRef.referrer_id !== referrer.id) {
            throw new ConflictException('An invite code is already linked to your account');
          }
        } else {
          await tx.query(
            `INSERT INTO customer_referrals (referrer_id, referee_id, code_used, status)
             VALUES ($1, $2, $3, 'Registered')`,
            [referrer.id, customer.sub, referrer.referral_code],
          );
        }
      }

      let requestedRupeesDiscount = 0;
      if (requestedCoins > 0) {
        const balRes = await tx.query<{ balance: string | number }>(
          `SELECT COALESCE(SUM(points_delta), 0)::int AS balance
           FROM loyalty_ledger
           WHERE customer_id = $1`,
          [customer.sub],
        );
        const balance = Number(balRes.rows[0]?.balance ?? 0);
        const resolved = resolveCoinRedemption(requestedCoins, balance, grandGross);
        requestedRupeesDiscount = resolved.discountRupees;
      }

      let deliveryFeePerStore = 0;
      if (dto.mode === 'Delivery') {
        const setRes = await tx.query<{ delivery_base_fee: string | number }>(
          'SELECT delivery_base_fee FROM platform_settings WHERE id = 1',
        );
        deliveryFeePerStore = Number(setRes.rows[0]?.delivery_base_fee ?? 25);
      }

      let remainingRupeesDiscount = requestedRupeesDiscount;
      let coinsAppliedTotal = 0;
      let discountAppliedTotal = 0;
      const createdOrderIds: string[] = [];
      let qualifyingOrderId: string | null = null;
      let qualifyingOrderTotal = -1;

      for (const entry of storeEntries) {
        const storeDiscount = Math.min(remainingRupeesDiscount, Math.floor(entry.gross));
        const storeCoins = storeDiscount * LOYALTY_COINS_PER_RUPEE;
        remainingRupeesDiscount -= storeDiscount;
        coinsAppliedTotal += storeCoins;
        discountAppliedTotal += storeDiscount;
        const netTotal = Math.max(
          0,
          Math.round((entry.gross + deliveryFeePerStore - storeDiscount) * 100) / 100,
        );

        const orderCode = `LL-${randomInt(2000, 9999)}-${randomInt(10, 99)}`;
        const orderRes = await tx.query<{ id: string }>(
          `INSERT INTO orders (
             order_code, store_id, customer_id, total, discount_amount, coins_redeemed,
             delivery_fee, order_source, mode, address, payment_method, payment_status,
             payment_reference, status, idempotency_key
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'WEB', $8, $9, $10, $11, $12, 'Pending', $13)
           RETURNING id`,
          [
            orderCode,
            entry.storeId,
            customer.sub,
            netTotal,
            storeDiscount,
            storeCoins,
            deliveryFeePerStore,
            dto.mode,
            addressText,
            paymentMethod,
            paymentAuth.paymentStatus,
            paymentAuth.paymentReference,
            dto.idempotencyKey?.trim() || null,
          ],
        );
        const orderId = orderRes.rows[0].id;
        createdOrderIds.push(orderId);
        if (netTotal > qualifyingOrderTotal) {
          qualifyingOrderTotal = netTotal;
          qualifyingOrderId = orderId;
        }

        for (const item of entry.storeItems) {
          const reserveRes = await tx.query<{ reserved: boolean }>(
            'SELECT reserve_product_stock($1, $2) AS reserved',
            [item.product_id, item.cart_qty],
          );
          if (!reserveRes.rows[0]?.reserved) {
            throw new ConflictException(`Insufficient available stock for ${item.name}`);
          }
          await tx.query(
            `INSERT INTO order_items (order_id, product_id, product_name, variant, qty, unit_price)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [
              orderId,
              item.product_id,
              item.name,
              item.variant,
              item.cart_qty,
              Number(item.price),
            ],
          );
        }
      }

      if (priorOrderCount === 0 && qualifyingOrderId) {
        const pendingRef = await tx.query<{ id: string }>(
          `SELECT id FROM customer_referrals
           WHERE referee_id = $1 AND status = 'Registered'
           FOR UPDATE`,
          [customer.sub],
        );
        if (pendingRef.rows[0]) {
          await tx.query(
            `UPDATE customer_referrals
             SET status = 'PendingOrder', qualifying_order_id = $2
             WHERE id = $1`,
            [pendingRef.rows[0].id, qualifyingOrderId],
          );
        }
      }

      if (coinsAppliedTotal > 0) {
        await tx.query(
          `INSERT INTO loyalty_ledger (customer_id, order_id, points_delta, kind, description)
           VALUES ($1, $2, $3, 'REDEEMED', $4)`,
          [
            customer.sub,
            createdOrderIds[0],
            -coinsAppliedTotal,
            `Applied ${coinsAppliedTotal} Loyalty Coins (₹${discountAppliedTotal} instant discount)`,
          ],
        );
      }

      await tx.query('DELETE FROM cart_items WHERE customer_id = $1', [customer.sub]);

      return this.fetchOrdersByIds(tx, createdOrderIds);
    });
  }

  async getCustomerOrders(customerId: string): Promise<OrderView[]> {
    const res = await this.db.query<OrderRow>(
      `SELECT o.*, s.name AS store_name, s.locality AS store_locality,
              p.name AS customer_name, p.phone AS customer_phone
       FROM orders o
       JOIN stores s ON s.id = o.store_id
       JOIN profiles p ON p.id = o.customer_id
       WHERE o.customer_id = $1
       ORDER BY o.created_at DESC`,
      [customerId],
    );
    return this.hydrateOrders(this.db, res.rows);
  }

  async getRetailerOrders(storeId: string | undefined): Promise<RetailerOrdersSummary> {
    if (!storeId) {
      throw new BadRequestException('Retailer store not found');
    }
    const res = await this.db.query<OrderRow>(
      `SELECT o.*, s.name AS store_name, s.locality AS store_locality,
              p.name AS customer_name, p.phone AS customer_phone
       FROM orders o
       JOIN stores s ON s.id = o.store_id
       JOIN profiles p ON p.id = o.customer_id
       WHERE o.store_id = $1
       ORDER BY
         CASE o.status
           WHEN 'Pending' THEN 1
           WHEN 'Accepted' THEN 2
           WHEN 'Ready' THEN 3
           WHEN 'Completed' THEN 4
           ELSE 5
         END,
         o.created_at DESC`,
      [storeId],
    );

    const orders = await this.hydrateOrders(this.db, res.rows);
    const pendingCount = orders.filter((o) => o.status === 'Pending').length;
    const activeCount = orders.filter(
      (o) => o.status === 'Pending' || o.status === 'Accepted' || o.status === 'Ready',
    ).length;

    const todayRevenue =
      Math.round(
        orders
          .filter(
            (o) =>
              o.status === 'Accepted' || o.status === 'Ready' || o.status === 'Completed',
          )
          .reduce((sum, o) => sum + o.total, 0) * 100,
      ) / 100;

    const customerIds = new Set(orders.map((o) => o.customerId));

    return {
      orders,
      pendingCount,
      activeCount,
      todayRevenue,
      repeatCustomersCount: customerIds.size,
    };
  }

  async getRetailerPrediction(storeId: string | undefined): Promise<NextMonthPredictionView> {
    if (!storeId) {
      throw new BadRequestException('Retailer store not found');
    }

    const [storeRes, ordersRes, productsRes] = await Promise.all([
      this.db.query<{ name: string }>('SELECT name FROM stores WHERE id = $1', [storeId]),
      this.db.query<{
        id: string;
        total: string | number;
        mode: OrderMode;
        payment_method: PaymentMethod;
        status: OrderStatus;
      }>(
        `SELECT id, total, mode, payment_method, status
         FROM orders
         WHERE store_id = $1 AND status NOT IN ('Rejected', 'Cancelled')`,
        [storeId],
      ),
      this.db.query<{
        id: string;
        name: string;
        variant: string;
        category: string;
        cost_price: string | number;
        price: string | number;
        stock: number;
        reserved: number;
        sales_count: number;
      }>(
        `SELECT id, name, variant, category, cost_price, price, stock, reserved, sales_count
         FROM products
         WHERE store_id = $1
         ORDER BY sales_count DESC, name ASC`,
        [storeId],
      ),
    ]);

    const storeName = storeRes.rows[0]?.name ?? 'My Shop';
    const validOrders = ordersRes.rows;
    const products = productsRes.rows;

    const historicalUnitsSold = products.reduce(
      (sum, p) => sum + Number(p.sales_count),
      0,
    );
    const basedOnOrdersCount = validOrders.length;

    // Velocity-weighted next-month order forecast based on historical orders + SKU run-rate
    const activeOrdersBase = Math.max(basedOnOrdersCount, Math.ceil(historicalUnitsSold / 4));
    const growthMultiplier = 1.18;
    const predictedNextMonthOrders = Math.max(
      4,
      Math.round(activeOrdersBase * growthMultiplier),
    );
    const confidenceMinOrders = Math.max(1, Math.floor(predictedNextMonthOrders * 0.85));
    const confidenceMaxOrders = Math.ceil(predictedNextMonthOrders * 1.18);

    const pickupCount = validOrders.filter((o) => o.mode === 'Pickup').length;
    const pickupSharePercent =
      validOrders.length > 0 ? Math.round((pickupCount / validOrders.length) * 100) : 65;

    const payCounts = new Map<PaymentMethod, number>();
    for (const o of validOrders) {
      payCounts.set(o.payment_method, (payCounts.get(o.payment_method) ?? 0) + 1);
    }
    let topPaymentMethod: PaymentMethod = 'UPI';
    let topCount = -1;
    for (const [method, count] of payCounts.entries()) {
      if (count > topCount) {
        topPaymentMethod = method;
        topCount = count;
      }
    }

    const skuForecasts: SkuDemandForecast[] = products.map((p) => {
      const available = Math.max(0, Number(p.stock) - Number(p.reserved));
      const sales = Number(p.sales_count);
      const price = Number(p.price);
      const cost = Number(p.cost_price);
      const predictedQty = Math.max(3, Math.round(sales * 0.35 + 4));
      const recommendedRestockQty = Math.max(0, predictedQty - available);
      const urgency: SkuDemandForecast['urgency'] =
        available === 0 || recommendedRestockQty >= 5
          ? 'Restock Now'
          : recommendedRestockQty > 0
          ? 'Monitor'
          : 'Healthy';

      return {
        productId: p.id,
        productName: p.name,
        variant: p.variant,
        category: p.category,
        currentAvailable: available,
        historicalSales: sales,
        predictedNextMonthQty: predictedQty,
        recommendedRestockQty,
        projectedRevenue: Math.round(predictedQty * price * 100) / 100,
        urgency,
        _profit: Math.round(predictedQty * Math.max(0, price - cost) * 100) / 100,
      };
    }).map(({ _profit: _unused, ...rest }) => rest);

    const predictedNextMonthRevenue = Math.round(
      products.reduce((sum, p) => {
        const predictedQty = Math.max(3, Math.round(Number(p.sales_count) * 0.35 + 4));
        return sum + predictedQty * Number(p.price);
      }, 0) * 100,
    ) / 100;

    const predictedNextMonthProfit = Math.round(
      products.reduce((sum, p) => {
        const predictedQty = Math.max(3, Math.round(Number(p.sales_count) * 0.35 + 4));
        const unitProfit = Math.max(0, Number(p.price) - Number(p.cost_price));
        return sum + predictedQty * unitProfit;
      }, 0) * 100,
    ) / 100;

    return {
      storeName,
      basedOnOrdersCount,
      historicalUnitsSold,
      predictedNextMonthOrders,
      confidenceMinOrders,
      confidenceMaxOrders,
      predictedNextMonthRevenue,
      predictedNextMonthProfit,
      growthTrendPercent: 18,
      pickupSharePercent,
      topPaymentMethod,
      skuForecasts,
    };
  }

  async transitionOrderStatus(
    actor: AuthUser,
    orderId: string,
    dto: UpdateOrderStatusDto,
  ): Promise<OrderView> {
    return this.db.transaction(async (tx) => {
      const orderRes = await tx.query<{
        id: string;
        order_code: string;
        store_id: string;
        customer_id: string;
        total: string | number;
        coins_redeemed: number;
        mode: OrderMode;
        payment_method: PaymentMethod;
        payment_status: PaymentStatus;
        status: OrderStatus;
        points_earned: number;
      }>(
        `SELECT id, order_code, store_id, customer_id, total, coins_redeemed,
                mode, payment_method, payment_status, status, points_earned
         FROM orders
         WHERE id = $1
         FOR UPDATE`,
        [orderId],
      );
      const order = orderRes.rows[0];
      if (!order) {
        throw new NotFoundException('Order not found');
      }

      if (actor.role === 'customer') {
        if (order.customer_id !== actor.sub) {
          throw new ForbiddenException('You can only manage your own orders');
        }
        if (dto.status !== 'Cancelled') {
          throw new ForbiddenException('Customers may only cancel pending orders');
        }
        if (order.status !== 'Pending') {
          throw new ConflictException(
            `Only Pending orders can be cancelled (current status: ${order.status})`,
          );
        }
      } else {
        if (!actor.storeId || order.store_id !== actor.storeId) {
          throw new ForbiddenException('You can only manage orders for your own store');
        }
      }

      const allowedTransitions: Record<OrderStatus, readonly OrderStatus[]> = {
        Pending: ['Accepted', 'Rejected', 'Cancelled'],
        Accepted: ['Ready', 'Completed'],
        Ready: ['Completed'],
        Completed: [],
        Rejected: [],
        Cancelled: [],
      };

      if (!allowedTransitions[order.status].includes(dto.status)) {
        throw new ConflictException(
          `Cannot change order from ${order.status} to ${dto.status}`,
        );
      }

      const itemsRes = await tx.query<{ product_id: string | null; qty: number }>(
        'SELECT product_id, qty FROM order_items WHERE order_id = $1 ORDER BY product_id ASC',
        [order.id],
      );

      if (dto.status === 'Accepted') {
        for (const item of itemsRes.rows) {
          if (!item.product_id) {
            continue;
          }
          const ok = await tx.query<{ deducted: boolean }>(
            'SELECT deduct_reserved_stock($1, $2) AS deducted',
            [item.product_id, item.qty],
          );
          if (!ok.rows[0]?.deducted) {
            throw new ConflictException('Failed to deduct reserved stock for order item');
          }
        }
      }

      if (dto.status === 'Rejected' || dto.status === 'Cancelled') {
        for (const item of itemsRes.rows) {
          if (!item.product_id) {
            continue;
          }
          await tx.query('SELECT release_product_stock($1, $2)', [
            item.product_id,
            item.qty,
          ]);
        }

        if (Number(order.coins_redeemed) > 0) {
          await tx.query(
            `INSERT INTO loyalty_ledger (customer_id, order_id, points_delta, kind, description)
             VALUES ($1, $2, $3, 'ADJUSTED', $4)`,
            [
              order.customer_id,
              order.id,
              Number(order.coins_redeemed),
              `Refunded ${order.coins_redeemed} Loyalty Coins from ${dto.status} Order ${order.order_code}`,
            ],
          );
        }

        await tx.query(
          `UPDATE customer_referrals
           SET status = 'Registered', qualifying_order_id = NULL
           WHERE qualifying_order_id = $1 AND status = 'PendingOrder'`,
          [order.id],
        );
      }

      let pointsEarned = Number(order.points_earned);
      let commissionRateSnapshot = 0;
      let commissionAmount = 0;
      let netRetailerAmount = Number(order.total);

      if (dto.status === 'Completed') {
        if (pointsEarned === 0) {
          pointsEarned = calculateOrderLoyaltyPoints(Number(order.total));
          if (pointsEarned > 0) {
            await tx.query(
              `INSERT INTO loyalty_ledger (customer_id, order_id, points_delta, kind, description)
               VALUES ($1, $2, $3, 'EARNED', $4)`,
              [
                order.customer_id,
                order.id,
                pointsEarned,
                `Earned ${pointsEarned} Loyalty Coins on Completed Order ${order.order_code} (₹${Number(order.total)})`,
              ],
            );
          }
        }

        const referralRes = await tx.query<{
          id: string;
          referrer_id: string;
          referee_id: string;
          code_used: string;
        }>(
          `SELECT id, referrer_id, referee_id, code_used
           FROM customer_referrals
           WHERE qualifying_order_id = $1 AND status = 'PendingOrder'
           FOR UPDATE`,
          [order.id],
        );
        const refRow = referralRes.rows[0];
        if (refRow) {
          const refereeBonus = calculateInviteFirstOrderBonus(Number(order.total));
          const referrerBonus = 50;
          if (refereeBonus > 0) {
            await tx.query(
              `INSERT INTO loyalty_ledger (customer_id, order_id, points_delta, kind, description)
               VALUES ($1, $2, $3, 'EARNED', $4)`,
              [
                refRow.referee_id,
                order.id,
                refereeBonus,
                `Invite 1st-Order Bonus (+${refereeBonus} Coins) via ${refRow.code_used} on Order ${order.order_code}`,
              ],
            );
          }
          await tx.query(
            `INSERT INTO loyalty_ledger (customer_id, order_id, points_delta, kind, description)
             VALUES ($1, $2, $3, 'EARNED', $4)`,
            [
              refRow.referrer_id,
              order.id,
              referrerBonus,
              `Invite Reward (+${referrerBonus} Coins) for friend's 1st Completed Order (${refRow.code_used})`,
            ],
          );
          await tx.query(
            `UPDATE customer_referrals
             SET status = 'Awarded',
                 referee_bonus_coins = $2,
                 referrer_bonus_coins = $3,
                 awarded_at = now()
             WHERE id = $1`,
            [refRow.id, refereeBonus, referrerBonus],
          );
        }

        const setRes = await tx.query<{
          commission_rate: string | number;
          commission_scope: 'DELIVERY_ONLY' | 'ALL_COMPLETED';
        }>('SELECT commission_rate, commission_scope FROM platform_settings WHERE id = 1');
        const settings = setRes.rows[0] ?? {
          commission_rate: 0.05,
          commission_scope: 'DELIVERY_ONLY' as const,
        };
        const applies =
          settings.commission_scope === 'ALL_COMPLETED' || order.mode === 'Delivery';
        commissionRateSnapshot = applies ? Number(settings.commission_rate) : 0;
        const grossOrder = Number(order.total);
        commissionAmount = applies
          ? Math.round(grossOrder * commissionRateSnapshot * 100) / 100
          : 0;
        netRetailerAmount = Math.max(
          0,
          Math.round((grossOrder - commissionAmount) * 100) / 100,
        );

        await tx.query(
          `INSERT INTO platform_ledger (
             store_id, order_id, entry_type, gross_amount, commission_amount, net_amount, description, simulated
           ) VALUES ($1, $2, 'ORDER_CREDIT', $3, 0, $3, $4, true)
           ON CONFLICT DO NOTHING`,
          [
            order.store_id,
            order.id,
            grossOrder,
            `Completed ${order.mode} Order ${order.order_code} (₹${grossOrder})`,
          ],
        );
        if (commissionAmount > 0) {
          await tx.query(
            `INSERT INTO platform_ledger (
               store_id, order_id, entry_type, gross_amount, commission_amount, net_amount, description, simulated
             ) VALUES ($1, $2, 'COMMISSION_DEBIT', 0, $3, $4, $5, true)
             ON CONFLICT DO NOTHING`,
            [
              order.store_id,
              order.id,
              commissionAmount,
              -commissionAmount,
              `Simulated platform commission (${Math.round(commissionRateSnapshot * 100)}%) on ${order.order_code}`,
            ],
          );
        }
      }

      let nextPaymentStatus: PaymentStatus = order.payment_status;
      if (dto.status === 'Completed' && order.payment_method === 'COD') {
        nextPaymentStatus = 'Paid';
      } else if (
        (dto.status === 'Rejected' || dto.status === 'Cancelled') &&
        order.payment_status === 'Paid'
      ) {
        nextPaymentStatus = 'Refunded';
      }

      await tx.query(
        `UPDATE orders
         SET status = $2::text,
             payment_status = $5::text,
             rejection_reason = CASE
               WHEN $2::text IN ('Rejected', 'Cancelled') THEN COALESCE($3::text, rejection_reason)
               ELSE rejection_reason
             END,
             points_earned = $4,
             commission_rate_snapshot = CASE WHEN $2::text = 'Completed' THEN $6::numeric ELSE commission_rate_snapshot END,
             commission_amount = CASE WHEN $2::text = 'Completed' THEN $7::numeric ELSE commission_amount END,
             net_retailer_amount = CASE WHEN $2::text = 'Completed' THEN $8::numeric ELSE net_retailer_amount END,
             updated_at = now(),
             completed_at = CASE WHEN $2::text = 'Completed' THEN now() ELSE completed_at END
         WHERE id = $1`,
        [
          order.id,
          dto.status,
          dto.rejectionReason?.trim() || null,
          pointsEarned,
          nextPaymentStatus,
          commissionRateSnapshot,
          commissionAmount,
          netRetailerAmount,
        ],
      );

      const updated = await this.fetchOrdersByIds(tx, [order.id]);
      return updated[0];
    });
  }

  async requestCallback(
    customer: AuthUser,
    dto: RequestCallbackDto,
  ): Promise<PhoneCallbackView> {
    const storeRes = await this.db.query<{ id: string; name: string; phone: string | null }>(
      'SELECT id, name, phone FROM stores WHERE id = $1',
      [dto.storeId],
    );
    const store = storeRes.rows[0];
    if (!store) {
      throw new NotFoundException('Store not found');
    }

    const inserted = await this.db.query<{ id: string; created_at: string | Date }>(
      `INSERT INTO phone_callbacks (store_id, customer_id, customer_phone, notes, status)
       VALUES ($1, $2, $3, $4, 'Requested')
       RETURNING id, created_at`,
      [store.id, customer.sub, customer.phone, dto.notes?.trim() ?? 'Please call back regarding item order'],
    );
    return {
      id: inserted.rows[0].id,
      storeId: store.id,
      storeName: store.name,
      storePhone: store.phone,
      customerId: customer.sub,
      customerName: customer.name,
      customerPhone: customer.phone,
      notes: dto.notes?.trim() ?? 'Please call back regarding item order',
      status: 'Requested',
      createdAt: this.toIso(inserted.rows[0].created_at) ?? new Date().toISOString(),
    };
  }

  async listStoreCallbacks(storeId: string | undefined): Promise<PhoneCallbackView[]> {
    if (!storeId) {
      throw new BadRequestException('Retailer store not found');
    }
    const res = await this.db.query<{
      id: string;
      store_id: string;
      store_name: string;
      store_phone: string | null;
      customer_id: string;
      customer_name: string;
      customer_phone: string;
      notes: string;
      status: string;
      created_at: string | Date;
    }>(
      `SELECT pc.*, s.name AS store_name, s.phone AS store_phone, p.name AS customer_name
       FROM phone_callbacks pc
       JOIN stores s ON s.id = pc.store_id
       JOIN profiles p ON p.id = pc.customer_id
       WHERE pc.store_id = $1
       ORDER BY pc.created_at DESC
       LIMIT 30`,
      [storeId],
    );
    return res.rows.map((r) => ({
      id: r.id,
      storeId: r.store_id,
      storeName: r.store_name,
      storePhone: r.store_phone,
      customerId: r.customer_id,
      customerName: r.customer_name,
      customerPhone: r.customer_phone,
      notes: r.notes,
      status: r.status,
      createdAt: this.toIso(r.created_at) ?? new Date().toISOString(),
    }));
  }

  async updateCallbackStatus(
    storeId: string | undefined,
    callbackId: string,
    dto: UpdateCallbackStatusDto,
  ): Promise<{ id: string; status: string }> {
    if (!storeId) {
      throw new BadRequestException('Retailer store not found');
    }
    const res = await this.db.query<{ id: string; store_id: string }>(
      'SELECT id, store_id FROM phone_callbacks WHERE id = $1',
      [callbackId],
    );
    if (!res.rows[0]) throw new NotFoundException('Callback request not found');
    if (res.rows[0].store_id !== storeId) {
      throw new ForbiddenException('You can only update callbacks for your own store');
    }
    await this.db.query('UPDATE phone_callbacks SET status = $2 WHERE id = $1', [
      callbackId,
      dto.status,
    ]);
    return { id: callbackId, status: dto.status };
  }

  async createPhoneOrder(
    retailer: AuthUser,
    dto: CreatePhoneOrderDto,
  ): Promise<OrderView> {
    if (!retailer.storeId) {
      throw new BadRequestException('Retailer store not found');
    }
    if (dto.mode === 'Delivery' && (!dto.address || dto.address.trim().length < 5)) {
      throw new BadRequestException('Delivery address must be at least 5 characters');
    }

    return this.db.transaction(async (tx) => {
      const custRes = await tx.query<{ id: string; name: string; locality: string }>(
        `SELECT id, name, locality FROM profiles WHERE phone = $1 AND role = 'customer'`,
        [dto.customerPhone.trim()],
      );
      const customer = custRes.rows[0];
      if (!customer) {
        throw new NotFoundException(
          `No customer registered with phone ${dto.customerPhone}. Ask them to register first.`,
        );
      }

      const productIds = dto.items.map((i) => i.productId);
      const lockedRes = await tx.query<{
        id: string;
        store_id: string;
        name: string;
        variant: string;
        price: string | number;
        stock: number;
        reserved: number;
        available: boolean;
      }>(
        `SELECT id, store_id, name, variant, price, stock, reserved, available
         FROM products
         WHERE id = ANY($1::uuid[])
         FOR UPDATE`,
        [productIds],
      );

      const prodMap = new Map(lockedRes.rows.map((r) => [r.id, r]));
      let gross = 0;

      for (const reqItem of dto.items) {
        const prod = prodMap.get(reqItem.productId);
        if (!prod || prod.store_id !== retailer.storeId) {
          throw new ForbiddenException('All phone order items must belong to your store');
        }
        const avail = prod.available ? Number(prod.stock) - Number(prod.reserved) : 0;
        if (!prod.available || avail < reqItem.qty) {
          throw new ConflictException(`Insufficient available stock for ${prod.name}`);
        }
        gross += Number(prod.price) * reqItem.qty;
      }

      let deliveryFee = 0;
      if (dto.mode === 'Delivery') {
        const setRes = await tx.query<{ delivery_base_fee: string | number }>(
          'SELECT delivery_base_fee FROM platform_settings WHERE id = 1',
        );
        deliveryFee = Number(setRes.rows[0]?.delivery_base_fee ?? 25);
      }

      const total = Math.round((gross + deliveryFee) * 100) / 100;
      const orderCode = `PH-${randomInt(2000, 9999)}-${randomInt(10, 99)}`;
      const addressText =
        dto.mode === 'Pickup'
          ? dto.address?.trim() || `Phone Order Counter Pickup (${customer.locality})`
          : dto.address!.trim();

      const orderRes = await tx.query<{ id: string }>(
        `INSERT INTO orders (
           order_code, store_id, customer_id, total, discount_amount, coins_redeemed,
           delivery_fee, order_source, mode, address, payment_method, payment_status,
           payment_reference, status
         ) VALUES ($1, $2, $3, $4, 0, 0, $5, 'PHONE', $6, $7, 'COD', 'Pending', $8, 'Pending')
         RETURNING id`,
        [
          orderCode,
          retailer.storeId,
          customer.id,
          total,
          deliveryFee,
          dto.mode,
          addressText,
          `PHONE-${orderCode}`,
        ],
      );
      const orderId = orderRes.rows[0].id;

      for (const reqItem of dto.items) {
        const prod = prodMap.get(reqItem.productId)!;
        const ok = await tx.query<{ reserved: boolean }>(
          'SELECT reserve_product_stock($1, $2) AS reserved',
          [prod.id, reqItem.qty],
        );
        if (!ok.rows[0]?.reserved) {
          throw new ConflictException(`Could not reserve stock for ${prod.name}`);
        }
        await tx.query(
          `INSERT INTO order_items (order_id, product_id, product_name, variant, qty, unit_price)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [orderId, prod.id, prod.name, prod.variant, reqItem.qty, Number(prod.price)],
        );
      }

      if (dto.callbackId) {
        await tx.query(
          `UPDATE phone_callbacks SET status = 'Converted' WHERE id = $1 AND store_id = $2`,
          [dto.callbackId, retailer.storeId],
        );
      }

      const updated = await this.fetchOrdersByIds(tx, [orderId]);
      return updated[0];
    });
  }
}
