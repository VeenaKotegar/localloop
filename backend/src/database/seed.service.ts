import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { DatabaseService } from './database.service';
import { hashPin } from '../common/password.util';
import { StoreCategory } from '../common/types';

interface StoreSeed {
  ownerName: string;
  ownerPhone: string;
  storeName: string;
  category: StoreCategory;
  locality: string;
  pincode: string;
  distanceKm: number;
  offer: string | null;
  isStoreOfDay: boolean;
  isDemoOwner?: boolean;
}

interface ProductSeed {
  storeName: string;
  name: string;
  category: StoreCategory;
  variant: string;
  description: string;
  costPrice: number;
  price: number;
  mrp: number;
  stock: number;
  reserved: number;
  threshold: number;
  salesCount: number;
  available: boolean;
  imageUrl: string;
}

const DEMO_STORES: readonly StoreSeed[] = [
  {
    ownerName: 'Murugan Sundaram',
    ownerPhone: '9876500002',
    storeName: 'Sri Murugan Provisions',
    category: 'Grocery',
    locality: 'T. Nagar, Chennai',
    pincode: '600017',
    distanceKm: 0.4,
    offer: '10% off Staples Today',
    isStoreOfDay: true,
    isDemoOwner: true,
  },
  {
    ownerName: 'Lakshmi Narayanan',
    ownerPhone: '9876500011',
    storeName: 'Kaveri Medicals',
    category: 'Pharma',
    locality: 'T. Nagar, Chennai',
    pincode: '600017',
    distanceKm: 0.55,
    offer: 'Free BP Check on Orders ₹250+',
    isStoreOfDay: false,
  },
  {
    ownerName: 'Senthil Kumar',
    ownerPhone: '9876500012',
    storeName: 'Bharath Hardware & Tools',
    category: 'Hardware',
    locality: 'Pondy Bazaar, Chennai',
    pincode: '600017',
    distanceKm: 0.85,
    offer: '5% off Brass & Plumbing',
    isStoreOfDay: false,
  },
  {
    ownerName: 'Padma Venkat',
    ownerPhone: '9876500013',
    storeName: 'Nalli Looms & Cotton',
    category: 'Clothing',
    locality: 'T. Nagar, Chennai',
    pincode: '600017',
    distanceKm: 0.7,
    offer: null,
    isStoreOfDay: false,
  },
  {
    ownerName: 'Vetrivel R.',
    ownerPhone: '9876500014',
    storeName: 'Vetri Electricals',
    category: 'Electronics',
    locality: 'Usman Rd, Chennai',
    pincode: '600017',
    distanceKm: 1.1,
    offer: '1 Year Counter Replacement',
    isStoreOfDay: false,
  },
  {
    ownerName: 'Anbu Selvan',
    ownerPhone: '9876500015',
    storeName: 'Anbu Organic Greens',
    category: 'Grocery',
    locality: 'Mambalam, Chennai',
    pincode: '600033',
    distanceKm: 1.25,
    offer: 'Morning Harvest Fresh',
    isStoreOfDay: false,
  },
  {
    ownerName: 'Revathi Krishnan',
    ownerPhone: '9876500016',
    storeName: 'Cauvery Book & Stationery',
    category: 'Other',
    locality: 'T. Nagar, Chennai',
    pincode: '600017',
    distanceKm: 0.9,
    offer: null,
    isStoreOfDay: false,
  },
  {
    ownerName: 'Dr. Anandraj',
    ownerPhone: '9876500017',
    storeName: 'GreenLeaf Ayurveda',
    category: 'Pharma',
    locality: 'West Mambalam, Chennai',
    pincode: '600033',
    distanceKm: 1.45,
    offer: 'Herbal Immunity Combo',
    isStoreOfDay: false,
  },
  {
    ownerName: 'Muthuvel P.',
    ownerPhone: '9876500018',
    storeName: 'Kovai Spices & Millets',
    category: 'Grocery',
    locality: 'Alwarpet, Chennai',
    pincode: '600018',
    distanceKm: 1.8,
    offer: '15% off Heritage Millets',
    isStoreOfDay: false,
  },
  {
    ownerName: 'Gokulnath S.',
    ownerPhone: '9876500019',
    storeName: 'Madras Home Appliances',
    category: 'Electronics',
    locality: 'Nungambakkam, Chennai',
    pincode: '600034',
    distanceKm: 2.1,
    offer: null,
    isStoreOfDay: false,
  },
];

