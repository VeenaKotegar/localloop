import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { DatabaseService } from './database.service';
import { hashPin } from '../common/password.util';
import { DbRunner, Region, StoreCategory } from '../common/types';

interface StoreSeed {
  ownerName: string;
  ownerPhone: string;
  storeName: string;
  category: StoreCategory;
  region: Region;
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
    storeName: 'Nandi Provisions',
    category: 'Grocery',
    region: 'Bangalore City',
    locality: 'Indiranagar, Bangalore City',
    pincode: '560038',
    distanceKm: 0.4,
    offer: '10% off Staples Today',
    isStoreOfDay: true,
    isDemoOwner: true,
  },
  {
    ownerName: 'Lakshmi Narayanan',
    ownerPhone: '9876500011',
    storeName: 'Koramangala Wellness Pharma',
    category: 'Pharma',
    region: 'Bangalore City',
    locality: 'Koramangala, Bangalore City',
    pincode: '560034',
    distanceKm: 0.55,
    offer: 'Free BP Check on Orders ₹250+',
    isStoreOfDay: false,
  },
  {
    ownerName: 'Senthil Kumar',
    ownerPhone: '9876500012',
    storeName: 'Jayanagar Hardware & Tools',
    category: 'Hardware',
    region: 'Bangalore City',
    locality: 'Jayanagar, Bangalore City',
    pincode: '560011',
    distanceKm: 0.85,
    offer: '5% off Brass & Plumbing',
    isStoreOfDay: false,
  },
  {
    ownerName: 'Padma Venkat',
    ownerPhone: '9876500013',
    storeName: 'Basavanagudi Handloom House',
    category: 'Clothing',
    region: 'Bangalore City',
    locality: 'Basavanagudi, Bangalore City',
    pincode: '560004',
    distanceKm: 0.7,
    offer: null,
    isStoreOfDay: false,
  },
  {
    ownerName: 'Vetrivel R.',
    ownerPhone: '9876500014',
    storeName: 'Whitefield Spark Electricals',
    category: 'Electronics',
    region: 'Bangalore City',
    locality: 'Whitefield, Bangalore City',
    pincode: '560066',
    distanceKm: 1.1,
    offer: '1 Year Counter Replacement',
    isStoreOfDay: false,
  },
  {
    ownerName: 'Revathi Krishnan',
    ownerPhone: '9876500016',
    storeName: 'Malleswaram Book & Craft',
    category: 'Other',
    region: 'Bangalore City',
    locality: 'Malleswaram, Bangalore City',
    pincode: '560003',
    distanceKm: 0.9,
    offer: null,
    isStoreOfDay: false,
  },
  {
    ownerName: 'Anbu Selvan',
    ownerPhone: '9876500015',
    storeName: 'Devanahalli Farm Organics',
    category: 'Grocery',
    region: 'Bengaluru Rural',
    locality: 'Devanahalli, Bengaluru Rural',
    pincode: '562110',
    distanceKm: 1.25,
    offer: 'Morning Harvest Fresh',
    isStoreOfDay: false,
  },
  {
    ownerName: 'Dr. Anandraj',
    ownerPhone: '9876500017',
    storeName: 'Doddaballapura Herbals',
    category: 'Pharma',
    region: 'Bengaluru Rural',
    locality: 'Doddaballapura, Bengaluru Rural',
    pincode: '561203',
    distanceKm: 1.45,
    offer: 'Herbal Immunity Combo',
    isStoreOfDay: false,
  },
  {
    ownerName: 'Muthuvel P.',
    ownerPhone: '9876500018',
    storeName: 'Hoskote Millets & Spices',
    category: 'Grocery',
    region: 'Bengaluru Rural',
    locality: 'Hoskote, Bengaluru Rural',
    pincode: '562114',
    distanceKm: 1.8,
    offer: '15% off Heritage Millets',
    isStoreOfDay: false,
  },
  {
    ownerName: 'Gokulnath S.',
    ownerPhone: '9876500019',
    storeName: 'Nelamangala Home Appliances',
    category: 'Electronics',
    region: 'Bengaluru Rural',
    locality: 'Nelamangala, Bengaluru Rural',
    pincode: '562123',
    distanceKm: 2.1,
    offer: null,
    isStoreOfDay: false,
  },
];

