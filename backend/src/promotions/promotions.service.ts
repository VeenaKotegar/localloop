import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import type { AuthUser, CampaignType, PromotionStatus, Region } from '../common/types';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { CreatePromotionDto, UpdatePromotionDto } from './promotions.dto';

export interface PromotionView {
  id: string;
  storeId: string;
  storeName: string;
  storeLocality: string;
  storePhone: string | null;
  brandId: string | null;
  brandName: string | null;
  productId: string | null;
  productName: string | null;
  title: string;
  description: string;
  bannerUrl: string | null;
  campaignType: CampaignType;
  targetRegion: Region | 'All';
  targetLocality: string;
  targetPincode: string;
  budget: number;
  startsAt: string;
  endsAt: string;
  status: PromotionStatus;
  impressions: number;
  clicks: number;
  createdAt: string;
}

interface PromotionRow extends Record<string, unknown> {
  id: string;
  store_id: string;
  store_name: string;
  store_locality: string;
  store_phone: string | null;
  brand_id: string | null;
  brand_name: string | null;
  product_id: string | null;
  product_name: string | null;
  title: string;
  description: string;
  banner_url: string | null;
  campaign_type: CampaignType;
  target_region: Region | 'All';
  target_locality: string;
  target_pincode: string;
  budget: string | number;
  starts_at: string | Date;
  ends_at: string | Date;
  status: PromotionStatus;
  impressions: number;
  clicks: number;
  created_at: string | Date;
}

