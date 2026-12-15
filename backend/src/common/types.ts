export type UserRole = 'retailer' | 'customer';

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
  region: Region;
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
