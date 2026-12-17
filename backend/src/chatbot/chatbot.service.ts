import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import type { AuthUser, Region } from '../common/types';
import { OrdersService } from '../orders/orders.service';
import { ProductsService } from '../products/products.service';
import { StoresService } from '../stores/stores.service';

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

export interface ChatbotResponseView {
  reply: string;
  suggestions: ChatbotSuggestion[];
  matchedProducts: ChatbotProductMatch[];
}

const SEARCH_STOP_WORDS = new Set([
  'a',
  'an',
  'and',
  'any',
  'are',
  'at',
  'availability',
  'available',
  'bangalore',
  'bengaluru',
  'buy',
  'can',
  'check',
  'city',
  'do',
  'find',
  'for',
  'from',
  'get',
  'have',
  'hello',
  'help',
  'hey',
  'hi',
  'how',
  'i',
  'in',
  'is',
  'item',
  'items',
  'localloop',
  'looking',
  'me',
  'much',
  'near',
  'need',
  'of',
  'on',
  'please',
  'price',
  'product',
  'products',
  'rural',
  'search',
  'shop',
  'shops',
  'show',
  'stock',
  'store',
  'stores',
  'tell',
  'the',
  'to',
  'what',
  'where',
  'which',
  'with',
  'you',
]);

@Injectable()
export class ChatbotService {
  constructor(
    private readonly db: DatabaseService,
    private readonly storesService: StoresService,
    private readonly productsService: ProductsService,
    private readonly ordersService: OrdersService,
  ) {}

  private resolveRegionFilter(lower: string, explicitRegion?: Region | 'All'): Region | undefined {
    if (lower.includes('rural') || lower.includes('devanahalli') || lower.includes('hoskote') || lower.includes('doddaballapur') || lower.includes('nelamangala')) {
      return 'Bengaluru Rural';
    }
    if (lower.includes('city') || lower.includes('indiranagar') || lower.includes('koramangala') || lower.includes('jayanagar') || lower.includes('whitefield') || lower.includes('malleswaram')) {
      return 'Bangalore City';
    }
    if (explicitRegion === 'Bangalore City' || explicitRegion === 'Bengaluru Rural') {
      return explicitRegion;
    }
    return undefined;
  }

  private extractSearchQuery(message: string): string {
    const tokens = message
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((token) => token.length >= 2 && !SEARCH_STOP_WORDS.has(token));
    return tokens.slice(0, 3).join(' ');
  }

