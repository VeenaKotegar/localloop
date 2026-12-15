import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { AddCartItemDto, UpdateCartItemDto } from './cart.dto';

export interface CartItemView {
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
  items: CartItemView[];
}

export interface CartSummaryView {
  stores: CartStoreGroup[];
  totalItems: number;
  totalPayable: number;
}

interface CartJoinedRow extends Record<string, unknown> {
  product_id: string;
  qty: number;
  name: string;
  variant: string;
  price: string | number;
  mrp: string | number;
  stock: number;
  reserved: number;
  available: boolean;
  image_url: string | null;
  store_id: string;
  store_name: string;
  store_locality: string;
}

interface ProductStockRow extends Record<string, unknown> {
  id: string;
  name: string;
  stock: number;
  reserved: number;
  available: boolean;
}

@Injectable()
export class CartService {
  constructor(private readonly db: DatabaseService) {}

  async getCart(customerId: string): Promise<CartSummaryView> {
    const res = await this.db.query<CartJoinedRow>(
      `SELECT ci.product_id, ci.qty, p.name, p.variant, p.price, p.mrp,
              p.stock, p.reserved, p.available, p.image_url,
              s.id AS store_id, s.name AS store_name, s.locality AS store_locality
       FROM cart_items ci
       JOIN products p ON p.id = ci.product_id
       JOIN stores s ON s.id = p.store_id
       WHERE ci.customer_id = $1
       ORDER BY s.name ASC, p.name ASC`,
      [customerId],
    );

    const storeMap = new Map<string, CartStoreGroup>();
    let totalItems = 0;
    let totalPayable = 0;

    for (const row of res.rows) {
      const price = Number(row.price);
      const mrp = Number(row.mrp);
      const qty = Number(row.qty);
      const availableStock = row.available ? Math.max(0, Number(row.stock) - Number(row.reserved)) : 0;
      const subtotal = Math.round(price * qty * 100) / 100;

      totalItems += qty;
      totalPayable = Math.round((totalPayable + subtotal) * 100) / 100;

      let group = storeMap.get(row.store_id);
      if (!group) {
        group = {
          storeId: row.store_id,
          storeName: row.store_name,
          storeLocality: row.store_locality,
          subtotal: 0,
          items: [],
        };
        storeMap.set(row.store_id, group);
      }

      group.subtotal = Math.round((group.subtotal + subtotal) * 100) / 100;
      group.items.push({
        productId: row.product_id,
        name: row.name,
        variant: row.variant,
        price,
        mrp,
        qty,
        subtotal,
        availableStock,
        imageUrl: row.image_url,
      });
    }

    return {
      stores: Array.from(storeMap.values()),
      totalItems,
      totalPayable,
    };
  }

  async addItem(customerId: string, dto: AddCartItemDto): Promise<CartSummaryView> {
    const prodRes = await this.db.query<ProductStockRow>(
      'SELECT id, name, stock, reserved, available FROM products WHERE id = $1',
      [dto.productId],
    );
    const product = prodRes.rows[0];
    if (!product) {
      throw new NotFoundException('Product not found');
    }

    const availableStock = product.available
      ? Math.max(0, Number(product.stock) - Number(product.reserved))
      : 0;

    if (availableStock <= 0) {
      throw new ConflictException(`${product.name} is currently out of stock`);
    }

    const existingRes = await this.db.query<{ qty: number }>(
      'SELECT qty FROM cart_items WHERE customer_id = $1 AND product_id = $2',
      [customerId, dto.productId],
    );
    const currentQty = Number(existingRes.rows[0]?.qty ?? 0);
    const nextQty = currentQty + dto.qty;

    if (nextQty > availableStock) {
      throw new ConflictException(
        `Only ${availableStock} available for ${product.name}`,
      );
    }

    await this.db.query(
      `INSERT INTO cart_items (customer_id, product_id, qty)
       VALUES ($1, $2, $3)
       ON CONFLICT (customer_id, product_id)
       DO UPDATE SET qty = EXCLUDED.qty`,
      [customerId, dto.productId, nextQty],
    );

    return this.getCart(customerId);
  }

  async updateItemQty(
    customerId: string,
    productId: string,
    dto: UpdateCartItemDto,
  ): Promise<CartSummaryView> {
    if (dto.qty === 0) {
      await this.db.query(
        'DELETE FROM cart_items WHERE customer_id = $1 AND product_id = $2',
        [customerId, productId],
      );
      return this.getCart(customerId);
    }

    const prodRes = await this.db.query<ProductStockRow>(
      'SELECT id, name, stock, reserved, available FROM products WHERE id = $1',
      [productId],
    );
    const product = prodRes.rows[0];
    if (!product) {
      throw new NotFoundException('Product not found');
    }

    const availableStock = product.available
      ? Math.max(0, Number(product.stock) - Number(product.reserved))
      : 0;

    if (dto.qty > availableStock) {
      throw new ConflictException(
        availableStock === 0
          ? `${product.name} is currently out of stock`
          : `Only ${availableStock} available for ${product.name}`,
      );
    }

    const updated = await this.db.query(
      `UPDATE cart_items SET qty = $3
       WHERE customer_id = $1 AND product_id = $2`,
      [customerId, productId, dto.qty],
    );
    if (updated.rowCount === 0) {
      throw new BadRequestException('Item is not in cart');
    }

    return this.getCart(customerId);
  }

  async removeItem(customerId: string, productId: string): Promise<CartSummaryView> {
    await this.db.query(
      'DELETE FROM cart_items WHERE customer_id = $1 AND product_id = $2',
      [customerId, productId],
    );
    return this.getCart(customerId);
  }

  async clearCart(customerId: string): Promise<CartSummaryView> {
    await this.db.query('DELETE FROM cart_items WHERE customer_id = $1', [customerId]);
    return this.getCart(customerId);
  }
}
