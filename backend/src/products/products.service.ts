import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createClient } from '@supabase/supabase-js';
import { mkdirSync, writeFileSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { DatabaseService } from '../database/database.service';
import type { Region, StoreCategory } from '../common/types';
import { computePricingMetrics, PricingMetrics } from './pricing.util';
import { CreateProductDto, UpdateProductDto } from './products.dto';

export interface ProductView {
  id: string;
  storeId: string;
  storeName: string;
  storeLocality: string;
  storeRegion: Region;
  storePincode: string;
  storePhone: string | null;
  distanceKm: number;
  storeOffer: string | null;
  name: string;
  category: StoreCategory;
  variant: string;
  description: string;
  price: number;
  mrp: number;
  savingsAmount: number;
  stock: number;
  reserved: number;
  availableStock: number;
  lowStockThreshold: number;
  isLowStock: boolean;
  isOutOfStock: boolean;
  available: boolean;
  salesCount: number;
  imageUrl: string | null;
  updatedAt: string;
}

export interface ProductComparisonItem extends ProductView {
  storeRating: number;
  isExactVariantMatch: boolean;
  variantLabel: string;
  pickupAvailable: boolean;
  deliveryAvailable: boolean;
}

export interface ProductComparisonView {
  anchorProductName: string | null;
  anchorVariant: string | null;
  items: ProductComparisonItem[];
}

export interface ReverseSearchCandidate extends ProductView {
  confidenceLabel: 'High Match' | 'Likely Match' | 'Suggested Alternative';
}

export interface ReverseSearchView {
  providerConfigured: boolean;
  uploadedImageUrl: string | null;
  extractedKeywords: string[];
  fallbackRecommended: boolean;
  message: string;
  candidates: ReverseSearchCandidate[];
}

export interface VisionSearchAdapter {
  readonly providerConfigured: boolean;
  extractHints(filename?: string, userHint?: string): string[];
}

class LocalMetadataVisionAdapter implements VisionSearchAdapter {
  readonly providerConfigured = false;
  private readonly ignored = new Set([
    'jpg', 'jpeg', 'png', 'webp', 'svg', 'img', 'image', 'photo', 'pic', 'dsc', 'pxl', 'whatsapp', 'screenshot', 'file', 'upload',
  ]);

  extractHints(filename?: string, userHint?: string): string[] {
    const raw = `${userHint ?? ''} ${(filename ?? '').replace(/\.[^.]+$/, '')}`;
    const tokens = raw
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 2 && !this.ignored.has(t) && !/^\d+$/.test(t));
    return Array.from(new Set(tokens)).slice(0, 5);
  }
}

export interface RetailerProductView extends ProductView {
  costPrice: number;
  pricing: PricingMetrics;
}

export interface RetailerInventoryOverview {
  products: RetailerProductView[];
  totalSkus: number;
  inStockSkus: number;
  lowStockCount: number;
  outOfStockCount: number;
  totalInventorySalesValue: number;
  totalInventoryProfitValue: number;
  fastMovers: RetailerProductView[];
  slowMovers: RetailerProductView[];
}

interface ProductRow extends Record<string, unknown> {
  id: string;
  store_id: string;
  store_name: string;
  store_locality: string;
  store_region: Region;
  store_pincode: string;
  store_phone: string | null;
  distance_km: string | number;
  store_offer: string | null;
  name: string;
  category: StoreCategory;
  variant: string;
  description: string;
  cost_price: string | number;
  price: string | number;
  mrp: string | number;
  stock: number;
  reserved: number;
  low_stock_threshold: number;
  sales_count: number;
  available: boolean;
  image_url: string | null;
  updated_at: string | Date;
}

const DEFAULT_CATEGORY_IMAGE: Record<StoreCategory, string> = {
  Grocery: '/assets/products/grocery-rice.svg',
  Pharma: '/assets/products/pharma-tablets.svg',
  Hardware: '/assets/products/hardware-lock.svg',
  Clothing: '/assets/products/clothing-kurta.svg',
  Electronics: '/assets/products/electronics-bulb.svg',
  Other: '/assets/products/other-stationery.svg',
};

@Injectable()
export class ProductsService {
  private readonly visionAdapter: VisionSearchAdapter = new LocalMetadataVisionAdapter();

  constructor(private readonly db: DatabaseService) {}

