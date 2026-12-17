import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { DatabaseService } from '../database/database.service';
import type {
  DbRunner,
  ReceivedReferralView,
  ReferralInviteView,
  ReferralStatus,
  ReferralValidationView,
  UserRole,
} from '../common/types';

export interface LoyaltyRewardView {
  id: string;
  title: string;
  description: string;
  pointsCost: number;
  discountValue: number;
}

export interface LoyaltyLedgerEntryView {
  id: string;
  pointsDelta: number;
  kind: 'EARNED' | 'REDEEMED' | 'ADJUSTED';
  description: string;
  createdAt: string;
}

export interface LoyaltyPassportView {
  pointsBalance: number;
  totalEarned: number;
  totalRedeemed: number;
  completedSpend: number;
  referralCode: string | null;
  hasEligibleFirstOrder: boolean;
  receivedReferral: ReceivedReferralView | null;
  invitedReferrals: ReferralInviteView[];
  rewards: LoyaltyRewardView[];
  ledger: LoyaltyLedgerEntryView[];
}

export interface RedeemResult {
  voucherCode: string;
  reward: LoyaltyRewardView;
  passport: LoyaltyPassportView;
}

interface RewardRow extends Record<string, unknown> {
  id: string;
  title: string;
  description: string;
  points_cost: number;
  discount_value: string | number;
}

interface LedgerRow extends Record<string, unknown> {
  id: string;
  points_delta: number;
  kind: 'EARNED' | 'REDEEMED' | 'ADJUSTED';
  description: string;
  created_at: string | Date;
}

interface InvitedReferralRow extends Record<string, unknown> {
  id: string;
  referee_name: string;
  code_used: string;
  status: ReferralStatus;
  referee_bonus_coins: number;
  referrer_bonus_coins: number;
  awarded_at: string | Date | null;
  created_at: string | Date;
}

interface ReceivedReferralRow extends Record<string, unknown> {
  referrer_name: string;
  code_used: string;
  status: ReferralStatus;
  referee_bonus_coins: number;
}

@Injectable()
export class LoyaltyService {
  constructor(private readonly db: DatabaseService) {}

  private toIso(value: string | Date | null): string | null {
    if (!value) return null;
    return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
  }

  async validateReferralCode(rawCode: string): Promise<ReferralValidationView> {
    const clean = rawCode.trim().toUpperCase();
    if (clean.length < 4 || clean.length > 32) {
      return {
        valid: false,
        code: clean,
        referrerName: null,
        maxBonusCoins: 200,
        message: 'Enter a valid invite code (4–32 characters)',
      };
    }

    const res = await this.db.query<{
      id: string;
      name: string;
      role: UserRole;
      referral_code: string | null;
    }>(
      `SELECT id, name, role, referral_code
       FROM profiles
       WHERE UPPER(referral_code) = $1
       LIMIT 1`,
      [clean],
    );
    const found = res.rows[0];
    if (!found || found.role !== 'customer' || !found.referral_code) {
      return {
        valid: false,
        code: clean,
        referrerName: null,
        maxBonusCoins: 200,
        message: `Invite code "${clean}" was not found`,
      };
    }

    return {
      valid: true,
      code: found.referral_code,
      referrerName: found.name,
      maxBonusCoins: 200,
      message: `Valid invite from ${found.name} — earn up to 200 Coins (worth ₹20 on ₹200+) on your 1st Completed order!`,
    };
  }

