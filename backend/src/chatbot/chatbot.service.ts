import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import type { AuthUser, IndianLanguageCode, Region } from '../common/types';
import { OrdersService } from '../orders/orders.service';
import { ProductsService } from '../products/products.service';
import { StoresService } from '../stores/stores.service';
import {
  CITY_KEYWORDS,
  detectLanguageIntent,
  FEEDBACK_KEYWORDS,
  FOREIGN_LANGUAGE_NOTICES,
  getChatbotLocalePack,
  LANGUAGE_SWITCH_CONFIRMATIONS,
  LOYALTY_KEYWORDS,
  NATIVE_PRODUCT_SYNONYMS,
  ORDER_KEYWORDS,
  PAYMENT_KEYWORDS,
  PREDICT_KEYWORDS,
  PRODUCT_LOOKUP_HINT_KEYWORDS,
  RURAL_KEYWORDS,
  STORE_QUERY_KEYWORDS,
} from './chatbot-i18n.util';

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
  switchLanguage?: IndianLanguageCode;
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

  private hasKeyword(lowerText: string, keywords: readonly string[]): boolean {
    return keywords.some((kw) => lowerText.includes(kw));
  }

  private resolveRegionFilter(lower: string, explicitRegion?: Region | 'All'): Region | undefined {
    if (this.hasKeyword(lower, RURAL_KEYWORDS)) {
      return 'Bengaluru Rural';
    }
    if (this.hasKeyword(lower, CITY_KEYWORDS)) {
      return 'Bangalore City';
    }
    if (explicitRegion === 'Bangalore City' || explicitRegion === 'Bengaluru Rural') {
      return explicitRegion;
    }
    return undefined;
  }

  private extractSearchQuery(message: string): string {
    const normalizedLower = message.toLowerCase();
    for (const [nativeTerm, englishToken] of NATIVE_PRODUCT_SYNONYMS) {
      if (normalizedLower.includes(nativeTerm.toLowerCase())) {
        return englishToken;
      }
    }
    const tokens = normalizedLower
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((token) => token.length >= 2 && !SEARCH_STOP_WORDS.has(token));
    return tokens.slice(0, 3).join(' ');
  }

  async respond(
    rawMessage: string,
    user: AuthUser | null,
    explicitRegion?: Region | 'All',
    language: IndianLanguageCode = 'en-IN',
  ): Promise<ChatbotResponseView> {
    const trimmed = rawMessage.trim();
    const lower = trimmed.toLowerCase();
    const regionFilter = this.resolveRegionFilter(lower, explicitRegion);
    const pack = getChatbotLocalePack(language);
    const regionLabel = (region: Region) => pack.regions[region] ?? region;
    const paymentLabel = (methodOrStatus: string) =>
      pack.payments[methodOrStatus] ?? methodOrStatus;
    const statusLabel = (status: string) => pack.statuses[status] ?? status;

    const defaultSuggestions: ChatbotSuggestion[] =
      user?.role === 'retailer'
        ? [...pack.retailerSuggestions]
        : [...pack.guestSuggestions];

    // 0. In-chat Indian language switch or foreign-language rejection
    const langIntent = detectLanguageIntent(trimmed);
    if (langIntent?.kind === 'switch') {
      const targetPack = getChatbotLocalePack(langIntent.targetCode);
      const targetSuggestions =
        user?.role === 'retailer'
          ? [...targetPack.retailerSuggestions]
          : [...targetPack.guestSuggestions];
      return {
        reply: LANGUAGE_SWITCH_CONFIRMATIONS[langIntent.targetCode],
        suggestions: targetSuggestions,
        matchedProducts: [],
        switchLanguage: langIntent.targetCode,
      };
    }
    if (langIntent?.kind === 'unsupported_foreign') {
      return {
        reply: FOREIGN_LANGUAGE_NOTICES[language],
        suggestions: defaultSuggestions,
        matchedProducts: [],
      };
    }

    // 1. Next-month order prediction & stock forecast
    if (this.hasKeyword(lower, PREDICT_KEYWORDS)) {
      if (user?.role === 'retailer') {
        const [prediction, inventory] = await Promise.all([
          this.ordersService.getRetailerPrediction(user.storeId),
          this.productsService.getRetailerInventory(user.storeId),
        ]);
        const lowItems = inventory.products
          .filter((item) => item.isLowStock || item.isOutOfStock)
          .slice(0, 3)
          .map(
            (item) =>
              `${item.name} ${pack.predictRetailerAvailSuffix(item.availableStock)}`,
          );
        const restockSkus = prediction.skuForecasts
          .filter((sku) => sku.recommendedRestockQty > 0)
          .slice(0, 3)
          .map((sku) =>
            language === 'en-IN'
              ? `${sku.productName}: order +${sku.recommendedRestockQty}`
              : `${sku.productName}: +${sku.recommendedRestockQty}`,
          );

        return {
          reply: [
            pack.predictRetailerHeader({
              storeName: prediction.storeName,
              orders: prediction.predictedNextMonthOrders,
              min: prediction.confidenceMinOrders,
              max: prediction.confidenceMaxOrders,
              revenue: prediction.predictedNextMonthRevenue.toLocaleString('en-IN'),
              profit: prediction.predictedNextMonthProfit.toLocaleString('en-IN'),
            }),
            pack.predictRetailerMix({
              topPayment: paymentLabel(prediction.topPaymentMethod),
              pickupPct: prediction.pickupSharePercent,
            }),
            restockSkus.length > 0
              ? pack.predictRetailerRestock(restockSkus.join('; '))
              : lowItems.length > 0
                ? pack.predictRetailerLow(lowItems.join(', '))
                : pack.predictRetailerHealthy,
          ].join('\n\n'),
          suggestions: defaultSuggestions,
          matchedProducts: [],
        };
      }

      return {
        reply: pack.predictGuestReply,
        suggestions: defaultSuggestions,
        matchedProducts: [],
      };
    }

    // 2. Loyalty coins rule & live balance
    if (this.hasKeyword(lower, LOYALTY_KEYWORDS)) {
      let balanceLine = '';
      if (user) {
        const balRes = await this.db.query<{ balance: string | number }>(
          `SELECT COALESCE(SUM(points_delta), 0)::int AS balance
           FROM loyalty_ledger
           WHERE customer_id = $1`,
          [user.sub],
        );
        const coins = Number(balRes.rows[0]?.balance ?? 0);
        const coinValueRupees = Number((coins / 10).toFixed(2));
        balanceLine = pack.coinsBalanceLine({ coins, rupees: coinValueRupees });
      }

      return {
        reply: [
          pack.coinsHeader,
          pack.coinsEarnBullet,
          pack.coinsBonusBullet,
          `${pack.coinsValueBullet}${balanceLine}`,
        ].join('\n'),
        suggestions: defaultSuggestions,
        matchedProducts: [],
      };
    }

    // 3. Payment gateway options
    if (this.hasKeyword(lower, PAYMENT_KEYWORDS)) {
      return {
        reply: [
          pack.paymentHeader,
          pack.paymentCreditBullet,
          pack.paymentDebitBullet,
          pack.paymentUpiBullet,
          pack.paymentCodBullet,
          pack.paymentFooter,
        ].join('\n'),
        suggestions: defaultSuggestions,
        matchedProducts: [],
      };
    }

    // 4. Customer or retailer orders
    if (this.hasKeyword(lower, ORDER_KEYWORDS)) {
      if (user?.role === 'customer') {
        const orders = await this.ordersService.getCustomerOrders(user.sub);
        if (orders.length === 0) {
          return {
            reply: pack.ordersCustomerEmpty,
            suggestions: defaultSuggestions,
            matchedProducts: [],
          };
        }
        const recentLines = orders.slice(0, 3).map((o) =>
          pack.ordersCustomerLine({
            code: o.orderCode,
            storeName: o.storeName,
            total: o.total,
            method: paymentLabel(o.paymentMethod),
            payStatus: paymentLabel(o.paymentStatus),
            status: statusLabel(o.status),
          }),
        );
        return {
          reply: `${pack.ordersCustomerHeader(Math.min(3, orders.length))}\n${recentLines.join('\n')}`,
          suggestions: defaultSuggestions,
          matchedProducts: [],
        };
      }
      if (user?.role === 'retailer') {
        const summary = await this.ordersService.getRetailerOrders(user.storeId);
        const completedCount = summary.orders.filter((o) => o.status === 'Completed').length;
        return {
          reply: pack.ordersRetailerSummary({
            total: summary.orders.length,
            active: summary.activeCount,
            completed: completedCount,
            revenue: summary.todayRevenue.toLocaleString('en-IN'),
            repeat: summary.repeatCustomersCount,
          }),
          suggestions: defaultSuggestions,
          matchedProducts: [],
        };
      }
      return {
        reply: pack.ordersGuestSignIn,
        suggestions: defaultSuggestions,
        matchedProducts: [],
      };
    }

    // 5. Feedback summary
    if (this.hasKeyword(lower, FEEDBACK_KEYWORDS)) {
      const fbRes = await this.db.query<{ avg_rating: string | number | null; total_count: string | number }>(
        `SELECT ROUND(AVG(rating)::numeric, 1) AS avg_rating, COUNT(*)::int AS total_count FROM feedback`,
      );
      const avg = Number(fbRes.rows[0]?.avg_rating ?? 0);
      const count = Number(fbRes.rows[0]?.total_count ?? 0);
      return {
        reply: count > 0 ? pack.feedbackWithReviews({ avg, count }) : pack.feedbackEmpty,
        suggestions: defaultSuggestions,
        matchedProducts: [],
      };
    }

    // 6. Stores & Bangalore City / Bengaluru Rural regions
    const isStoreQuery = this.hasKeyword(lower, STORE_QUERY_KEYWORDS);
    const searchQuery = this.extractSearchQuery(trimmed);

    if (
      searchQuery.length >= 2 &&
      (!isStoreQuery || this.hasKeyword(lower, PRODUCT_LOOKUP_HINT_KEYWORDS))
    ) {
      const matches = await this.productsService.listPublicProducts({
        search: searchQuery,
        region: regionFilter,
      });
      if (matches.length > 0) {
        const top = matches.slice(0, 4);
        const lines = top.map((p) =>
          pack.productsItemLine({
            name: p.name,
            storeName: p.storeName,
            region: regionLabel(p.storeRegion),
            price: p.price,
            stockText:
              p.availableStock > 0
                ? pack.productsInStock(p.availableStock)
                : pack.productsOutOfStock,
          }),
        );
        return {
          reply: `${pack.productsFoundHeader({
            count: matches.length,
            pluralSuffix: matches.length === 1 ? '' : 's',
            regionPhrase: regionFilter ? regionLabel(regionFilter) : '',
          })}\n${lines.join('\n')}`,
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
        .map((s) =>
          pack.storesListLine({
            name: s.name,
            region: regionLabel(s.region),
            locality: s.locality,
            count: s.productCount,
          }),
        )
        .join('\n');
      return {
        reply: [
          pack.storesSummaryLine({
            total: summary.liveShopsCount,
            city: summary.bangaloreCityShops,
            rural: summary.bengaluruRuralShops,
          }),
          stores.length > 0
            ? `${
                regionFilter
                  ? pack.storesInRegionHeading(regionLabel(regionFilter))
                  : pack.storesFeaturedHeading
              }\n${sampleStores}`
            : '',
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
        const lines = top.map((p) =>
          pack.productsItemLine({
            name: p.name,
            storeName: p.storeName,
            region: regionLabel(p.storeRegion),
            price: p.price,
            stockText:
              p.availableStock > 0
                ? pack.productsInStock(p.availableStock)
                : pack.productsOutOfStock,
          }),
        );
        return {
          reply: `${pack.productsFallbackHeader(searchQuery)}\n${lines.join('\n')}`,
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
        reply: pack.productsNotFound({
          searchQuery,
          regionPhrase: regionFilter ? regionLabel(regionFilter) : '',
        }),
        suggestions: defaultSuggestions,
        matchedProducts: [],
      };
    }

    // 8. Greeting / default assistant prompt
    const summary = await this.storesService.getMarketplaceSummary();
    return {
      reply: pack.defaultGreeting({
        namePart: user ? ` ${user.name}` : '',
        city: summary.bangaloreCityShops,
        rural: summary.bengaluruRuralShops,
      }),
      suggestions: defaultSuggestions,
      matchedProducts: [],
    };
  }
}