const DEMO_PRODUCTS: readonly ProductSeed[] = [
  {
    storeName: 'Sri Murugan Provisions',
    name: 'Ponni Raw Rice (Aged)',
    category: 'Grocery',
    variant: '5 kg',
    description: 'Single-origin Thanjavur aged Ponni raw rice, stone-cleaned and packed fresh.',
    costPrice: 285,
    price: 340,
    mrp: 380,
    stock: 16,
    reserved: 2,
    threshold: 8,
    salesCount: 42,
    available: true,
    imageUrl: '/assets/products/grocery-rice.svg',
  },
  {
    storeName: 'Sri Murugan Provisions',
    name: 'Cold-Pressed Gingelly Oil',
    category: 'Grocery',
    variant: '500 ml',
    description: 'Wood-pressed Chekku sesame oil with palm jaggery richness.',
    costPrice: 175,
    price: 215,
    mrp: 245,
    stock: 4,
    reserved: 1,
    threshold: 5,
    salesCount: 38,
    available: true,
    imageUrl: '/assets/products/grocery-oil.svg',
  },
  {
    storeName: 'Sri Murugan Provisions',
    name: 'Unpolished Toor Dal',
    category: 'Grocery',
    variant: '1 kg',
    description: 'Naturally sun-dried unpolished split pigeon peas.',
    costPrice: 128,
    price: 155,
    mrp: 175,
    stock: 22,
    reserved: 2,
    threshold: 6,
    salesCount: 29,
    available: true,
    imageUrl: '/assets/products/grocery-dal.svg',
  },
  {
    storeName: 'Sri Murugan Provisions',
    name: 'Madras Filter Coffee Powder',
    category: 'Grocery',
    variant: '500 g',
    description: '80:20 Chikmagalur Arabica & Chicory medium-dark roast.',
    costPrice: 210,
    price: 260,
    mrp: 290,
    stock: 5,
    reserved: 1,
    threshold: 6,
    salesCount: 51,
    available: true,
    imageUrl: '/assets/products/grocery-coffee.svg',
  },
  {
    storeName: 'Sri Murugan Provisions',
    name: 'Farm Fresh A2 Cow Milk',
    category: 'Grocery',
    variant: '500 ml',
    description: 'Morning batch pasteurized A2 milk in eco pouch.',
    costPrice: 24,
    price: 30,
    mrp: 32,
    stock: 28,
    reserved: 3,
    threshold: 10,
    salesCount: 64,
    available: true,
    imageUrl: '/assets/products/grocery-milk.svg',
  },
  {
    storeName: 'Kaveri Medicals',
    name: 'Dolo 650mg Tablets',
    category: 'Pharma',
    variant: 'Strip of 15',
    description: 'Paracetamol fever & pain relief tablets, sealed batch.',
    costPrice: 24,
    price: 32,
    mrp: 35,
    stock: 24,
    reserved: 0,
    threshold: 8,
    salesCount: 75,
    available: true,
    imageUrl: '/assets/products/pharma-tablets.svg',
  },
  {
    storeName: 'Kaveri Medicals',
    name: 'Digital Clinical Thermometer',
    category: 'Pharma',
    variant: '1 unit',
    description: 'Fast 10-second flexible tip fever thermometer with memory recall.',
    costPrice: 145,
    price: 195,
    mrp: 240,
    stock: 9,
    reserved: 0,
    threshold: 4,
    salesCount: 14,
    available: true,
    imageUrl: '/assets/products/pharma-care.svg',
  },
  {
    storeName: 'Kaveri Medicals',
    name: 'ORS Hydration Electrolyte Pack',
    category: 'Pharma',
    variant: 'Pack of 5',
    description: 'WHO formula citrus oral rehydration sachets.',
    costPrice: 70,
    price: 95,
    mrp: 110,
    stock: 18,
    reserved: 0,
    threshold: 6,
    salesCount: 27,
    available: true,
    imageUrl: '/assets/products/pharma-tablets.svg',
  },
  {
    storeName: 'Bharath Hardware & Tools',
    name: 'Brass Padlock 50mm',
    category: 'Hardware',
    variant: 'Heavy Duty • 3 Keys',
    description: 'Solid forged brass body padlock with hardened steel shackle.',
    costPrice: 215,
    price: 285,
    mrp: 320,
    stock: 8,
    reserved: 0,
    threshold: 3,
    salesCount: 19,
    available: true,
    imageUrl: '/assets/products/hardware-lock.svg',
  },
  {
    storeName: 'Bharath Hardware & Tools',
    name: 'PTFE Plumbing Thread Tape',
    category: 'Hardware',
    variant: 'Pack of 4',
    description: 'High-density leakproof seal tape for taps and pipe joints.',
    costPrice: 38,
    price: 60,
    mrp: 75,
    stock: 30,
    reserved: 0,
    threshold: 10,
    salesCount: 33,
    available: true,
    imageUrl: '/assets/products/hardware-tools.svg',
  },
  {
    storeName: 'Nalli Looms & Cotton',
    name: 'Handloom Cotton Kurta (Sage)',
    category: 'Clothing',
    variant: 'Size L',
    description: 'Breathable 60s count organic handloom cotton kurta in eucalyptus sage.',
    costPrice: 540,
    price: 790,
    mrp: 950,
    stock: 0,
    reserved: 0,
    threshold: 3,
    salesCount: 21,
    available: true,
    imageUrl: '/assets/products/clothing-kurta.svg',
  },
  {
    storeName: 'Nalli Looms & Cotton',
    name: 'Madurai Sungudi Cotton Stole',
    category: 'Clothing',
    variant: '2.1 meters',
    description: 'Lightweight natural-dyed cotton stole for everyday sun protection.',
    costPrice: 220,
    price: 350,
    mrp: 420,
    stock: 11,
    reserved: 0,
    threshold: 4,
    salesCount: 12,
    available: true,
    imageUrl: '/assets/products/clothing-kurta.svg',
  },
  {
    storeName: 'Vetri Electricals',
    name: 'Warm White LED Bulb 9W',
    category: 'Electronics',
    variant: 'Pack of 2',
    description: '2700K cozy warm white LED bulbs with surge protection.',
    costPrice: 110,
    price: 160,
    mrp: 210,
    stock: 15,
    reserved: 0,
    threshold: 5,
    salesCount: 44,
    available: true,
    imageUrl: '/assets/products/electronics-bulb.svg',
  },
  {
    storeName: 'Vetri Electricals',
    name: '3-Pin Surge Extension Spike',
    category: 'Electronics',
    variant: '4 Sockets • 2m',
    description: 'Heavy copper-wire 6A extension board with master switch.',
    costPrice: 270,
    price: 360,
    mrp: 425,
    stock: 6,
    reserved: 0,
    threshold: 4,
    salesCount: 16,
    available: true,
    imageUrl: '/assets/products/electronics-bulb.svg',
  },
  {
    storeName: 'Anbu Organic Greens',
    name: 'Country Tomato & Greens Box',
    category: 'Grocery',
    variant: '2 kg basket',
    description: 'Pesticide-free country tomatoes, curry leaves, and coriander.',
    costPrice: 85,
    price: 120,
    mrp: 150,
    stock: 14,
    reserved: 0,
    threshold: 5,
    salesCount: 31,
    available: true,
    imageUrl: '/assets/products/grocery-greens.svg',
  },
  {
    storeName: 'Anbu Organic Greens',
    name: 'Cold-Pressed Gingelly Oil',
    category: 'Grocery',
    variant: '500 ml',
    description: 'Organic farm-sourced cold-pressed sesame oil.',
    costPrice: 185,
    price: 225,
    mrp: 255,
    stock: 7,
    reserved: 0,
    threshold: 4,
    salesCount: 11,
    available: true,
    imageUrl: '/assets/products/grocery-oil.svg',
  },
  {
    storeName: 'Cauvery Book & Stationery',
    name: 'Recycled Kraft Ruled Notebooks',
    category: 'Other',
    variant: 'Set of 3 • A4',
    description: '180-page unbleached eco-friendly ruled notebooks.',
    costPrice: 115,
    price: 165,
    mrp: 195,
    stock: 20,
    reserved: 0,
    threshold: 6,
    salesCount: 25,
    available: true,
    imageUrl: '/assets/products/other-stationery.svg',
  },
  {
    storeName: 'GreenLeaf Ayurveda',
    name: 'Tulsi Ginger Herbal Kashayam',
    category: 'Pharma',
    variant: '200 ml',
    description: 'Traditional soothing herbal concentrate with wild honey.',
    costPrice: 130,
    price: 185,
    mrp: 215,
    stock: 3,
    reserved: 0,
    threshold: 5,
    salesCount: 18,
    available: true,
    imageUrl: '/assets/products/pharma-care.svg',
  },
  {
    storeName: 'Kovai Spices & Millets',
    name: 'Foxtail Millet (Thinai)',
    category: 'Grocery',
    variant: '1 kg',
    description: 'Whole unpolished native thinai grain rich in dietary fiber.',
    costPrice: 82,
    price: 115,
    mrp: 135,
    stock: 19,
    reserved: 0,
    threshold: 6,
    salesCount: 22,
    available: true,
    imageUrl: '/assets/products/grocery-rice.svg',
  },
  {
    storeName: 'Kovai Spices & Millets',
    name: 'Idli Rice (Salem Parboiled)',
    category: 'Grocery',
    variant: '10 kg',
    description: 'Soft fluffy idli batter rice, aged 12 months.',
    costPrice: 480,
    price: 590,
    mrp: 650,
    stock: 9,
    reserved: 0,
    threshold: 4,
    salesCount: 15,
    available: true,
    imageUrl: '/assets/products/grocery-rice.svg',
  },
  {
    storeName: 'Madras Home Appliances',
    name: 'Stainless Steel Electric Kettle',
    category: 'Electronics',
    variant: '1.5 Litre',
    description: 'Auto shut-off 1500W kettle with concealed heating coil.',
    costPrice: 640,
    price: 850,
    mrp: 1099,
    stock: 4,
    reserved: 0,
    threshold: 3,
    salesCount: 9,
    available: true,
    imageUrl: '/assets/products/electronics-bulb.svg',
  },
];