const DEMO_PRODUCTS: readonly ProductSeed[] = [
  {
    storeName: 'Nandi Provisions',
    name: 'Sona Masoori Raw Rice (Aged)',
    category: 'Grocery',
    variant: '5 kg',
    description: 'Single-origin aged Karnataka Sona Masoori rice, stone-cleaned and packed fresh.',
    costPrice: 285,
    price: 340,
    mrp: 380,
    stock: 16,
    reserved: 2,
    threshold: 8,
    salesCount: 42,
    available: true,
    imageUrl: '/assets/products/sona-masoori-rice.jpg',
  },
  {
    storeName: 'Nandi Provisions',
    name: 'Cold-Pressed Groundnut Oil',
    category: 'Grocery',
    variant: '500 ml',
    description: 'Wood-pressed ghani groundnut oil crafted for daily South Indian cooking.',
    costPrice: 175,
    price: 215,
    mrp: 245,
    stock: 4,
    reserved: 1,
    threshold: 5,
    salesCount: 38,
    available: true,
    imageUrl: '/assets/products/groundnut-oil.jpg',
  },
  {
    storeName: 'Nandi Provisions',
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
    imageUrl: '/assets/products/toor-dal.jpg',
  },
  {
    storeName: 'Nandi Provisions',
    name: 'Chikmagalur Filter Coffee Powder',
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
    imageUrl: '/assets/products/filter-coffee.jpg',
  },
  {
    storeName: 'Nandi Provisions',
    name: 'Farm Fresh A2 Hallikar Milk',
    category: 'Grocery',
    variant: '500 ml',
    description: 'Morning batch pasteurized A2 Hallikar cow milk in eco pouch.',
    costPrice: 24,
    price: 30,
    mrp: 32,
    stock: 28,
    reserved: 3,
    threshold: 10,
    salesCount: 64,
    available: true,
    imageUrl: '/assets/products/fresh-milk.jpg',
  },
  {
    storeName: 'Koramangala Wellness Pharma',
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
    imageUrl: '/assets/products/paracetamol-tablets.jpg',
  },
  {
    storeName: 'Koramangala Wellness Pharma',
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
    imageUrl: '/assets/products/digital-thermometer.jpg',
  },
  {
    storeName: 'Koramangala Wellness Pharma',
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
    imageUrl: '/assets/products/ors-hydration.jpg',
  },
  {
    storeName: 'Jayanagar Hardware & Tools',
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
    imageUrl: '/assets/products/brass-padlock.jpg',
  },
  {
    storeName: 'Jayanagar Hardware & Tools',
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
    imageUrl: '/assets/products/ptfe-tape.jpg',
  },
  {
    storeName: 'Basavanagudi Handloom House',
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
    imageUrl: '/assets/products/cotton-kurta.jpg',
  },
  {
    storeName: 'Basavanagudi Handloom House',
    name: 'Ilkal Cotton Stole',
    category: 'Clothing',
    variant: '2.1 meters',
    description: 'Lightweight natural-dyed Karnataka handloom cotton stole.',
    costPrice: 220,
    price: 350,
    mrp: 420,
    stock: 11,
    reserved: 0,
    threshold: 4,
    salesCount: 12,
    available: true,
    imageUrl: '/assets/products/cotton-stole.jpg',
  },
  {
    storeName: 'Whitefield Spark Electricals',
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
    imageUrl: '/assets/products/led-bulb.jpg',
  },
  {
    storeName: 'Whitefield Spark Electricals',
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
    imageUrl: '/assets/products/surge-extension.jpg',
  },
  {
    storeName: 'Malleswaram Book & Craft',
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
    imageUrl: '/assets/products/kraft-notebooks.jpg',
  },
  {
    storeName: 'Devanahalli Farm Organics',
    name: 'Country Tomato & Greens Box',
    category: 'Grocery',
    variant: '2 kg basket',
    description: 'Pesticide-free Devanahalli country tomatoes, curry leaves, and coriander.',
    costPrice: 85,
    price: 120,
    mrp: 150,
    stock: 14,
    reserved: 0,
    threshold: 5,
    salesCount: 31,
    available: true,
    imageUrl: '/assets/products/tomato-greens-basket.jpg',
  },
  {
    storeName: 'Devanahalli Farm Organics',
    name: 'Cold-Pressed Sesame Oil',
    category: 'Grocery',
    variant: '500 ml',
    description: 'Rural farm-sourced wood-pressed sesame oil.',
    costPrice: 185,
    price: 225,
    mrp: 255,
    stock: 7,
    reserved: 0,
    threshold: 4,
    salesCount: 11,
    available: true,
    imageUrl: '/assets/products/sesame-oil.jpg',
  },
  {
    storeName: 'Doddaballapura Herbals',
    name: 'Tulsi Ginger Herbal Kashayam',
    category: 'Pharma',
    variant: '200 ml',
    description: 'Traditional soothing herbal concentrate with wild forest honey.',
    costPrice: 130,
    price: 185,
    mrp: 215,
    stock: 3,
    reserved: 0,
    threshold: 5,
    salesCount: 18,
    available: true,
    imageUrl: '/assets/products/tulsi-ginger-herbal.jpg',
  },
  {
    storeName: 'Hoskote Millets & Spices',
    name: 'Foxtail Millet (Navane)',
    category: 'Grocery',
    variant: '1 kg',
    description: 'Whole unpolished Karnataka navane grain rich in dietary fiber.',
    costPrice: 82,
    price: 115,
    mrp: 135,
    stock: 19,
    reserved: 0,
    threshold: 6,
    salesCount: 22,
    available: true,
    imageUrl: '/assets/products/foxtail-millet.jpg',
  },
  {
    storeName: 'Hoskote Millets & Spices',
    name: 'Idli Rice (Aged Karnataka Batch)',
    category: 'Grocery',
    variant: '10 kg',
    description: 'Soft fluffy idli batter parboiled rice, aged 12 months.',
    costPrice: 480,
    price: 590,
    mrp: 650,
    stock: 9,
    reserved: 0,
    threshold: 4,
    salesCount: 15,
    available: true,
    imageUrl: '/assets/products/idli-rice.jpg',
  },
  {
    storeName: 'Nelamangala Home Appliances',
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
    imageUrl: '/assets/products/electric-kettle.jpg',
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
    await this.ensureExtensionCatalog(this.db);
    const existing = await this.db.query<{ count: string }>(
      'SELECT COUNT(*)::text AS count FROM profiles',
    );
    if (Number(existing.rows[0]?.count ?? '0') === 0) {
      await this.resetDemoData();
      this.logger.log('Seeded initial LOCALLOOP Bengaluru demo dataset');
    } else {
      await this.ensureDemoDeveloper(this.db);
    }
  }

  private async ensureDemoDeveloper(runner: DbRunner): Promise<void> {
    const demoPinHash = hashPin('1234');
    await runner.query(
      `INSERT INTO profiles (role, name, phone, pincode, region, locality, pin_hash, is_demo)
       VALUES ('developer', 'Veena Platform Developer', '9876500000', '560001', 'Bangalore City', 'MG Rd, Bengaluru', $1, true)
       ON CONFLICT (phone) DO NOTHING`,
      [demoPinHash],
    );
  }

  private async ensureExtensionCatalog(runner: DbRunner): Promise<void> {
    await runner.query(
      `INSERT INTO platform_settings (id, commission_rate, delivery_base_fee, commission_scope)
       VALUES (1, 0.0500, 25.00, 'DELIVERY_ONLY')
       ON CONFLICT (id) DO NOTHING`,
    );

    await runner.query(
      `INSERT INTO subscription_plans (
         code, name, tier, billing_period, price, duration_months, duration_years, discount_percent,
         max_active_promotions, max_active_group_deals, analytics_enabled, features
       ) VALUES
         ('free-starter', 'Free Starter', 'Free', 'Monthly', 0, 1, 0, 0, 1, 2, false, '["Basic store listing", "1 active promotion", "2 concurrent group deals"]'::jsonb),
         ('standard-monthly', 'Standard Growth (Monthly)', 'Standard', 'Monthly', 299, 1, 0, 0, 3, 5, true, '["Demand prediction", "3 active promotions", "5 concurrent group deals", "Brand profile & multi-branch"]'::jsonb),
         ('standard-annual', 'Standard Growth (1 Year)', 'Standard', 'Annual', 2990, 12, 1, 17, 3, 5, true, '["Save 2 months on annual billing", "Demand prediction", "3 active promotions", "5 concurrent group deals"]'::jsonb),
         ('standard-2yr', 'Standard Growth (2 Years)', 'Standard', '2-Year', 5083, 24, 2, 15, 3, 5, true, '["Save 15% on 2-year lock-in", "Demand prediction", "3 active promotions", "5 concurrent group deals"]'::jsonb),
         ('standard-3yr', 'Standard Growth (3 Years)', 'Standard', '3-Year', 6728, 36, 3, 25, 3, 5, true, '["Save 25% on 3-year license", "Demand prediction", "3 active promotions", "5 concurrent group deals"]'::jsonb),
         ('premium-monthly', 'Premium Partner (Monthly)', 'Premium', 'Monthly', 699, 1, 0, 0, 10, 15, true, '["Up to 10 promotions", "15 concurrent group deals", "Priority Store of the Day", "Full analytics"]'::jsonb),
         ('premium-annual', 'Premium Partner (1 Year)', 'Premium', 'Annual', 6990, 12, 1, 17, 10, 15, true, '["Save ₹1,398 annually", "10 active promotions", "15 concurrent group deals", "Full analytics"]'::jsonb),
         ('premium-2yr', 'Premium Partner (2 Years)', 'Premium', '2-Year', 11883, 24, 2, 15, 10, 15, true, '["Save 15% on 2-year license", "10 promotions", "15 group deals", "Priority Store of the Day"]'::jsonb),
         ('premium-3yr', 'Premium Partner (3 Years)', 'Premium', '3-Year', 15728, 36, 3, 25, 10, 15, true, '["Save 25% on 3-year license", "10 promotions", "15 group deals", "Priority Store of the Day"]'::jsonb)
       ON CONFLICT (code) DO UPDATE SET
         name = EXCLUDED.name,
         tier = EXCLUDED.tier,
         billing_period = EXCLUDED.billing_period,
         price = EXCLUDED.price,
         duration_months = EXCLUDED.duration_months,
         duration_years = EXCLUDED.duration_years,
         discount_percent = EXCLUDED.discount_percent,
         max_active_promotions = EXCLUDED.max_active_promotions,
         max_active_group_deals = EXCLUDED.max_active_group_deals,
         analytics_enabled = EXCLUDED.analytics_enabled,
         features = EXCLUDED.features,
         active = true`,
    );
  }

  async resetDemoData(): Promise<{
    stores: number;
    products: number;
    orders: number;
  }> {
    const demoPinHash = hashPin('1234');

    return this.db.transaction(async (tx) => {
      await this.ensureExtensionCatalog(tx);

      await tx.query('DELETE FROM customer_referrals');
      await tx.query('DELETE FROM platform_ledger');
      await tx.query('DELETE FROM retailer_settlements');
      await tx.query('DELETE FROM subscription_events');
      await tx.query('DELETE FROM subscription_invoices');
      await tx.query('DELETE FROM retailer_subscriptions');
      await tx.query('DELETE FROM phone_callbacks');
      await tx.query('DELETE FROM group_deal_participants');
      await tx.query('DELETE FROM group_deals');
      await tx.query('DELETE FROM promotions');
      await tx.query('DELETE FROM brand_locations');
      await tx.query('DELETE FROM brands');
      await tx.query('DELETE FROM customer_recent_searches');
      await tx.query('DELETE FROM customer_saved_products');
      await tx.query('DELETE FROM feedback');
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

      // Seed demo customer (Bangalore City) + second customer (Bengaluru Rural)
      const karthikRes = await tx.query<{ id: string }>(
        `INSERT INTO profiles (role, name, phone, pincode, region, locality, referral_code, pin_hash, is_demo)
         VALUES ('customer', 'Karthik Subramanian', '9876500001', '560038', 'Bangalore City', '100ft Rd, Indiranagar', 'LOOP-KARTHIK', $1, true)
         RETURNING id`,
        [demoPinHash],
      );
      const karthikId = karthikRes.rows[0].id;

      const meenakshiRes = await tx.query<{ id: string }>(
        `INSERT INTO profiles (role, name, phone, pincode, region, locality, referral_code, pin_hash, is_demo)
         VALUES ('customer', 'Meenakshi Sundaram', '9876500003', '562110', 'Bengaluru Rural', 'Fort Rd, Devanahalli', 'LOOP-MEENA', $1, false)
         RETURNING id`,
        [demoPinHash],
      );
      const meenakshiId = meenakshiRes.rows[0].id;

      const devRes = await tx.query<{ id: string }>(
        `INSERT INTO profiles (role, name, phone, pincode, region, locality, pin_hash, is_demo)
         VALUES ('developer', 'Veena Platform Developer', '9876500000', '560001', 'Bangalore City', 'MG Rd, Bengaluru', $1, true)
         RETURNING id`,
        [demoPinHash],
      );
      const developerId = devRes.rows[0].id;

      const storeIdByName = new Map<string, string>();
      const ownerIdByStoreName = new Map<string, string>();
      let muruganOwnerId = '';

      for (const s of DEMO_STORES) {
        const ownerRes = await tx.query<{ id: string }>(
          `INSERT INTO profiles (role, name, phone, pincode, region, locality, pin_hash, is_demo)
           VALUES ('retailer', $1, $2, $3, $4, $5, $6, $7)
           RETURNING id`,
          [s.ownerName, s.ownerPhone, s.pincode, s.region, s.locality, demoPinHash, Boolean(s.isDemoOwner)],
        );
        const ownerId = ownerRes.rows[0].id;
        ownerIdByStoreName.set(s.storeName, ownerId);
        if (s.isDemoOwner) {
          muruganOwnerId = ownerId;
        }
        const storeRes = await tx.query<{ id: string }>(
          `INSERT INTO stores (owner_id, name, category, region, locality, pincode, distance_km, phone, offer, is_store_of_day)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
           RETURNING id`,
          [
            ownerId,
            s.storeName,
            s.category,
            s.region,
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

      const nandiStoreId = storeIdByName.get('Nandi Provisions')!;
      const pharmaStoreId = storeIdByName.get('Koramangala Wellness Pharma')!;

      const rice = productByKey.get('Nandi Provisions::Sona Masoori Raw Rice (Aged)')!;
      const oil = productByKey.get('Nandi Provisions::Cold-Pressed Groundnut Oil')!;
      const dal = productByKey.get('Nandi Provisions::Unpolished Toor Dal')!;
      const coffee = productByKey.get('Nandi Provisions::Chikmagalur Filter Coffee Powder')!;
      const milk = productByKey.get('Nandi Provisions::Farm Fresh A2 Hallikar Milk')!;
      const dolo = productByKey.get('Koramangala Wellness Pharma::Dolo 650mg Tablets')!;
      const therm = productByKey.get('Koramangala Wellness Pharma::Digital Clinical Thermometer')!;

      // Pending Order 1 (matches reserved: 2 Rice, 1 Groundnut Oil, 2 Toor Dal)
      const order1Res = await tx.query<{ id: string }>(
        `INSERT INTO orders (
           order_code, store_id, customer_id, total, mode, address,
           payment_method, payment_status, payment_reference, status
         )
         VALUES ('LL-1042', $1, $2, 1205.00, 'Pickup', 'Counter Pickup at Indiranagar', 'UPI', 'Paid', 'PAY-UPI-LL1042', 'Pending')
         RETURNING id`,
        [nandiStoreId, karthikId],
      );
      await tx.query(
        `INSERT INTO order_items (order_id, product_id, product_name, variant, qty, unit_price)
         VALUES ($1, $2, 'Sona Masoori Raw Rice (Aged)', $3, 2, 340),
                ($1, $4, 'Cold-Pressed Groundnut Oil', $5, 1, 215),
                ($1, $6, 'Unpolished Toor Dal', $7, 2, 155)`,
        [order1Res.rows[0].id, rice.id, rice.variant, oil.id, oil.variant, dal.id, dal.variant],
      );

      // Pending Order 2 (matches reserved: 1 Coffee Powder, 3 Milk)
      const order2Res = await tx.query<{ id: string }>(
        `INSERT INTO orders (
           order_code, store_id, customer_id, total, mode, address,
           payment_method, payment_status, payment_reference, status
         )
         VALUES ('LL-1043', $1, $2, 350.00, 'Delivery', 'Fort Rd, Devanahalli, 562110', 'COD', 'Pending', 'COD-LL-1043', 'Pending')
         RETURNING id`,
        [nandiStoreId, meenakshiId],
      );
      await tx.query(
        `INSERT INTO order_items (order_id, product_id, product_name, variant, qty, unit_price)
         VALUES ($1, $2, 'Chikmagalur Filter Coffee Powder', $3, 1, 260),
                ($1, $4, 'Farm Fresh A2 Hallikar Milk', $5, 3, 30)`,
        [order2Res.rows[0].id, coffee.id, coffee.variant, milk.id, milk.variant],
      );

      // Historical Completed Order LL-1018 (₹1450 -> 29 Loyalty Coins @ ₹50/coin)
      const order3Res = await tx.query<{ id: string }>(
        `INSERT INTO orders (
           order_code, store_id, customer_id, total, mode, address,
           payment_method, payment_status, payment_reference, status, points_earned, completed_at
         )
         VALUES ('LL-1018', $1, $2, 1450.00, 'Pickup', 'Counter Pickup', 'UPI', 'Paid', 'PAY-UPI-LL1018', 'Completed', 29, now() - interval '3 days')
         RETURNING id`,
        [pharmaStoreId, karthikId],
      );
      await tx.query(
        `INSERT INTO order_items (order_id, product_id, product_name, variant, qty, unit_price)
         VALUES ($1, $2, 'Dolo 650mg Tablets', $3, 10, 32),
                ($1, $4, 'Digital Clinical Thermometer', $5, 5, 226)`,
        [order3Res.rows[0].id, dolo.id, dolo.variant, therm.id, therm.variant],
      );
      await tx.query(
        `INSERT INTO loyalty_ledger (customer_id, order_id, points_delta, kind, description)
         VALUES ($1, $2, 29, 'EARNED', 'Completed Order LL-1018 (₹1,450 — 29 Loyalty Coins)')`,
        [karthikId, order3Res.rows[0].id],
      );

      // Historical Completed Order LL-1015 at Nandi Provisions (₹680 -> 13 Loyalty Coins)
      const order4Res = await tx.query<{ id: string }>(
        `INSERT INTO orders (
           order_code, store_id, customer_id, total, mode, address,
           payment_method, payment_status, payment_reference, status, points_earned, completed_at
         )
         VALUES ('LL-1015', $1, $2, 680.00, 'Pickup', 'Counter Pickup at Indiranagar', 'Credit Card', 'Paid', 'PAY-CC-LL1015', 'Completed', 13, now() - interval '10 days')
         RETURNING id`,
        [nandiStoreId, karthikId],
      );
      await tx.query(
        `INSERT INTO order_items (order_id, product_id, product_name, variant, qty, unit_price)
         VALUES ($1, $2, 'Sona Masoori Raw Rice (Aged)', $3, 2, 340)`,
        [order4Res.rows[0].id, rice.id, rice.variant],
      );
      await tx.query(
        `INSERT INTO loyalty_ledger (customer_id, order_id, points_delta, kind, description)
         VALUES ($1, $2, 13, 'EARNED', 'Completed Order LL-1015 (₹680 — 13 Loyalty Coins)')`,
        [karthikId, order4Res.rows[0].id],
      );

      // Historical Completed Order LL-1009 at Nandi Provisions (₹550 -> 11 Loyalty Coins)
      const order5Res = await tx.query<{ id: string }>(
        `INSERT INTO orders (
           order_code, store_id, customer_id, total, mode, address,
           payment_method, payment_status, payment_reference, status, points_earned, completed_at
         )
         VALUES ('LL-1009', $1, $2, 550.00, 'Delivery', 'Fort Rd, Devanahalli, 562110', 'Debit Card', 'Paid', 'PAY-DC-LL1009', 'Completed', 11, now() - interval '24 days')
         RETURNING id`,
        [nandiStoreId, meenakshiId],
      );
      await tx.query(
        `INSERT INTO order_items (order_id, product_id, product_name, variant, qty, unit_price)
         VALUES ($1, $2, 'Chikmagalur Filter Coffee Powder', $3, 2, 260),
                ($1, $4, 'Farm Fresh A2 Hallikar Milk', $5, 1, 30)`,
        [order5Res.rows[0].id, coffee.id, coffee.variant, milk.id, milk.variant],
      );
      await tx.query(
        `INSERT INTO loyalty_ledger (customer_id, order_id, points_delta, kind, description)
         VALUES ($1, $2, 11, 'EARNED', 'Completed Order LL-1009 (₹550 — 11 Loyalty Coins)')`,
        [meenakshiId, order5Res.rows[0].id],
      );

      // Historical Completed Order LL-1004 at Nandi Provisions (₹525 -> 10 Loyalty Coins)
      const order6Res = await tx.query<{ id: string }>(
        `INSERT INTO orders (
           order_code, store_id, customer_id, total, mode, address,
           payment_method, payment_status, payment_reference, status, points_earned, completed_at
         )
         VALUES ('LL-1004', $1, $2, 525.00, 'Pickup', 'Counter Pickup at Indiranagar', 'UPI', 'Paid', 'PAY-UPI-LL1004', 'Completed', 10, now() - interval '38 days')
         RETURNING id`,
        [nandiStoreId, meenakshiId],
      );
      await tx.query(
        `INSERT INTO order_items (order_id, product_id, product_name, variant, qty, unit_price)
         VALUES ($1, $2, 'Sona Masoori Raw Rice (Aged)', $3, 1, 340),
                ($1, $4, 'Unpolished Toor Dal', $5, 1, 155),
                ($1, $6, 'Farm Fresh A2 Hallikar Milk', $7, 1, 30)`,
        [order6Res.rows[0].id, rice.id, rice.variant, dal.id, dal.variant, milk.id, milk.variant],
      );
      await tx.query(
        `INSERT INTO loyalty_ledger (customer_id, order_id, points_delta, kind, description)
         VALUES ($1, $2, 10, 'EARNED', 'Completed Order LL-1004 (₹525 — 10 Loyalty Coins)')`,
        [meenakshiId, order6Res.rows[0].id],
      );

      // Loyalty rewards catalog (10 Loyalty Coins = ₹1)
      await tx.query(
        `INSERT INTO loyalty_rewards (title, description, points_cost, discount_value)
         VALUES
           ('₹10 Neighbourhood Voucher', 'Redeem 100 Loyalty Coins for ₹10 off at any Bangalore City or Rural shop (10 Coins = ₹1)', 100, 10),
           ('₹25 Local Delivery Pass', 'Redeem 250 Loyalty Coins for ₹25 delivery fee waiver across Bengaluru (10 Coins = ₹1)', 250, 25),
           ('₹50 Artisan Basket Credit', 'Redeem 500 Loyalty Coins for ₹50 towards groceries, spices, or handloom goods (10 Coins = ₹1)', 500, 50)`,
      );

      // Sample FIND IT FOR ME request + retailer quote
      const reqRes = await tx.query<{ id: string }>(
        `INSERT INTO requests (customer_id, item_name, category, locality, notes, status)
         VALUES ($1, 'Aged Idli Rice 10kg Bag', 'Grocery', 'Indiranagar, Bangalore City', 'Need aged batch for weekend function', 'Open')
         RETURNING id`,
        [karthikId],
      );
      const hoskoteStoreId = storeIdByName.get('Hoskote Millets & Spices')!;
      await tx.query(
        `INSERT INTO request_replies (request_id, store_id, quoted_price, available_qty, message)
         VALUES ($1, $2, 590.00, 9, 'Aged 12-month batch available right now in Hoskote — ready for pickup or city dispatch!')`,
        [reqRes.rows[0].id, hoskoteStoreId],
      );

      // Seed bilateral feedback from both customer and retailer ends
      await tx.query(
        `INSERT INTO feedback (profile_id, role, rating, category, region, comment)
         VALUES
           ($1, 'customer', 5, 'Checkout & Payments', 'Bangalore City', 'UPI payment and instant stock reservation at Nandi Provisions in Indiranagar worked effortlessly.'),
           ($2, 'customer', 5, 'Regional Coverage', 'Bengaluru Rural', 'Wonderful to see Devanahalli and Hoskote shops listed with live stock alongside Bangalore City stores.'),
           ($3, 'retailer', 5, 'Demand Prediction', 'Bangalore City', 'Next-month order prediction highlighted low oil and filter coffee stock ahead of the weekend rush.')`,
        [karthikId, meenakshiId, muruganOwnerId],
      );

      // Seed v3 extension data (Saved & Searches, Brand + Locations, Promotions, Group Deal, Subscriptions, Ledger, Callbacks)
      await tx.query(
        `INSERT INTO customer_saved_products (customer_id, product_id)
         VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [karthikId, oil.id],
      );
      await tx.query(
        `INSERT INTO customer_recent_searches (customer_id, query, category, region, locality)
         VALUES ($1, 'Rice', 'Grocery', 'Bangalore City', 'Indiranagar')`,
        [karthikId],
      );

      const brandRes = await tx.query<{ id: string }>(
        `INSERT INTO brands (owner_id, name, slug, logo_url, description, category, contact_phone)
         VALUES ($1, 'Nandi Heritage Bazaar', 'nandi-heritage', '/assets/products/nandi-heritage-brand.jpg',
                 'Family-run Bengaluru neighbourhood grocer sourcing direct from Karnataka farms.',
                 'Grocery', '9876500002')
         RETURNING id`,
        [muruganOwnerId],
      );
      const brandId = brandRes.rows[0].id;
      const devanahalliStoreId = storeIdByName.get('Devanahalli Farm Organics')!;

      await tx.query(
        `INSERT INTO brand_locations (brand_id, store_id, branch_name, region, locality, pincode, phone)
         VALUES
           ($1, $2, 'Nandi Indiranagar Flagship', 'Bangalore City', 'Indiranagar, Bangalore City', '560038', '9876500002'),
           ($1, $3, 'Nandi Rural Collection Hub', 'Bengaluru Rural', 'Devanahalli, Bengaluru Rural', '562110', '9876500015')`,
        [brandId, nandiStoreId, devanahalliStoreId],
      );

      await tx.query(
        `INSERT INTO promotions (
           store_id, brand_id, product_id, title, description, campaign_type,
           target_region, target_locality, target_pincode, budget, starts_at, ends_at, status, impressions
         ) VALUES
           ($1, $2, $3, 'Indiranagar Fresh Harvest Celebration',
            'Aged Sona Masoori & wood-pressed oils now restocked in Indiranagar with instant counter pickup.',
            'StorePromo', 'Bangalore City', 'Indiranagar', '560038', 1200,
            now() - interval '2 days', now() + interval '14 days', 'Active', 48),
           ($4, null, null, 'Devanahalli Morning Farm Organics Launch',
            'Fresh farm baskets delivered across Devanahalli & Doddaballapura routes.',
            'NewBrandLaunch', 'Bengaluru Rural', 'Devanahalli', '562110', 850,
            now() - interval '1 day', now() + interval '10 days', 'Active', 29)`,
        [nandiStoreId, brandId, rice.id, devanahalliStoreId],
      );

      const dealRes = await tx.query<{ id: string }>(
        `INSERT INTO group_deals (
           store_id, product_id, title, normal_price, deal_price,
           min_qty, max_qty, current_qty, mode, starts_at, ends_at, status
         ) VALUES (
           $1, $2, 'Neighbourhood 5kg Sona Masoori Group Buy', 340, 290,
           3, 10, 1, 'Pickup', now(), now() + interval '3 days', 'Open'
         ) RETURNING id`,
        [nandiStoreId, rice.id],
      );
      await tx.query(
        `INSERT INTO group_deal_participants (deal_id, customer_id, qty, status)
         VALUES ($1, $2, 1, 'Joined')`,
        [dealRes.rows[0].id, meenakshiId],
      );

      // Seed retailer subscription (Annual plan for Nandi Provisions + Simulated invoice)
      const annualPlanRes = await tx.query<{ id: string; name: string; price: string | number }>(
        `SELECT id, name, price FROM subscription_plans WHERE code = 'standard-annual'`,
      );
      if (annualPlanRes.rows[0]) {
        const plan = annualPlanRes.rows[0];
        const subRes = await tx.query<{ id: string }>(
          `INSERT INTO retailer_subscriptions (
             store_id, owner_id, plan_id, plan_name_snapshot, tier, billing_period,
             price_snapshot, status, auto_renew, starts_at, ends_at
           ) VALUES (
             $1, $2, $3, $4, 'Standard', 'Annual', $5, 'Active', true,
             now() - interval '15 days', now() + interval '350 days'
           ) RETURNING id`,
          [nandiStoreId, muruganOwnerId, plan.id, plan.name, Number(plan.price)],
        );
        await tx.query(
          `INSERT INTO subscription_invoices (
             subscription_id, store_id, invoice_code, amount, status, due_at, paid_at
           ) VALUES ($1, $2, 'INV-NANDI-YR1', $3, 'SimulatedPaid', now() - interval '15 days', now() - interval '15 days')`,
          [subRes.rows[0].id, nandiStoreId, Number(plan.price)],
        );
        await tx.query(
          `INSERT INTO subscription_events (subscription_id, event_type, description)
           VALUES ($1, 'ACTIVATED', 'Seeded 1-Year Standard Growth subscription (Simulated Billing)')`,
          [subRes.rows[0].id],
        );
      }

      // Seed multi-year 2-Year developer license on Devanahalli Farm Organics
      const ruralStoreId = storeIdByName.get('Devanahalli Farm Organics');
      const ruralOwnerId = ownerIdByStoreName.get('Devanahalli Farm Organics');
      const twoYrPlanRes = await tx.query<{ id: string; name: string; price: string | number }>(
        `SELECT id, name, price FROM subscription_plans WHERE code = 'standard-2yr'`,
      );
      if (ruralStoreId && ruralOwnerId && twoYrPlanRes.rows[0]) {
        const p2 = twoYrPlanRes.rows[0];
        const sub2Res = await tx.query<{ id: string }>(
          `INSERT INTO retailer_subscriptions (
             store_id, owner_id, plan_id, plan_name_snapshot, tier, billing_period,
             price_snapshot, status, auto_renew, starts_at, ends_at, assigned_by_profile_id
           ) VALUES (
             $1, $2, $3, $4, 'Standard', '2-Year', $5, 'Active', true,
             now() - interval '10 days', now() + interval '720 days', $6
           ) RETURNING id`,
          [ruralStoreId, ruralOwnerId, p2.id, p2.name, Number(p2.price), developerId],
        );
        await tx.query(
          `INSERT INTO subscription_invoices (
             subscription_id, store_id, invoice_code, amount, status, due_at, paid_at
           ) VALUES ($1, $2, 'INV-DEV-2YR1', $3, 'SimulatedPaid', now() - interval '10 days', now() - interval '10 days')`,
          [sub2Res.rows[0].id, ruralStoreId, Number(p2.price)],
        );
        await tx.query(
          `INSERT INTO subscription_events (subscription_id, event_type, description)
           VALUES ($1, 'DEVELOPER_ASSIGNED', 'Seeded 2-Year developer shop owner license (15% multi-year savings)')`,
          [sub2Res.rows[0].id],
        );
      }

      // Commission & simulated billing snapshots for seeded Nandi Provisions completed orders
      await tx.query(
        `UPDATE orders SET delivery_fee = 25.00, commission_rate_snapshot = 0.0500, commission_amount = 27.50, net_retailer_amount = 522.50
         WHERE id = $1`,
        [order5Res.rows[0].id],
      );
      await tx.query(
        `INSERT INTO platform_ledger (store_id, order_id, entry_type, gross_amount, commission_amount, net_amount, description, simulated)
         VALUES
           ($1, $2, 'ORDER_CREDIT', 680.00, 0, 680.00, 'Completed Pickup Order LL-1015 (₹680)', true),
           ($1, $3, 'ORDER_CREDIT', 550.00, 0, 550.00, 'Completed Delivery Order LL-1009 (₹550)', true),
           ($1, $3, 'COMMISSION_DEBIT', 0, 27.50, -27.50, 'Simulated platform commission (5%) on LL-1009', true),
           ($1, $4, 'ORDER_CREDIT', 525.00, 0, 525.00, 'Completed Pickup Order LL-1004 (₹525)', true)`,
        [nandiStoreId, order4Res.rows[0].id, order5Res.rows[0].id, order6Res.rows[0].id],
      );

      await tx.query(
        `INSERT INTO phone_callbacks (store_id, customer_id, customer_phone, notes, status)
         VALUES ($1, $2, '9876500003', 'Call back about 10kg rice & coffee bundle from Indiranagar shop', 'Requested')`,
        [nandiStoreId, meenakshiId],
      );

      return {
        stores: DEMO_STORES.length,
        products: DEMO_PRODUCTS.length,
        orders: 6,
      };
    });
  }
}
