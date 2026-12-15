import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import type { AuthUser, RequestStatus, StoreCategory } from '../common/types';
import { CreateReplyDto, CreateRequestDto } from './requests.dto';

export interface RequestReplyView {
  id: string;
  requestId: string;
  storeId: string;
  storeName: string;
  storeLocality: string;
  distanceKm: number;
  quotedPrice: number;
  availableQty: number;
  message: string;
  selectedByCustomer: boolean;
  createdAt: string;
}

export interface FindRequestView {
  id: string;
  customerId: string;
  customerName: string;
  itemName: string;
  category: StoreCategory;
  locality: string;
  notes: string;
  status: RequestStatus;
  createdAt: string;
  replies: RequestReplyView[];
}

interface RequestRow extends Record<string, unknown> {
  id: string;
  customer_id: string;
  customer_name: string;
  item_name: string;
  category: StoreCategory;
  locality: string;
  notes: string;
  status: RequestStatus;
  created_at: string | Date;
}

interface ReplyRow extends Record<string, unknown> {
  id: string;
  request_id: string;
  store_id: string;
  store_name: string;
  store_locality: string;
  distance_km: string | number;
  quoted_price: string | number;
  available_qty: number;
  message: string;
  selected_by_customer: boolean;
  created_at: string | Date;
}

@Injectable()
export class RequestsService {
  constructor(private readonly db: DatabaseService) {}

  private toIso(d: string | Date): string {
    return d instanceof Date ? d.toISOString() : new Date(d).toISOString();
  }

  async listRequests(user: AuthUser): Promise<FindRequestView[]> {
    const params: unknown[] = [];
    let whereClause = '';
    if (user.role === 'customer') {
      params.push(user.sub);
      whereClause = 'WHERE r.customer_id = $1';
    }

    const reqRes = await this.db.query<RequestRow>(
      `SELECT r.*, p.name AS customer_name
       FROM requests r
       JOIN profiles p ON p.id = r.customer_id
       ${whereClause}
       ORDER BY r.created_at DESC`,
      params,
    );

    if (reqRes.rows.length === 0) {
      return [];
    }

    const reqIds = reqRes.rows.map((r) => r.id);
    const repRes = await this.db.query<ReplyRow>(
      `SELECT rr.*, s.name AS store_name, s.locality AS store_locality, s.distance_km
       FROM request_replies rr
       JOIN stores s ON s.id = rr.store_id
       WHERE rr.request_id = ANY($1::uuid[])
       ORDER BY rr.selected_by_customer DESC, rr.quoted_price ASC`,
      [reqIds],
    );

    const repliesMap = new Map<string, RequestReplyView[]>();
    for (const rr of repRes.rows) {
      const list = repliesMap.get(rr.request_id) ?? [];
      list.push({
        id: rr.id,
        requestId: rr.request_id,
        storeId: rr.store_id,
        storeName: rr.store_name,
        storeLocality: rr.store_locality,
        distanceKm: Number(rr.distance_km),
        quotedPrice: Number(rr.quoted_price),
        availableQty: Number(rr.available_qty),
        message: rr.message,
        selectedByCustomer: Boolean(rr.selected_by_customer),
        createdAt: this.toIso(rr.created_at),
      });
      repliesMap.set(rr.request_id, list);
    }

    return reqRes.rows.map((r) => ({
      id: r.id,
      customerId: r.customer_id,
      customerName: r.customer_name,
      itemName: r.item_name,
      category: r.category,
      locality: r.locality,
      notes: r.notes,
      status: r.status,
      createdAt: this.toIso(r.created_at),
      replies: repliesMap.get(r.id) ?? [],
    }));
  }

  async createRequest(customer: AuthUser, dto: CreateRequestDto): Promise<FindRequestView[]> {
    await this.db.query(
      `INSERT INTO requests (customer_id, item_name, category, locality, notes)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        customer.sub,
        dto.itemName.trim(),
        dto.category,
        customer.locality,
        dto.notes?.trim() || '',
      ],
    );
    return this.listRequests(customer);
  }

  async addReply(
    retailer: AuthUser,
    requestId: string,
    dto: CreateReplyDto,
  ): Promise<FindRequestView[]> {
    if (!retailer.storeId) {
      throw new BadRequestException('Retailer store not found');
    }
    const reqCheck = await this.db.query<{ id: string }>(
      'SELECT id FROM requests WHERE id = $1',
      [requestId],
    );
    if (reqCheck.rowCount === 0) {
      throw new NotFoundException('Request not found');
    }

    await this.db.query(
      `INSERT INTO request_replies (request_id, store_id, quoted_price, available_qty, message)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (request_id, store_id)
       DO UPDATE SET
         quoted_price = EXCLUDED.quoted_price,
         available_qty = EXCLUDED.available_qty,
         message = EXCLUDED.message`,
      [
        requestId,
        retailer.storeId,
        dto.quotedPrice,
        dto.availableQty,
        dto.message?.trim() || 'In stock now at our shop counter.',
      ],
    );

    return this.listRequests(retailer);
  }

  async selectReply(
    customer: AuthUser,
    requestId: string,
    replyId: string,
  ): Promise<FindRequestView[]> {
    await this.db.transaction(async (tx) => {
      const reqRes = await tx.query<{ id: string; customer_id: string }>(
        'SELECT id, customer_id FROM requests WHERE id = $1 FOR UPDATE',
        [requestId],
      );
      const reqRow = reqRes.rows[0];
      if (!reqRow) {
        throw new NotFoundException('Request not found');
      }
      if (reqRow.customer_id !== customer.sub) {
        throw new ForbiddenException('You can only accept replies for your own requests');
      }

      const repRes = await tx.query<{ id: string }>(
        'SELECT id FROM request_replies WHERE id = $1 AND request_id = $2',
        [replyId, requestId],
      );
      if (repRes.rowCount === 0) {
        throw new NotFoundException('Reply not found for this request');
      }

      await tx.query(
        'UPDATE request_replies SET selected_by_customer = (id = $2) WHERE request_id = $1',
        [requestId, replyId],
      );
      await tx.query(
        `UPDATE requests SET status = 'Fulfilled' WHERE id = $1`,
        [requestId],
      );
    });

    return this.listRequests(customer);
  }
}
