import { computePricingMetrics } from './pricing.util';

describe('computePricingMetrics', () => {
  it('computes profit per unit, margin percentage, discount, and stock totals', () => {
    const metrics = computePricingMetrics(310, 380, 420, 10);

    expect(metrics.profitPerUnit).toBe(70);
    expect(metrics.marginPercent).toBe(18.42);
    expect(metrics.discountAmount).toBe(40);
    expect(metrics.discountPercent).toBe(9.52);
    expect(metrics.totalSalesValue).toBe(3800);
    expect(metrics.totalProfitValue).toBe(700);
  });

  it('clamps negative inputs and handles zero stock cleanly', () => {
    const metrics = computePricingMetrics(-10, 100, 90, 0);

    expect(metrics.costPrice).toBe(0);
    expect(metrics.mrp).toBe(100);
    expect(metrics.discountAmount).toBe(0);
    expect(metrics.totalSalesValue).toBe(0);
    expect(metrics.totalProfitValue).toBe(0);
  });
});
