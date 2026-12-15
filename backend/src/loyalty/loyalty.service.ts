import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { DatabaseService } from '../database/database.service';
import type { DbRunner } from '../common/types';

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

@Injectable()
export class LoyaltyService {
  constructor(private readonly db: DatabaseService) {}

  private async buildPassport(
    runner: DbRunner,
    customerId: string,
  ): Promise<LoyaltyPassportView> {
    const ledgerRes = await runner.query<LedgerRow>(
      `SELECT id, points_delta, kind, description, created_at
       FROM loyalty_ledger
       WHERE customer_id = $1
       ORDER BY created_at DESC`,
      [customerId],
    );

    const spendRes = await runner.query<{ total_spent: string | number }>(
      `SELECT COALESCE(SUM(total), 0)::numeric AS total_spent
       FROM orders
       WHERE customer_id = $1 AND status = 'Completed'`,
      [customerId],
    );

    const rewardsRes = await runner.query<RewardRow>(
      `SELECT id, title, description, points_cost, discount_value
       FROM loyalty_rewards
       WHERE active = true
       ORDER BY points_cost ASC`,
    );

    let totalEarned = 0;
    let totalRedeemed = 0;
    let pointsBalance = 0;

    for (const row of ledgerRes.rows) {
      const delta = Number(row.points_delta);
      pointsBalance += delta;
      if (delta > 0) totalEarned += delta;
      if (delta < 0) totalRedeemed += Math.abs(delta);
    }

    return {
      pointsBalance,
      totalEarned,
      totalRedeemed,
      completedSpend: Number(spendRes.rows[0]?.total_spent ?? 0),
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
        createdAt:
          l.created_at instanceof Date
            ? l.created_at.toISOString()
            : new Date(l.created_at).toISOString(),
      })),
    };
  }

  getPassport(customerId: string): Promise<LoyaltyPassportView> {
    return this.buildPassport(this.db, customerId);
  }

  async redeemReward(customerId: string, rewardId: string): Promise<RedeemResult> {
    return this.db.transaction(async (tx) => {
      // Lock customer row to serialize concurrent reward redemptions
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
