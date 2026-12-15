export interface PricingMetrics {
  costPrice: number;
  price: number;
  mrp: number;
  stock: number;
  profitPerUnit: number;
  marginPercent: number;
  discountAmount: number;
  discountPercent: number;
  totalSalesValue: number;
  totalProfitValue: number;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function computePricingMetrics(
  costPrice: number,
  price: number,
  mrp: number,
  stock = 1,
): PricingMetrics {
  const safeCost = Math.max(0, costPrice);
  const safePrice = Math.max(0, price);
  const safeMrp = Math.max(safePrice, mrp);
  const safeStock = Math.max(0, Math.floor(stock));

  const profitPerUnit = round2(safePrice - safeCost);
  const marginPercent = safePrice > 0 ? round2((profitPerUnit / safePrice) * 100) : 0;
  const discountAmount = round2(Math.max(0, safeMrp - safePrice));
  const discountPercent = safeMrp > 0 ? round2((discountAmount / safeMrp) * 100) : 0;
  const totalSalesValue = round2(safePrice * safeStock);
  const totalProfitValue = round2(profitPerUnit * safeStock);

  return {
    costPrice: round2(safeCost),
    price: round2(safePrice),
    mrp: round2(safeMrp),
    stock: safeStock,
    profitPerUnit,
    marginPercent,
    discountAmount,
    discountPercent,
    totalSalesValue,
    totalProfitValue,
  };
}
