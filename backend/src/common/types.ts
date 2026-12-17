export type UserRole = 'retailer' | 'customer' | 'developer';

export const INDIAN_LANGUAGE_CODES = [
  'en-IN',
  'kn',
  'hi',
  'ta',
  'te',
  'ml',
  'mr',
  'bn',
  'gu',
  'pa',
  'or',
] as const;

export type IndianLanguageCode = (typeof INDIAN_LANGUAGE_CODES)[number];

export type Region = 'Bangalore City' | 'Bengaluru Rural';

export type StoreCategory =
  | 'Grocery'
  | 'Pharma'
  | 'Hardware'
  | 'Clothing'
  | 'Electronics'
  | 'Other';

export type OrderMode = 'Pickup' | 'Delivery';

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

export type SubscriptionStatus =
  | 'Trial'
  | 'Active'
  | 'PastDue'
  | 'Expired'
  | 'Cancelled';

export type LedgerEntryType =
  | 'ORDER_CREDIT'
  | 'COMMISSION_DEBIT'
  | 'REFUND_REVERSAL'
  | 'SETTLEMENT_PAYOUT';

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
  region: Region;
  referralCode?: string;
  storeId?: string;
  storeName?: string;
}

export interface DbQueryResult<T extends Record<string, unknown>> {
  rows: T[];
  rowCount: number;
}

export interface DbRunner {
  query<T extends Record<string, unknown>>(
    sql: string,
    params?: readonly unknown[],
  ): Promise<DbQueryResult<T>>;
}

export interface DeveloperStoreLicenseView {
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

export interface DeveloperSubscriptionEventView {
  id: string;
  subscriptionId: string;
  storeId: string;
  storeName: string;
  eventType: string;
  description: string;
  createdAt: string;
}

export interface DeveloperSubscriptionOverviewView {
  summary: {
    totalStores: number;
    activePaidStores: number;
    freeStores: number;
    multiYearStores: number;
    annualRevenueTotal: number;
  };
  stores: DeveloperStoreLicenseView[];
  recentEvents: DeveloperSubscriptionEventView[];
  plans: Array<{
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
  }>;
  simulatedNotice: string;
}