@Injectable()
export class PromotionsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly subscriptionsService: SubscriptionsService,
  ) {}

  private toIso(v: string | Date): string {
    return v instanceof Date ? v.toISOString() : new Date(v).toISOString();
  }

  private mapRow(row: PromotionRow): PromotionView {
    return {
      id: row.id,
      storeId: row.store_id,
      storeName: row.store_name,
      storeLocality: row.store_locality,
      storePhone: row.store_phone ?? null,
      brandId: row.brand_id,
      brandName: row.brand_name ?? null,
      productId: row.product_id,
      productName: row.product_name ?? null,
      title: row.title,
      description: row.description,
      bannerUrl: row.banner_url,
      campaignType: row.campaign_type,
      targetRegion: row.target_region,
      targetLocality: row.target_locality,
      targetPincode: row.target_pincode,
      budget: Number(row.budget),
      startsAt: this.toIso(row.starts_at),
      endsAt: this.toIso(row.ends_at),
      status: row.status,
      impressions: Number(row.impressions),
      clicks: Number(row.clicks),
      createdAt: this.toIso(row.created_at),
    };
  }

  private async expireAndPromoteSchedules(): Promise<void> {
    await this.db.query(
      `UPDATE promotions
       SET status = 'Completed', updated_at = now()
       WHERE status IN ('Active', 'Scheduled') AND ends_at < now()`,
    );
    await this.db.query(
      `UPDATE promotions
       SET status = 'Active', updated_at = now()
       WHERE status = 'Scheduled' AND starts_at <= now() AND ends_at >= now()`,
    );
  }

  async listEligible(filters: {
    region?: string;
    locality?: string;
    pincode?: string;
  }): Promise<PromotionView[]> {
    await this.expireAndPromoteSchedules();

    const conditions: string[] = [
      `pr.status = 'Active'`,
      `pr.starts_at <= now()`,
      `pr.ends_at >= now()`,
    ];
    const params: unknown[] = [];

    if (filters.region && filters.region !== 'All') {
      params.push(filters.region);
      conditions.push(`(pr.target_region = 'All' OR pr.target_region = $${params.length})`);
    }
    if (filters.locality && filters.locality !== 'All' && filters.locality.trim()) {
      params.push(`%${filters.locality.trim()}%`);
      conditions.push(
        `(pr.target_locality = '' OR pr.target_locality ILIKE $${params.length} OR s.locality ILIKE $${params.length})`,
      );
    }
    if (filters.pincode && filters.pincode.trim()) {
      params.push(filters.pincode.trim());
      conditions.push(
        `(pr.target_pincode = '' OR pr.target_pincode = $${params.length})`,
      );
    }

    const res = await this.db.query<PromotionRow>(
      `SELECT pr.*, s.name AS store_name, s.locality AS store_locality, s.phone AS store_phone,
              b.name AS brand_name, p.name AS product_name
       FROM promotions pr
       JOIN stores s ON s.id = pr.store_id
       LEFT JOIN brands b ON b.id = pr.brand_id
       LEFT JOIN products p ON p.id = pr.product_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY pr.budget DESC, pr.created_at DESC`,
      params,
    );
    return res.rows.map((r) => this.mapRow(r));
  }

  async listMine(storeId: string | undefined): Promise<PromotionView[]> {
    if (!storeId) {
      throw new BadRequestException('Retailer store not found');
    }
    await this.expireAndPromoteSchedules();

    const res = await this.db.query<PromotionRow>(
      `SELECT pr.*, s.name AS store_name, s.locality AS store_locality, s.phone AS store_phone,
              b.name AS brand_name, p.name AS product_name
       FROM promotions pr
       JOIN stores s ON s.id = pr.store_id
       LEFT JOIN brands b ON b.id = pr.brand_id
       LEFT JOIN products p ON p.id = pr.product_id
       WHERE pr.store_id = $1
       ORDER BY pr.created_at DESC`,
      [storeId],
    );
    return res.rows.map((r) => this.mapRow(r));
  }

  async create(user: AuthUser, dto: CreatePromotionDto): Promise<PromotionView> {
    if (!user.storeId) {
      throw new BadRequestException('Retailer store not found');
    }
    const startsAt = dto.startsAt ? new Date(dto.startsAt) : new Date();
    const endsAt = new Date(dto.endsAt);
    if (endsAt <= startsAt) {
      throw new BadRequestException('Campaign end date must be after start date');
    }

    const brandRes = await this.db.query<{ id: string }>(
      'SELECT id FROM brands WHERE owner_id = $1',
      [user.sub],
    );
    const brandId = brandRes.rows[0]?.id ?? null;

    if (dto.productId) {
      const prodCheck = await this.db.query<{ store_id: string }>(
        'SELECT store_id FROM products WHERE id = $1',
        [dto.productId],
      );
      if (!prodCheck.rows[0] || prodCheck.rows[0].store_id !== user.storeId) {
        throw new ForbiddenException('Promoted product must belong to your store');
      }
    }

    const inserted = await this.db.query<{ id: string }>(
      `INSERT INTO promotions (
         store_id, brand_id, product_id, title, description, banner_url,
         campaign_type, target_region, target_locality, target_pincode,
         budget, starts_at, ends_at, status
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::timestamptz, $13::timestamptz, 'Draft')
       RETURNING id`,
      [
        user.storeId,
        brandId,
        dto.productId ?? null,
        dto.title.trim(),
        dto.description?.trim() ?? '',
        dto.bannerUrl?.trim() || null,
        dto.campaignType,
        dto.targetRegion,
        dto.targetLocality?.trim() ?? '',
        dto.targetPincode?.trim() ?? '',
        dto.budget ?? 0,
        startsAt.toISOString(),
        endsAt.toISOString(),
      ],
    );
    return this.getById(inserted.rows[0].id);
  }

  async update(
    user: AuthUser,
    promotionId: string,
    dto: UpdatePromotionDto,
  ): Promise<PromotionView> {
    const existing = await this.getById(promotionId);
    if (existing.storeId !== user.storeId) {
      throw new ForbiddenException('You can only edit your own store campaigns');
    }

    const fields: string[] = [];
    const values: unknown[] = [];
    const addField = (col: string, val: unknown) => {
      values.push(val);
      fields.push(`${col} = $${values.length}`);
    };

    if (dto.title !== undefined) addField('title', dto.title.trim());
    if (dto.description !== undefined) addField('description', dto.description.trim());
    if (dto.bannerUrl !== undefined) addField('banner_url', dto.bannerUrl.trim() || null);
    if (dto.targetRegion !== undefined) addField('target_region', dto.targetRegion);
    if (dto.targetLocality !== undefined) addField('target_locality', dto.targetLocality.trim());
    if (dto.targetPincode !== undefined) addField('target_pincode', dto.targetPincode.trim());
    if (dto.budget !== undefined) addField('budget', dto.budget);
    if (dto.startsAt !== undefined) addField('starts_at', dto.startsAt);
    if (dto.endsAt !== undefined) addField('ends_at', dto.endsAt);

    if (fields.length > 0) {
      fields.push('updated_at = now()');
      values.push(promotionId);
      await this.db.query(
        `UPDATE promotions SET ${fields.join(', ')} WHERE id = $${values.length}`,
        values,
      );
    }
    return this.getById(promotionId);
  }

  async submit(user: AuthUser, promotionId: string): Promise<PromotionView> {
    if (!user.storeId) {
      throw new BadRequestException('Retailer store not found');
    }
    const existing = await this.getById(promotionId);
    if (existing.storeId !== user.storeId) {
      throw new ForbiddenException('You can only publish your own store campaigns');
    }

    const entitlements = await this.subscriptionsService.getStoreEntitlements(user.storeId);
    const activeCountRes = await this.db.query<{ cnt: string | number }>(
      `SELECT COUNT(*)::int AS cnt FROM promotions
       WHERE store_id = $1 AND status IN ('Active', 'Scheduled') AND id <> $2`,
      [user.storeId, promotionId],
    );
    const activeCount = Number(activeCountRes.rows[0]?.cnt ?? 0);
    if (activeCount >= entitlements.maxActivePromotions) {
      throw new ConflictException(
        `Your ${entitlements.tier} plan allows up to ${entitlements.maxActivePromotions} active promotion(s). Upgrade in Subscriptions or pause another campaign.`,
      );
    }

    const nextStatus: PromotionStatus =
      new Date(existing.startsAt).getTime() > Date.now() ? 'Scheduled' : 'Active';

    await this.db.query(
      `UPDATE promotions SET status = $2, updated_at = now() WHERE id = $1`,
      [promotionId, nextStatus],
    );
    return this.getById(promotionId);
  }

  async pause(user: AuthUser, promotionId: string): Promise<PromotionView> {
    const existing = await this.getById(promotionId);
    if (existing.storeId !== user.storeId) {
      throw new ForbiddenException('You can only pause your own store campaigns');
    }
    await this.db.query(
      `UPDATE promotions SET status = 'Paused', updated_at = now() WHERE id = $1`,
      [promotionId],
    );
    return this.getById(promotionId);
  }

  async recordClick(promotionId: string): Promise<{ clicks: number }> {
    const res = await this.db.query<{ clicks: number }>(
      `UPDATE promotions SET clicks = clicks + 1 WHERE id = $1 AND status = 'Active' RETURNING clicks`,
      [promotionId],
    );
    if (!res.rows[0]) {
      throw new NotFoundException('Active promotion not found');
    }
    return { clicks: Number(res.rows[0].clicks) };
  }

  private async getById(id: string): Promise<PromotionView> {
    const res = await this.db.query<PromotionRow>(
      `SELECT pr.*, s.name AS store_name, s.locality AS store_locality, s.phone AS store_phone,
              b.name AS brand_name, p.name AS product_name
       FROM promotions pr
       JOIN stores s ON s.id = pr.store_id
       LEFT JOIN brands b ON b.id = pr.brand_id
       LEFT JOIN products p ON p.id = pr.product_id
       WHERE pr.id = $1`,
      [id],
    );
    if (!res.rows[0]) {
      throw new NotFoundException('Promotion campaign not found');
    }
    return this.mapRow(res.rows[0]);
  }
}
