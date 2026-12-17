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
  GroupDealStatus,
  OrderMode,
  PaymentMethod,
  Region,
} from '../common/types';
import { validateAndAuthorizePayment } from '../orders/payment.util';
import {
  resolveCoinRedemption,
  validateRequestedCoinBlock,
} from '../common/loyalty.util';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import {
  CheckoutGroupDealDto,
  CreateGroupDealDto,
  JoinGroupDealDto,
} from './group-deals.dto';

export interface GroupDealParticipantView {
  id: string;
  customerId: string;
  customerName: string;
  qty: number;
  status: 'Joined' | 'Left' | 'Converted' | 'Refunded';
  orderId: string | null;
  joinedAt: string;
}

export interface GroupDealView {
  id: string;
  storeId: string;
  storeName: string;
  storeLocality: string;
  storeRegion: Region;
  productId: string;
  productName: string;
  variant: string;
  imageUrl: string | null;
  title: string;
  normalPrice: number;
  dealPrice: number;
  savingsPerUnit: number;
  minQty: number;
  maxQty: number;
  currentQty: number;
  remainingQty: number;
  participantCount: number;
  mode: OrderMode;
  status: GroupDealStatus;
  startsAt: string;
  endsAt: string;
  myParticipation: GroupDealParticipantView | null;
}

interface GroupDealRow extends Record<string, unknown> {
  id: string;
  store_id: string;
  store_name: string;
  store_locality: string;
  store_region: Region;
  product_id: string;
  product_name: string;
  variant: string;
  image_url: string | null;
  title: string;
  normal_price: string | number;
  deal_price: string | number;
  min_qty: number;
  max_qty: number;
  current_qty: number;
  participant_count: string | number;
  mode: OrderMode;
  status: GroupDealStatus;
  starts_at: string | Date;
  ends_at: string | Date;
}

interface ParticipantRow extends Record<string, unknown> {
  id: string;
  deal_id: string;
  customer_id: string;
  customer_name: string;
  qty: number;
  status: 'Joined' | 'Left' | 'Converted' | 'Refunded';
  order_id: string | null;
  joined_at: string | Date;
}