  private mapPublicProduct(row: ProductRow): ProductView {
    const stock = Number(row.stock);
    const reserved = Number(row.reserved);
    const availableStock = Math.max(0, stock - reserved);
    const threshold = Number(row.low_stock_threshold);
    const price = Number(row.price);
    const mrp = Number(row.mrp);
    const isOutOfStock = !row.available || availableStock <= 0;

    return {
      id: row.id,
      storeId: row.store_id,
      storeName: row.store_name,
      storeLocality: row.store_locality,
      storeRegion: row.store_region ?? 'Bangalore City',
      storePincode: row.store_pincode,
      storePhone: row.store_phone ?? null,
      distanceKm: Number(row.distance_km),
      storeOffer: row.store_offer,
      name: row.name,
      category: row.category,
      variant: row.variant,
      description: row.description,
      price,
      mrp,
      savingsAmount: Math.max(0, Math.round((mrp - price) * 100) / 100),
      stock,
      reserved,
      availableStock,
      lowStockThreshold: threshold,
      isLowStock: !isOutOfStock && availableStock <= threshold,
      isOutOfStock,
      available: Boolean(row.available),
      salesCount: Number(row.sales_count),
      imageUrl: row.image_url,
      updatedAt:
        row.updated_at instanceof Date
          ? row.updated_at.toISOString()
          : new Date(row.updated_at ?? Date.now()).toISOString(),
    };
  }

  private mapRetailerProduct(row: ProductRow): RetailerProductView {
    const base = this.mapPublicProduct(row);
    const costPrice = Number(row.cost_price);
    return {
      ...base,
      costPrice,
      pricing: computePricingMetrics(costPrice, base.price, base.mrp, base.availableStock),
    };
  }

  async listPublicProducts(filters: {
    search?: string;
    category?: string;
    region?: string;
    locality?: string;
    pincode?: string;
    storeId?: string;
    inStockOnly?: boolean;
  }): Promise<ProductView[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters.category && filters.category !== 'All') {
      params.push(filters.category);
      conditions.push(`p.category = $${params.length}`);
    }
    if (filters.region && filters.region !== 'All') {
      params.push(filters.region);
      conditions.push(`s.region = $${params.length}`);
    }
    if (filters.locality && filters.locality !== 'All' && filters.locality.trim()) {
      params.push(`%${filters.locality.trim()}%`);
      conditions.push(`s.locality ILIKE $${params.length}`);
    }
    if (filters.pincode && filters.pincode.trim()) {
      params.push(filters.pincode.trim());
      conditions.push(`s.pincode = $${params.length}`);
    }
    if (filters.storeId) {
      params.push(filters.storeId);
      conditions.push(`p.store_id = $${params.length}`);
    }
    if (filters.search && filters.search.trim()) {
      params.push(`%${filters.search.trim()}%`);
      conditions.push(
        `(p.name ILIKE $${params.length} OR p.description ILIKE $${params.length} OR s.name ILIKE $${params.length} OR p.category ILIKE $${params.length})`,
      );
    }
    if (filters.inStockOnly) {
      conditions.push('p.available = true AND (p.stock - p.reserved) > 0');
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const res = await this.db.query<ProductRow>(
      `SELECT p.*, s.name AS store_name, s.locality AS store_locality, s.region AS store_region,
              s.pincode AS store_pincode, s.phone AS store_phone, s.distance_km, s.offer AS store_offer
       FROM products p
       JOIN stores s ON s.id = p.store_id
       ${where}
       ORDER BY (p.available = true AND (p.stock - p.reserved) > 0) DESC, s.distance_km ASC, p.name ASC`,
      params,
    );
    return res.rows.map((r) => this.mapPublicProduct(r));
  }

