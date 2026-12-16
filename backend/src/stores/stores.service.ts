import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { UpdateStoreDto } from './stores.dto';
import type { Region, StoreCategory } from '../common/types';

export interface LocationEntryView {
  region: Region;
  locality: string;
  pincode: string;
  storeCount: number;
}

export interface LocationsCatalogView {
  regions: Region[];
  locations: LocationEntryView[];
}

export interface StoreSummaryView {
  id: string;
  name: string;
  category: StoreCategory;
  locality: string;
  region: Region;
  pincode: string;
  distanceKm: number;
  phone: string | null;
  offer: string | null;
  isStoreOfDay: boolean;
  productCount: number;
  inStockCount: number;
}

export interface MarketplaceSummary {
  liveShopsCount: number;
  availableItemsCount: number;
  bangaloreCityShops: number;
  bengaluruRuralShops: number;
  featuredLocality: string;
  storeOfTheDay: StoreSummaryView | null;
}

interface StoreRow extends Record<string, unknown> {
  id: string;
  name: string;
  category: StoreCategory;
  locality: string;
  region: Region;
  pincode: string;
  distance_km: string | number;
  phone: string | null;
  offer: string | null;
  is_store_of_day: boolean;
  product_count: string | number;
  in_stock_count: string | number;
}

@Injectable()
export class StoresService {
  constructor(private readonly db: DatabaseService) {}

  private mapStore(row: StoreRow): StoreSummaryView {
    return {
      id: row.id,
      name: row.name,
      category: row.category,
      locality: row.locality,
      region: row.region ?? 'Bangalore City',
      pincode: row.pincode,
      distanceKm: Number(row.distance_km),
      phone: row.phone,
      offer: row.offer,
      isStoreOfDay: Boolean(row.is_store_of_day),
      productCount: Number(row.product_count ?? 0),
      inStockCount: Number(row.in_stock_count ?? 0),
    };
  }

  async listStores(
    category?: string,
    region?: string,
    locality?: string,
    pincode?: string,
    search?: string,
  ): Promise<StoreSummaryView[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (category && category !== 'All') {
      params.push(category);
      conditions.push(`s.category = $${params.length}`);
    }
    if (region && region !== 'All') {
      params.push(region);
      conditions.push(`s.region = $${params.length}`);
    }
    if (locality && locality !== 'All' && locality.trim()) {
      params.push(`%${locality.trim()}%`);
      conditions.push(`s.locality ILIKE $${params.length}`);
    }
    if (pincode && pincode.trim()) {
      params.push(pincode.trim());
      conditions.push(`s.pincode = $${params.length}`);
    }
    if (search && search.trim()) {
      params.push(`%${search.trim()}%`);
      conditions.push(`(s.name ILIKE $${params.length} OR s.locality ILIKE $${params.length} OR COALESCE(s.offer, '') ILIKE $${params.length})`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const res = await this.db.query<StoreRow>(
      `SELECT s.id, s.name, s.category, s.locality, s.region, s.pincode, s.distance_km,
              s.phone, s.offer, s.is_store_of_day,
              COUNT(p.id)::int AS product_count,
              COUNT(p.id) FILTER (WHERE p.available = true AND (p.stock - p.reserved) > 0)::int AS in_stock_count
       FROM stores s
       LEFT JOIN products p ON p.store_id = s.id
       ${whereClause}
       GROUP BY s.id
       ORDER BY s.is_store_of_day DESC, s.distance_km ASC, s.name ASC`,
      params,
    );

    return res.rows.map((r) => this.mapStore(r));
  }

  async getMarketplaceSummary(): Promise<MarketplaceSummary> {
    const stores = await this.listStores();
    const totalAvailable = stores.reduce((sum, s) => sum + s.inStockCount, 0);
    const storeOfTheDay = stores.find((s) => s.isStoreOfDay) ?? stores[0] ?? null;

    return {
      liveShopsCount: stores.length,
      availableItemsCount: totalAvailable,
      bangaloreCityShops: stores.filter((s) => s.region === 'Bangalore City').length,
      bengaluruRuralShops: stores.filter((s) => s.region === 'Bengaluru Rural').length,
      featuredLocality: storeOfTheDay?.locality ?? 'Indiranagar, Bangalore City',
      storeOfTheDay,
    };
  }

  async getLocationsCatalog(): Promise<LocationsCatalogView> {
    const res = await this.db.query<{
      region: Region;
      locality: string;
      pincode: string;
      store_count: string | number;
    }>(
      `SELECT region, locality, pincode, COUNT(*)::int AS store_count
       FROM stores
       GROUP BY region, locality, pincode
       ORDER BY region ASC, locality ASC, pincode ASC`,
    );

    const regionsSet = new Set<Region>(['Bangalore City', 'Bengaluru Rural']);
    const locations: LocationEntryView[] = res.rows.map((r) => {
      regionsSet.add(r.region);
      return {
        region: r.region,
        locality: r.locality,
        pincode: r.pincode,
        storeCount: Number(r.store_count),
      };
    });

    return {
      regions: Array.from(regionsSet),
      locations,
    };
  }

  async getStoreById(storeId: string): Promise<StoreSummaryView> {
    const res = await this.db.query<StoreRow>(
      `SELECT s.id, s.name, s.category, s.locality, s.region, s.pincode, s.distance_km,
              s.phone, s.offer, s.is_store_of_day,
              COUNT(p.id)::int AS product_count,
              COUNT(p.id) FILTER (WHERE p.available = true AND (p.stock - p.reserved) > 0)::int AS in_stock_count
       FROM stores s
       LEFT JOIN products p ON p.store_id = s.id
       WHERE s.id = $1
       GROUP BY s.id`,
      [storeId],
    );
    const row = res.rows[0];
    if (!row) {
      throw new NotFoundException('Store not found');
    }
    return this.mapStore(row);
  }

  async updateMyStore(storeId: string | undefined, dto: UpdateStoreDto): Promise<StoreSummaryView> {
    if (!storeId) {
      throw new BadRequestException('Retailer profile has no linked store');
    }

    await this.db.transaction(async (tx) => {
      if (dto.isStoreOfDay === true) {
        await tx.query('UPDATE stores SET is_store_of_day = false WHERE id <> $1', [storeId]);
      }

      const fields: string[] = [];
      const values: unknown[] = [];

      if (dto.name !== undefined) {
        values.push(dto.name.trim());
        fields.push(`name = $${values.length}`);
      }
      if (dto.locality !== undefined) {
        values.push(dto.locality.trim());
        fields.push(`locality = $${values.length}`);
      }
      if (dto.region !== undefined) {
        values.push(dto.region);
        fields.push(`region = $${values.length}`);
      }
      if (dto.offer !== undefined) {
        values.push(dto.offer ? dto.offer.trim() : null);
        fields.push(`offer = $${values.length}`);
      }
      if (dto.distanceKm !== undefined) {
        values.push(dto.distanceKm);
        fields.push(`distance_km = $${values.length}`);
      }
      if (dto.isStoreOfDay !== undefined) {
        values.push(dto.isStoreOfDay);
        fields.push(`is_store_of_day = $${values.length}`);
      }

      if (fields.length > 0) {
        values.push(storeId);
        await tx.query(
          `UPDATE stores SET ${fields.join(', ')} WHERE id = $${values.length}`,
          values,
        );
      }
    });

    return this.getStoreById(storeId);
  }
}