  async respond(
    rawMessage: string,
    user: AuthUser | null,
    explicitRegion?: Region | 'All',
  ): Promise<ChatbotResponseView> {
    const trimmed = rawMessage.trim();
    const lower = trimmed.toLowerCase();
    const regionFilter = this.resolveRegionFilter(lower, explicitRegion);

    const defaultSuggestions: ChatbotSuggestion[] =
      user?.role === 'retailer'
        ? [
            { label: 'Next month prediction', query: 'What is my order prediction for next month?' },
            { label: 'Low stock alert', query: 'Check low stock alerts in my store' },
            { label: 'Feedback rating', query: 'What is our customer feedback rating?' },
            { label: 'Payment options', query: 'What payment methods do customers have?' },
          ]
        : [
            { label: 'Loyalty coins rule', query: 'How do Loyalty Coins work?' },
            { label: 'Payment methods', query: 'What payment gateway options are supported?' },
            { label: 'Bengaluru Rural shops', query: 'Show stores in Bengaluru Rural' },
            { label: 'Find cold-pressed oil', query: 'Find cold-pressed oil in stock' },
          ];

    // 1. Next-month order prediction & stock forecast
    if (
      lower.includes('predict') ||
      lower.includes('forecast') ||
      lower.includes('next month') ||
      lower.includes('restock') ||
      lower.includes('low stock')
    ) {
      if (user?.role === 'retailer') {
        const [prediction, inventory] = await Promise.all([
          this.ordersService.getRetailerPrediction(user.storeId),
          this.productsService.getRetailerInventory(user.storeId),
        ]);
        const lowItems = inventory.products
          .filter((item) => item.isLowStock || item.isOutOfStock)
          .slice(0, 3)
          .map((item) => `${item.name} (${item.availableStock} avail)`);
        const restockSkus = prediction.skuForecasts
          .filter((sku) => sku.recommendedRestockQty > 0)
          .slice(0, 3)
          .map((sku) => `${sku.productName}: order +${sku.recommendedRestockQty}`);

        return {
          reply: [
            `Next Month Forecast for ${prediction.storeName}: **${prediction.predictedNextMonthOrders} projected orders** (confidence range ${prediction.confidenceMinOrders}–${prediction.confidenceMaxOrders}) worth **₹${prediction.predictedNextMonthRevenue.toLocaleString('en-IN')}** revenue (est. profit ₹${prediction.predictedNextMonthProfit.toLocaleString('en-IN')}).`,
            `Top payment method: **${prediction.topPaymentMethod}** · Pickup share: **${prediction.pickupSharePercent}%**.`,
            restockSkus.length > 0
              ? `Recommended restocks: ${restockSkus.join('; ')}.`
              : lowItems.length > 0
                ? `Low stock items right now: ${lowItems.join(', ')}.`
                : 'Your stock runway looks healthy for next month.',
          ].join('\n\n'),
          suggestions: defaultSuggestions,
          matchedProducts: [],
        };
      }

      return {
        reply:
          'Retailers on LOCALLOOP get an automated **Order Prediction for Next Month** report in the Merchant Portal, forecasting expected orders, projected revenue, top payment channel, and SKU-level restock quantities.',
        suggestions: defaultSuggestions,
        matchedProducts: [],
      };
    }

    // 2. Loyalty coins rule & live balance
    if (
      lower.includes('coin') ||
      lower.includes('loyalty') ||
      lower.includes('point') ||
      lower.includes('reward') ||
      lower.includes('15000') ||
      lower.includes('15,000')
    ) {
      let balanceLine = '';
      if (user) {
        const balRes = await this.db.query<{ balance: string | number }>(
          `SELECT COALESCE(SUM(points_delta), 0)::int AS balance
           FROM loyalty_ledger
           WHERE customer_id = $1`,
          [user.sub],
        );
        const coins = Number(balRes.rows[0]?.balance ?? 0);
        balanceLine = `\n\nYour current balance: **${coins} Loyalty Coins** (worth **₹${coins}** in instant discount at checkout or in Loyalty Passport).`;
      }

      return {
        reply: [
          'LOCALLOOP Loyalty Coins follow a clear value model:',
          '• **Earn**: Minimum **₹50** order earns **1 Loyalty Coin** (1 coin per ₹50 spent; orders below ₹50 earn 0 coins).',
          '• **High-Value Bonus**: Spending **₹15,000+** in a single order unlocks **+100 bonus Loyalty Coins** (for example, ₹15,000 earns 300 + 100 = **400 coins**).',
          `• **Value**: **1 Loyalty Coin = ₹1** — apply coins directly at checkout or unlock reward vouchers.${balanceLine}`,
        ].join('\n'),
        suggestions: defaultSuggestions,
        matchedProducts: [],
      };
    }

    // 3. Payment gateway options
    if (
      lower.includes('payment') ||
      lower.includes('gateway') ||
      lower.includes('upi') ||
      lower.includes('credit') ||
      lower.includes('debit') ||
      lower.includes('cod') ||
      lower.includes('cash on delivery') ||
      lower.includes('checkout')
    ) {
      return {
        reply: [
          'LOCALLOOP checkout supports 4 Payment Gateway methods:',
          '• **Credit Card** (instant authorization with card verification)',
          '• **Debit Card** (instant authorization via RuPay / Visa / Mastercard)',
          '• **UPI** (GPay, PhonePe, Paytm, BHIM via UPI ID)',
          '• **COD** (Cash on Delivery — marked Paid upon handoff completion)',
          'You can also stack **Loyalty Coins (1 coin = ₹1)** on top of any payment method. Cancelled or rejected orders refund both the payment and any redeemed coins.',
        ].join('\n'),
        suggestions: defaultSuggestions,
        matchedProducts: [],
      };
    }

    // 4. Customer or retailer orders
    if (
      lower.includes('my order') ||
      lower.includes('order status') ||
      lower.includes('track order') ||
      lower.includes('recent order')
    ) {
      if (user?.role === 'customer') {
        const orders = await this.ordersService.getCustomerOrders(user.sub);
        if (orders.length === 0) {
          return {
            reply: 'You have not placed any orders yet. Add local items from Bangalore City or Bengaluru Rural stores and choose your preferred payment method at checkout.',
            suggestions: defaultSuggestions,
            matchedProducts: [],
          };
        }
        const recentLines = orders.slice(0, 3).map(
          (o) =>
            `• **${o.orderCode}** (${o.storeName}) — ₹${o.total} via ${o.paymentMethod} (${o.paymentStatus}) · Status: **${o.status}**`,
        );
        return {
          reply: `Here are your latest ${Math.min(3, orders.length)} orders:\n${recentLines.join('\n')}`,
          suggestions: defaultSuggestions,
          matchedProducts: [],
        };
      }
      if (user?.role === 'retailer') {
        const summary = await this.ordersService.getRetailerOrders(user.storeId);
        const completedCount = summary.orders.filter((o) => o.status === 'Completed').length;
        return {
          reply: `Store Order Summary: **${summary.orders.length} total orders**, **${summary.activeCount} active** in queue, **${completedCount} completed**, today's revenue **₹${summary.todayRevenue.toLocaleString('en-IN')}**, repeat customers **${summary.repeatCustomersCount}**.`,
          suggestions: defaultSuggestions,
          matchedProducts: [],
        };
      }
      return {
        reply: 'Sign in as a Customer or Retailer to check your live orders, payment references, and delivery status.',
        suggestions: defaultSuggestions,
        matchedProducts: [],
      };
    }

    // 5. Feedback summary
    if (lower.includes('feedback') || lower.includes('rating') || lower.includes('review')) {
      const fbRes = await this.db.query<{ avg_rating: string | number | null; total_count: string | number }>(
        `SELECT ROUND(AVG(rating)::numeric, 1) AS avg_rating, COUNT(*)::int AS total_count FROM feedback`,
      );
      const avg = Number(fbRes.rows[0]?.avg_rating ?? 0);
      const count = Number(fbRes.rows[0]?.total_count ?? 0);
      return {
        reply:
          count > 0
            ? `Community Feedback across Customers & Retailers averages **${avg} / 5 stars** from **${count} reviews**. Open the **Feedback** tab in either portal to share your own 1–5 star rating.`
            : 'No community reviews have been posted yet. Open the **Feedback** tab in either the Customer or Retailer dashboard to submit the first rating.',
        suggestions: defaultSuggestions,
        matchedProducts: [],
      };
    }

    // 6. Stores & Bangalore City / Bengaluru Rural regions
    const storeKeywords = ['store', 'shop', 'bangalore', 'bengaluru', 'rural', 'city', 'where', 'region', 'area', 'location'];
    const isStoreQuery = storeKeywords.some((kw) => lower.includes(kw));
    const searchQuery = this.extractSearchQuery(trimmed);

    if (searchQuery.length >= 2 && (!isStoreQuery || lower.includes('find') || lower.includes('buy') || lower.includes('stock') || lower.includes('price'))) {
      const matches = await this.productsService.listPublicProducts({
        search: searchQuery,
        region: regionFilter,
      });
      if (matches.length > 0) {
        const top = matches.slice(0, 4);
        const lines = top.map(
          (p) =>
            `• **${p.name}** at ${p.storeName} (${p.storeRegion}) — **₹${p.price}** (${p.availableStock > 0 ? `${p.availableStock} in stock` : 'Out of stock'})`,
        );
        return {
          reply: `Found **${matches.length}** matching item${matches.length === 1 ? '' : 's'}${regionFilter ? ` in ${regionFilter}` : ''}:\n${lines.join('\n')}`,
          suggestions: defaultSuggestions,
          matchedProducts: top.map((p) => ({
            id: p.id,
            name: p.name,
            storeName: p.storeName,
            storeRegion: p.storeRegion,
            price: p.price,
            stock: p.availableStock,
          })),
        };
      }
    }

    if (isStoreQuery) {
      const [summary, stores] = await Promise.all([
        this.storesService.getMarketplaceSummary(),
        this.storesService.listStores(undefined, regionFilter),
      ]);
      const sampleStores = stores
        .slice(0, 5)
        .map((s) => `• **${s.name}** (${s.region} · ${s.locality}) — ${s.productCount} items`)
        .join('\n');
      return {
        reply: [
          `LOCALLOOP operates **${summary.liveShopsCount} neighbourhood stores**: **${summary.bangaloreCityShops}** in **Bangalore City** and **${summary.bengaluruRuralShops}** in **Bengaluru Rural**.`,
          stores.length > 0 ? `${regionFilter ? `Stores in ${regionFilter}` : 'Featured stores'}:\n${sampleStores}` : '',
        ]
          .filter(Boolean)
          .join('\n\n'),
        suggestions: defaultSuggestions,
        matchedProducts: [],
      };
    }

    // 7. Generic product search fallback before general help
    if (searchQuery.length >= 2) {
      const matches = await this.productsService.listPublicProducts({
        search: searchQuery,
        region: regionFilter,
      });
      if (matches.length > 0) {
        const top = matches.slice(0, 4);
        const lines = top.map(
          (p) =>
            `• **${p.name}** at ${p.storeName} (${p.storeRegion}) — **₹${p.price}** (${p.availableStock > 0 ? `${p.availableStock} in stock` : 'Out of stock'})`,
        );
        return {
          reply: `Here is what is available nearby for "${searchQuery}":\n${lines.join('\n')}`,
          suggestions: defaultSuggestions,
          matchedProducts: top.map((p) => ({
            id: p.id,
            name: p.name,
            storeName: p.storeName,
            storeRegion: p.storeRegion,
            price: p.price,
            stock: p.availableStock,
          })),
        };
      }
      return {
        reply: `I couldn't find live stock matching "${searchQuery}"${regionFilter ? ` in ${regionFilter}` : ''}. Try switching regions between Bangalore City and Bengaluru Rural or asking about Loyalty Coins, payment methods, or store locations.`,
        suggestions: defaultSuggestions,
        matchedProducts: [],
      };
    }

    // 8. Greeting / default assistant prompt
    const summary = await this.storesService.getMarketplaceSummary();
    return {
      reply: `Hello${user ? ` ${user.name}` : ''}! I am the LOCALLOOP Neighbourhood Assistant across **${summary.bangaloreCityShops} Bangalore City** and **${summary.bengaluruRuralShops} Bengaluru Rural** shops. Ask me to check product stock, explain Loyalty Coins (₹50 = 1 coin = ₹1; ₹15,000+ gives +100 bonus), list payment options (Credit Card, Debit Card, UPI, COD), track orders, or view next-month retailer forecasts.`,
      suggestions: defaultSuggestions,
      matchedProducts: [],
    };
  }
}
