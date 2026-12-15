export type UserRole = 'retailer' | 'customer';

export type StoreCategory =
  | 'Grocery'
  | 'Pharma'
  | 'Hardware'
  | 'Clothing'
  | 'Electronics'
  | 'Other';

export type OrderMode = 'Pickup' | 'Delivery';

export type OrderStatus =
  | 'Pending'
  | 'Accepted'
  | 'Rejected'
  | 'Ready'
  | 'Completed'
  | 'Cancelled';

export type RequestStatus = 'Open' | 'Fulfilled' | 'Closed';

export interface AuthUser {
  sub: string;
  role: UserRole;
  name: string;
  phone: string;
  pincode: string;
  locality: string;
  storeId?: string;
  storeName?: string;
}

export interface AuthResponse {
  accessToken: string;
  user: AuthUser;
}

export interface StoreSummary {
  id: string;
  name: string;
  category: StoreCategory;
  locality: string;
  pincode: string;
  distanceKm: number;
  phone: string | null;
  offer: string | null;
  isStoreOfDay: boolean;
  productCount: number;
  inStockCount: number;
}

export interface MarketplaceSummary {
  liveShopsCount: number;
  availableItemsCount: number;
  featuredLocality: string;
  storeOfTheDay: StoreSummary | null;
}

export interface Product {
  id: string;
  storeId: string;
  storeName: string;
  storeLocality: string;
  storePincode: string;
  distanceKm: number;
  storeOffer: string | null;
  name: string;
  category: StoreCategory;
  variant: string;
  description: string;
  price: number;
  mrp: number;
  savingsAmount: number;
  stock: number;
  reserved: number;
  availableStock: number;
  lowStockThreshold: number;
  isLowStock: boolean;
  isOutOfStock: boolean;
  available: boolean;
  salesCount: number;
  imageUrl: string | null;
}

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

export interface RetailerProduct extends Product {
  costPrice: number;
  pricing: PricingMetrics;
}

export interface RetailerInventoryOverview {
  products: RetailerProduct[];
  totalSkus: number;
  inStockSkus: number;
  lowStockCount: number;
  outOfStockCount: number;
  totalInventorySalesValue: number;
  totalInventoryProfitValue: number;
  fastMovers: RetailerProduct[];
  slowMovers: RetailerProduct[];
}

export interface CartItem {
  productId: string;
  name: string;
  variant: string;
  price: number;
  mrp: number;
  qty: number;
  subtotal: number;
  availableStock: number;
  imageUrl: string | null;
}

export interface CartStoreGroup {
  storeId: string;
  storeName: string;
  storeLocality: string;
  subtotal: number;
  items: CartItem[];
}

export interface CartSummary {
  stores: CartStoreGroup[];
  totalItems: number;
  totalPayable: number;
}

export interface OrderLineItem {
  id: string;
  productId: string | null;
  productName: string;
  variant: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
}

export interface Order {
  id: string;
  orderCode: string;
  storeId: string;
  storeName: string;
  storeLocality: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  total: number;
  mode: OrderMode;
  address: string;
  status: OrderStatus;
  rejectionReason: string | null;
  pointsEarned: number;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  items: OrderLineItem[];
}

export interface RetailerOrdersSummary {
  orders: Order[];
  pendingCount: number;
  activeCount: number;
  todayRevenue: number;
  repeatCustomersCount: number;
}

export interface RequestReply {
  id: string;
  requestId: string;
  storeId: string;
  storeName: string;
  storeLocality: string;
  distanceKm: number;
  quotedPrice: number;
  availableQty: number;
  message: string;
  selectedByCustomer: boolean;
  createdAt: string;
}

export interface FindRequest {
  id: string;
  customerId: string;
  customerName: string;
  itemName: string;
  category: StoreCategory;
  locality: string;
  notes: string;
  status: RequestStatus;
  createdAt: string;
  replies: RequestReply[];
}

export interface LoyaltyReward {
  id: string;
  title: string;
  description: string;
  pointsCost: number;
  discountValue: number;
}

export interface LoyaltyLedgerEntry {
  id: string;
  pointsDelta: number;
  kind: 'EARNED' | 'REDEEMED' | 'ADJUSTED';
  description: string;
  createdAt: string;
}

export interface LoyaltyPassport {
  pointsBalance: number;
  totalEarned: number;
  totalRedeemed: number;
  completedSpend: number;
  rewards: LoyaltyReward[];
  ledger: LoyaltyLedgerEntry[];
}

export interface RedeemResult {
  voucherCode: string;
  reward: LoyaltyReward;
  passport: LoyaltyPassport;
}
