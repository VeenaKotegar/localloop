import { calculateOrderLoyaltyPoints } from './orders.service';

describe('calculateOrderLoyaltyPoints', () => {
  it('awards 1 point per ₹10 rounded down on completed orders', () => {
    expect(calculateOrderLoyaltyPoints(1450)).toBe(145);
    expect(calculateOrderLoyaltyPoints(359)).toBe(35);
    expect(calculateOrderLoyaltyPoints(9.99)).toBe(0);
    expect(calculateOrderLoyaltyPoints(0)).toBe(0);
    expect(calculateOrderLoyaltyPoints(-50)).toBe(0);
  });
});
