import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import type { Region, StoreCategory } from '../common/types';

export interface SavedProductItemView {
  savedId: string;
  savedAt: string;
  productId: string;
  name: string;
  variant: string;
  category: StoreCategory;
  price: number;
  mrp: number;
  storeId: string;
  storeName: string;
  storeLocality: string;
  storeRegion: Region;
  availableStock: number;
  available: boolean;
  isUnavailable: boolean;
  imageUrl: string | null;
}

export interface RecentSearchView {
  id: string;
  query: string;
  category: string;
  region: string;
  locality: string;
  createdAt: string;
}

export interface SavedDiscoveryOverview {
  savedProducts: SavedProductItemView[];
  recentSearches: RecentSearchView[];
}

interface SavedRow extends Record<string, unknown> {
  saved_id: string;
  saved_at: string | Date;
  product_id: string;
  name: string;
  variant: string;
  category: StoreCategory;
  price: string | number;
  mrp: string | number;
  stock: number;
  reserved: number;
  available: boolean;
  image_url: string | null;
  store_id: string;
  store_name: string;
  store_locality: string;
  store_region: Region;
}

interface RecentSearchRow extends Record<string, unknown> {
  id: string;
  query: string;
  category: string;
  region: string;
  locality: string;
  created_at: string | Date;
}

@Injectable()
export class SavedService {
  constructor(private readonly db: DatabaseService) {}

  async getOverview(customerId: string): Promise<SavedDiscoveryOverview> {
    const [savedRes, searchesRes] = await Promise.all([
      this.db.query<SavedRow>(
        `SELECT sp.id AS saved_id, sp.created_at AS saved_at,
                p.id AS product_id, p.name, p.variant, p.category,
                p.price, p.mrp, p.stock, p.reserved, p.available, p.image_url,
                s.id AS store_id, s.name AS store_name, s.locality AS store_locality, s.region AS store_region
         FROM customer_saved_products sp
         JOIN products p ON p.id = sp.product_id
         JOIN stores s ON s.id = p.store_id
         WHERE sp.customer_id = $1
         ORDER BY sp.created_at DESC`,
        [customerId],
      ),
      this.db.query<RecentSearchRow>(
        `SELECT id, query, category, region, locality, created_at
         FROM customer_recent_searches
         WHERE customer_id = $1
         ORDER BY created_at DESC
         LIMIT 12`,
        [customerId],
      ),
    ]);

    return {
      savedProducts: savedRes.rows.map((r) => {
        const availableStock = Math.max(0, Number(r.stock) - Number(r.reserved));
        return {
          savedId: r.saved_id,
          savedAt:
            r.saved_at instanceof Date
              ? r.saved_at.toISOString()
              : new Date(r.saved_at).toISOString(),
          productId: r.product_id,
          name: r.name,
          variant: r.variant,
          category: r.category,
          price: Number(r.price),
          mrp: Number(r.mrp),
          storeId: r.store_id,
          storeName: r.store_name,
          storeLocality: r.store_locality,
          storeRegion: r.store_region,
          availableStock,
          available: Boolean(r.available),
          isUnavailable: !r.available || availableStock <= 0,
          imageUrl: r.image_url,
        };
      }),
      recentSearches: searchesRes.rows.map((s) => ({
        id: s.id,
        query: s.query,
        category: s.category,
        region: s.region,
        locality: s.locality,
        createdAt:
          s.created_at instanceof Date
            ? s.created_at.toISOString()
            : new Date(s.created_at).toISOString(),
      })),
    };
  }

  async saveProduct(customerId: string, productId: string): Promise<SavedDiscoveryOverview> {
    const exists = await this.db.query<{ id: string }>(
      'SELECT id FROM products WHERE id = $1',
      [productId],
    );
    if (!exists.rows[0]) {
      throw new NotFoundException('Product not found');
    }

    await this.db.query(
      `INSERT INTO customer_saved_products (customer_id, product_id)
       VALUES ($1, $2)
       ON CONFLICT (customer_id, product_id) DO NOTHING`,
      [customerId, productId],
    );
    return this.getOverview(customerId);
  }

  async removeSavedProduct(customerId: string, productId: string): Promise<SavedDiscoveryOverview> {
    await this.db.query(
      'DELETE FROM customer_saved_products WHERE customer_id = $1 AND product_id = $2',
      [customerId, productId],
    );
    return this.getOverview(customerId);
  }

  async recordSearch(
    customerId: string,
    payload: { query: string; category?: string; region?: string; locality?: string },
  ): Promise<RecentSearchView[]> {
    const cleanQuery = payload.query.trim();
    const category = payload.category?.trim() || 'All';
    const region = payload.region?.trim() || 'All';
    const locality = payload.locality?.trim() || '';

    // Avoid consecutive duplicates while preserving latest search order
    await this.db.query(
      `DELETE FROM customer_recent_searches
       WHERE customer_id = $1 AND LOWER(query) = LOWER($2) AND category = $3 AND region = $4`,
      [customerId, cleanQuery, category, region],
    );

    await this.db.query(
      `INSERT INTO customer_recent_searches (customer_id, query, category, region, locality)
       VALUES ($1, $2, $3, $4, $5)`,
      [customerId, cleanQuery, category, region, locality],
    );

    const overview = await this.getOverview(customerId);
    return overview.recentSearches;
  }

  async clearRecentSearches(customerId: string): Promise<{ cleared: true }> {
    await this.db.query('DELETE FROM customer_recent_searches WHERE customer_id = $1', [
      customerId,
    ]);
    return { cleared: true };
  }
}
