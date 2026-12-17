export type UserRole = 'retailer' | 'customer' | 'developer';

export type IndianLanguageCode =
  | 'en-IN'
  | 'kn'
  | 'hi'
  | 'ta'
  | 'te'
  | 'ml'
  | 'mr'
  | 'bn'
  | 'gu'
  | 'pa'
  | 'or';

export type Region = 'Bangalore City' | 'Bengaluru Rural';

export type PaymentMethod = 'Credit Card' | 'Debit Card' | 'COD' | 'UPI';

export type PaymentStatus = 'Pending' | 'Paid' | 'Refunded';

export type OrderSource = 'WEB' | 'PHONE' | 'GROUP_DEAL';

export type CampaignType =
  | 'NewBrandLaunch'
  | 'BranchExpansion'
  | 'StorePromo'
  | 'ProductSpotlight';

export type PromotionStatus =
  | 'Draft'
  | 'PendingApproval'
  | 'Scheduled'
  | 'Active'
  | 'Paused'
  | 'Completed'
  | 'Rejected';

export type GroupDealStatus = 'Open' | 'Successful' | 'Expired' | 'Cancelled';

export type SubscriptionTier = 'Free' | 'Standard' | 'Premium';
export type SubscriptionPeriod = 'Monthly' | 'Annual' | '2-Year' | '3-Year';
export type SubscriptionStatus = 'Trial' | 'Active' | 'PastDue' | 'Expired' | 'Cancelled';
export type LedgerEntryType =
  | 'ORDER_CREDIT'
  | 'COMMISSION_DEBIT'
  | 'REFUND_REVERSAL'
  | 'SETTLEMENT_PAYOUT';

export type FeedbackCategory =
  | 'Shopping Experience'
  | 'Delivery & Pickup'
  | 'Payment Gateway'
  | 'Retailer Tools'
  | 'Loyalty & Coins'
  | 'Chatbot & App'
  | 'Other';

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

export type ReferralStatus = 'Registered' | 'PendingOrder' | 'Awarded';

export interface ReferralInviteView {
  id: string;
  refereeName: string;
  codeUsed: string;
  status: ReferralStatus;
  refereeBonusCoins: number;
  referrerBonusCoins: number;
  awardedAt: string | null;
  createdAt: string;
}

export interface ReceivedReferralView {
  referrerName: string;
  codeUsed: string;
  status: ReferralStatus;
  refereeBonusCoins: number;
}

export interface ReferralValidationView {
  valid: boolean;
  code: string;
  referrerName: string | null;
  maxBonusCoins: number;
  message: string;
}

export interface AuthUser {
  sub: string;
  role: UserRole;
  name: string;
  phone: string;
  pincode: string;
  locality: string;
  region?: Region;
  referralCode?: string;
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
  region: Region;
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
  bangaloreCityShops: number;
  bengaluruRuralShops: number;
  featuredLocality: string;
  storeOfTheDay: StoreSummary | null;
}

export interface Product {
  id: string;
  storeId: string;
  storeName: string;
  storeLocality: string;
  storeRegion: Region;
  storePincode: string;
  storePhone: string | null;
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
  updatedAt: string;
}

export interface LocationEntry {
  region: Region;
  locality: string;
  pincode: string;
  storeCount: number;
}

export interface LocationsCatalog {
  regions: Region[];
  locations: LocationEntry[];
}

export interface ProductComparisonItem extends Product {
  storeRating: number;
  isExactVariantMatch: boolean;
  variantLabel: string;
  pickupAvailable: boolean;
  deliveryAvailable: boolean;
}

export interface ProductComparisonView {
  anchorProductName: string | null;
  anchorVariant: string | null;
  items: ProductComparisonItem[];
}

export interface ReverseSearchCandidate extends Product {
  confidenceLabel: 'High Match' | 'Likely Match' | 'Suggested Alternative';
}

export interface ReverseSearchView {
  providerConfigured: boolean;
  uploadedImageUrl: string | null;
  extractedKeywords: string[];
  fallbackRecommended: boolean;
  message: string;
  candidates: ReverseSearchCandidate[];
}

export interface SavedProductItem {
  savedId: string;
  savedAt: string;
  productId: string;
  name: string;
  variant: string;
  category: StoreCategory;
  price: number;
  mrp: number;
  storeId: string;
  storeName: string;
  storeLocality: string;
  storeRegion: Region;
  availableStock: number;
  available: boolean;
  isUnavailable: boolean;
  imageUrl: string | null;
}

