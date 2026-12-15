import type {
  AuthResponse,
  AuthUser,
  CartSummary,
  ChatbotResponse,
  FeedbackCategory,
  FeedbackOverview,
  FindRequest,
  LoyaltyPassport,
  MarketplaceSummary,
  NextMonthPrediction,
  Order,
  OrderMode,
  PaymentDetailsInput,
  PaymentMethod,
  Product,
  RedeemResult,
  Region,
  RetailerInventoryOverview,
  RetailerOrdersSummary,
  RetailerProduct,
  StoreCategory,
  StoreSummary,
  UserRole,
} from '../types';

const TOKEN_STORAGE_KEY = 'localloop_auth_token';
const API_BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');

export function resolveApiUrl(path: string): string {
  return API_BASE && path.startsWith('/api') ? `${API_BASE}${path}` : path;
}

export function resolveMediaUrl(url: string | null | undefined): string {
  if (!url) {
    return '/assets/products/grocery-rice.svg';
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
  listStores: (category?: string, region?: Region | 'All') => {
    const query = new URLSearchParams();
    if (category && category !== 'All') query.set('category', category);
    if (region && region !== 'All') query.set('region', region);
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
    if (params?.storeId) query.set('storeId', params.storeId);
    if (params?.inStockOnly) query.set('inStockOnly', 'true');
    const qs = query.toString();
    return requestJson<Product[]>(qs ? `/api/products?${qs}` : '/api/products');
  },
  getRadar: (search?: string, category?: string, region?: Region | 'All') => {
    const query = new URLSearchParams();
    if (search) query.set('search', search);
    if (category && category !== 'All') query.set('category', category);
    if (region && region !== 'All') query.set('region', region);
    const qs = query.toString();
    return requestJson<Product[]>(
      qs ? `/api/products/radar?${qs}` : '/api/products/radar',
    );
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

  askChatbot: (payload: { message: string; region?: Region | 'All' }) =>
    requestJson<ChatbotResponse>('/api/chatbot/message', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  resetDemo: () =>
    requestJson<{ reset: true; stores: number; products: number; orders: number }>(
      '/api/demo/reset',
      { method: 'POST' },
    ),
};
