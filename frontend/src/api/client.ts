import type {
  AuthResponse,
  AuthUser,
  BillingSummary,
  BrandProfile,
  CampaignType,
  CartSummary,
  ChatbotResponse,
  DeveloperSubscriptionOverview,
  FeedbackCategory,
  FeedbackOverview,
  FindRequest,
  GroupDeal,
  IndianLanguageCode,
  LocationsCatalog,
  LoyaltyPassport,
  MarketplaceSummary,
  NextMonthPrediction,
  Order,
  OrderMode,
  PaymentDetailsInput,
  PaymentMethod,
  PhoneCallback,
  PlatformLedgerEntry,
  Product,
  ProductComparisonView,
  PromotionCampaign,
  RedeemResult,
  ReferralValidationView,
  Region,
  RetailerInventoryOverview,
  RetailerOrdersSummary,
  RetailerProduct,
  RetailerSettlement,
  ReverseSearchView,
  SavedDiscoveryOverview,
  RecentSearchItem,
  StoreCategory,
  StoreSummary,
  SubscriptionOverview,
  SubscriptionPlan,
  SubscriptionStatus,
  UserRole,
} from '../types';

const TOKEN_STORAGE_KEY = 'localloop_auth_token';
const API_BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');

export function resolveApiUrl(path: string): string {
  return API_BASE && path.startsWith('/api') ? `${API_BASE}${path}` : path;
}

export function resolveMediaUrl(url: string | null | undefined): string {
  if (!url) {
    return '/assets/products/sona-masoori-rice.jpg';
  }
  if (API_BASE && url.startsWith('/uploads/')) {
    return `${API_BASE}${url}`;
  }
  return url;
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export function getSavedToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setSavedToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getSavedToken();
  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(resolveApiUrl(path), {
    ...options,
    headers,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const errBody = (await res.json()) as { message?: string | string[] };
      if (Array.isArray(errBody.message)) {
        message = errBody.message.join(', ');
      } else if (typeof errBody.message === 'string') {
        message = errBody.message;
      }
    } catch {
      // ignore non-json error body
    }
    throw new ApiError(res.status, message);
  }

  return (await res.json()) as T;
}

