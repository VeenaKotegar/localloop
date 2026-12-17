import {
  computeLicenseExpiry,
  computeMultiYearPrice,
  resolveExtensionBaseDate,
} from './subscriptions.service';

describe('Multi-Year Shop Owner Subscription Calculations', () => {
  it('computes exact multi-year discounted prices for 2-Year (15% off) and 3-Year (25% off)', () => {
    expect(computeMultiYearPrice(2990, 2, 15)).toBe(5083);
    expect(computeMultiYearPrice(2990, 3, 25)).toBe(6728);
    expect(computeMultiYearPrice(6990, 2, 15)).toBe(11883);
    expect(computeMultiYearPrice(6990, 3, 25)).toBe(15728);
  });

  it('adds exact calendar months for 1-Year (12), 2-Year (24), and 3-Year (36) terms', () => {
    const start = new Date('2026-01-15T10:00:00.000Z');
    const oneYr = computeLicenseExpiry(12, start);
    const twoYr = computeLicenseExpiry(24, start);
    const threeYr = computeLicenseExpiry(36, start);

    expect(oneYr.getUTCFullYear()).toBe(2027);
    expect(twoYr.getUTCFullYear()).toBe(2028);
    expect(threeYr.getUTCFullYear()).toBe(2029);
  });

  it('stacks developer extensions onto future active expiry dates and falls back to now if expired or cancelled', () => {
    const now = new Date('2026-06-01T00:00:00.000Z');
    const futureEndsAt = new Date('2027-06-01T00:00:00.000Z');
    const pastEndsAt = new Date('2025-12-01T00:00:00.000Z');

    expect(resolveExtensionBaseDate('Active', futureEndsAt, now).toISOString()).toBe(
      futureEndsAt.toISOString(),
    );
    expect(resolveExtensionBaseDate('Active', pastEndsAt, now).toISOString()).toBe(
      now.toISOString(),
    );
    expect(resolveExtensionBaseDate('Cancelled', futureEndsAt, now).toISOString()).toBe(
      now.toISOString(),
    );
    expect(resolveExtensionBaseDate('Expired', futureEndsAt, now).toISOString()).toBe(
      now.toISOString(),
    );
  });
});
