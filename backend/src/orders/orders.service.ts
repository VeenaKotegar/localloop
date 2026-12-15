import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes, randomInt } from 'node:crypto';
import { DatabaseService } from '../database/database.service';
import type {
  AuthUser,
  DbRunner,
  OrderMode,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from '../common/types';
import { CheckoutDto, PaymentDetailsDto, UpdateOrderStatusDto } from './orders.dto';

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
 * Loyalty Coin Rule (1 Loyalty Coin = ₹1):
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

function validateAndAuthorizePayment(
  method: PaymentMethod,
  details?: PaymentDetailsDto,
): { paymentStatus: PaymentStatus; paymentReference: string | null } {
  const refSuffix = randomBytes(3).toString('hex').toUpperCase();
  if (method === 'COD') {
    return { paymentStatus: 'Pending', paymentReference: null };
  }
  if (method === 'UPI') {
    const upi = details?.upiId?.trim() ?? '';
    if (!/^[\w.-]+@[\w.-]+$/.test(upi)) {
      throw new BadRequestException('Please enter a valid UPI ID (e.g. name@upi) for UPI payment');
    }
    return { paymentStatus: 'Paid', paymentReference: `PAY-UPI-${refSuffix}` };
  }
  // Credit Card or Debit Card
  const last4 = details?.cardLast4?.trim() ?? '';
  const expiry = details?.expiry?.trim() ?? '';
  if (!/^[0-9]{4}$/.test(last4) || !/^(0[1-9]|1[0-2])\/[0-9]{2}$/.test(expiry)) {
    throw new BadRequestException(
      `Please provide valid ${method} details (last 4 digits and MM/YY expiry)`,
    );
  }
  const prefix = method === 'Credit Card' ? 'PAY-CC' : 'PAY-DC';
  return { paymentStatus: 'Paid', paymentReference: `${prefix}-${refSuffix}` };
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
    const requestedCoins = Math.max(0, Math.floor(dto.coinsToUse ?? 0));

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

      let coinsAppliedTotal = 0;
      if (requestedCoins > 0) {
        await tx.query('SELECT id FROM profiles WHERE id = $1 FOR UPDATE', [customer.sub]);
        const balRes = await tx.query<{ balance: string | number }>(
          `SELECT COALESCE(SUM(points_delta), 0)::int AS balance
           FROM loyalty_ledger
           WHERE customer_id = $1`,
          [customer.sub],
        );
        const balance = Number(balRes.rows[0]?.balance ?? 0);
        if (balance < requestedCoins) {
          throw new ConflictException(
            `Insufficient Loyalty Coins: requested ${requestedCoins}, available ${balance}`,
          );
        }
        coinsAppliedTotal = Math.min(requestedCoins, Math.floor(grandGross));
      }

      let remainingCoins = coinsAppliedTotal;
      const createdOrderIds: string[] = [];

      for (const entry of storeEntries) {
        const storeDiscount = Math.min(remainingCoins, Math.floor(entry.gross));
        remainingCoins -= storeDiscount;
        const netTotal = Math.max(0, Math.round((entry.gross - storeDiscount) * 100) / 100);

        const orderCode = `LL-${randomInt(2000, 9999)}-${randomInt(10, 99)}`;
        const orderRes = await tx.query<{ id: string }>(
          `INSERT INTO orders (
             order_code, store_id, customer_id, total, discount_amount, coins_redeemed,
             mode, address, payment_method, payment_status, payment_reference, status, idempotency_key
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'Pending', $12)
           RETURNING id`,
          [
            orderCode,
            entry.storeId,
            customer.sub,
            netTotal,
            storeDiscount,
            storeDiscount,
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

      if (coinsAppliedTotal > 0) {
        await tx.query(
          `INSERT INTO loyalty_ledger (customer_id, order_id, points_delta, kind, description)
           VALUES ($1, $2, $3, 'REDEEMED', $4)`,
          [
            customer.sub,
            createdOrderIds[0],
            -coinsAppliedTotal,
            `Applied ${coinsAppliedTotal} Loyalty Coins (₹${coinsAppliedTotal} instant discount)`,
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
        payment_method: PaymentMethod;
        payment_status: PaymentStatus;
        status: OrderStatus;
        points_earned: number;
      }>(
        `SELECT id, order_code, store_id, customer_id, total, coins_redeemed,
                payment_method, payment_status, status, points_earned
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
      }

      let pointsEarned = Number(order.points_earned);
      if (dto.status === 'Completed' && pointsEarned === 0) {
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
             updated_at = now(),
             completed_at = CASE WHEN $2::text = 'Completed' THEN now() ELSE completed_at END
         WHERE id = $1`,
        [
          order.id,
          dto.status,
          dto.rejectionReason?.trim() || null,
          pointsEarned,
          nextPaymentStatus,
        ],
      );

      const updated = await this.fetchOrdersByIds(tx, [order.id]);
      return updated[0];
    });
  }
}
