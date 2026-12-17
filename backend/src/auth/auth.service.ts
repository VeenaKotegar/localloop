import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { randomBytes } from 'node:crypto';
import { DatabaseService } from '../database/database.service';
import { hashPin, verifyPin } from '../common/password.util';
import { validateAndAuthorizePayment } from '../orders/payment.util';
import type {
  AuthUser,
  DbRunner,
  PaymentMethod,
  Region,
  SubscriptionPeriod,
  SubscriptionTier,
  UserRole,
} from '../common/types';
import { LoginDto, RegisterCustomerDto, RegisterRetailerDto } from './auth.dto';

interface ProfileRow extends Record<string, unknown> {
  id: string;
  role: UserRole;
  name: string;
  phone: string;
  pincode: string;
  locality: string;
  region: Region;
  referral_code: string | null;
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
      referralCode: row.referral_code ?? undefined,
      storeId: row.store_id ?? undefined,
      storeName: row.store_name ?? undefined,
    };
  }

  private async signResponse(row: ProfileRow): Promise<AuthResponse> {
    const user = this.toAuthUser(row);
    const accessToken = await this.jwtService.signAsync(user);
    return { accessToken, user };
  }

  private async generateCustomerReferralCode(
    runner: DbRunner,
    rawName: string,
  ): Promise<string> {
    const prefix =
      rawName
        .toUpperCase()
        .replace(/[^A-Z]/g, '')
        .slice(0, 6) || 'USER';

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const suffix = randomBytes(2).toString('hex').toUpperCase();
      const candidate = `LOOP-${prefix}-${suffix}`;
      const exists = await runner.query<{ id: string }>(
        'SELECT id FROM profiles WHERE UPPER(referral_code) = $1 LIMIT 1',
        [candidate],
      );
      if (exists.rowCount === 0) {
        return candidate;
      }
    }
    return `LOOP-${randomBytes(4).toString('hex').toUpperCase()}`;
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
    const inviteCode = dto.referralCode?.trim().toUpperCase() ?? '';

    const row = await this.db.transaction(async (tx) => {
      let referrer: { id: string; referral_code: string } | null = null;
      if (inviteCode.length > 0) {
        const refRes = await tx.query<{
          id: string;
          role: UserRole;
          referral_code: string | null;
        }>(
          'SELECT id, role, referral_code FROM profiles WHERE UPPER(referral_code) = $1',
          [inviteCode],
        );
        const found = refRes.rows[0];
        if (!found || found.role !== 'customer' || !found.referral_code) {
          throw new BadRequestException('Invalid invite or referral code');
        }
        referrer = { id: found.id, referral_code: found.referral_code };
      }

      const personalCode = await this.generateCustomerReferralCode(tx, dto.name);
      const inserted = await tx.query<ProfileRow>(
        `INSERT INTO profiles (role, name, phone, pincode, locality, region, referral_code, pin_hash)
         VALUES ('customer', $1, $2, $3, $4, $5, $6, $7)
         RETURNING id, role, name, phone, pincode, locality, region, referral_code, pin_hash,
                   NULL::text AS store_id, NULL::text AS store_name`,
        [
          dto.name.trim(),
          dto.phone,
          dto.pincode,
          dto.locality.trim(),
          region,
          personalCode,
          pinHash,
        ],
      );
      const createdProfile = inserted.rows[0];

      if (referrer) {
        await tx.query(
          `INSERT INTO customer_referrals (referrer_id, referee_id, code_used, status)
           VALUES ($1, $2, $3, 'Registered')`,
          [referrer.id, createdProfile.id, referrer.referral_code],
        );
      }

      return createdProfile;
    });

    return this.signResponse(row);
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
        referral_code: string | null;
        pin_hash: string;
      }>(
        `INSERT INTO profiles (role, name, phone, pincode, locality, region, pin_hash)
         VALUES ('retailer', $1, $2, $3, $4, $5, $6)
         RETURNING id, role, name, phone, pincode, locality, region, referral_code, pin_hash`,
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

      const requestedPlanCode = dto.planCode?.trim() || 'free-starter';
      const planRes = await tx.query<{
        id: string;
        name: string;
        tier: SubscriptionTier;
        billing_period: SubscriptionPeriod;
        price: string | number;
        duration_months: number;
      }>(
        `SELECT id, name, tier, billing_period, price, duration_months
         FROM subscription_plans
         WHERE code = $1 AND active = true`,
        [requestedPlanCode],
      );
      const selectedPlan = planRes.rows[0];
      if (!selectedPlan) {
        throw new NotFoundException(`Subscription plan "${requestedPlanCode}" not found`);
      }

      const planPrice = Number(selectedPlan.price);
      const method: PaymentMethod = dto.paymentMethod ?? 'UPI';
      if (planPrice > 0) {
        validateAndAuthorizePayment(method, dto.paymentDetails);
      }

      let endsAtSql: string | null = null;
      if (selectedPlan.tier !== 'Free') {
        const end = new Date();
        end.setMonth(end.getMonth() + Number(selectedPlan.duration_months));
        endsAtSql = end.toISOString();
      }

      const subRes = await tx.query<{ id: string }>(
        `INSERT INTO retailer_subscriptions (
           store_id, owner_id, plan_id, plan_name_snapshot, tier, billing_period,
           price_snapshot, status, auto_renew, starts_at, ends_at
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'Active', true, now(), $8::timestamptz)
         RETURNING id`,
        [
          store.id,
          profile.id,
          selectedPlan.id,
          selectedPlan.name,
          selectedPlan.tier,
          selectedPlan.billing_period,
          planPrice,
          endsAtSql,
        ],
      );
      const subscriptionId = subRes.rows[0].id;

      if (planPrice > 0) {
        const invoiceCode = `INV-${randomBytes(3).toString('hex').toUpperCase()}`;
        await tx.query(
          `INSERT INTO subscription_invoices (
             subscription_id, store_id, invoice_code, amount, status, due_at, paid_at
           ) VALUES ($1, $2, $3, $4, 'SimulatedPaid', now(), now())`,
          [subscriptionId, store.id, invoiceCode, planPrice],
        );
      }

      await tx.query(
        `INSERT INTO subscription_events (subscription_id, event_type, description)
         VALUES ($1, 'ACTIVATED', $2)`,
        [
          subscriptionId,
          `Activated ${selectedPlan.name} (${selectedPlan.billing_period}, ₹${planPrice}) during shop registration`,
        ],
      );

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
      `SELECT p.id, p.role, p.name, p.phone, p.pincode, p.locality, p.region, p.referral_code, p.pin_hash,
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
      `SELECT p.id, p.role, p.name, p.phone, p.pincode, p.locality, p.region, p.referral_code, p.pin_hash,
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
      `SELECT p.id, p.role, p.name, p.phone, p.pincode, p.locality, p.region, p.referral_code, p.pin_hash,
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