export interface RecentSearchItem {
  id: string;
  query: string;
  category: string;
  region: string;
  locality: string;
  createdAt: string;
}

export interface SavedDiscoveryOverview {
  savedProducts: SavedProductItem[];
  recentSearches: RecentSearchItem[];
}

export interface BrandLocation {
  id: string;
  brandId: string;
  storeId: string | null;
  branchName: string;
  region: Region;
  locality: string;
  pincode: string;
  phone: string | null;
  status: string;
}

export interface BrandProfile {
  id: string;
  ownerId: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  description: string;
  category: StoreCategory;
  contactPhone: string | null;
  websiteUrl: string | null;
  status: string;
  locations: BrandLocation[];
}

export interface PromotionCampaign {
  id: string;
  storeId: string;
  storeName: string;
  storeLocality: string;
  storePhone: string | null;
  brandId: string | null;
  brandName: string | null;
  productId: string | null;
  productName: string | null;
  title: string;
  description: string;
  bannerUrl: string | null;
  campaignType: CampaignType;
  targetRegion: Region | 'All';
  targetLocality: string;
  targetPincode: string;
  budget: number;
  startsAt: string;
  endsAt: string;
  status: PromotionStatus;
  impressions: number;
  clicks: number;
  createdAt: string;
}

export interface GroupDealParticipant {
  id: string;
  customerId: string;
  customerName: string;
  qty: number;
  status: 'Joined' | 'Left' | 'Converted' | 'Refunded';
  orderId: string | null;
  joinedAt: string;
}

export interface GroupDeal {
  id: string;
  storeId: string;
  storeName: string;
  storeLocality: string;
  storeRegion: Region;
  productId: string;
  productName: string;
  variant: string;
  imageUrl: string | null;
  title: string;
  normalPrice: number;
  dealPrice: number;
  savingsPerUnit: number;
  minQty: number;
  maxQty: number;
  currentQty: number;
  remainingQty: number;
  participantCount: number;
  mode: OrderMode;
  status: GroupDealStatus;
  startsAt: string;
  endsAt: string;
  myParticipation: GroupDealParticipant | null;
}

export interface PhoneCallback {
  id: string;
  storeId: string;
  storeName: string;
  storePhone: string | null;
  customerId: string;
  customerName: string;
  customerPhone: string;
  notes: string;
  status: string;
  createdAt: string;
}

export interface SubscriptionPlan {
  id: string;
  code: string;
  name: string;
  tier: SubscriptionTier;
  billingPeriod: SubscriptionPeriod;
  price: number;
  durationMonths: number;
  durationYears: number;
  discountPercent: number;
  maxActivePromotions: number;
  maxActiveGroupDeals: number;
  analyticsEnabled: boolean;
  features: string[];
}

export interface RetailerSubscription {
  id: string;
  storeId: string;
  planCode: string;
  planName: string;
  tier: SubscriptionTier;
  billingPeriod: SubscriptionPeriod;
  price: number;
  durationYears: number;
  status: SubscriptionStatus;
  autoRenew: boolean;
  startsAt: string;
  endsAt: string | null;
  maxActivePromotions: number;
  maxActiveGroupDeals: number;
  analyticsEnabled: boolean;
  simulatedBilling: true;
}

export interface SubscriptionInvoice {
  id: string;
  invoiceCode: string;
  amount: number;
  status: string;
  dueAt: string;
  paidAt: string | null;
}

export interface SubscriptionOverview {
  subscription: RetailerSubscription;
  invoices: SubscriptionInvoice[];
  plans: SubscriptionPlan[];
  simulatedNotice: string;
}

export interface BillingSummary {
  storeId: string;
  storeName: string;
  commissionRatePercent: number;
  deliveryBaseFee: number;
  commissionScope: 'DELIVERY_ONLY' | 'ALL_COMPLETED';
  grossOrderValue: number;
  totalDiscounts: number;
  totalDeliveryFees: number;
  totalCommission: number;
  totalRefunds: number;
  netPayableToRetailer: number;
  settledTotal: number;
  unsettledBalance: number;
  simulatedNotice: string;
}