@Injectable()
export class SeedService implements OnModuleInit {
  private readonly logger = new Logger(SeedService.name);

  constructor(private readonly db: DatabaseService) {}

  async onModuleInit(): Promise<void> {
    if (process.env.AUTO_SEED === 'false') {
      return;
    }
    const existing = await this.db.query<{ count: string }>(
      'SELECT COUNT(*)::text AS count FROM profiles',
    );
    if (Number(existing.rows[0]?.count ?? '0') === 0) {
      await this.resetDemoData();
      this.logger.log('Seeded initial LOCALLOOP demo dataset');
    }
  }

  async resetDemoData(): Promise<{
    stores: number;
    products: number;
    orders: number;
  }> {
    const demoPinHash = hashPin('1234');

    return this.db.transaction(async (tx) => {
      await tx.query('DELETE FROM loyalty_ledger');
      await tx.query('DELETE FROM loyalty_rewards');
      await tx.query('DELETE FROM request_replies');
      await tx.query('DELETE FROM requests');
      await tx.query('DELETE FROM order_items');
      await tx.query('DELETE FROM orders');
      await tx.query('DELETE FROM cart_items');
      await tx.query('DELETE FROM products');
      await tx.query('DELETE FROM stores');
      await tx.query('DELETE FROM profiles');

      // Seed demo customer + second sample customer
      const karthikRes = await tx.query<{ id: string }>(
        `INSERT INTO profiles (role, name, phone, pincode, locality, pin_hash, is_demo)
         VALUES ('customer', 'Karthik Subramanian', '9876500001', '600017', 'T. Nagar, Chennai', $1, true)
         RETURNING id`,
        [demoPinHash],
      );
      const karthikId = karthikRes.rows[0].id;

      const meenakshiRes = await tx.query<{ id: string }>(
        `INSERT INTO profiles (role, name, phone, pincode, locality, pin_hash, is_demo)
         VALUES ('customer', 'Meenakshi Sundaram', '9876500003', '600017', 'Pondy Bazaar, Chennai', $1, false)
         RETURNING id`,
        [demoPinHash],
      );
      const meenakshiId = meenakshiRes.rows[0].id;

      const storeIdByName = new Map<string, string>();

      for (const s of DEMO_STORES) {
        const ownerRes = await tx.query<{ id: string }>(
          `INSERT INTO profiles (role, name, phone, pincode, locality, pin_hash, is_demo)
           VALUES ('retailer', $1, $2, $3, $4, $5, $6)
           RETURNING id`,
          [s.ownerName, s.ownerPhone, s.pincode, s.locality, demoPinHash, Boolean(s.isDemoOwner)],
        );
        const ownerId = ownerRes.rows[0].id;
        const storeRes = await tx.query<{ id: string }>(
          `INSERT INTO stores (owner_id, name, category, locality, pincode, distance_km, phone, offer, is_store_of_day)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
           RETURNING id`,
          [
            ownerId,
            s.storeName,
            s.category,
            s.locality,
            s.pincode,
            s.distanceKm,
            s.ownerPhone,
            s.offer,
            s.isStoreOfDay,
          ],
        );
        storeIdByName.set(s.storeName, storeRes.rows[0].id);
      }

      const productByKey = new Map<string, { id: string; price: number; variant: string }>();

      for (const p of DEMO_PRODUCTS) {
        const storeId = storeIdByName.get(p.storeName);
        if (!storeId) {
          continue;
        }
        const prodRes = await tx.query<{ id: string }>(
          `INSERT INTO products (
             store_id, name, category, variant, description,
             cost_price, price, mrp, stock, reserved, low_stock_threshold, sales_count, available, image_url
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
           RETURNING id`,
          [
            storeId,
            p.name,
            p.category,
            p.variant,
            p.description,
            p.costPrice,
            p.price,
            p.mrp,
            p.stock,
            p.reserved,
            p.threshold,
            p.salesCount,
            p.available,
            p.imageUrl,
          ],
        );
        productByKey.set(`${p.storeName}::${p.name}`, {
          id: prodRes.rows[0].id,
          price: p.price,
          variant: p.variant,
        });
      }

      const muruganStoreId = storeIdByName.get('Sri Murugan Provisions')!;
      const kaveriStoreId = storeIdByName.get('Kaveri Medicals')!;

      // Pending Order 1 (matches reserved: 2 Rice, 1 Gingelly Oil, 2 Toor Dal)
      const order1Res = await tx.query<{ id: string }>(
        `INSERT INTO orders (order_code, store_id, customer_id, total, mode, address, status)
         VALUES ('LL-1042', $1, $2, 1205.00, 'Pickup', 'Counter Pickup at T. Nagar', 'Pending')
         RETURNING id`,
        [muruganStoreId, karthikId],
      );
      const order1Id = order1Res.rows[0].id;
      const rice = productByKey.get('Sri Murugan Provisions::Ponni Raw Rice (Aged)')!;
      const oil = productByKey.get('Sri Murugan Provisions::Cold-Pressed Gingelly Oil')!;
      const dal = productByKey.get('Sri Murugan Provisions::Unpolished Toor Dal')!;
      await tx.query(
        `INSERT INTO order_items (order_id, product_id, product_name, variant, qty, unit_price)
         VALUES ($1, $2, 'Ponni Raw Rice (Aged)', $3, 2, 340),
                ($1, $4, 'Cold-Pressed Gingelly Oil', $5, 1, 215),
                ($1, $6, 'Unpolished Toor Dal', $7, 2, 155)`,
        [order1Id, rice.id, rice.variant, oil.id, oil.variant, dal.id, dal.variant],
      );

      // Pending Order 2 (matches reserved: 1 Filter Coffee, 3 Milk)
      const order2Res = await tx.query<{ id: string }>(
        `INSERT INTO orders (order_code, store_id, customer_id, total, mode, address, status)
         VALUES ('LL-1043', $1, $2, 350.00, 'Delivery', '14 North Usman Rd, T. Nagar, 600017', 'Pending')
         RETURNING id`,
        [muruganStoreId, meenakshiId],
      );
      const order2Id = order2Res.rows[0].id;
      const coffee = productByKey.get('Sri Murugan Provisions::Madras Filter Coffee Powder')!;
      const milk = productByKey.get('Sri Murugan Provisions::Farm Fresh A2 Cow Milk')!;
      await tx.query(
        `INSERT INTO order_items (order_id, product_id, product_name, variant, qty, unit_price)
         VALUES ($1, $2, 'Madras Filter Coffee Powder', $3, 1, 260),
                ($1, $4, 'Farm Fresh A2 Cow Milk', $5, 3, 30)`,
        [order2Id, coffee.id, coffee.variant, milk.id, milk.variant],
      );

      // Historical Completed Order for Karthik (awards 145 points)
      const order3Res = await tx.query<{ id: string }>(
        `INSERT INTO orders (order_code, store_id, customer_id, total, mode, address, status, points_earned, completed_at)
         VALUES ('LL-1018', $1, $2, 1450.00, 'Pickup', 'Counter Pickup', 'Completed', 145, now() - interval '2 days')
         RETURNING id`,
        [kaveriStoreId, karthikId],
      );
      const order3Id = order3Res.rows[0].id;
      const dolo = productByKey.get('Kaveri Medicals::Dolo 650mg Tablets')!;
      const therm = productByKey.get('Kaveri Medicals::Digital Clinical Thermometer')!;
      await tx.query(
        `INSERT INTO order_items (order_id, product_id, product_name, variant, qty, unit_price)
         VALUES ($1, $2, 'Dolo 650mg Tablets', $3, 10, 32),
                ($1, $4, 'Digital Clinical Thermometer', $5, 5, 226)`,
        [order3Id, dolo.id, dolo.variant, therm.id, therm.variant],
      );

      await tx.query(
        `INSERT INTO loyalty_ledger (customer_id, order_id, points_delta, kind, description)
         VALUES ($1, $2, 145, 'EARNED', 'Completed Order LL-1018 (₹1,450)')`,
        [karthikId, order3Id],
      );

      // Loyalty rewards catalog
      await tx.query(
        `INSERT INTO loyalty_rewards (title, description, points_cost, discount_value)
         VALUES
           ('₹25 Neighbourhood Voucher', 'Instant ₹25 off at any participating T. Nagar shop', 50, 25),
           ('Free Local Delivery Pass', 'Waive local doorstep delivery fees on your next 3 orders', 120, 60),
           ('₹100 Artisan Basket Credit', 'Redeem ₹100 towards groceries, spices, or handloom goods', 200, 100)`,
      );

      // Sample FIND IT FOR ME request + retailer quote
      const reqRes = await tx.query<{ id: string }>(
        `INSERT INTO requests (customer_id, item_name, category, locality, notes, status)
         VALUES ($1, 'Salem Idli Rice 10kg Bag', 'Grocery', 'T. Nagar, Chennai', 'Need aged batch for weekend function', 'Open')
         RETURNING id`,
        [karthikId],
      );
      const kovaiStoreId = storeIdByName.get('Kovai Spices & Millets')!;
      await tx.query(
        `INSERT INTO request_replies (request_id, store_id, quoted_price, available_qty, message)
         VALUES ($1, $2, 590.00, 9, 'Aged 12-month Salem batch available right now — can hold for pickup!')`,
        [reqRes.rows[0].id, kovaiStoreId],
      );

      return {
        stores: DEMO_STORES.length,
        products: DEMO_PRODUCTS.length,
        orders: 3,
      };
    });
  }
}
