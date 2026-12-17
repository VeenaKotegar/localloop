import {
  calculateInviteFirstOrderBonus,
  calculateOrderLoyaltyPoints,
} from './orders.service';
import {
  coinsToRupees,
  resolveCoinRedemption,
} from '../common/loyalty.util';

describe('calculateOrderLoyaltyPoints', () => {
  it('awards 0 coins below ₹50 and 1 coin per ₹50 spent (10 coins = ₹1 value)', () => {
    expect(calculateOrderLoyaltyPoints(49.99)).toBe(0);
    expect(calculateOrderLoyaltyPoints(0)).toBe(0);
    expect(calculateOrderLoyaltyPoints(-50)).toBe(0);
    expect(calculateOrderLoyaltyPoints(50)).toBe(1);
    expect(calculateOrderLoyaltyPoints(540)).toBe(10);
    expect(calculateOrderLoyaltyPoints(1450)).toBe(29);
  });

  it('awards +100 bonus Loyalty Coins when a single order is ₹15,000 or more', () => {
    expect(calculateOrderLoyaltyPoints(14999)).toBe(299);
    expect(calculateOrderLoyaltyPoints(15000)).toBe(400); // 300 base + 100 bonus
    expect(calculateOrderLoyaltyPoints(20000)).toBe(500); // 400 base + 100 bonus
  });
});

describe('calculateInviteFirstOrderBonus', () => {
  it('awards full 200 Coins (₹20 value) on ₹200+ 1st order and caps below ₹200 cleanly', () => {
    expect(calculateInviteFirstOrderBonus(0)).toBe(0);
    expect(calculateInviteFirstOrderBonus(-100)).toBe(0);
    expect(calculateInviteFirstOrderBonus(30)).toBe(30);
    expect(calculateInviteFirstOrderBonus(199.9)).toBe(199);
    expect(calculateInviteFirstOrderBonus(200)).toBe(200);
    expect(calculateInviteFirstOrderBonus(340)).toBe(200);
    expect(calculateInviteFirstOrderBonus(2500)).toBe(200);
  });
});

describe('resolveCoinRedemption (10 Coins = ₹1)', () => {
  it('converts coin blocks cleanly in multiples of 10 and caps at gross rupees', () => {
    expect(coinsToRupees(10)).toBe(1);
    expect(coinsToRupees(45)).toBe(4.5);
    expect(resolveCoinRedemption(0, 100, 50)).toEqual({
      coinsApplied: 0,
      discountRupees: 0,
    });
    expect(resolveCoinRedemption(40, 42, 130)).toEqual({
      coinsApplied: 40,
      discountRupees: 4,
    });
    expect(resolveCoinRedemption(100, 100, 5.9)).toEqual({
      coinsApplied: 50,
      discountRupees: 5,
    });
  });

  it('rejects non-multiples of 10 or requests above available balance', () => {
    expect(() => resolveCoinRedemption(15, 100, 130)).toThrow(
      'multiples of 10',
    );
    expect(() => resolveCoinRedemption(50, 40, 130)).toThrow(
      'Insufficient Loyalty Coins',
    );
  });
});
