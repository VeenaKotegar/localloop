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
