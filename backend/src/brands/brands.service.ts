import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import type { AuthUser, Region, StoreCategory } from '../common/types';
import { AddBrandLocationDto, UpsertBrandDto } from './brands.dto';

export interface BrandLocationView {
  id: string;
  brandId: string;
  storeId: string | null;
  branchName: string;
  region: Region;
  locality: string;
  pincode: string;
  phone: string | null;
  status: string;
}

export interface BrandProfileView {
  id: string;
  ownerId: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  description: string;
  category: StoreCategory;
  contactPhone: string | null;
  websiteUrl: string | null;
  status: string;
  locations: BrandLocationView[];
}

interface BrandRow extends Record<string, unknown> {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  description: string;
  category: StoreCategory;
  contact_phone: string | null;
  website_url: string | null;
  status: string;
}

interface BrandLocationRow extends Record<string, unknown> {
  id: string;
  brand_id: string;
  store_id: string | null;
  branch_name: string;
  region: Region;
  locality: string;
  pincode: string;
  phone: string | null;
  status: string;
}

@Injectable()
export class BrandsService {
  constructor(private readonly db: DatabaseService) {}

  private toSlug(name: string, suffix: string): string {
    const base = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    return `${base || 'brand'}-${suffix.slice(0, 6)}`;
  }

  private async hydrate(rows: BrandRow[]): Promise<BrandProfileView[]> {
    if (rows.length === 0) return [];
    const ids = rows.map((r) => r.id);
    const locRes = await this.db.query<BrandLocationRow>(
      `SELECT id, brand_id, store_id, branch_name, region, locality, pincode, phone, status
       FROM brand_locations
       WHERE brand_id = ANY($1::uuid[])
       ORDER BY created_at ASC`,
      [ids],
    );
    const byBrand = new Map<string, BrandLocationView[]>();
    for (const l of locRes.rows) {
      const list = byBrand.get(l.brand_id) ?? [];
      list.push({
        id: l.id,
        brandId: l.brand_id,
        storeId: l.store_id,
        branchName: l.branch_name,
        region: l.region,
        locality: l.locality,
        pincode: l.pincode,
        phone: l.phone,
        status: l.status,
      });
      byBrand.set(l.brand_id, list);
    }

    return rows.map((b) => ({
      id: b.id,
      ownerId: b.owner_id,
      name: b.name,
      slug: b.slug,
      logoUrl: b.logo_url,
      description: b.description,
      category: b.category,
      contactPhone: b.contact_phone,
      websiteUrl: b.website_url,
      status: b.status,
      locations: byBrand.get(b.id) ?? [],
    }));
  }

  async listPublicBrands(): Promise<BrandProfileView[]> {
    const res = await this.db.query<BrandRow>(
      `SELECT * FROM brands WHERE status = 'Active' ORDER BY created_at DESC`,
    );
    return this.hydrate(res.rows);
  }

  async getMyBrand(ownerId: string): Promise<BrandProfileView | null> {
    const res = await this.db.query<BrandRow>(
      'SELECT * FROM brands WHERE owner_id = $1',
      [ownerId],
    );
    if (!res.rows[0]) return null;
    const list = await this.hydrate(res.rows);
    return list[0] ?? null;
  }

  async upsertMyBrand(user: AuthUser, dto: UpsertBrandDto): Promise<BrandProfileView> {
    const existingRes = await this.db.query<BrandRow>(
      'SELECT * FROM brands WHERE owner_id = $1',
      [user.sub],
    );

    if (existingRes.rows[0]) {
      await this.db.query(
        `UPDATE brands
         SET name = $2,
             description = $3,
             category = $4,
             logo_url = COALESCE($5, logo_url),
             contact_phone = $6,
             website_url = $7,
             updated_at = now()
         WHERE owner_id = $1`,
        [
          user.sub,
          dto.name.trim(),
          dto.description?.trim() ?? '',
          dto.category,
          dto.logoUrl !== undefined ? dto.logoUrl.trim() || null : null,
          dto.contactPhone?.trim() || null,
          dto.websiteUrl?.trim() || null,
        ],
      );
    } else {
      const slug = this.toSlug(dto.name.trim(), user.sub);
      const created = await this.db.query<{ id: string }>(
        `INSERT INTO brands (owner_id, name, slug, logo_url, description, category, contact_phone, website_url)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id`,
        [
          user.sub,
          dto.name.trim(),
          slug,
          dto.logoUrl?.trim() || null,
          dto.description?.trim() ?? '',
          dto.category,
          dto.contactPhone?.trim() || user.phone,
          dto.websiteUrl?.trim() || null,
        ],
      );
      if (user.storeId) {
        await this.db.query(
          `INSERT INTO brand_locations (brand_id, store_id, branch_name, region, locality, pincode, phone)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (brand_id, branch_name, pincode) DO NOTHING`,
          [
            created.rows[0].id,
            user.storeId,
            user.storeName || dto.name.trim(),
            user.region ?? 'Bangalore City',
            user.locality,
            user.pincode,
            dto.contactPhone?.trim() || user.phone,
          ],
        );
      }
    }

    const mine = await this.getMyBrand(user.sub);
    if (!mine) {
      throw new NotFoundException('Brand could not be loaded');
    }
    return mine;
  }

  async addBranchLocation(
    user: AuthUser,
    dto: AddBrandLocationDto,
  ): Promise<BrandProfileView> {
    const brand = await this.getMyBrand(user.sub);
    if (!brand) {
      throw new BadRequestException('Save your Brand Profile before adding branch locations');
    }

    try {
      await this.db.query(
        `INSERT INTO brand_locations (brand_id, store_id, branch_name, region, locality, pincode, phone)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          brand.id,
          user.storeId ?? null,
          dto.branchName.trim(),
          dto.region,
          dto.locality.trim(),
          dto.pincode.trim(),
          dto.phone?.trim() || user.phone,
        ],
      );
    } catch {
      throw new ConflictException('A branch with that name and pincode already exists under your brand');
    }

    const updated = await this.getMyBrand(user.sub);
    return updated!;
  }

  async removeBranchLocation(user: AuthUser, locationId: string): Promise<BrandProfileView> {
    const brand = await this.getMyBrand(user.sub);
    if (!brand) {
      throw new NotFoundException('Brand profile not found');
    }
    await this.db.query(
      'DELETE FROM brand_locations WHERE id = $1 AND brand_id = $2',
      [locationId, brand.id],
    );
    const updated = await this.getMyBrand(user.sub);
    return updated!;
  }
}