  private async buildPassport(
    runner: DbRunner,
    customerId: string,
  ): Promise<LoyaltyPassportView> {
    const [profileRes, priorOrderRes, receivedRes, invitedRes, ledgerRes, spendRes, rewardsRes] =
      await Promise.all([
        runner.query<{ referral_code: string | null }>(
          'SELECT referral_code FROM profiles WHERE id = $1',
          [customerId],
        ),
        runner.query<{ cnt: number }>(
          `SELECT COUNT(*)::int AS cnt
           FROM orders
           WHERE customer_id = $1 AND status IN ('Pending', 'Accepted', 'Ready', 'Completed')`,
          [customerId],
        ),
        runner.query<ReceivedReferralRow>(
          `SELECT p.name AS referrer_name, cr.code_used, cr.status, cr.referee_bonus_coins
           FROM customer_referrals cr
           JOIN profiles p ON p.id = cr.referrer_id
           WHERE cr.referee_id = $1
           LIMIT 1`,
          [customerId],
        ),
        runner.query<InvitedReferralRow>(
          `SELECT cr.id, p.name AS referee_name, cr.code_used, cr.status,
                  cr.referee_bonus_coins, cr.referrer_bonus_coins, cr.awarded_at, cr.created_at
           FROM customer_referrals cr
           JOIN profiles p ON p.id = cr.referee_id
           WHERE cr.referrer_id = $1
           ORDER BY cr.created_at DESC`,
          [customerId],
        ),
        runner.query<LedgerRow>(
          `SELECT id, points_delta, kind, description, created_at
           FROM loyalty_ledger
           WHERE customer_id = $1
           ORDER BY created_at DESC`,
          [customerId],
        ),
        runner.query<{ total_spent: string | number }>(
          `SELECT COALESCE(SUM(total), 0)::numeric AS total_spent
           FROM orders
           WHERE customer_id = $1 AND status = 'Completed'`,
          [customerId],
        ),
        runner.query<RewardRow>(
          `SELECT id, title, description, points_cost, discount_value
           FROM loyalty_rewards
           WHERE active = true
           ORDER BY points_cost ASC`,
        ),
      ]);

    let totalEarned = 0;
    let totalRedeemed = 0;
    let pointsBalance = 0;

    for (const row of ledgerRes.rows) {
      const delta = Number(row.points_delta);
      pointsBalance += delta;
      if (delta > 0) totalEarned += delta;
      if (delta < 0) totalRedeemed += Math.abs(delta);
    }

    const priorCount = Number(priorOrderRes.rows[0]?.cnt ?? 0);
    const receivedRow = receivedRes.rows[0];
    const receivedReferral: ReceivedReferralView | null = receivedRow
      ? {
          referrerName: receivedRow.referrer_name,
          codeUsed: receivedRow.code_used,
          status: receivedRow.status,
          refereeBonusCoins: Number(receivedRow.referee_bonus_coins),
        }
      : null;

    return {
      pointsBalance,
      totalEarned,
      totalRedeemed,
      completedSpend: Number(spendRes.rows[0]?.total_spent ?? 0),
      referralCode: profileRes.rows[0]?.referral_code ?? null,
      hasEligibleFirstOrder:
        priorCount === 0 && (!receivedReferral || receivedReferral.status === 'Registered'),
      receivedReferral,
      invitedReferrals: invitedRes.rows.map((row) => ({
        id: row.id,
        refereeName: row.referee_name,
        codeUsed: row.code_used,
        status: row.status,
        refereeBonusCoins: Number(row.referee_bonus_coins),
        referrerBonusCoins: Number(row.referrer_bonus_coins),
        awardedAt: this.toIso(row.awarded_at),
        createdAt: this.toIso(row.created_at) ?? new Date().toISOString(),
      })),
      rewards: rewardsRes.rows.map((r) => ({
        id: r.id,
        title: r.title,
        description: r.description,
        pointsCost: Number(r.points_cost),
        discountValue: Number(r.discount_value),
      })),
      ledger: ledgerRes.rows.map((l) => ({
        id: l.id,
        pointsDelta: Number(l.points_delta),
        kind: l.kind,
        description: l.description,
        createdAt: this.toIso(l.created_at) ?? new Date().toISOString(),
      })),
    };
  }

  getPassport(customerId: string): Promise<LoyaltyPassportView> {
    return this.buildPassport(this.db, customerId);
  }

  async redeemReward(customerId: string, rewardId: string): Promise<RedeemResult> {
    return this.db.transaction(async (tx) => {
      await tx.query('SELECT id FROM profiles WHERE id = $1 FOR UPDATE', [
        customerId,
      ]);

      const rewardRes = await tx.query<RewardRow>(
        `SELECT id, title, description, points_cost, discount_value
         FROM loyalty_rewards
         WHERE id = $1 AND active = true`,
        [rewardId],
      );
      const rewardRow = rewardRes.rows[0];
      if (!rewardRow) {
        throw new NotFoundException('Reward not found');
      }

      const balRes = await tx.query<{ balance: string | number }>(
        `SELECT COALESCE(SUM(points_delta), 0)::int AS balance
         FROM loyalty_ledger
         WHERE customer_id = $1`,
        [customerId],
      );
      const balance = Number(balRes.rows[0]?.balance ?? 0);
      const cost = Number(rewardRow.points_cost);

      if (balance < cost) {
        throw new ConflictException(
          `Insufficient points: need ${cost} pts, currently have ${balance} pts`,
        );
      }

      const voucherCode = `LOOP-${randomBytes(3).toString('hex').toUpperCase()}`;

      await tx.query(
        `INSERT INTO loyalty_ledger (customer_id, reward_id, points_delta, kind, description)
         VALUES ($1, $2, $3, 'REDEEMED', $4)`,
        [
          customerId,
          rewardRow.id,
          -cost,
          `Redeemed: ${rewardRow.title} (${voucherCode})`,
        ],
      );

      const passport = await this.buildPassport(tx, customerId);

      return {
        voucherCode,
        reward: {
          id: rewardRow.id,
          title: rewardRow.title,
          description: rewardRow.description,
          pointsCost: cost,
          discountValue: Number(rewardRow.discount_value),
        },
        passport,
      };
    });
  }
}
