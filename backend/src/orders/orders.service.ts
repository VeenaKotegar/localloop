import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomInt } from 'node:crypto';
import { DatabaseService } from '../database/database.service';
import type { AuthUser, DbRunner, OrderMode, OrderStatus } from '../common/types';
import { CheckoutDto, UpdateOrderStatusDto } from './orders.dto';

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
  mode: OrderMode;
  address: string;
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
  mode: OrderMode;
  address: string;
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

export function calculateOrderLoyaltyPoints(total: number): number {
  if (!Number.isFinite(total) || total <= 0) {
    return 0;
  }
  return Math.floor(total / 10);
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
      mode: o.mode,
      address: o.address,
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

      const createdOrderIds: string[] = [];

      for (const [storeId, storeItems] of byStore.entries()) {
        const storeTotal = Math.round(
          storeItems.reduce((sum, i) => sum + Number(i.price) * Number(i.cart_qty), 0) * 100,
        ) / 100;

        const orderCode = `LL-${randomInt(2000, 9999)}-${randomInt(10, 99)}`;
        const orderRes = await tx.query<{ id: string }>(
          `INSERT INTO orders (order_code, store_id, customer_id, total, mode, address, status, idempotency_key)
           VALUES ($1, $2, $3, $4, $5, $6, 'Pending', $7)
           RETURNING id`,
          [
            orderCode,
            storeId,
            customer.sub,
            storeTotal,
            dto.mode,
            addressText,
            dto.idempotencyKey?.trim() || null,
          ],
        );
        const orderId = orderRes.rows[0].id;
        createdOrderIds.push(orderId);

        for (const item of storeItems) {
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

    const todayRevenue = Math.round(
      orders
        .filter((o) => o.status === 'Accepted' || o.status === 'Ready' || o.status === 'Completed')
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
        status: OrderStatus;
        points_earned: number;
      }>(
        `SELECT id, order_code, store_id, customer_id, total, status, points_earned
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
              `Completed Order ${order.order_code} (₹${Number(order.total)})`,
            ],
          );
        }
      }

      await tx.query(
        `UPDATE orders
         SET status = $2::text,
             rejection_reason = CASE
               WHEN $2::text IN ('Rejected', 'Cancelled') THEN COALESCE($3::text, rejection_reason)
               ELSE rejection_reason
             END,
             points_earned = $4,
             updated_at = now(),
             completed_at = CASE WHEN $2::text = 'Completed' THEN now() ELSE completed_at END
         WHERE id = $1`,
        [order.id, dto.status, dto.rejectionReason?.trim() || null, pointsEarned],
      );

      const updated = await this.fetchOrdersByIds(tx, [order.id]);
      return updated[0];
    });
  }
}