@Injectable()
export class GroupDealsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly subscriptionsService: SubscriptionsService,
  ) {}

  private toIso(v: string | Date): string {
    return v instanceof Date ? v.toISOString() : new Date(v).toISOString();
  }

  private async expirePastDeals(runner: DbRunner): Promise<void> {
    const expiredRes = await runner.query<{ id: string }>(
      `UPDATE group_deals
       SET status = 'Expired', updated_at = now()
       WHERE status = 'Open' AND ends_at <= now()
       RETURNING id`,
    );
    if (expiredRes.rows.length > 0) {
      const ids = expiredRes.rows.map((r) => r.id);
      await runner.query(
        `UPDATE group_deal_participants
         SET status = 'Refunded'
         WHERE deal_id = ANY($1::uuid[]) AND status = 'Joined'`,
        [ids],
      );
    }
  }

  private async hydrateDeals(
    runner: DbRunner,
    rows: GroupDealRow[],
    customerId?: string,
  ): Promise<GroupDealView[]> {
    const myMap = new Map<string, GroupDealParticipantView>();
    if (customerId && rows.length > 0) {
      const ids = rows.map((r) => r.id);
      const pRes = await runner.query<ParticipantRow>(
        `SELECT gdp.id, gdp.deal_id, gdp.customer_id, p.name AS customer_name,
                gdp.qty, gdp.status, gdp.order_id, gdp.joined_at
         FROM group_deal_participants gdp
         JOIN profiles p ON p.id = gdp.customer_id
         WHERE gdp.customer_id = $1 AND gdp.deal_id = ANY($2::uuid[])`,
        [customerId, ids],
      );
      for (const row of pRes.rows) {
        myMap.set(row.deal_id, {
          id: row.id,
          customerId: row.customer_id,
          customerName: row.customer_name,
          qty: Number(row.qty),
          status: row.status,
          orderId: row.order_id,
          joinedAt: this.toIso(row.joined_at),
        });
      }
    }

    return rows.map((d) => {
      const normalPrice = Number(d.normal_price);
      const dealPrice = Number(d.deal_price);
      const maxQty = Number(d.max_qty);
      const currentQty = Number(d.current_qty);
      return {
        id: d.id,
        storeId: d.store_id,
        storeName: d.store_name,
        storeLocality: d.store_locality,
        storeRegion: d.store_region,
        productId: d.product_id,
        productName: d.product_name,
        variant: d.variant,
        imageUrl: d.image_url,
        title: d.title,
        normalPrice,
        dealPrice,
        savingsPerUnit: Math.max(0, Math.round((normalPrice - dealPrice) * 100) / 100),
        minQty: Number(d.min_qty),
        maxQty,
        currentQty,
        remainingQty: Math.max(0, maxQty - currentQty),
        participantCount: Number(d.participant_count ?? 0),
        mode: d.mode,
        status: d.status,
        startsAt: this.toIso(d.starts_at),
        endsAt: this.toIso(d.ends_at),
        myParticipation: myMap.get(d.id) ?? null,
      };
    });
  }

  async listDeals(
    filters: { region?: string; locality?: string; search?: string },
    user: AuthUser | null,
  ): Promise<GroupDealView[]> {
    await this.expirePastDeals(this.db);

    const conditions: string[] = [];
    const params: unknown[] = [];
    if (filters.region && filters.region !== 'All') {
      params.push(filters.region);
      conditions.push(`s.region = $${params.length}`);
    }
    if (filters.locality && filters.locality !== 'All' && filters.locality.trim()) {
      params.push(`%${filters.locality.trim()}%`);
      conditions.push(`s.locality ILIKE $${params.length}`);
    }
    if (filters.search && filters.search.trim()) {
      params.push(`%${filters.search.trim()}%`);
      conditions.push(`(gd.title ILIKE $${params.length} OR p.name ILIKE $${params.length})`);
    }
    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const res = await this.db.query<GroupDealRow>(
      `SELECT gd.*, s.name AS store_name, s.locality AS store_locality, s.region AS store_region,
              p.name AS product_name, p.variant, p.image_url,
              COUNT(gdp.id) FILTER (WHERE gdp.status IN ('Joined', 'Converted'))::int AS participant_count
       FROM group_deals gd
       JOIN stores s ON s.id = gd.store_id
       JOIN products p ON p.id = gd.product_id
       LEFT JOIN group_deal_participants gdp ON gdp.deal_id = gd.id
       ${where}
       GROUP BY gd.id, s.id, p.id
       ORDER BY (gd.status = 'Open') DESC, (gd.status = 'Successful') DESC, gd.ends_at ASC`,
      params,
    );
    return this.hydrateDeals(
      this.db,
      res.rows,
      user?.role === 'customer' ? user.sub : undefined,
    );
  }

  async listMine(storeId: string | undefined): Promise<GroupDealView[]> {
    if (!storeId) {
      throw new BadRequestException('Retailer store not found');
    }
    await this.expirePastDeals(this.db);

    const res = await this.db.query<GroupDealRow>(
      `SELECT gd.*, s.name AS store_name, s.locality AS store_locality, s.region AS store_region,
              p.name AS product_name, p.variant, p.image_url,
              COUNT(gdp.id) FILTER (WHERE gdp.status IN ('Joined', 'Converted'))::int AS participant_count
       FROM group_deals gd
       JOIN stores s ON s.id = gd.store_id
       JOIN products p ON p.id = gd.product_id
       LEFT JOIN group_deal_participants gdp ON gdp.deal_id = gd.id
       WHERE gd.store_id = $1
       GROUP BY gd.id, s.id, p.id
       ORDER BY gd.created_at DESC`,
      [storeId],
    );
    return this.hydrateDeals(this.db, res.rows);
  }

  async getDealById(dealId: string, customerId?: string): Promise<GroupDealView> {
    await this.expirePastDeals(this.db);
    const res = await this.db.query<GroupDealRow>(
      `SELECT gd.*, s.name AS store_name, s.locality AS store_locality, s.region AS store_region,
              p.name AS product_name, p.variant, p.image_url,
              COUNT(gdp.id) FILTER (WHERE gdp.status IN ('Joined', 'Converted'))::int AS participant_count
       FROM group_deals gd
       JOIN stores s ON s.id = gd.store_id
       JOIN products p ON p.id = gd.product_id
       LEFT JOIN group_deal_participants gdp ON gdp.deal_id = gd.id
       WHERE gd.id = $1
       GROUP BY gd.id, s.id, p.id`,
      [dealId],
    );
    if (!res.rows[0]) {
      throw new NotFoundException('Group deal not found');
    }
    const items = await this.hydrateDeals(this.db, res.rows, customerId);
    return items[0];
  }

  async createDeal(user: AuthUser, dto: CreateGroupDealDto): Promise<GroupDealView> {
    if (!user.storeId) {
      throw new BadRequestException('Retailer store not found');
    }
    if (dto.maxQty < dto.minQty) {
      throw new BadRequestException('Maximum deal quantity must be >= minimum threshold');
    }
    const endsAt = new Date(dto.endsAt);
    if (endsAt <= new Date()) {
      throw new BadRequestException('Deal end timestamp must be in the future');
    }

    const entitlements = await this.subscriptionsService.getStoreEntitlements(user.storeId);
    const openRes = await this.db.query<{ cnt: string | number }>(
      `SELECT COUNT(*)::int AS cnt FROM group_deals
       WHERE store_id = $1 AND status IN ('Open', 'Successful')`,
      [user.storeId],
    );
    if (Number(openRes.rows[0]?.cnt ?? 0) >= entitlements.maxActiveGroupDeals) {
      throw new ConflictException(
        `Your ${entitlements.tier} plan supports up to ${entitlements.maxActiveGroupDeals} concurrent group deals.`,
      );
    }

    const prodRes = await this.db.query<{
      id: string;
      store_id: string;
      price: string | number;
      stock: number;
      reserved: number;
      available: boolean;
    }>(
      'SELECT id, store_id, price, stock, reserved, available FROM products WHERE id = $1',
      [dto.productId],
    );
    const prod = prodRes.rows[0];
    if (!prod || prod.store_id !== user.storeId) {
      throw new ForbiddenException('You can only create group deals for your own store products');
    }
    const normalPrice = Number(prod.price);
    if (dto.dealPrice >= normalPrice) {
      throw new BadRequestException(`Deal price must be lower than normal price (₹${normalPrice})`);
    }
    const avail = prod.available ? Number(prod.stock) - Number(prod.reserved) : 0;
    if (avail < dto.minQty) {
      throw new ConflictException(
        `Product currently has only ${avail} available stock, below minimum deal threshold (${dto.minQty})`,
      );
    }

    const inserted = await this.db.query<{ id: string }>(
      `INSERT INTO group_deals (
         store_id, product_id, title, normal_price, deal_price,
         min_qty, max_qty, current_qty, mode, starts_at, ends_at, status
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, 0, $8, now(), $9::timestamptz, 'Open')
       RETURNING id`,
      [
        user.storeId,
        dto.productId,
        dto.title.trim(),
        normalPrice,
        dto.dealPrice,
        dto.minQty,
        dto.maxQty,
        dto.mode ?? 'Pickup',
        endsAt.toISOString(),
      ],
    );

    return this.getDealById(inserted.rows[0].id);
  }

  async joinDeal(
    customer: AuthUser,
    dealId: string,
    dto: JoinGroupDealDto,
  ): Promise<GroupDealView> {
    await this.db.transaction(async (tx) => {
      await this.expirePastDeals(tx);

      const dealRes = await tx.query<{
        id: string;
        product_id: string;
        min_qty: number;
        max_qty: number;
        current_qty: number;
        status: GroupDealStatus;
        ends_at: string | Date;
      }>(
        `SELECT id, product_id, min_qty, max_qty, current_qty, status, ends_at
         FROM group_deals
         WHERE id = $1
         FOR UPDATE`,
        [dealId],
      );
      const deal = dealRes.rows[0];
      if (!deal) {
        throw new NotFoundException('Group deal not found');
      }
      if (deal.status === 'Expired' || deal.status === 'Cancelled') {
        throw new ConflictException(`Group deal is ${deal.status} and cannot accept new participants`);
      }
      if (new Date(deal.ends_at).getTime() <= Date.now()) {
        await tx.query(`UPDATE group_deals SET status = 'Expired', updated_at = now() WHERE id = $1`, [deal.id]);
        throw new ConflictException('Group deal has expired');
      }

      const existingPart = await tx.query<{ id: string; status: string }>(
        `SELECT id, status FROM group_deal_participants WHERE deal_id = $1 AND customer_id = $2 FOR UPDATE`,
        [deal.id, customer.sub],
      );
      if (existingPart.rows[0] && (existingPart.rows[0].status === 'Joined' || existingPart.rows[0].status === 'Converted')) {
        throw new ConflictException('You have already joined this group deal');
      }

      const nextQty = Number(deal.current_qty) + dto.qty;
      if (nextQty > Number(deal.max_qty)) {
        const left = Math.max(0, Number(deal.max_qty) - Number(deal.current_qty));
        throw new ConflictException(
          `Requested quantity exceeds remaining group deal capacity (${left} slots left)`,
        );
      }

      const prodRes = await tx.query<{ stock: number; reserved: number; available: boolean }>(
        'SELECT stock, reserved, available FROM products WHERE id = $1 FOR UPDATE',
        [deal.product_id],
      );
      const prod = prodRes.rows[0];
      const avail = prod && prod.available ? Number(prod.stock) - Number(prod.reserved) : 0;
      if (avail < nextQty) {
        throw new ConflictException(`Store only has ${avail} units currently in stock`);
      }

      if (existingPart.rows[0]) {
        await tx.query(
          `UPDATE group_deal_participants
           SET qty = $2, status = 'Joined', joined_at = now()
           WHERE id = $1`,
          [existingPart.rows[0].id, dto.qty],
        );
      } else {
        await tx.query(
          `INSERT INTO group_deal_participants (deal_id, customer_id, qty, status)
           VALUES ($1, $2, $3, 'Joined')`,
          [deal.id, customer.sub, dto.qty],
        );
      }

      const nextStatus: GroupDealStatus = nextQty >= Number(deal.min_qty) ? 'Successful' : 'Open';
      await tx.query(
        `UPDATE group_deals
         SET current_qty = $2, status = $3, updated_at = now()
         WHERE id = $1`,
        [deal.id, nextQty, nextStatus],
      );
    });

    return this.getDealById(dealId, customer.sub);
  }

  async leaveDeal(customer: AuthUser, dealId: string): Promise<GroupDealView> {
    await this.db.transaction(async (tx) => {
      await this.expirePastDeals(tx);

      const dealRes = await tx.query<{
        id: string;
        current_qty: number;
        status: GroupDealStatus;
      }>(
        'SELECT id, current_qty, status FROM group_deals WHERE id = $1 FOR UPDATE',
        [dealId],
      );
      const deal = dealRes.rows[0];
      if (!deal) {
        throw new NotFoundException('Group deal not found');
      }
      if (deal.status !== 'Open') {
        throw new ConflictException(
          `Cannot leave group deal once status is ${deal.status}`,
        );
      }

      const partRes = await tx.query<{ id: string; qty: number; status: string }>(
        `SELECT id, qty, status FROM group_deal_participants
         WHERE deal_id = $1 AND customer_id = $2 FOR UPDATE`,
        [deal.id, customer.sub],
      );
      const part = partRes.rows[0];
      if (!part || part.status !== 'Joined') {
        throw new NotFoundException('Active deal participation not found');
      }

      const nextQty = Math.max(0, Number(deal.current_qty) - Number(part.qty));
      await tx.query(`UPDATE group_deal_participants SET status = 'Left' WHERE id = $1`, [part.id]);
      await tx.query(
        `UPDATE group_deals SET current_qty = $2, updated_at = now() WHERE id = $1`,
        [deal.id, nextQty],
      );
    });

    return this.getDealById(dealId, customer.sub);
  }

  async cancelDeal(user: AuthUser, dealId: string): Promise<GroupDealView> {
    await this.db.transaction(async (tx) => {
      const dealRes = await tx.query<{ id: string; store_id: string; status: GroupDealStatus }>(
        'SELECT id, store_id, status FROM group_deals WHERE id = $1 FOR UPDATE',
        [dealId],
      );
      const deal = dealRes.rows[0];
      if (!deal) throw new NotFoundException('Group deal not found');
      if (deal.store_id !== user.storeId) {
        throw new ForbiddenException('You can only cancel your own store deals');
      }
      if (deal.status !== 'Open') {
        throw new ConflictException(`Only Open deals can be cancelled (current: ${deal.status})`);
      }

      await tx.query(`UPDATE group_deals SET status = 'Cancelled', updated_at = now() WHERE id = $1`, [deal.id]);
      await tx.query(
        `UPDATE group_deal_participants SET status = 'Refunded' WHERE deal_id = $1 AND status = 'Joined'`,
        [deal.id],
      );
    });

    return this.getDealById(dealId);
  }

  async checkoutSuccessfulDeal(
    customer: AuthUser,
    dealId: string,
    dto: CheckoutGroupDealDto,
  ): Promise<{ orderId: string; orderCode: string; total: number }> {
    const paymentMethod: PaymentMethod = dto.paymentMethod ?? 'COD';
    const paymentAuth = validateAndAuthorizePayment(paymentMethod, dto.paymentDetails);
    const requestedCoins = validateRequestedCoinBlock(dto.coinsToUse ?? 0);

    return this.db.transaction(async (tx) => {
      await this.expirePastDeals(tx);

      const dealRes = await tx.query<{
        id: string;
        store_id: string;
        product_id: string;
        deal_price: string | number;
        mode: OrderMode;
        status: GroupDealStatus;
      }>(
        'SELECT id, store_id, product_id, deal_price, mode, status FROM group_deals WHERE id = $1 FOR UPDATE',
        [dealId],
      );
      const deal = dealRes.rows[0];
      if (!deal) throw new NotFoundException('Group deal not found');
      if (deal.status !== 'Successful') {
        throw new ConflictException(
          'Deal checkout opens only after minimum participant quantity is reached (Successful).',
        );
      }

      const partRes = await tx.query<{
        id: string;
        qty: number;
        status: string;
        order_id: string | null;
      }>(
        `SELECT id, qty, status, order_id
         FROM group_deal_participants
         WHERE deal_id = $1 AND customer_id = $2
         FOR UPDATE`,
        [deal.id, customer.sub],
      );
      const part = partRes.rows[0];
      if (!part) throw new NotFoundException('You did not join this group deal');
      if (part.status === 'Converted' && part.order_id) {
        const existingOrd = await tx.query<{ id: string; order_code: string; total: string | number }>(
          'SELECT id, order_code, total FROM orders WHERE id = $1',
          [part.order_id],
        );
        if (existingOrd.rows[0]) {
          return {
            orderId: existingOrd.rows[0].id,
            orderCode: existingOrd.rows[0].order_code,
            total: Number(existingOrd.rows[0].total),
          };
        }
      }
      if (part.status !== 'Joined') {
        throw new ConflictException('Participation is no longer active');
      }

      if (deal.mode === 'Delivery' && (!dto.address || dto.address.trim().length < 5)) {
        throw new BadRequestException('Delivery address must be at least 5 characters');
      }

      const prodRes = await tx.query<{ id: string; name: string; variant: string }>(
        'SELECT id, name, variant FROM products WHERE id = $1 FOR UPDATE',
        [deal.product_id],
      );
      const prod = prodRes.rows[0];
      if (!prod) throw new NotFoundException('Deal product no longer exists');

      const reserveRes = await tx.query<{ reserved: boolean }>(
        'SELECT reserve_product_stock($1, $2) AS reserved',
        [prod.id, Number(part.qty)],
      );
      if (!reserveRes.rows[0]?.reserved) {
        throw new ConflictException(`Insufficient available stock for ${prod.name}`);
      }

      const unitDealPrice = Number(deal.deal_price);
      const gross = Math.round(unitDealPrice * Number(part.qty) * 100) / 100;

      let coinsApplied = 0;
      let discountRupees = 0;
      if (requestedCoins > 0) {
        await tx.query('SELECT id FROM profiles WHERE id = $1 FOR UPDATE', [customer.sub]);
        const balRes = await tx.query<{ balance: string | number }>(
          'SELECT COALESCE(SUM(points_delta), 0)::int AS balance FROM loyalty_ledger WHERE customer_id = $1',
          [customer.sub],
        );
        const bal = Number(balRes.rows[0]?.balance ?? 0);
        const resolved = resolveCoinRedemption(requestedCoins, bal, gross);
        coinsApplied = resolved.coinsApplied;
        discountRupees = resolved.discountRupees;
      }

      let deliveryFee = 0;
      if (deal.mode === 'Delivery') {
        const setRes = await tx.query<{ delivery_base_fee: string | number }>(
          'SELECT delivery_base_fee FROM platform_settings WHERE id = 1',
        );
        deliveryFee = Number(setRes.rows[0]?.delivery_base_fee ?? 25);
      }

      const total = Math.max(
        0,
        Math.round((gross + deliveryFee - discountRupees) * 100) / 100,
      );
      const addressText =
        deal.mode === 'Pickup'
          ? dto.address?.trim() || `Group Deal Counter Pickup (${customer.locality})`
          : dto.address!.trim();
      const orderCode = `GD-${randomInt(2000, 9999)}-${randomInt(10, 99)}`;

      const orderRes = await tx.query<{ id: string }>(
        `INSERT INTO orders (
           order_code, store_id, customer_id, total, discount_amount, coins_redeemed,
           delivery_fee, order_source, mode, address, payment_method, payment_status,
           payment_reference, status, idempotency_key
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'GROUP_DEAL', $8, $9, $10, $11, $12, 'Pending', $13)
         RETURNING id`,
        [
          orderCode,
          deal.store_id,
          customer.sub,
          total,
          discountRupees,
          coinsApplied,
          deliveryFee,
          deal.mode,
          addressText,
          paymentMethod,
          paymentAuth.paymentStatus,
          paymentAuth.paymentReference,
          dto.idempotencyKey?.trim() || null,
        ],
      );
      const orderId = orderRes.rows[0].id;

      await tx.query(
        `INSERT INTO order_items (order_id, product_id, product_name, variant, qty, unit_price)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [orderId, prod.id, prod.name, prod.variant, Number(part.qty), unitDealPrice],
      );

      if (coinsApplied > 0) {
        await tx.query(
          `INSERT INTO loyalty_ledger (customer_id, order_id, points_delta, kind, description)
           VALUES ($1, $2, $3, 'REDEEMED', $4)`,
          [
            customer.sub,
            orderId,
            -coinsApplied,
            `Applied ${coinsApplied} Loyalty Coins (₹${discountRupees} off) on Group Deal Order ${orderCode}`,
          ],
        );
      }

      await tx.query(
        `UPDATE group_deal_participants
         SET status = 'Converted', order_id = $2
         WHERE id = $1`,
        [part.id, orderId],
      );

      return { orderId, orderCode, total };
    });
  }
}