  async nearbyRadar(
    search?: string,
    category?: string,
    region?: string,
    locality?: string,
    pincode?: string,
  ): Promise<ProductView[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (category && category !== 'All') {
      params.push(category);
      conditions.push(`p.category = $${params.length}`);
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
      conditions.push(
        `(p.name ILIKE $${params.length} OR p.variant ILIKE $${params.length} OR s.locality ILIKE $${params.length} OR s.region ILIKE $${params.length})`,
      );
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const res = await this.db.query<ProductRow>(
      `SELECT p.*, s.name AS store_name, s.locality AS store_locality, s.region AS store_region,
              s.pincode AS store_pincode, s.phone AS store_phone, s.distance_km, s.offer AS store_offer
       FROM products p
       JOIN stores s ON s.id = p.store_id
       ${where}
       ORDER BY s.distance_km ASC, (p.stock - p.reserved) DESC, p.price ASC`,
      params,
    );
    return res.rows.map((r) => this.mapPublicProduct(r));
  }

  async compareProducts(filters: {
    search?: string;
    productId?: string;
    region?: string;
    locality?: string;
    pincode?: string;
    includeOutOfStock?: boolean;
    sort?: 'lowest_price' | 'nearest' | 'highest_stock' | 'rating';
  }): Promise<ProductComparisonView> {
    let anchorProductName: string | null = null;
    let anchorVariant: string | null = null;
    let searchTerm = filters.search?.trim() || '';

    if (filters.productId) {
      const anchorRes = await this.db.query<{ name: string; variant: string }>(
        'SELECT name, variant FROM products WHERE id = $1',
        [filters.productId],
      );
      if (anchorRes.rows[0]) {
        anchorProductName = anchorRes.rows[0].name;
        anchorVariant = anchorRes.rows[0].variant;
        if (!searchTerm) {
          searchTerm = anchorProductName.split(/\s+/).slice(0, 2).join(' ');
        }
      }
    }

    const candidates = await this.listPublicProducts({
      search: searchTerm || undefined,
      region: filters.region,
      locality: filters.locality,
      pincode: filters.pincode,
      inStockOnly: !filters.includeOutOfStock,
    });

    const ratingsRes = await this.db.query<{
      store_id: string;
      avg_rating: string | number | null;
    }>(
      `SELECT s.id AS store_id, ROUND(AVG(f.rating)::numeric, 1) AS avg_rating
       FROM stores s
       LEFT JOIN feedback f ON f.profile_id = s.owner_id
       GROUP BY s.id`,
    );
    const ratingMap = new Map<string, number>();
    for (const row of ratingsRes.rows) {
      ratingMap.set(row.store_id, Number(row.avg_rating ?? 4.8));
    }

    const normalizedAnchorVariant = anchorVariant?.toLowerCase().trim() ?? null;
    const normalizedAnchorName = anchorProductName?.toLowerCase().trim() ?? null;

    const items: ProductComparisonItem[] = candidates.map((p) => {
      const isExactVariantMatch = normalizedAnchorVariant
        ? p.variant.toLowerCase().trim() === normalizedAnchorVariant &&
          (!normalizedAnchorName || p.name.toLowerCase().includes(normalizedAnchorName.split(' ')[0]))
        : true;
      return {
        ...p,
        storeRating: ratingMap.get(p.storeId) || 4.8,
        isExactVariantMatch,
        variantLabel:
          normalizedAnchorVariant && !isExactVariantMatch
            ? `Variant differs: ${p.variant}`
            : `Pack: ${p.variant}`,
        pickupAvailable: true,
        deliveryAvailable: true,
      };
    });

    const sortMode = filters.sort ?? 'lowest_price';
    items.sort((a, b) => {
      if (sortMode === 'nearest') return a.distanceKm - b.distanceKm;
      if (sortMode === 'highest_stock') return b.availableStock - a.availableStock;
      if (sortMode === 'rating') return b.storeRating - a.storeRating;
      return a.price - b.price;
    });

    return {
      anchorProductName,
      anchorVariant,
      items,
    };
  }

  async reverseSearch(params: {
    file?: {
      originalname: string;
      mimetype: string;
      buffer: Buffer;
      size: number;
    };
    hint?: string;
    region?: string;
    locality?: string;
  }): Promise<ReverseSearchView> {
    let uploadedImageUrl: string | null = null;
    if (params.file) {
      const uploaded = await this.uploadImage(params.file);
      uploadedImageUrl = uploaded.imageUrl;
    }

    const keywords = this.visionAdapter.extractHints(
      params.file?.originalname,
      params.hint,
    );

    if (keywords.length === 0) {
      return {
        providerConfigured: this.visionAdapter.providerConfigured,
        uploadedImageUrl,
        extractedKeywords: [],
        fallbackRecommended: true,
        message:
          'Visual AI provider is not configured in demo mode. Enter a product keyword/brand hint or broadcast via Find It For Me.',
        candidates: [],
      };
    }

    const allInArea = await this.listPublicProducts({
      region: params.region,
      locality: params.locality,
      inStockOnly: false,
    });

    const scored: Array<{ score: number; product: ProductView }> = [];
    for (const prod of allInArea) {
      const haystack = `${prod.name} ${prod.category} ${prod.variant} ${prod.description}`.toLowerCase();
      let hits = 0;
      for (const kw of keywords) {
        if (haystack.includes(kw)) {
          hits += 1;
        }
      }
      if (hits > 0) {
        scored.push({ score: hits, product: prod });
      }
    }

    scored.sort((a, b) => b.score - a.score || a.product.distanceKm - b.product.distanceKm);
    const candidates: ReverseSearchCandidate[] = scored.slice(0, 8).map((entry) => ({
      ...entry.product,
      confidenceLabel:
        entry.score >= 2
          ? 'High Match'
          : entry.product.availableStock > 0
            ? 'Likely Match'
            : 'Suggested Alternative',
    }));

    return {
      providerConfigured: this.visionAdapter.providerConfigured,
      uploadedImageUrl,
      extractedKeywords: keywords,
      fallbackRecommended: candidates.length === 0,
      message:
        candidates.length > 0
          ? `Matched ${candidates.length} local item${candidates.length === 1 ? '' : 's'} using image metadata/keywords (${keywords.join(', ')}). Confirm the exact match below.`
          : `No direct match found for "${keywords.join(', ')}". Try entering the item name directly or use Find It For Me.`,
      candidates,
    };
  }

  async getRetailerInventory(storeId: string | undefined): Promise<RetailerInventoryOverview> {
    if (!storeId) {
      throw new BadRequestException('Retailer store not found');
    }
    const res = await this.db.query<ProductRow>(
      `SELECT p.*, s.name AS store_name, s.locality AS store_locality, s.region AS store_region,
              s.pincode AS store_pincode, s.phone AS store_phone, s.distance_km, s.offer AS store_offer
       FROM products p
       JOIN stores s ON s.id = p.store_id
       WHERE p.store_id = $1
       ORDER BY p.created_at DESC, p.name ASC`,
      [storeId],
    );
    const products = res.rows.map((r) => this.mapRetailerProduct(r));

    const outOfStockCount = products.filter((p) => p.isOutOfStock).length;
    const lowStockCount = products.filter((p) => p.isLowStock).length;
    const inStockSkus = products.length - outOfStockCount;
    const totalInventorySalesValue = Math.round(
      products.reduce((sum, p) => sum + p.pricing.totalSalesValue, 0) * 100,
    ) / 100;
    const totalInventoryProfitValue = Math.round(
      products.reduce((sum, p) => sum + p.pricing.totalProfitValue, 0) * 100,
    ) / 100;

    const bySalesDesc = [...products].sort((a, b) => b.salesCount - a.salesCount);
    const bySalesAsc = [...products].sort((a, b) => a.salesCount - b.salesCount);

    return {
      products,
      totalSkus: products.length,
      inStockSkus,
      lowStockCount,
      outOfStockCount,
      totalInventorySalesValue,
      totalInventoryProfitValue,
      fastMovers: bySalesDesc.slice(0, 3),
      slowMovers: bySalesAsc.slice(0, 3),
    };
  }

  async createProduct(
    storeId: string | undefined,
    dto: CreateProductDto,
  ): Promise<RetailerProductView> {
    if (!storeId) {
      throw new BadRequestException('Retailer store not found');
    }
    if (dto.mrp < dto.price) {
      throw new BadRequestException('MRP must be greater than or equal to selling price');
    }

    const inserted = await this.db.query<{ id: string }>(
      `INSERT INTO products (
         store_id, name, category, variant, description,
         cost_price, price, mrp, stock, reserved, low_stock_threshold, available, image_url
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 0, $10, $11, $12)
       RETURNING id`,
      [
        storeId,
        dto.name.trim(),
        dto.category,
        dto.variant?.trim() || '1 unit',
        dto.description?.trim() || '',
        dto.costPrice,
        dto.price,
        dto.mrp,
        dto.stock,
        dto.lowStockThreshold ?? 5,
        dto.available ?? true,
        dto.imageUrl?.trim() || DEFAULT_CATEGORY_IMAGE[dto.category],
      ],
    );

    return this.getRetailerProductById(storeId, inserted.rows[0].id);
  }

  private async getRetailerProductById(
    storeId: string,
    productId: string,
  ): Promise<RetailerProductView> {
    const res = await this.db.query<ProductRow>(
      `SELECT p.*, s.name AS store_name, s.locality AS store_locality, s.region AS store_region,
              s.pincode AS store_pincode, s.phone AS store_phone, s.distance_km, s.offer AS store_offer
       FROM products p
       JOIN stores s ON s.id = p.store_id
       WHERE p.id = $1`,
      [productId],
    );
    const row = res.rows[0];
    if (!row) {
      throw new NotFoundException('Product not found');
    }
    if (row.store_id !== storeId) {
      throw new ForbiddenException('You can only modify products belonging to your own store');
    }
    return this.mapRetailerProduct(row);
  }

  async updateProduct(
    storeId: string | undefined,
    productId: string,
    dto: UpdateProductDto,
  ): Promise<RetailerProductView> {
    if (!storeId) {
      throw new BadRequestException('Retailer store not found');
    }
    const existing = await this.getRetailerProductById(storeId, productId);

    const nextPrice = dto.price ?? existing.price;
    const nextMrp = dto.mrp ?? existing.mrp;
    if (nextMrp < nextPrice) {
      throw new BadRequestException('MRP must be greater than or equal to selling price');
    }
    if (dto.stock !== undefined && dto.stock < existing.reserved) {
      throw new ConflictException(
        `Cannot reduce stock below currently reserved quantity (${existing.reserved})`,
      );
    }

    const fields: string[] = [];
    const values: unknown[] = [];

    const addField = (col: string, val: unknown) => {
      values.push(val);
      fields.push(`${col} = $${values.length}`);
    };

    if (dto.name !== undefined) addField('name', dto.name.trim());
    if (dto.category !== undefined) addField('category', dto.category);
    if (dto.variant !== undefined) addField('variant', dto.variant.trim() || '1 unit');
    if (dto.description !== undefined) addField('description', dto.description.trim());
    if (dto.costPrice !== undefined) addField('cost_price', dto.costPrice);
    if (dto.price !== undefined) addField('price', dto.price);
    if (dto.mrp !== undefined) addField('mrp', dto.mrp);
    if (dto.stock !== undefined) addField('stock', dto.stock);
    if (dto.lowStockThreshold !== undefined) addField('low_stock_threshold', dto.lowStockThreshold);
    if (dto.available !== undefined) addField('available', dto.available);
    if (dto.imageUrl !== undefined) addField('image_url', dto.imageUrl.trim() || null);

    if (fields.length > 0) {
      fields.push('updated_at = now()');
      values.push(productId, storeId);
      await this.db.query(
        `UPDATE products SET ${fields.join(', ')}
         WHERE id = $${values.length - 1} AND store_id = $${values.length}`,
        values,
      );
    }

    return this.getRetailerProductById(storeId, productId);
  }

  async deleteProduct(storeId: string | undefined, productId: string): Promise<{ deleted: true }> {
    if (!storeId) {
      throw new BadRequestException('Retailer store not found');
    }
    const existing = await this.getRetailerProductById(storeId, productId);
    if (existing.reserved > 0) {
      throw new ConflictException(
        'Cannot delete a product with active reserved orders. Mark unavailable instead.',
      );
    }
    await this.db.query('DELETE FROM products WHERE id = $1 AND store_id = $2', [
      productId,
      storeId,
    ]);
    return { deleted: true };
  }

  async uploadImage(file: {
    originalname: string;
    mimetype: string;
    buffer: Buffer;
    size: number;
  }): Promise<{ imageUrl: string; storage: 'supabase' | 'local' }> {
    const allowedMime = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];
    if (!allowedMime.includes(file.mimetype)) {
      throw new BadRequestException('Only PNG, JPEG, WEBP, or SVG images are supported');
    }
    if (file.size > 2 * 1024 * 1024) {
      throw new BadRequestException('Image file must be 2 MB or smaller');
    }

    const ext = extname(file.originalname) || '.png';
    const fileName = `${randomUUID()}${ext}`;

    const supabaseUrl = process.env.SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const bucket = process.env.SUPABASE_STORAGE_BUCKET || 'product-images';

    if (supabaseUrl && serviceRoleKey && !supabaseUrl.includes('YOUR_PROJECT_REF')) {
      const supabase = createClient(supabaseUrl, serviceRoleKey);
      const { error } = await supabase.storage
        .from(bucket)
        .upload(fileName, file.buffer, { contentType: file.mimetype, upsert: true });
      if (!error) {
        const { data } = supabase.storage.from(bucket).getPublicUrl(fileName);
        return { imageUrl: data.publicUrl, storage: 'supabase' };
      }
    }

    const uploadDir = resolve(process.cwd(), 'uploads');
    mkdirSync(uploadDir, { recursive: true });
    writeFileSync(resolve(uploadDir, fileName), file.buffer);
    return { imageUrl: `/uploads/${fileName}`, storage: 'local' };
  }
}
