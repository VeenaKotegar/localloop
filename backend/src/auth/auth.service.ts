import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { DatabaseService } from '../database/database.service';
import { hashPin, verifyPin } from '../common/password.util';
import type { AuthUser, Region, UserRole } from '../common/types';
import { LoginDto, RegisterCustomerDto, RegisterRetailerDto } from './auth.dto';

interface ProfileRow extends Record<string, unknown> {
  id: string;
  role: UserRole;
  name: string;
  phone: string;
  pincode: string;
  locality: string;
  region: Region;
  pin_hash: string;
  store_id: string | null;
  store_name: string | null;
}

export interface AuthResponse {
  accessToken: string;
  user: AuthUser;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly db: DatabaseService,
    private readonly jwtService: JwtService,
  ) {}

  private toAuthUser(row: ProfileRow): AuthUser {
    return {
      sub: row.id,
      role: row.role,
      name: row.name,
      phone: row.phone,
      pincode: row.pincode,
      locality: row.locality,
      region: row.region ?? 'Bangalore City',
      storeId: row.store_id ?? undefined,
      storeName: row.store_name ?? undefined,
    };
  }

  private async signResponse(row: ProfileRow): Promise<AuthResponse> {
    const user = this.toAuthUser(row);
    const accessToken = await this.jwtService.signAsync(user);
    return { accessToken, user };
  }

  async registerCustomer(dto: RegisterCustomerDto): Promise<AuthResponse> {
    const existing = await this.db.query<{ id: string }>(
      'SELECT id FROM profiles WHERE phone = $1',
      [dto.phone],
    );
    if (existing.rowCount > 0) {
      throw new ConflictException('A user with this phone number is already registered');
    }

    const pinHash = hashPin(dto.pin);
    const region: Region = dto.region ?? 'Bangalore City';
    const inserted = await this.db.query<ProfileRow>(
      `INSERT INTO profiles (role, name, phone, pincode, locality, region, pin_hash)
       VALUES ('customer', $1, $2, $3, $4, $5, $6)
       RETURNING id, role, name, phone, pincode, locality, region, pin_hash, NULL::text AS store_id, NULL::text AS store_name`,
      [dto.name.trim(), dto.phone, dto.pincode, dto.locality.trim(), region, pinHash],
    );

    return this.signResponse(inserted.rows[0]);
  }

  async registerRetailer(dto: RegisterRetailerDto): Promise<AuthResponse> {
    const existing = await this.db.query<{ id: string }>(
      'SELECT id FROM profiles WHERE phone = $1',
      [dto.phone],
    );
    if (existing.rowCount > 0) {
      throw new ConflictException('A user with this phone number is already registered');
    }

    const pinHash = hashPin(dto.pin);
    const region: Region = dto.region ?? 'Bangalore City';

    const row = await this.db.transaction(async (tx) => {
      const profileRes = await tx.query<{
        id: string;
        role: UserRole;
        name: string;
        phone: string;
        pincode: string;
        locality: string;
        region: Region;
        pin_hash: string;
      }>(
        `INSERT INTO profiles (role, name, phone, pincode, locality, region, pin_hash)
         VALUES ('retailer', $1, $2, $3, $4, $5, $6)
         RETURNING id, role, name, phone, pincode, locality, region, pin_hash`,
        [dto.name.trim(), dto.phone, dto.pincode, dto.locality.trim(), region, pinHash],
      );
      const profile = profileRes.rows[0];

      const storeRes = await tx.query<{ id: string; name: string }>(
        `INSERT INTO stores (owner_id, name, category, locality, region, pincode, distance_km, phone, offer)
         VALUES ($1, $2, $3, $4, $5, $6, 0.50, $7, $8)
         RETURNING id, name`,
        [
          profile.id,
          dto.storeName.trim(),
          dto.storeCategory,
          dto.locality.trim(),
          region,
          dto.pincode,
          dto.phone,
          dto.offer?.trim() || null,
        ],
      );
      const store = storeRes.rows[0];

      const combined: ProfileRow = {
        ...profile,
        store_id: store.id,
        store_name: store.name,
      };
      return combined;
    });

    return this.signResponse(row);
  }

  async login(dto: LoginDto): Promise<AuthResponse> {
    const res = await this.db.query<ProfileRow>(
      `SELECT p.id, p.role, p.name, p.phone, p.pincode, p.locality, p.region, p.pin_hash,
              s.id::text AS store_id, s.name AS store_name
       FROM profiles p
       LEFT JOIN stores s ON s.owner_id = p.id
       WHERE p.phone = $1`,
      [dto.phone],
    );
    const user = res.rows[0];
    if (!user || !verifyPin(dto.pin, user.pin_hash)) {
      throw new UnauthorizedException('Invalid phone number or PIN');
    }
    if (dto.role && user.role !== dto.role) {
      throw new UnauthorizedException(
        `This account is registered as a ${user.role}, not a ${dto.role}`,
      );
    }
    return this.signResponse(user);
  }

  async demoLogin(role: UserRole): Promise<AuthResponse> {
    const res = await this.db.query<ProfileRow>(
      `SELECT p.id, p.role, p.name, p.phone, p.pincode, p.locality, p.region, p.pin_hash,
              s.id::text AS store_id, s.name AS store_name
       FROM profiles p
       LEFT JOIN stores s ON s.owner_id = p.id
       WHERE p.role = $1 AND p.is_demo = true
       ORDER BY p.created_at ASC
       LIMIT 1`,
      [role],
    );
    const user = res.rows[0];
    if (!user) {
      throw new NotFoundException(`Demo ${role} account not found. Reset demo data first.`);
    }
    return this.signResponse(user);
  }

  async getProfile(userId: string): Promise<AuthUser> {
    const res = await this.db.query<ProfileRow>(
      `SELECT p.id, p.role, p.name, p.phone, p.pincode, p.locality, p.region, p.pin_hash,
              s.id::text AS store_id, s.name AS store_name
       FROM profiles p
       LEFT JOIN stores s ON s.owner_id = p.id
       WHERE p.id = $1`,
      [userId],
    );
    const row = res.rows[0];
    if (!row) {
      throw new NotFoundException('Profile not found');
    }
    return this.toAuthUser(row);
  }
}
