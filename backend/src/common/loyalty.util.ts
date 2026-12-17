import { BadRequestException, ConflictException } from '@nestjs/common';

export const LOYALTY_COINS_PER_RUPEE = 10;

export function coinsToRupees(coins: number): number {
  if (!Number.isFinite(coins) || coins <= 0) {
    return 0;
  }
  return Math.round((coins / LOYALTY_COINS_PER_RUPEE) * 100) / 100;
}

export function validateRequestedCoinBlock(requestedCoins: number): number {
  const clean = Math.max(0, Math.floor(requestedCoins));
  if (clean > 0 && clean % LOYALTY_COINS_PER_RUPEE !== 0) {
    throw new BadRequestException(
      `Loyalty Coins must be redeemed in multiples of ${LOYALTY_COINS_PER_RUPEE} (${LOYALTY_COINS_PER_RUPEE} Coins = ₹1)`,
    );
  }
  return clean;
}

export function resolveCoinRedemption(
  requestedCoins: number,
  availableBalance: number,
  maxRupeeDiscount: number,
): { coinsApplied: number; discountRupees: number } {
  const clean = validateRequestedCoinBlock(requestedCoins);
  if (clean === 0) {
    return { coinsApplied: 0, discountRupees: 0 };
  }
  if (availableBalance < clean) {
    throw new ConflictException(
      `Insufficient Loyalty Coins: requested ${clean}, available ${availableBalance}`,
    );
  }
  const maxRupees = Math.max(0, Math.floor(maxRupeeDiscount));
  const discountRupees = Math.min(clean / LOYALTY_COINS_PER_RUPEE, maxRupees);
  return {
    coinsApplied: discountRupees * LOYALTY_COINS_PER_RUPEE,
    discountRupees,
  };
}