export const api = {
  getSummary: () => requestJson<MarketplaceSummary>('/api/stores/summary'),
  getLocations: () => requestJson<LocationsCatalog>('/api/locations'),
  listStores: (
    category?: string,
    region?: Region | 'All',
    locality?: string,
    pincode?: string,
  ) => {
    const query = new URLSearchParams();
    if (category && category !== 'All') query.set('category', category);
    if (region && region !== 'All') query.set('region', region);
    if (locality && locality !== 'All' && locality.trim()) query.set('locality', locality.trim());
    if (pincode && pincode.trim()) query.set('pincode', pincode.trim());
    const qs = query.toString();
    return requestJson<StoreSummary[]>(qs ? `/api/stores?${qs}` : '/api/stores');
  },
  updateMyStore: (data: {
    name?: string;
    locality?: string;
    offer?: string | null;
    isStoreOfDay?: boolean;
  }) =>
    requestJson<StoreSummary>('/api/stores/mine', {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  demoLogin: (role: UserRole) =>
    requestJson<AuthResponse>(`/api/auth/demo/${role}`, { method: 'POST' }),
  login: (payload: { phone: string; pin: string; role?: UserRole }) =>
    requestJson<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  registerCustomer: (payload: {
    name: string;
    phone: string;
    pincode: string;
    locality: string;
    region?: Region;
    pin: string;
    referralCode?: string;
  }) =>
    requestJson<AuthResponse>('/api/auth/register/customer', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  registerRetailer: (payload: {
    name: string;
    phone: string;
    pincode: string;
    locality: string;
    region?: Region;
    pin: string;
    storeName: string;
    storeCategory: StoreCategory;
    offer?: string;
    planCode?: string;
    paymentMethod?: 'Credit Card' | 'Debit Card' | 'UPI';
    paymentDetails?: PaymentDetailsInput;
  }) =>
    requestJson<AuthResponse>('/api/auth/register/retailer', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getMe: () => requestJson<AuthUser>('/api/auth/me'),

  listProducts: (params?: {
    search?: string;
    category?: string;
    region?: Region | 'All';
    locality?: string;
    pincode?: string;
    storeId?: string;
    inStockOnly?: boolean;
  }) => {
    const query = new URLSearchParams();
    if (params?.search) query.set('search', params.search);
    if (params?.category && params.category !== 'All') {
      query.set('category', params.category);
    }
    if (params?.region && params.region !== 'All') {
      query.set('region', params.region);
    }
    if (params?.locality && params.locality !== 'All' && params.locality.trim()) {
      query.set('locality', params.locality.trim());
    }
    if (params?.pincode && params.pincode.trim()) {
      query.set('pincode', params.pincode.trim());
    }
    if (params?.storeId) query.set('storeId', params.storeId);
    if (params?.inStockOnly) query.set('inStockOnly', 'true');
    const qs = query.toString();
    return requestJson<Product[]>(qs ? `/api/products?${qs}` : '/api/products');
  },
  getRadar: (
    search?: string,
    category?: string,
    region?: Region | 'All',
    locality?: string,
    pincode?: string,
  ) => {
    const query = new URLSearchParams();
    if (search) query.set('search', search);
    if (category && category !== 'All') query.set('category', category);
    if (region && region !== 'All') query.set('region', region);
    if (locality && locality !== 'All' && locality.trim()) query.set('locality', locality.trim());
    if (pincode && pincode.trim()) query.set('pincode', pincode.trim());
    const qs = query.toString();
    return requestJson<Product[]>(
      qs ? `/api/products/radar?${qs}` : '/api/products/radar',
    );
  },
  compareProducts: (params: {
    search?: string;
    productId?: string;
    region?: Region | 'All';
    locality?: string;
    includeOutOfStock?: boolean;
    sort?: 'lowest_price' | 'nearest' | 'highest_stock' | 'rating';
  }) => {
    const query = new URLSearchParams();
    if (params.search) query.set('search', params.search);
    if (params.productId) query.set('productId', params.productId);
    if (params.region && params.region !== 'All') query.set('region', params.region);
    if (params.locality && params.locality !== 'All') query.set('locality', params.locality);
    if (params.includeOutOfStock) query.set('includeOutOfStock', 'true');
    if (params.sort) query.set('sort', params.sort);
    return requestJson<ProductComparisonView>(`/api/products/compare?${query.toString()}`);
  },
  reverseSearch: (payload: {
    file?: File;
    hint?: string;
    region?: Region | 'All';
    locality?: string;
  }) => {
    const fd = new FormData();
    if (payload.file) fd.append('file', payload.file);
    if (payload.hint) fd.append('hint', payload.hint);
    if (payload.region && payload.region !== 'All') fd.append('region', payload.region);
    if (payload.locality && payload.locality !== 'All') fd.append('locality', payload.locality);
    return requestJson<ReverseSearchView>('/api/products/reverse-search', {
      method: 'POST',
      body: fd,
    });
  },
  getMyInventory: () =>
    requestJson<RetailerInventoryOverview>('/api/products/mine'),
  createProduct: (payload: {
    name: string;
    category: StoreCategory;
    variant: string;
    description: string;
    costPrice: number;
    price: number;
    mrp: number;
    stock: number;
    lowStockThreshold: number;
    available: boolean;
    imageUrl?: string;
  }) =>
    requestJson<RetailerProduct>('/api/products', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateProduct: (
    id: string,
    payload: Partial<{
      name: string;
      category: StoreCategory;
      variant: string;
      description: string;
      costPrice: number;
      price: number;
      mrp: number;
      stock: number;
      lowStockThreshold: number;
      available: boolean;
      imageUrl: string;
    }>,
  ) =>
    requestJson<RetailerProduct>(`/api/products/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteProduct: (id: string) =>
    requestJson<{ deleted: true }>(`/api/products/${id}`, {
      method: 'DELETE',
    }),
  uploadProductImage: (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return requestJson<{ imageUrl: string; storage: string }>(
      '/api/products/upload',
      {
        method: 'POST',
        body: fd,
      },
    );
  },

  getCart: () => requestJson<CartSummary>('/api/cart'),
  addToCart: (productId: string, qty = 1) =>
    requestJson<CartSummary>('/api/cart/items', {
      method: 'POST',
      body: JSON.stringify({ productId, qty }),
    }),
  updateCartQty: (productId: string, qty: number) =>
    requestJson<CartSummary>(`/api/cart/items/${productId}`, {
      method: 'PATCH',
      body: JSON.stringify({ qty }),
    }),
  removeCartItem: (productId: string) =>
    requestJson<CartSummary>(`/api/cart/items/${productId}`, {
      method: 'DELETE',
    }),

  checkout: (payload: {
    mode: OrderMode;
    paymentMethod?: PaymentMethod;
    paymentDetails?: PaymentDetailsInput;
    coinsToUse?: number;
    address?: string;
    idempotencyKey: string;
    referralCode?: string;
  }) =>
    requestJson<Order[]>('/api/orders/checkout', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getCustomerOrders: () => requestJson<Order[]>('/api/orders/customer'),
  getRetailerOrders: () =>
    requestJson<RetailerOrdersSummary>('/api/orders/retailer'),
  getRetailerPrediction: () =>
    requestJson<NextMonthPrediction>('/api/orders/prediction'),
  updateOrderStatus: (
    orderId: string,
    status: 'Accepted' | 'Rejected' | 'Ready' | 'Completed' | 'Cancelled',
    rejectionReason?: string,
  ) =>
    requestJson<Order>(`/api/orders/${orderId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, rejectionReason }),
    }),

  listRequests: () => requestJson<FindRequest[]>('/api/requests'),
  createRequest: (payload: {
    itemName: string;
    category: StoreCategory;
    notes?: string;
  }) =>
    requestJson<FindRequest[]>('/api/requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  replyToRequest: (
    requestId: string,
    payload: { quotedPrice: number; availableQty: number; message?: string },
  ) =>
    requestJson<FindRequest[]>(`/api/requests/${requestId}/replies`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  selectRequestReply: (requestId: string, replyId: string) =>
    requestJson<FindRequest[]>(
      `/api/requests/${requestId}/select-reply/${replyId}`,
      { method: 'POST' },
    ),

  getLoyalty: () => requestJson<LoyaltyPassport>('/api/loyalty'),
  validateReferralCode: (code: string) =>
    requestJson<ReferralValidationView>(
      `/api/loyalty/referral/validate?code=${encodeURIComponent(code.trim())}`,
    ),
  redeemReward: (rewardId: string) =>
    requestJson<RedeemResult>('/api/loyalty/redeem', {
      method: 'POST',
      body: JSON.stringify({ rewardId }),
    }),

  getFeedback: () => requestJson<FeedbackOverview>('/api/feedback'),
  submitFeedback: (payload: {
    rating: number;
    category: FeedbackCategory;
    comment: string;
  }) =>
    requestJson<FeedbackOverview>('/api/feedback', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  askChatbot: (payload: {
    message: string;
    region?: Region | 'All';
    language?: IndianLanguageCode;
  }) =>
    requestJson<ChatbotResponse>('/api/chatbot/message', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Saved products & recent searches
  getSavedOverview: () => requestJson<SavedDiscoveryOverview>('/api/saved'),
  saveProduct: (productId: string) =>
    requestJson<SavedDiscoveryOverview>(`/api/saved/${productId}`, { method: 'POST' }),
  removeSavedProduct: (productId: string) =>
    requestJson<SavedDiscoveryOverview>(`/api/saved/${productId}`, { method: 'DELETE' }),
  recordRecentSearch: (payload: {
    query: string;
    category?: string;
    region?: string;
    locality?: string;
  }) =>
    requestJson<RecentSearchItem[]>('/api/saved/recent-searches', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  clearRecentSearches: () =>
    requestJson<{ cleared: true }>('/api/saved/recent-searches', { method: 'DELETE' }),

  // Brands & locations
  listPublicBrands: () => requestJson<BrandProfile[]>('/api/brands'),
  getMyBrand: () => requestJson<BrandProfile | null>('/api/brands/mine'),
  upsertMyBrand: (payload: {
    name: string;
    description?: string;
    category: StoreCategory;
    logoUrl?: string;
    contactPhone?: string;
    websiteUrl?: string;
  }) =>
    requestJson<BrandProfile>('/api/brands/mine', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  uploadBrandLogo: (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return requestJson<{ imageUrl: string; storage: string }>('/api/brands/mine/upload-logo', {
      method: 'POST',
      body: fd,
    });
  },
  addBrandLocation: (payload: {
    branchName: string;
    region: Region;
    locality: string;
    pincode: string;
    phone?: string;
  }) =>
    requestJson<BrandProfile>('/api/brands/mine/locations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  removeBrandLocation: (id: string) =>
    requestJson<BrandProfile>(`/api/brands/mine/locations/${id}`, { method: 'DELETE' }),

  // Promotion campaigns
  listEligiblePromotions: (params?: {
    region?: Region | 'All';
    locality?: string;
    pincode?: string;
  }) => {
    const query = new URLSearchParams();
    if (params?.region && params.region !== 'All') query.set('region', params.region);
    if (params?.locality && params.locality !== 'All') query.set('locality', params.locality);
    if (params?.pincode) query.set('pincode', params.pincode);
    const qs = query.toString();
    return requestJson<PromotionCampaign[]>(
      qs ? `/api/promotions/eligible?${qs}` : '/api/promotions/eligible',
    );
  },
  listMyPromotions: () => requestJson<PromotionCampaign[]>('/api/promotions/mine'),
  createPromotion: (payload: {
    title: string;
    description?: string;
    campaignType: CampaignType;
    targetRegion: Region | 'All';
    targetLocality?: string;
    targetPincode?: string;
    budget?: number;
    endsAt: string;
    productId?: string;
  }) =>
    requestJson<PromotionCampaign>('/api/promotions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  submitPromotion: (id: string) =>
    requestJson<PromotionCampaign>(`/api/promotions/${id}/submit`, { method: 'POST' }),
  pausePromotion: (id: string) =>
    requestJson<PromotionCampaign>(`/api/promotions/${id}/pause`, { method: 'POST' }),

  // Neighbourhood group deals
  listGroupDeals: (params?: { region?: Region | 'All'; locality?: string; search?: string }) => {
    const query = new URLSearchParams();
    if (params?.region && params.region !== 'All') query.set('region', params.region);
    if (params?.locality && params.locality !== 'All') query.set('locality', params.locality);
    if (params?.search) query.set('search', params.search);
    const qs = query.toString();
    return requestJson<GroupDeal[]>(qs ? `/api/group-deals?${qs}` : '/api/group-deals');
  },
  listMyGroupDeals: () => requestJson<GroupDeal[]>('/api/group-deals/mine'),
  createGroupDeal: (payload: {
    productId: string;
    title: string;
    dealPrice: number;
    minQty: number;
    maxQty: number;
    mode: OrderMode;
    endsAt: string;
  }) =>
    requestJson<GroupDeal>('/api/group-deals', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  joinGroupDeal: (id: string, qty: number) =>
    requestJson<GroupDeal>(`/api/group-deals/${id}/join`, {
      method: 'POST',
      body: JSON.stringify({ qty }),
    }),
  leaveGroupDeal: (id: string) =>
    requestJson<GroupDeal>(`/api/group-deals/${id}/leave`, { method: 'DELETE' }),
  cancelGroupDeal: (id: string) =>
    requestJson<GroupDeal>(`/api/group-deals/${id}/cancel`, { method: 'POST' }),
  checkoutGroupDeal: (
    id: string,
    payload: {
      paymentMethod?: PaymentMethod;
      paymentDetails?: PaymentDetailsInput;
      coinsToUse?: number;
      address?: string;
    },
  ) =>
    requestJson<{ orderId: string; orderCode: string; total: number }>(
      `/api/group-deals/${id}/checkout`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  // Subscriptions & billing
  listSubscriptionPlans: () => requestJson<SubscriptionPlan[]>('/api/subscriptions/plans'),
  getSubscriptionOverview: () => requestJson<SubscriptionOverview>('/api/subscriptions/mine'),
  checkoutSubscription: (payload: {
    planCode: string;
    paymentMethod?: 'Credit Card' | 'Debit Card' | 'UPI';
    paymentDetails?: PaymentDetailsInput;
  }) =>
    requestJson<SubscriptionOverview>('/api/subscriptions/checkout', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  cancelSubscriptionRenewal: () =>
    requestJson<SubscriptionOverview>('/api/subscriptions/cancel-renewal', { method: 'POST' }),
  renewSubscription: () =>
    requestJson<SubscriptionOverview>('/api/subscriptions/renew', { method: 'POST' }),
  getDeveloperSubscriptionsOverview: () =>
    requestJson<DeveloperSubscriptionOverview>('/api/subscriptions/developer/overview'),
  developerAssignStorePlan: (
    storeId: string,
    payload: {
      planCode: string;
      extendYears?: number;
      autoRenew?: boolean;
      notes?: string;
    },
  ) =>
    requestJson<DeveloperSubscriptionOverview>(
      `/api/subscriptions/developer/stores/${storeId}/assign`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),
  developerUpdateStoreSubStatus: (
    storeId: string,
    payload: {
      status: SubscriptionStatus;
      autoRenew?: boolean;
      notes?: string;
    },
  ) =>
    requestJson<DeveloperSubscriptionOverview>(
      `/api/subscriptions/developer/stores/${storeId}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
    ),

  getBillingSummary: () => requestJson<BillingSummary>('/api/retailer/billing/summary'),
  getBillingLedger: () => requestJson<PlatformLedgerEntry[]>('/api/retailer/billing/ledger'),
  getBillingStatements: () => requestJson<RetailerSettlement[]>('/api/retailer/billing/statements'),
  generateBillingStatement: () =>
    requestJson<RetailerSettlement>('/api/retailer/billing/statements/generate', { method: 'POST' }),
  recordBillingRefund: (orderId: string) =>
    requestJson<PlatformLedgerEntry[]>(`/api/retailer/billing/refund/${orderId}`, {
      method: 'POST',
    }),

  // Phone callbacks & phone orders
  requestPhoneCallback: (payload: { storeId: string; notes?: string }) =>
    requestJson<PhoneCallback>('/api/orders/callbacks', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listPhoneCallbacks: () => requestJson<PhoneCallback[]>('/api/orders/callbacks/mine'),
  updatePhoneCallback: (id: string, status: 'CalledBack' | 'Converted' | 'Closed') =>
    requestJson<{ id: string; status: string }>(`/api/orders/callbacks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  createPhoneOrder: (payload: {
    customerPhone: string;
    mode: OrderMode;
    address?: string;
    callbackId?: string;
    items: Array<{ productId: string; qty: number }>;
  }) =>
    requestJson<Order>('/api/orders/phone-order', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  resetDemo: () =>
    requestJson<{ reset: true; stores: number; products: number; orders: number }>(
      '/api/demo/reset',
      { method: 'POST' },
    ),
};