export interface PlatformLedgerEntry {
  id: string;
  orderId: string | null;
  orderCode: string | null;
  entryType: LedgerEntryType;
  grossAmount: number;
  commissionAmount: number;
  netAmount: number;
  description: string;
  simulated: boolean;
  createdAt: string;
}

export interface RetailerSettlement {
  id: string;
  periodLabel: string;
  grossAmount: number;
  commissionAmount: number;
  adjustmentsAmount: number;
  netAmount: number;
  status: string;
  reference: string;
  createdAt: string;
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
  discountAmount: number;
  coinsRedeemed: number;
  deliveryFee: number;
  commissionAmount: number;
  netRetailerAmount: number;
  orderSource: OrderSource;
  mode: OrderMode;
  address: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentReference: string | null;
  status: OrderStatus;
  rejectionReason: string | null;
  pointsEarned: number;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  items: OrderLineItem[];
}

export interface PaymentDetailsInput {
  cardLast4?: string;
  cardHolder?: string;
  expiry?: string;
  upiId?: string;
}

export interface SkuDemandForecast {
  productId: string;
  productName: string;
  variant: string;
  category: string;
  currentAvailable: number;
  historicalSales: number;
  predictedNextMonthQty: number;
  recommendedRestockQty: number;
  projectedRevenue: number;
  urgency: 'Restock Now' | 'Monitor' | 'Healthy';
}

export interface NextMonthPrediction {
  storeName: string;
  basedOnOrdersCount: number;
  historicalUnitsSold: number;
  predictedNextMonthOrders: number;
  confidenceMinOrders: number;
  confidenceMaxOrders: number;
  predictedNextMonthRevenue: number;
  predictedNextMonthProfit: number;
  growthTrendPercent: number;
  pickupSharePercent: number;
  topPaymentMethod: PaymentMethod;
  skuForecasts: SkuDemandForecast[];
}

export interface FeedbackEntry {
  id: string;
  authorName: string;
  role: UserRole;
  rating: number;
  category: string;
  region: Region;
  comment: string;
  createdAt: string;
}

export interface FeedbackOverview {
  averageRating: number;
  totalCount: number;
  myFeedback: FeedbackEntry[];
  recentFeedback: FeedbackEntry[];
}

export interface ChatbotSuggestion {
  label: string;
  query: string;
}

export interface ChatbotProductMatch {
  id: string;
  name: string;
  storeName: string;
  storeRegion: Region;
  price: number;
  stock: number;
}

export interface ChatbotResponse {
  reply: string;
  suggestions: ChatbotSuggestion[];
  matchedProducts: ChatbotProductMatch[];
  switchLanguage?: IndianLanguageCode;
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
  referralCode: string | null;
  hasEligibleFirstOrder: boolean;
  receivedReferral: ReceivedReferralView | null;
  invitedReferrals: ReferralInviteView[];
  rewards: LoyaltyReward[];
  ledger: LoyaltyLedgerEntry[];
}

export interface RedeemResult {
  voucherCode: string;
  reward: LoyaltyReward;
  passport: LoyaltyPassport;
}

export interface DeveloperStoreLicense {
  storeId: string;
  storeName: string;
  category: StoreCategory;
  region: Region;
  locality: string;
  pincode: string;
  ownerId: string;
  ownerName: string;
  ownerPhone: string;
  subscriptionId: string | null;
  planCode: string;
  planName: string;
  tier: SubscriptionTier;
  billingPeriod: SubscriptionPeriod;
  price: number;
  durationMonths: number;
  durationYears: number;
  discountPercent: number;
  status: SubscriptionStatus;
  autoRenew: boolean;
  startsAt: string | null;
  endsAt: string | null;
  latestInvoiceCode: string | null;
  latestInvoiceAmount: number;
  latestInvoicePaidAt: string | null;
}

export interface DeveloperSubscriptionEvent {
  id: string;
  subscriptionId: string;
  storeId: string;
  storeName: string;
  eventType: string;
  description: string;
  createdAt: string;
}

export interface DeveloperSubscriptionOverview {
  summary: {
    totalStores: number;
    activePaidStores: number;
    freeStores: number;
    multiYearStores: number;
    annualRevenueTotal: number;
  };
  stores: DeveloperStoreLicense[];
  recentEvents: DeveloperSubscriptionEvent[];
  plans: SubscriptionPlan[];
  simulatedNotice: string;
}
