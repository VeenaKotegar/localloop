import { INDIAN_LANGUAGE_CODES, type IndianLanguageCode, type Region } from '../common/types';

export interface ChatbotSuggestionTemplate {
  label: string;
  query: string;
}

export interface ChatbotLocalePack {
  languageName: string;
  regions: Record<Region, string>;
  payments: Record<string, string>;
  statuses: Record<string, string>;
  retailerSuggestions: ChatbotSuggestionTemplate[];
  guestSuggestions: ChatbotSuggestionTemplate[];
  predictRetailerHeader: (p: {
    storeName: string;
    orders: number;
    min: number;
    max: number;
    revenue: string;
    profit: string;
  }) => string;
  predictRetailerMix: (p: { topPayment: string; pickupPct: number }) => string;
  predictRetailerRestock: (list: string) => string;
  predictRetailerLow: (list: string) => string;
  predictRetailerHealthy: string;
  predictRetailerAvailSuffix: (avail: number) => string;
  predictGuestReply: string;
  coinsHeader: string;
  coinsEarnBullet: string;
  coinsBonusBullet: string;
  coinsValueBullet: string;
  coinsBalanceLine: (p: { coins: number; rupees: number }) => string;
  paymentHeader: string;
  paymentCreditBullet: string;
  paymentDebitBullet: string;
  paymentUpiBullet: string;
  paymentCodBullet: string;
  paymentFooter: string;
  ordersCustomerEmpty: string;
  ordersCustomerHeader: (count: number) => string;
  ordersCustomerLine: (p: {
    code: string;
    storeName: string;
    total: number;
    method: string;
    payStatus: string;
    status: string;
  }) => string;
  ordersRetailerSummary: (p: {
    total: number;
    active: number;
    completed: number;
    revenue: string;
    repeat: number;
  }) => string;
  ordersGuestSignIn: string;
  feedbackWithReviews: (p: { avg: number; count: number }) => string;
  feedbackEmpty: string;
  productsFoundHeader: (p: { count: number; pluralSuffix: string; regionPhrase: string }) => string;
  productsFallbackHeader: (searchQuery: string) => string;
  productsItemLine: (p: {
    name: string;
    storeName: string;
    region: string;
    price: number;
    stockText: string;
  }) => string;
  productsInStock: (count: number) => string;
  productsOutOfStock: string;
  productsNotFound: (p: { searchQuery: string; regionPhrase: string }) => string;
  storesSummaryLine: (p: { total: number; city: number; rural: number }) => string;
  storesInRegionHeading: (region: string) => string;
  storesFeaturedHeading: string;
  storesListLine: (p: { name: string; region: string; locality: string; count: number }) => string;
  defaultGreeting: (p: { namePart: string; city: number; rural: number }) => string;
}

const ENGLISH_PACK: ChatbotLocalePack = {
  languageName: 'English (India)',
  regions: {
    'Bangalore City': 'Bangalore City',
    'Bengaluru Rural': 'Bengaluru Rural',
  },
  payments: {
    'Credit Card': 'Credit Card',
    'Debit Card': 'Debit Card',
    UPI: 'UPI',
    COD: 'COD',
    Paid: 'Paid',
    Pending: 'Pending',
    Refunded: 'Refunded',
  },
  statuses: {
    Pending: 'Pending',
    Accepted: 'Accepted',
    Rejected: 'Rejected',
    Ready: 'Ready',
    Completed: 'Completed',
    Cancelled: 'Cancelled',
  },
  retailerSuggestions: [
    { label: 'Next month prediction', query: 'What is my order prediction for next month?' },
    { label: 'Low stock alert', query: 'Check low stock alerts in my store' },
    { label: 'Feedback rating', query: 'What is our customer feedback rating?' },
    { label: 'Payment options', query: 'What payment methods do customers have?' },
  ],
  guestSuggestions: [
    { label: 'Loyalty coins rule', query: 'How do Loyalty Coins work?' },
    { label: 'Payment methods', query: 'What payment gateway options are supported?' },
    { label: 'Bengaluru Rural shops', query: 'Show stores in Bengaluru Rural' },
    { label: 'Find cold-pressed oil', query: 'Find cold-pressed oil in stock' },
  ],
  predictRetailerHeader: ({ storeName, orders, min, max, revenue, profit }) =>
    `Next Month Forecast for ${storeName}: **${orders} projected orders** (confidence range ${min}–${max}) worth **₹${revenue}** revenue (est. profit ₹${profit}).`,
  predictRetailerMix: ({ topPayment, pickupPct }) =>
    `Top payment method: **${topPayment}** · Pickup share: **${pickupPct}%**.`,
  predictRetailerRestock: (list) => `Recommended restocks: ${list}.`,
  predictRetailerLow: (list) => `Low stock items right now: ${list}.`,
  predictRetailerHealthy: 'Your stock runway looks healthy for next month.',
  predictRetailerAvailSuffix: (avail) => `(${avail} avail)`,
  predictGuestReply:
    'Retailers on LOCALLOOP get an automated **Order Prediction for Next Month** report in the Merchant Portal, forecasting expected orders, projected revenue, top payment channel, and SKU-level restock quantities.',
  coinsHeader: 'LOCALLOOP Loyalty Coins follow a clear value model:',
  coinsEarnBullet:
    '• **Earn**: Minimum **₹50** order earns **1 Loyalty Coin** (1 coin per ₹50 spent; orders below ₹50 earn 0 coins).',
  coinsBonusBullet:
    '• **High-Value Bonus**: Spending **₹15,000+** in a single order unlocks **+100 bonus Loyalty Coins** (for example, ₹15,000 earns 300 + 100 = **400 coins**).',
  coinsValueBullet:
    '• **Value**: **10 Loyalty Coins = ₹1** — redeem in multiples of 10 Coins at checkout or unlock starter vouchers from **100 Coins (₹10)**.',
  coinsBalanceLine: ({ coins, rupees }) =>
    `\n\nYour current balance: **${coins} Loyalty Coins** (worth **₹${rupees}** at checkout in multiples of 10 Coins — 10 Coins = ₹1).`,
  paymentHeader: 'LOCALLOOP checkout supports 4 Payment Gateway methods:',
  paymentCreditBullet: '• **Credit Card** (instant authorization with card verification)',
  paymentDebitBullet: '• **Debit Card** (instant authorization via RuPay / Visa / Mastercard)',
  paymentUpiBullet: '• **UPI** (GPay, PhonePe, Paytm, BHIM via UPI ID)',
  paymentCodBullet: '• **COD** (Cash on Delivery — marked Paid upon handoff completion)',
  paymentFooter:
    'You can also stack **Loyalty Coins (10 Coins = ₹1)** on top of any payment method. Cancelled or rejected orders refund both the payment and any redeemed coins.',
  ordersCustomerEmpty:
    'You have not placed any orders yet. Add local items from Bangalore City or Bengaluru Rural stores and choose your preferred payment method at checkout.',
  ordersCustomerHeader: (count) => `Here are your latest ${count} orders:`,
  ordersCustomerLine: ({ code, storeName, total, method, payStatus, status }) =>
    `• **${code}** (${storeName}) — ₹${total} via ${method} (${payStatus}) · Status: **${status}**`,
  ordersRetailerSummary: ({ total, active, completed, revenue, repeat }) =>
    `Store Order Summary: **${total} total orders**, **${active} active** in queue, **${completed} completed**, today's revenue **₹${revenue}**, repeat customers **${repeat}**.`,
  ordersGuestSignIn:
    'Sign in as a Customer or Retailer to check your live orders, payment references, and delivery status.',
  feedbackWithReviews: ({ avg, count }) =>
    `Community Feedback across Customers & Retailers averages **${avg} / 5 stars** from **${count} reviews**. Open the **Feedback** tab in either portal to share your own 1–5 star rating.`,
  feedbackEmpty:
    'No community reviews have been posted yet. Open the **Feedback** tab in either the Customer or Retailer dashboard to submit the first rating.',
  productsFoundHeader: ({ count, pluralSuffix, regionPhrase }) =>
    `Found **${count}** matching item${pluralSuffix}${regionPhrase ? ` in ${regionPhrase}` : ''}:`,
  productsFallbackHeader: (searchQuery) =>
    `Here is what is available nearby for "${searchQuery}":`,
  productsItemLine: ({ name, storeName, region, price, stockText }) =>
    `• **${name}** at ${storeName} (${region}) — **₹${price}** (${stockText})`,
  productsInStock: (count) => `${count} in stock`,
  productsOutOfStock: 'Out of stock',
  productsNotFound: ({ searchQuery, regionPhrase }) =>
    `I couldn't find live stock matching "${searchQuery}"${regionPhrase ? ` in ${regionPhrase}` : ''}. Try switching regions between Bangalore City and Bengaluru Rural or asking about Loyalty Coins, payment methods, or store locations.`,
  storesSummaryLine: ({ total, city, rural }) =>
    `LOCALLOOP operates **${total} neighbourhood stores**: **${city}** in **Bangalore City** and **${rural}** in **Bengaluru Rural**.`,
  storesInRegionHeading: (region) => `Stores in ${region}:`,
  storesFeaturedHeading: 'Featured stores:',
  storesListLine: ({ name, region, locality, count }) =>
    `• **${name}** (${region} · ${locality}) — ${count} items`,
  defaultGreeting: ({ namePart, city, rural }) =>
    `Hello${namePart}! I am the LOCALLOOP Neighbourhood Assistant across **${city} Bangalore City** and **${rural} Bengaluru Rural** shops. Ask me to check product stock, explain Loyalty Coins (₹50 = 1 coin, 10 coins = ₹1; ₹15,000+ gives +100 bonus), list payment options (Credit Card, Debit Card, UPI, COD), track orders, or view next-month retailer forecasts.`,
};

export const CHATBOT_LOCALES: Record<IndianLanguageCode, ChatbotLocalePack> = {
  'en-IN': ENGLISH_PACK,

  kn: {
    languageName: 'ಕನ್ನಡ (Kannada)',
    regions: {
      'Bangalore City': 'ಬೆಂಗಳೂರು ನಗರ',
      'Bengaluru Rural': 'ಬೆಂಗಳೂರು ಗ್ರಾಮೀಣ',
    },
    payments: {
      'Credit Card': 'ಕ್ರೆಡಿಟ್ ಕಾರ್ಡ್',
      'Debit Card': 'ಡೆಬಿಟ್ ಕಾರ್ಡ್',
      UPI: 'UPI',
      COD: 'ನಗದು (COD)',
      Paid: 'ಪಾವತಿಯಾಗಿದೆ',
      Pending: 'ಬಾಕಿ',
      Refunded: 'ಮರುಪಾವತಿ',
    },
    statuses: {
      Pending: 'ಬಾಕಿ ಇದೆ',
      Accepted: 'ಸ್ವೀಕರಿಸಲಾಗಿದೆ',
      Rejected: 'ತಿರಸ್ಕರಿಸಲಾಗಿದೆ',
      Ready: 'ಸಿದ್ಧವಾಗಿದೆ',
      Completed: 'ಪೂರ್ಣಗೊಂಡಿದೆ',
      Cancelled: 'ರದ್ದುಗೊಂಡಿದೆ',
    },
    retailerSuggestions: [
      { label: 'ಮುಂದಿನ ತಿಂಗಳ ಮುನ್ಸೂಚನೆ', query: 'ಮುಂದಿನ ತಿಂಗಳ ಮುನ್ಸೂಚನೆ' },
      { label: 'ಕಡಿಮೆ ಸ್ಟಾಕ್ ಎಚ್ಚರಿಕೆ', query: 'ಕಡಿಮೆ ಸ್ಟಾಕ್ ಎಚ್ಚರಿಕೆ' },
      { label: 'ಪ್ರತಿಕ್ರಿಯೆ ರೇಟಿಂಗ್', query: 'ಪ್ರತಿಕ್ರಿಯೆ ರೇಟಿಂಗ್' },
      { label: 'ಪಾವತಿ ವಿಧಾನಗಳು', query: 'ಪಾವತಿ ವಿಧಾನಗಳು' },
    ],
    guestSuggestions: [
      { label: 'ಲಾಯಲ್ಟಿ ನಾಣ್ಯ ನಿಯಮ', query: 'ಲಾಯಲ್ಟಿ ನಾಣ್ಯ ನಿಯಮ' },
      { label: 'ಪಾವತಿ ವಿಧಾನಗಳು', query: 'ಪಾವತಿ ವಿಧಾನಗಳು' },
      { label: 'ಬೆಂಗಳೂರು ಗ್ರಾಮೀಣ ಅಂಗಡಿಗಳು', query: 'ಬೆಂಗಳೂರು ಗ್ರಾಮೀಣ ಅಂಗಡಿಗಳು' },
      { label: 'ಕೋಲ್ಡ್-ಪ್ರೆಸ್ಡ್ ಎಣ್ಣೆ ಹುಡುಕಿ', query: 'ಕೋಲ್ಡ್-ಪ್ರೆಸ್ಡ್ ಎಣ್ಣೆ ಹುಡುಕಿ' },
    ],
    predictRetailerHeader: ({ storeName, orders, min, max, revenue, profit }) =>
      `${storeName} ಗೆ ಮುಂದಿನ ತಿಂಗಳ ಮುನ್ಸೂಚನೆ: **${orders} ಅಂದಾಜು ಆರ್ಡರ್‌ಗಳು** (ವ್ಯಾಪ್ತಿ ${min}–${max}), **₹${revenue}** ಆದಾಯ (ಅಂದಾಜು ಲಾಭ ₹${profit}).`,
    predictRetailerMix: ({ topPayment, pickupPct }) =>
      `ಪ್ರಮುಖ ಪಾವತಿ ವಿಧಾನ: **${topPayment}** · ಪಿಕಪ್ ಪಾಲು: **${pickupPct}%**.`,
    predictRetailerRestock: (list) => `ಶಿಫಾರಸು ಮರುಪೂರಣ: ${list}.`,
    predictRetailerLow: (list) => `ಕಡಿಮೆ ಸ್ಟಾಕ್ ಇರುವ ವಸ್ತುಗಳು: ${list}.`,
    predictRetailerHealthy: 'ಮುಂದಿನ ತಿಂಗಳಿಗೆ ನಿಮ್ಮ ಸ್ಟಾಕ್ ಉತ್ತಮವಾಗಿದೆ.',
    predictRetailerAvailSuffix: (avail) => `(${avail} ಲಭ್ಯ)`,
    predictGuestReply:
      'LOCALLOOP ವ್ಯಾಪಾರಿಗಳಿಗೆ **ಮುಂದಿನ ತಿಂಗಳ ಆರ್ಡರ್ ಮುನ್ಸೂಚನೆ** ವರದಿಯು ನಿರೀಕ್ಷಿತ ಆರ್ಡರ್‌ಗಳು, ಆದಾಯ ಮತ್ತು ಸ್ಟಾಕ್ ಮರುಪೂರಣ ಯೋಜನೆಯನ್ನು ನೀಡುತ್ತದೆ.',
    coinsHeader: 'LOCALLOOP ಲಾಯಲ್ಟಿ ನಾಣ್ಯಗಳ ನಿಯಮಗಳು:',
    coinsEarnBullet:
      '• **ಗಳಿಸಿ**: ಕನಿಷ್ಠ **₹50** ಆರ್ಡರ್‌ಗೆ **1 ಲಾಯಲ್ಟಿ ನಾಣ್ಯ** ಸಿಗುತ್ತದೆ (₹50 ಕ್ಕಿಂತ ಕಡಿಮೆ ಇದ್ದರೆ 0 ನಾಣ್ಯಗಳು).',
    coinsBonusBullet:
      '• **ದೊಡ್ಡ ಆರ್ಡರ್ ಬೋನಸ್**: ಒಂದೇ ಆರ್ಡರ್‌ನಲ್ಲಿ **₹15,000+** ಖರ್ಚು ಮಾಡಿದರೆ **+100 ಬೋನಸ್ ನಾಣ್ಯಗಳು** ಸಿಗುತ್ತವೆ (ಉದಾ: ₹15,000 ಗೆ 300 + 100 = **400 ನಾಣ್ಯಗಳು**).',
    coinsValueBullet:
      '• **ಮೌಲ್ಯ**: **10 ಲಾಯಲ್ಟಿ ನಾಣ್ಯಗಳು = ₹1** — ಚೆಕ್‌ಔಟ್‌ನಲ್ಲಿ 10 ರ ಗುಣಕಗಳಲ್ಲಿ ಬಳಸಿ ಅಥವಾ **100 ನಾಣ್ಯಗಳಿಂದ (₹10)** ವೋಚರ್ ಪಡೆಯಿರಿ.',
    coinsBalanceLine: ({ coins, rupees }) =>
      `\n\nನಿಮ್ಮ ಪ್ರಸ್ತುತ ಬ್ಯಾಲೆನ್ಸ್: **${coins} ಲಾಯಲ್ಟಿ ನಾಣ್ಯಗಳು** (ಮೌಲ್ಯ **₹${rupees}**, 10 ನಾಣ್ಯಗಳು = ₹1).`,
    paymentHeader: 'LOCALLOOP ಚೆಕ್‌ಔಟ್‌ನಲ್ಲಿ 4 ಪಾವತಿ ವಿಧಾನಗಳಿವೆ:',
    paymentCreditBullet: '• **ಕ್ರೆಡಿಟ್ ಕಾರ್ಡ್** (ತಕ್ಷಣದ ದೃಢೀಕರಣ)',
    paymentDebitBullet: '• **ಡೆಬಿಟ್ ಕಾರ್ಡ್** (RuPay / Visa / Mastercard)',
    paymentUpiBullet: '• **UPI** (GPay, PhonePe, Paytm, BHIM)',
    paymentCodBullet: '• **ನಗದು (COD)** (ವಿತರಣೆಯ ಸಮಯದಲ್ಲಿ ಪಾವತಿ)',
    paymentFooter:
      'ಯಾವುದೇ ಪಾವತಿ ವಿಧಾನದೊಂದಿಗೆ **ಲಾಯಲ್ಟಿ ನಾಣ್ಯಗಳನ್ನು (10 ನಾಣ್ಯಗಳು = ₹1)** ಬಳಸಬಹುದು. ರದ್ದಾದ ಆರ್ಡರ್‌ಗಳಿಗೆ ಸಂಪೂರ್ಣ ಮರುಪಾವತಿ ಸಿಗುತ್ತದೆ.',
    ordersCustomerEmpty:
      'ನೀವು ಇನ್ನೂ ಯಾವುದೇ ಆರ್ಡರ್ ಮಾಡಿಲ್ಲ. ಬೆಂಗಳೂರು ನಗರ ಅಥವಾ ಗ್ರಾಮೀಣ ಅಂಗಡಿಗಳಿಂದ ವಸ್ತುಗಳನ್ನು ಸೇರಿಸಿ.',
    ordersCustomerHeader: (count) => `ನಿಮ್ಮ ಇತ್ತೀಚಿನ ${count} ಆರ್ಡರ್‌ಗಳು:`,
    ordersCustomerLine: ({ code, storeName, total, method, payStatus, status }) =>
      `• **${code}** (${storeName}) — ₹${total} (${method}, ${payStatus}) · ಸ್ಥಿತಿ: **${status}**`,
    ordersRetailerSummary: ({ total, active, completed, revenue, repeat }) =>
      `ಅಂಗಡಿ ಆರ್ಡರ್ ಸಾರಾಂಶ: ಒಟ್ಟು **${total} ಆರ್ಡರ್‌ಗಳು**, **${active} ಸಕ್ರಿಯ**, **${completed} ಪೂರ್ಣ**, ಇಂದಿನ ಆದಾಯ **₹${revenue}**, ಪುನರಾವರ್ತಿತ ಗ್ರಾಹಕರು **${repeat}**.`,
    ordersGuestSignIn: 'ನಿಮ್ಮ ನೇರ ಆರ್ಡರ್ ಮತ್ತು ಪಾವತಿ ಸ್ಥಿತಿಯನ್ನು ನೋಡಲು ಸೈನ್ ಇನ್ ಮಾಡಿ.',
    feedbackWithReviews: ({ avg, count }) =>
      `ಗ್ರಾಹಕರು ಮತ್ತು ವ್ಯಾಪಾರಿಗಳ ಸರಾಸರಿ ರೇಟಿಂಗ್ **${avg} / 5** (**${count} ವಿಮರ್ಶೆಗಳು**). **ಪ್ರತಿಕ್ರಿಯೆ** ಟ್ಯಾಬ್‌ನಲ್ಲಿ ನಿಮ್ಮ ರೇಟಿಂಗ್ ಹಂಚಿಕೊಳ್ಳಿ.`,
    feedbackEmpty: 'ಇನ್ನೂ ಯಾವುದೇ ವಿಮರ್ಶೆಗಳಿಲ್ಲ. ಮೊದಲ ರೇಟಿಂಗ್ ನೀಡಲು ಪ್ರತಿಕ್ರಿಯೆ ಟ್ಯಾಬ್ ತೆರೆಯಿರಿ.',
    productsFoundHeader: ({ count, regionPhrase }) =>
      `**${count}** ಹೊಂದಿಕೆಯಾಗುವ ವಸ್ತುಗಳು ಕಂಡುಬಂದಿವೆ${regionPhrase ? ` (${regionPhrase})` : ''}:`,
    productsFallbackHeader: (searchQuery) => `"${searchQuery}" ಗಾಗಿ ಹತ್ತಿರದಲ್ಲಿ ಲಭ್ಯವಿರುವ ವಸ್ತುಗಳು:`,
    productsItemLine: ({ name, storeName, region, price, stockText }) =>
      `• **${name}** — ${storeName} (${region}) — **₹${price}** (${stockText})`,
    productsInStock: (count) => `${count} ಸ್ಟಾಕ್ ಇದೆ`,
    productsOutOfStock: 'ಸ್ಟಾಕ್ ಇಲ್ಲ',
    productsNotFound: ({ searchQuery, regionPhrase }) =>
      `"${searchQuery}" ಗೆ${regionPhrase ? ` ${regionPhrase} ನಲ್ಲಿ` : ''} ಪ್ರಸ್ತುತ ಸ್ಟಾಕ್ ಕಂಡುಬಂದಿಲ್ಲ. ಬೇರೆ ಪ್ರದೇಶ ಆಯ್ಕೆಮಾಡಿ ಅಥವಾ ನಾಣ್ಯ/ಪಾವತಿ ಬಗ್ಗೆ ಕೇಳಿ.`,
    storesSummaryLine: ({ total, city, rural }) =>
      `LOCALLOOP **${total} ಸ್ಥಳೀಯ ಅಂಗಡಿಗಳನ್ನು** ಹೊಂದಿದೆ: **ಬೆಂಗಳೂರು ನಗರದಲ್ಲಿ ${city}** ಮತ್ತು **ಬೆಂಗಳೂರು ಗ್ರಾಮೀಣದಲ್ಲಿ ${rural}**.`,
    storesInRegionHeading: (region) => `${region} ನಲ್ಲಿರುವ ಅಂಗಡಿಗಳು:`,
    storesFeaturedHeading: 'ಪ್ರಮುಖ ಅಂಗಡಿಗಳು:',
    storesListLine: ({ name, region, locality, count }) =>
      `• **${name}** (${region} · ${locality}) — ${count} ವಸ್ತುಗಳು`,
    defaultGreeting: ({ namePart, city, rural }) =>
      `ನಮಸ್ಕಾರ${namePart}! ನಾನು LOCALLOOP ಸಹಾಯಕ (**${city} ನಗರ** ಮತ್ತು **${rural} ಗ್ರಾಮೀಣ** ಅಂಗಡಿಗಳು). ಸ್ಟಾಕ್, ಲಾಯಲ್ಟಿ ನಾಣ್ಯಗಳು (₹50 = 1 ನಾಣ್ಯ · 10 ನಾಣ್ಯಗಳು = ₹1), ಪಾವತಿ ಅಥವಾ ಆರ್ಡರ್ ಬಗ್ಗೆ ಕೇಳಿ.`,
  },

  hi: {
    languageName: 'हिन्दी (Hindi)',
    regions: {
      'Bangalore City': 'बेंगलुरु शहर',
      'Bengaluru Rural': 'बेंगलुरु ग्रामीण',
    },
    payments: {
      'Credit Card': 'क्रेडिट कार्ड',
      'Debit Card': 'डेबिट कार्ड',
      UPI: 'UPI',
      COD: 'कैश ऑन डिलीवरी (COD)',
      Paid: 'भुगतान पूर्ण',
      Pending: 'लंबित',
      Refunded: 'रिफंड',
    },
    statuses: {
      Pending: 'लंबित',
      Accepted: 'स्वीकृत',
      Rejected: 'अस्वीकृत',
      Ready: 'तैयार',
      Completed: 'पूर्ण',
      Cancelled: 'रद्द',
    },
    retailerSuggestions: [
      { label: 'अगले माह पूर्वानुमान', query: 'अगले माह पूर्वानुमान' },
      { label: 'कम स्टॉक अलर्ट', query: 'कम स्टॉक अलर्ट' },
      { label: 'ग्राहक रेटिंग', query: 'ग्राहक रेटिंग' },
      { label: 'भुगतान के तरीके', query: 'भुगतान के तरीके' },
    ],
    guestSuggestions: [
      { label: 'लॉयल्टी कॉइन्स नियम', query: 'लॉयल्टी कॉइन्स नियम' },
      { label: 'भुगतान के तरीके', query: 'भुगतान के तरीके' },
      { label: 'बेंगलुरु ग्रामीण दुकानें', query: 'बेंगलुरु ग्रामीण दुकानें' },
      { label: 'कोल्ड-प्रेस्ड तेल खोजें', query: 'कोल्ड-प्रेस्ड तेल खोजें' },
    ],
    predictRetailerHeader: ({ storeName, orders, min, max, revenue, profit }) =>
      `${storeName} के लिए अगले महीने का अनुमान: **${orders} अनुमानित ऑर्डर** (सीमा ${min}–${max}), **₹${revenue}** राजस्व (अनुमानित लाभ ₹${profit}).`,
    predictRetailerMix: ({ topPayment, pickupPct }) =>
      `प्रमुख भुगतान तरीका: **${topPayment}** · पिकअप हिस्सा: **${pickupPct}%**.`,
    predictRetailerRestock: (list) => `सुझाया गया रीस्टॉक: ${list}.`,
    predictRetailerLow: (list) => `कम स्टॉक वाले उत्पाद: ${list}.`,
    predictRetailerHealthy: 'अगले महीने के लिए आपका स्टॉक पर्याप्त है।',
    predictRetailerAvailSuffix: (avail) => `(${avail} उपलब्ध)`,
    predictGuestReply:
      'LOCALLOOP व्यापारियों को मर्चेंट पोर्टल में **अगले महीने का ऑर्डर पूर्वानुमान** मिलता है, जिसमें अपेक्षित ऑर्डर, आय और रीस्टॉक सुझाव शामिल हैं।',
    coinsHeader: 'LOCALLOOP लॉयल्टी कॉइन्स के नियम:',
    coinsEarnBullet:
      '• **कमाएँ**: न्यूनतम **₹50** के ऑर्डर पर **1 लॉयल्टी कॉइन** (₹50 से कम पर 0 कॉइन)।',
    coinsBonusBullet:
      '• **बड़ा बोनस**: एक ऑर्डर में **₹15,000+** खर्च करने पर **+100 बोनस कॉइन्स** मिलते हैं (₹15,000 पर 300 + 100 = **400 कॉइन्स**)।',
    coinsValueBullet:
      '• **मूल्य**: **10 लॉयल्टी कॉइन्स = ₹1** — चेकआउट पर 10 के गुणक में उपयोग करें या **100 कॉइन्स (₹10)** से वाउचर पाएं।',
    coinsBalanceLine: ({ coins, rupees }) =>
      `\n\nआपका वर्तमान बैलेंस: **${coins} लॉयल्टी कॉइन्स** (मूल्य **₹${rupees}**, 10 कॉइन्स = ₹1)।`,
    paymentHeader: 'LOCALLOOP पर 4 भुगतान गेटवे विकल्प उपलब्ध हैं:',
    paymentCreditBullet: '• **क्रेडिट कार्ड** (त्वरित सत्यापन)',
    paymentDebitBullet: '• **डेबिट कार्ड** (RuPay / Visa / Mastercard)',
    paymentUpiBullet: '• **UPI** (GPay, PhonePe, Paytm, BHIM)',
    paymentCodBullet: '• **कैश ऑन डिलीवरी (COD)** (डिलीवरी पर भुगतान)',
    paymentFooter:
      'किसी भी भुगतान के साथ **लॉयल्टी कॉइन्स (10 कॉइन्स = ₹1)** जोड़े जा सकते हैं। रद्द ऑर्डर पर पूरा रिफंड मिलता है।',
    ordersCustomerEmpty:
      'आपने अभी तक कोई ऑर्डर नहीं दिया है। बेंगलुरु शहर या ग्रामीण स्टोर से सामान जोड़ें।',
    ordersCustomerHeader: (count) => `आपके नवीनतम ${count} ऑर्डर:`,
    ordersCustomerLine: ({ code, storeName, total, method, payStatus, status }) =>
      `• **${code}** (${storeName}) — ₹${total} (${method}, ${payStatus}) · स्थिति: **${status}**`,
    ordersRetailerSummary: ({ total, active, completed, revenue, repeat }) =>
      `स्टोर ऑर्डर सारांश: कुल **${total} ऑर्डर**, **${active} सक्रिय**, **${completed} पूर्ण**, आज की आय **₹${revenue}**, नियमित ग्राहक **${repeat}**।`,
    ordersGuestSignIn: 'अपने लाइव ऑर्डर देखने के लिए ग्राहक या विक्रेता के रूप में साइन इन करें।',
    feedbackWithReviews: ({ avg, count }) =>
      `ग्राहकों व दुकानदारों की औसत रेटिंग **${avg} / 5 स्टार** (**${count} समीक्षाएं**) है। अपनी रेटिंग देने के लिए **प्रतिक्रिया** टैब खोलें।`,
    feedbackEmpty: 'अभी तक कोई समीक्षा नहीं है। पहली रेटिंग देने के लिए प्रतिक्रिया टैब खोलें।',
    productsFoundHeader: ({ count, regionPhrase }) =>
      `**${count}** मिलते-जुलते उत्पाद मिले${regionPhrase ? ` (${regionPhrase})` : ''}:`,
    productsFallbackHeader: (searchQuery) => `"${searchQuery}" के लिए उपलब्ध सामान:`,
    productsItemLine: ({ name, storeName, region, price, stockText }) =>
      `• **${name}** — ${storeName} (${region}) — **₹${price}** (${stockText})`,
    productsInStock: (count) => `${count} स्टॉक में`,
    productsOutOfStock: 'स्टॉक समाप्त',
    productsNotFound: ({ searchQuery, regionPhrase }) =>
      `"${searchQuery}" के लिए${regionPhrase ? ` ${regionPhrase} में` : ''} लाइव स्टॉक नहीं मिला। कृपया क्षेत्र बदलें या कॉइन्स/भुगतान के बारे में पूछें।`,
    storesSummaryLine: ({ total, city, rural }) =>
      `LOCALLOOP में **${total} स्थानीय दुकानें** हैं: **बेंगलुरु शहर में ${city}** और **बेंगलुरु ग्रामीण में ${rural}**।`,
    storesInRegionHeading: (region) => `${region} की दुकानें:`,
    storesFeaturedHeading: 'प्रमुख दुकानें:',
    storesListLine: ({ name, region, locality, count }) =>
      `• **${name}** (${region} · ${locality}) — ${count} उत्पाद`,
    defaultGreeting: ({ namePart, city, rural }) =>
      `नमस्ते${namePart}! मैं LOCALLOOP सहायक हूँ (**${city} शहर** और **${rural} ग्रामीण** दुकानें)। स्टॉक, लॉयल्टी कॉइन्स (₹50 = 1 कॉइन · 10 कॉइन्स = ₹1), भुगतान या ऑर्डर के बारे में पूछें।`,
  },

  ta: {
    languageName: 'தமிழ் (Tamil)',
    regions: {
      'Bangalore City': 'பெங்களூர் நகரம்',
      'Bengaluru Rural': 'பெங்களூர் கிராமம்',
    },
    payments: {
      'Credit Card': 'கிரெடிட் கார்டு',
      'Debit Card': 'டெபிட் கார்டு',
      UPI: 'UPI',
      COD: 'COD',
      Paid: 'செலுத்தப்பட்டது',
      Pending: 'நிலுவையில்',
      Refunded: 'திரும்பப் பெறப்பட்டது',
    },
    statuses: {
      Pending: 'நிலுவையில்',
      Accepted: 'ஏற்கப்பட்டது',
      Rejected: 'நிராகரிக்கப்பட்டது',
      Ready: 'தயார்',
      Completed: 'முடிந்தது',
      Cancelled: 'ரத்து செய்யப்பட்டது',
    },
    retailerSuggestions: [
      { label: 'அடுத்த மாத கணிப்பு', query: 'அடுத்த மாத கணிப்பு' },
      { label: 'குறைந்த இருப்பு', query: 'குறைந்த இருப்பு' },
      { label: 'வாடிக்கையாளர் மதிப்பீடு', query: 'வாடிக்கையாளர் மதிப்பீடு' },
      { label: 'கட்டண முறைகள்', query: 'கட்டண முறைகள்' },
    ],
    guestSuggestions: [
      { label: 'நாணய விதி', query: 'நாணய விதி' },
      { label: 'கட்டண முறைகள்', query: 'கட்டண முறைகள்' },
      { label: 'கிராமப்புற கடைகள்', query: 'பெங்களூர் கிராமம் கடைகள்' },
      { label: 'காபி இருப்பு', query: 'காபி இருப்பு' },
    ],
    predictRetailerHeader: ({ storeName, orders, min, max, revenue, profit }) =>
      `${storeName} அடுத்த மாத கணிப்பு: **${orders} ஆர்டர்கள்** (வரம்பு ${min}–${max}), **₹${revenue}** வருவாய் (லாபம் ₹${profit}).`,
    predictRetailerMix: ({ topPayment, pickupPct }) =>
      `முக்கிய கட்டணம்: **${topPayment}** · பிக்கப் பங்கு: **${pickupPct}%**.`,
    predictRetailerRestock: (list) => `பரிந்துரைக்கப்பட்ட இருப்பு: ${list}.`,
    predictRetailerLow: (list) => `குறைந்த இருப்பு பொருட்கள்: ${list}.`,
    predictRetailerHealthy: 'அடுத்த மாதத்திற்கு கையிருப்பு போதுமானது.',
    predictRetailerAvailSuffix: (avail) => `(${avail} உள்ளன)`,
    predictGuestReply:
      'LOCALLOOP வியாபாரிகளுக்கு அடுத்த மாத ஆர்டர் கணிப்பு, வருவாய் மற்றும் இருப்பு திட்டம் கிடைக்கிறது.',
    coinsHeader: 'LOCALLOOP நாணய விதிகள்:',
    coinsEarnBullet: '• **சம்பாதிக்க**: ₹50+ ஆர்டருக்கு **1 நாணயம்** (₹50 க்கு கீழ் 0).',
    coinsBonusBullet: '• **போனஸ்**: ஒரே ஆர்டரில் **₹15,000+** செலவிட்டால் **+100 போனஸ் நாணயங்கள்** (மொத்தம் 400).',
    coinsValueBullet: '• **மதிப்பு**: **10 நாணயங்கள் = ₹1** — செக்அவுட்டில் 10 மடங்குகளில் பயன்படுத்தவும்.',
    coinsBalanceLine: ({ coins, rupees }) =>
      `\n\nஉங்கள் இருப்பு: **${coins} நாணயங்கள்** (**₹${rupees}** மதிப்பு, 10 நாணயங்கள் = ₹1).`,
    paymentHeader: 'LOCALLOOP இல் 4 கட்டண முறைகள் உள்ளன:',
    paymentCreditBullet: '• **கிரெடிட் கார்டு**',
    paymentDebitBullet: '• **டெபிட் கார்டு**',
    paymentUpiBullet: '• **UPI** (GPay, PhonePe, Paytm)',
    paymentCodBullet: '• **COD** (டெலிவரி பணம்)',
    paymentFooter: 'எந்த கட்டண முறையிலும் **லாயல்டி நாணயங்களை (10 = ₹1)** பயன்படுத்தலாம்.',
    ordersCustomerEmpty: 'நீங்கள் இன்னும் ஆர்டர் செய்யவில்லை.',
    ordersCustomerHeader: (count) => `உங்கள் சமீபத்திய ${count} ஆர்டர்கள்:`,
    ordersCustomerLine: ({ code, storeName, total, method, payStatus, status }) =>
      `• **${code}** (${storeName}) — ₹${total} (${method}, ${payStatus}) · நிலை: **${status}**`,
    ordersRetailerSummary: ({ total, active, completed, revenue, repeat }) =>
      `கடை ஆர்டர்கள்: மொத்தம் **${total}**, செயலில் **${active}**, முடிந்தது **${completed}**, இன்றைய வருவாய் **₹${revenue}**, மீண்டும் வாங்கியோர் **${repeat}**.`,
    ordersGuestSignIn: 'உங்கள் ஆர்டர்களைக் காண உள்நுழையவும்.',
    feedbackWithReviews: ({ avg, count }) =>
      `சராசரி மதிப்பீடு **${avg} / 5** (**${count} விமர்சனங்கள்**).`,
    feedbackEmpty: 'இதுவரை விமர்சனங்கள் இல்லை.',
    productsFoundHeader: ({ count, regionPhrase }) =>
      `**${count}** பொருட்கள் கிடைத்தன${regionPhrase ? ` (${regionPhrase})` : ''}:`,
    productsFallbackHeader: (searchQuery) => `"${searchQuery}" க்கான பொருட்கள்:`,
    productsItemLine: ({ name, storeName, region, price, stockText }) =>
      `• **${name}** — ${storeName} (${region}) — **₹${price}** (${stockText})`,
    productsInStock: (count) => `${count} கையிருப்பு`,
    productsOutOfStock: 'இருப்பு இல்லை',
    productsNotFound: ({ searchQuery }) => `"${searchQuery}" க்கான இருப்பு கிடைக்கவில்லை.`,
    storesSummaryLine: ({ total, city, rural }) =>
      `LOCALLOOP இல் **${total} கடைகள்** உள்ளன: **நகரம் ${city}**, **கிராமம் ${rural}**.`,
    storesInRegionHeading: (region) => `${region} கடைகள்:`,
    storesFeaturedHeading: 'சிறப்பு கடைகள்:',
    storesListLine: ({ name, region, locality, count }) =>
      `• **${name}** (${region} · ${locality}) — ${count} பொருட்கள்`,
    defaultGreeting: ({ namePart, city, rural }) =>
      `வணக்கம்${namePart}! **${city} நகர** & **${rural} கிராம** கடைகள், இருப்பு, நாணயங்கள் (₹50 = 1 · 10 = ₹1) அல்லது கட்டணம் பற்றி கேளுங்கள்.`,
  },

  te: {
    languageName: 'తెలుగు (Telugu)',
    regions: {
      'Bangalore City': 'బెంగళూరు సిటీ',
      'Bengaluru Rural': 'బెంగళూరు గ్రామీణం',
    },
    payments: {
      'Credit Card': 'క్రెడిట్ కార్డ్',
      'Debit Card': 'డెబిట్ కార్డ్',
      UPI: 'UPI',
      COD: 'COD',
      Paid: 'చెల్లించబడింది',
      Pending: 'పెండింగ్',
      Refunded: 'రీఫండ్',
    },
    statuses: {
      Pending: 'పెండింగ్',
      Accepted: 'ఆమోదించబడింది',
      Rejected: 'తిరస్కరించబడింది',
      Ready: 'సిద్ధం',
      Completed: 'పూర్తయింది',
      Cancelled: 'రద్దు చేయబడింది',
    },
    retailerSuggestions: [
      { label: 'తదుపరి నెల అంచనా', query: 'తదుపరి నెల అంచనా' },
      { label: 'తక్కువ స్టాక్', query: 'తక్కువ స్టాక్' },
      { label: 'ఫీడ్‌బ్యాక్ రేటింగ్', query: 'ఫీడ్‌బ్యాక్ రేటింగ్' },
      { label: 'చెల్లింపు పద్ధతులు', query: 'చెల్లింపు పద్ధతులు' },
    ],
    guestSuggestions: [
      { label: 'కాయిన్స్ నియమం', query: 'కాయిన్స్ నియమం' },
      { label: 'చెల్లింపు పద్ధతులు', query: 'చెల్లింపు పద్ధతులు' },
      { label: 'గ్రామీణ షాపులు', query: 'బెంగళూరు గ్రామీణం షాపులు' },
      { label: 'కాఫీ స్టాక్ వెతుకు', query: 'కాఫీ స్టాక్ వెతుకు' },
    ],
    predictRetailerHeader: ({ storeName, orders, min, max, revenue, profit }) =>
      `${storeName} వచ్చే నెల అంచనా: **${orders} ఆర్డర్లు** (${min}–${max}), **₹${revenue}** ఆదాయం (లాభం ₹${profit}).`,
    predictRetailerMix: ({ topPayment, pickupPct }) =>
      `ప్రధాన చెల్లింపు: **${topPayment}** · పికప్ వాటా: **${pickupPct}%**.`,
    predictRetailerRestock: (list) => `సిఫార్సు చేసిన స్టాక్: ${list}.`,
    predictRetailerLow: (list) => `తక్కువ స్టాక్ వస్తువులు: ${list}.`,
    predictRetailerHealthy: 'వచ్చే నెలకు మీ స్టాక్ బాగుంది.',
    predictRetailerAvailSuffix: (avail) => `(${avail} ఉన్నాయి)`,
    predictGuestReply: 'వ్యాపారులకు వచ్చే నెల ఆర్డర్ అంచనా మరియు స్టాక్ ప్రణాళిక అందుబాటులో ఉంది.',
    coinsHeader: 'LOCALLOOP లాయల్టీ కాయిన్స్ నియమాలు:',
    coinsEarnBullet: '• **సంపాదన**: ₹50+ ఆర్డర్‌కు **1 కాయిన్** (₹50 లోపు 0).',
    coinsBonusBullet: '• **బోనస్**: ఒక్క ఆర్డర్‌లో **₹15,000+** ఖర్చు చేస్తే **+100 బోనస్ కాయిన్స్**.',
    coinsValueBullet: '• **విలువ**: **10 కాయిన్స్ = ₹1** — 10 గుణిజాలలో ఉపయోగించండి.',
    coinsBalanceLine: ({ coins, rupees }) =>
      `\n\nమీ బ్యాలెన్స్: **${coins} కాయిన్స్** (**₹${rupees}**, 10 కాయిన్స్ = ₹1).`,
    paymentHeader: 'LOCALLOOP లో 4 చెల్లింపు పద్ధతులు ఉన్నాయి:',
    paymentCreditBullet: '• **క్రెడిట్ కార్డ్**',
    paymentDebitBullet: '• **డెబిట్ కార్డ్**',
    paymentUpiBullet: '• **UPI** (GPay, PhonePe, Paytm)',
    paymentCodBullet: '• **COD** (డెలివరీ సమయం చెల్లింపు)',
    paymentFooter: 'అన్ని చెల్లింపులతో **లాయల్టీ కాయిన్స్ (10 = ₹1)** వాడవచ్చు.',
    ordersCustomerEmpty: 'మీరు ఇంకా ఆర్డర్లు ఇవ్వలేదు.',
    ordersCustomerHeader: (count) => `మీ ఇటీవలి ${count} ఆర్డర్లు:`,
    ordersCustomerLine: ({ code, storeName, total, method, payStatus, status }) =>
      `• **${code}** (${storeName}) — ₹${total} (${method}, ${payStatus}) · స్థితి: **${status}**`,
    ordersRetailerSummary: ({ total, active, completed, revenue, repeat }) =>
      `స్టోర్ ఆర్డర్లు: మొత్తం **${total}**, యాక్టివ్ **${active}**, పూర్తి **${completed}**, నేటి ఆదాయం **₹${revenue}**, రెగ్యులర్ కస్టమర్లు **${repeat}**.`,
    ordersGuestSignIn: 'మీ ఆర్డర్లు చూడటానికి సైన్ ఇన్ చేయండి.',
    feedbackWithReviews: ({ avg, count }) =>
      `సగటు రేటింగ్ **${avg} / 5** (**${count} సమీక్షలు**).`,
    feedbackEmpty: 'ఇంకా సమీక్షలు లేవు.',
    productsFoundHeader: ({ count, regionPhrase }) =>
      `**${count}** ఉత్పత్తులు దొరికాయి${regionPhrase ? ` (${regionPhrase})` : ''}:`,
    productsFallbackHeader: (searchQuery) => `"${searchQuery}" కోసం ఉత్పత్తులు:`,
    productsItemLine: ({ name, storeName, region, price, stockText }) =>
      `• **${name}** — ${storeName} (${region}) — **₹${price}** (${stockText})`,
    productsInStock: (count) => `${count} స్టాక్‌లో`,
    productsOutOfStock: 'స్టాక్ లేదు',
    productsNotFound: ({ searchQuery }) => `"${searchQuery}" స్టాక్ దొరకలేదు.`,
    storesSummaryLine: ({ total, city, rural }) =>
      `LOCALLOOP లో **${total} షాపులు** ఉన్నాయి: **సిటీ ${city}**, **గ్రామీణం ${rural}**.`,
    storesInRegionHeading: (region) => `${region} షాపులు:`,
    storesFeaturedHeading: 'ప్రముఖ షాపులు:',
    storesListLine: ({ name, region, locality, count }) =>
      `• **${name}** (${region} · ${locality}) — ${count} వస్తువులు`,
    defaultGreeting: ({ namePart, city, rural }) =>
      `నమస్కారం${namePart}! **${city} సిటీ** & **${rural} గ్రామీణ** షాపులు, స్టాక్, కాయిన్స్ (₹50 = 1 · 10 = ₹1) లేదా చెల్లింపుల గురించి అడగండి.`,
  },

  ml: {
    languageName: 'മലയാളം (Malayalam)',
    regions: {
      'Bangalore City': 'ബെംഗളൂരു സിറ്റി',
      'Bengaluru Rural': 'ബെംഗളൂരു റൂറൽ',
    },
    payments: {
      'Credit Card': 'ക്രെഡിറ്റ് കാർഡ്',
      'Debit Card': 'ഡെബിറ്റ് കാർഡ്',
      UPI: 'UPI',
      COD: 'COD',
      Paid: 'പണമടച്ചു',
      Pending: 'തീർപ്പാക്കാത്തത്',
      Refunded: 'റീഫണ്ട് ചെയ്തു',
    },
    statuses: {
      Pending: 'തീർപ്പാക്കാത്തത്',
      Accepted: 'അംഗീകരിച്ചു',
      Rejected: 'നിരസിച്ചു',
      Ready: 'തയ്യാർ',
      Completed: 'പൂർത്തിയായി',
      Cancelled: 'റദ്ദാക്കി',
    },
    retailerSuggestions: [
      { label: 'അടുത്ത മാസ പ്രവചനം', query: 'അടുത്ത മാസ പ്രവചനം' },
      { label: 'കുറഞ്ഞ സ്റ്റോക്ക്', query: 'കുറഞ്ഞ സ്റ്റോക്ക്' },
      { label: 'റേറ്റിംഗ്', query: 'റേറ്റിംഗ്' },
      { label: 'പേയ്‌മെന്റ് രീതികൾ', query: 'പേയ്‌മെന്റ് രീതികൾ' },
    ],
    guestSuggestions: [
      { label: 'കോയിൻ നിയമം', query: 'കോയിൻ നിയമം' },
      { label: 'പേയ്‌മെന്റ് രീതികൾ', query: 'പേയ്‌മെന്റ് രീതികൾ' },
      { label: 'റൂറൽ കടകൾ', query: 'ബെംഗളൂരു റൂറൽ കടകൾ' },
      { label: 'കാപ്പി സ്റ്റോക്ക്', query: 'കാപ്പി സ്റ്റോക്ക്' },
    ],
    predictRetailerHeader: ({ storeName, orders, min, max, revenue, profit }) =>
      `${storeName} അടുത്ത മാസ പ്രവചനം: **${orders} ഓർഡറുകൾ** (${min}–${max}), **₹${revenue}** വരുമാനം (ലാഭം ₹${profit}).`,
    predictRetailerMix: ({ topPayment, pickupPct }) =>
      `പ്രധാന പേയ്‌മെന്റ്: **${topPayment}** · പിക്കപ്പ്: **${pickupPct}%**.`,
    predictRetailerRestock: (list) => `റീസ്റ്റോക്ക് നിർദ്ദേശം: ${list}.`,
    predictRetailerLow: (list) => `കുറഞ്ഞ സ്റ്റോക്ക്: ${list}.`,
    predictRetailerHealthy: 'അടുത്ത മാസത്തേക്കുള്ള സ്റ്റോക്ക് നല്ല നിലയിലാണ്.',
    predictRetailerAvailSuffix: (avail) => `(${avail} എണ്ണം)`,
    predictGuestReply: 'വ്യാപാരികൾക്ക് അടുത്ത മാസത്തെ ഓർഡർ പ്രവചനവും സ്റ്റോക്ക് പ്ലാനും ലഭ്യമാണ്.',
    coinsHeader: 'LOCALLOOP ലോയൽറ്റി കോയിൻ നിയമങ്ങൾ:',
    coinsEarnBullet: '• **നേടുക**: ₹50+ ഓർഡറിന് **1 കോയിൻ** (₹50 ന് താഴെ 0).',
    coinsBonusBullet: '• **ബോണസ്**: ഒറ്റ ഓർഡറിൽ **₹15,000+** ചെലവഴിച്ചാൽ **+100 ബോണസ് കോയിനുകൾ**.',
    coinsValueBullet: '• **മൂല്യം**: **10 കോയിനുകൾ = ₹1** — 10-ന്റെ ഗുണിതങ്ങളിൽ ഉപയോഗിക്കാം.',
    coinsBalanceLine: ({ coins, rupees }) =>
      `\n\nനിങ്ങളുടെ ബാലൻസ്: **${coins} കോയിനുകൾ** (**₹${rupees}**, 10 കോയിനുകൾ = ₹1).`,
    paymentHeader: '4 പേയ്‌മെന്റ് മാർഗ്ഗങ്ങൾ ലഭ്യമാണ്:',
    paymentCreditBullet: '• **ക്രെഡിറ്റ് കാർഡ്**',
    paymentDebitBullet: '• **ഡെബിറ്റ് കാർഡ്**',
    paymentUpiBullet: '• **UPI** (GPay, PhonePe, Paytm)',
    paymentCodBullet: '• **COD** (ക്യാഷ് ഓൺ ഡെലിവറി)',
    paymentFooter: 'എല്ലാ പേയ്‌മെന്റുകളിലും **ലോയൽറ്റി കോയിനുകൾ (10 = ₹1)** ഉപയോഗിക്കാം.',
    ordersCustomerEmpty: 'നിങ്ങൾ ഇതുവരെ ഓർഡറുകൾ നൽകിയിട്ടില്ല.',
    ordersCustomerHeader: (count) => `നിങ്ങളുടെ അവസാന ${count} ഓർഡറുകൾ:`,
    ordersCustomerLine: ({ code, storeName, total, method, payStatus, status }) =>
      `• **${code}** (${storeName}) — ₹${total} (${method}, ${payStatus}) · നില: **${status}**`,
    ordersRetailerSummary: ({ total, active, completed, revenue, repeat }) =>
      `ഓർഡർ സംഗ്രഹം: ആകെ **${total}**, സജീവം **${active}**, പൂർത്തിയായത് **${completed}**, ഇന്നത്തെ വരുമാനം **₹${revenue}**, സ്ഥിരം ഉപഭോക്താക്കൾ **${repeat}**.`,
    ordersGuestSignIn: 'ഓർഡറുകൾ കാണാൻ സൈൻ ഇൻ ചെയ്യുക.',
    feedbackWithReviews: ({ avg, count }) =>
      `ശരാശരി റേറ്റിംഗ് **${avg} / 5** (**${count} അവലോകനങ്ങൾ**).`,
    feedbackEmpty: 'ഇതുവരെ അവലോകനങ്ങൾ ഇല്ല.',
    productsFoundHeader: ({ count, regionPhrase }) =>
      `**${count}** ഉൽപ്പന്നങ്ങൾ കണ്ടെത്തി${regionPhrase ? ` (${regionPhrase})` : ''}:`,
    productsFallbackHeader: (searchQuery) => `"${searchQuery}" നുള്ള ഉൽപ്പന്നങ്ങൾ:`,
    productsItemLine: ({ name, storeName, region, price, stockText }) =>
      `• **${name}** — ${storeName} (${region}) — **₹${price}** (${stockText})`,
    productsInStock: (count) => `${count} സ്റ്റോക്കുണ്ട്`,
    productsOutOfStock: 'സ്റ്റോക്കില്ല',
    productsNotFound: ({ searchQuery }) => `"${searchQuery}" സ്റ്റോക്ക് കണ്ടെത്താനായില്ല.`,
    storesSummaryLine: ({ total, city, rural }) =>
      `LOCALLOOP-ൽ **${total} കടകൾ** ഉണ്ട്: **സിറ്റി ${city}**, **റൂറൽ ${rural}**.`,
    storesInRegionHeading: (region) => `${region} കടകൾ:`,
    storesFeaturedHeading: 'പ്രധാന കടകൾ:',
    storesListLine: ({ name, region, locality, count }) =>
      `• **${name}** (${region} · ${locality}) — ${count} ഇനങ്ങൾ`,
    defaultGreeting: ({ namePart, city, rural }) =>
      `നമസ്കാരം${namePart}! **${city} സിറ്റി** & **${rural} റൂറൽ** കടകൾ, സ്റ്റോക്ക്, കോയിനുകൾ (₹50 = 1 · 10 = ₹1) അല്ലെങ്കിൽ പേയ്‌മെന്റ് ചോദിക്കൂ.`,
  },

  mr: {
    languageName: 'मराठी (Marathi)',
    regions: {
      'Bangalore City': 'बेंगळुरू शहर',
      'Bengaluru Rural': 'बेंगळुरू ग्रामीण',
    },
    payments: {
      'Credit Card': 'क्रेडिट कार्ड',
      'Debit Card': 'डेबिट कार्ड',
      UPI: 'UPI',
      COD: 'COD',
      Paid: 'भरले',
      Pending: 'प्रलंबित',
      Refunded: 'परतावा',
    },
    statuses: {
      Pending: 'प्रलंबित',
      Accepted: 'स्वीकृत',
      Rejected: 'नाकारले',
      Ready: 'तयार',
      Completed: 'पूर्ण',
      Cancelled: 'रद्द',
    },
    retailerSuggestions: [
      { label: 'पुढील महिन्याचा अंदाज', query: 'पुढील महिन्याचा अंदाज' },
      { label: 'कमी स्टॉक अलर्ट', query: 'कमी स्टॉक अलर्ट' },
      { label: 'ग्राहक रेटिंग', query: 'ग्राहक रेटिंग' },
      { label: 'पेमेंट पर्याय', query: 'पेमेंट पर्याय' },
    ],
    guestSuggestions: [
      { label: 'कॉइन्स नियम', query: 'कॉइन्स नियम' },
      { label: 'पेमेंट पर्याय', query: 'पेमेंट पर्याय' },
      { label: 'ग्रामीण दुकाने', query: 'बेंगळुरू ग्रामीण दुकाने' },
      { label: 'कॉफी स्टॉक शोधा', query: 'कॉफी स्टॉक शोधा' },
    ],
    predictRetailerHeader: ({ storeName, orders, min, max, revenue, profit }) =>
      `${storeName} साठी पुढील महिन्याचा अंदाज: **${orders} ऑर्डर्स** (मर्यादा ${min}–${max}), **₹${revenue}** उत्पन्न (नफा ₹${profit}).`,
    predictRetailerMix: ({ topPayment, pickupPct }) =>
      `मुख्य पेमेंट: **${topPayment}** · पिकअप हिस्सा: **${pickupPct}%**.`,
    predictRetailerRestock: (list) => `सुचवलेला रीस्टॉक: ${list}.`,
    predictRetailerLow: (list) => `कमी स्टॉक वस्तू: ${list}.`,
    predictRetailerHealthy: 'पुढील महिन्यासाठी तुमचा स्टॉक पुरेसा आहे.',
    predictRetailerAvailSuffix: (avail) => `(${avail} उपलब्ध)`,
    predictGuestReply: 'व्यापाऱ्यांना मर्चंट पोर्टलमध्ये पुढील महिन्याचा ऑर्डर अंदाज आणि स्टॉक नियोजन मिळते.',
    coinsHeader: 'LOCALLOOP लॉयल्टी कॉइन्सचे नियम:',
    coinsEarnBullet: '• **कमवा**: ₹50+ ऑर्डरवर **1 कॉइन** (₹50 खाली 0).',
    coinsBonusBullet: '• **बोनस**: एकाच ऑर्डरमध्ये **₹15,000+** वर **+100 बोनस कॉइन्स**.',
    coinsValueBullet: '• **मूल्य**: **10 कॉइन्स = ₹1** — चेकआउटवर 10 च्या पटीत वापरा.',
    coinsBalanceLine: ({ coins, rupees }) =>
      `\n\nतुमची शिल्लक: **${coins} कॉइन्स** (**₹${rupees}**, 10 कॉइन्स = ₹1).`,
    paymentHeader: 'LOCALLOOP वर 4 पेमेंट पर्याय उपलब्ध आहेत:',
    paymentCreditBullet: '• **क्रेडिट कार्ड**',
    paymentDebitBullet: '• **डेबिट कार्ड**',
    paymentUpiBullet: '• **UPI** (GPay, PhonePe, Paytm)',
    paymentCodBullet: '• **COD** (कॅश ऑन डिलिव्हरी)',
    paymentFooter: 'कोणत्याही पेमेंटसोबत **लॉयल्टी कॉइन्स (10 = ₹1)** वापरता येतात.',
    ordersCustomerEmpty: 'तुम्ही अद्याप कोणतीही ऑर्डर दिलेली नाही.',
    ordersCustomerHeader: (count) => `तुमच्या अलीकडील ${count} ऑर्डर्स:`,
    ordersCustomerLine: ({ code, storeName, total, method, payStatus, status }) =>
      `• **${code}** (${storeName}) — ₹${total} (${method}, ${payStatus}) · स्थिती: **${status}**`,
    ordersRetailerSummary: ({ total, active, completed, revenue, repeat }) =>
      `स्टोअर सारांश: एकूण **${total} ऑर्डर्स**, सक्रिय **${active}**, पूर्ण **${completed}**, आजचे उत्पन्न **₹${revenue}**, नियमित ग्राहक **${repeat}**.`,
    ordersGuestSignIn: 'तुमच्या ऑर्डर्स पाहण्यासाठी साइन इन करा.',
    feedbackWithReviews: ({ avg, count }) =>
      `सरासरी रेटिंग **${avg} / 5** (**${count} पुनरावलोकने**).`,
    feedbackEmpty: 'अद्याप कोणतेही पुनरावलोकन नाही.',
    productsFoundHeader: ({ count, regionPhrase }) =>
      `**${count}** उत्पादने सापडली${regionPhrase ? ` (${regionPhrase})` : ''}:`,
    productsFallbackHeader: (searchQuery) => `"${searchQuery}" साठी उपलब्ध उत्पादने:`,
    productsItemLine: ({ name, storeName, region, price, stockText }) =>
      `• **${name}** — ${storeName} (${region}) — **₹${price}** (${stockText})`,
    productsInStock: (count) => `${count} स्टॉकमध्ये`,
    productsOutOfStock: 'स्टॉक संपला',
    productsNotFound: ({ searchQuery }) => `"${searchQuery}" साठी स्टॉक आढळला नाही.`,
    storesSummaryLine: ({ total, city, rural }) =>
      `LOCALLOOP मध्ये **${total} दुकाने** आहेत: **शहर ${city}**, **ग्रामीण ${rural}**.`,
    storesInRegionHeading: (region) => `${region} मधील दुकाने:`,
    storesFeaturedHeading: 'प्रमुख दुकाने:',
    storesListLine: ({ name, region, locality, count }) =>
      `• **${name}** (${region} · ${locality}) — ${count} वस्तू`,
    defaultGreeting: ({ namePart, city, rural }) =>
      `नमस्कार${namePart}! **${city} शहर** आणि **${rural} ग्रामीण** दुकाने, स्टॉक, कॉइन्स (₹50 = 1 · 10 = ₹1) किंवा पेमेंटबद्दल विचारा.`,
  },

  bn: {
    languageName: 'বাংলা (Bengali)',
    regions: {
      'Bangalore City': 'বেঙ্গালুরু শহর',
      'Bengaluru Rural': 'বেঙ্গালুরু গ্রামীণ',
    },
    payments: {
      'Credit Card': 'ক্রেডিট কার্ড',
      'Debit Card': 'ডেবিট কার্ড',
      UPI: 'UPI',
      COD: 'COD',
      Paid: 'পরিশোধিত',
      Pending: 'অপেক্ষমাণ',
      Refunded: 'ফেরত',
    },
    statuses: {
      Pending: 'অপেক্ষমাণ',
      Accepted: 'গৃহীত',
      Rejected: 'প্রত্যাখ্যাত',
      Ready: 'প্রস্তুত',
      Completed: 'সম্পন্ন',
      Cancelled: 'বাতিল',
    },
    retailerSuggestions: [
      { label: 'পরের মাসের পূর্বাভাস', query: 'পরের মাসের পূর্বাভাস' },
      { label: 'কম স্টক সতর্কতা', query: 'কম স্টক সতর্কতা' },
      { label: 'মতামত রেটিং', query: 'মতামত রেটিং' },
      { label: 'পেমেন্ট মাধ্যম', query: 'পেমেন্ট মাধ্যম' },
    ],
    guestSuggestions: [
      { label: 'কয়েনের নিয়ম', query: 'কয়েনের নিয়ম' },
      { label: 'পেমেন্ট মাধ্যম', query: 'পেমেন্ট মাধ্যম' },
      { label: 'গ্রামীণ দোকান', query: 'বেঙ্গালুরু গ্রামীণ দোকান' },
      { label: 'কফি স্টক খুঁজুন', query: 'কফি স্টক খুঁজুন' },
    ],
    predictRetailerHeader: ({ storeName, orders, min, max, revenue, profit }) =>
      `${storeName}-এর পরের মাসের পূর্বাভাস: **${orders} টি অর্ডার** (${min}–${max}), **₹${revenue}** আয় (লাভ ₹${profit}).`,
    predictRetailerMix: ({ topPayment, pickupPct }) =>
      `প্রধান পেমেন্ট: **${topPayment}** · পিকআপ অংশ: **${pickupPct}%**.`,
    predictRetailerRestock: (list) => `প্রস্তাবিত রিস্টক: ${list}.`,
    predictRetailerLow: (list) => `কম স্টক পণ্য: ${list}.`,
    predictRetailerHealthy: 'আগামী মাসের জন্য আপনার স্টক যথেষ্ট।',
    predictRetailerAvailSuffix: (avail) => `(${avail} উপলব্ধ)`,
    predictGuestReply: 'দোকানদাররা মার্চেন্ট পোর্টালে আগামী মাসের অর্ডার পূর্বাভাস ও স্টক পরিকল্পনা পান।',
    coinsHeader: 'LOCALLOOP লয়্যালটি কয়েনের নিয়ম:',
    coinsEarnBullet: '• **আয়**: ₹50+ অর্ডারে **1 কয়েন** (₹50 এর নিচে 0)।',
    coinsBonusBullet: '• **বোনাস**: এক অর্ডারে **₹15,000+** খরচে **+100 বোনাস কয়েন**।',
    coinsValueBullet: '• **মূল্য**: **10 কয়েন = ₹1** — চেকআউটে 10 এর গুণিতকে ব্যবহার করুন।',
    coinsBalanceLine: ({ coins, rupees }) =>
      `\n\nআপনার ব্যালেন্স: **${coins} কয়েন** (**₹${rupees}**, 10 কয়েন = ₹1)।`,
    paymentHeader: 'LOCALLOOP-এ 4টি পেমেন্ট মাধ্যম রয়েছে:',
    paymentCreditBullet: '• **ক্রেডিট কার্ড**',
    paymentDebitBullet: '• **ডেবিট কার্ড**',
    paymentUpiBullet: '• **UPI** (GPay, PhonePe, Paytm)',
    paymentCodBullet: '• **COD** (ক্যাশ অন ডেলিভারি)',
    paymentFooter: 'যেকোনো পেমেন্টের সাথে **লয়্যালটি কয়েন (10 = ₹1)** ব্যবহার করা যায়।',
    ordersCustomerEmpty: 'আপনি এখনও কোনো অর্ডার দেননি।',
    ordersCustomerHeader: (count) => `আপনার সাম্প্রতিক ${count}টি অর্ডার:`,
    ordersCustomerLine: ({ code, storeName, total, method, payStatus, status }) =>
      `• **${code}** (${storeName}) — ₹${total} (${method}, ${payStatus}) · অবস্থা: **${status}**`,
    ordersRetailerSummary: ({ total, active, completed, revenue, repeat }) =>
      `দোকানের সারাংশ: মোট **${total} অর্ডার**, সক্রিয় **${active}**, সম্পন্ন **${completed}**, আজকের আয় **₹${revenue}**, নিয়মিত ক্রেতা **${repeat}**।`,
    ordersGuestSignIn: 'আপনার অর্ডার দেখতে সাইন ইন করুন।',
    feedbackWithReviews: ({ avg, count }) =>
      `গড় রেটিং **${avg} / 5** (**${count}টি মতামত**)।`,
    feedbackEmpty: 'এখনও কোনো মতামত জমা পড়েনি।',
    productsFoundHeader: ({ count, regionPhrase }) =>
      `**${count}**টি পণ্য পাওয়া গেছে${regionPhrase ? ` (${regionPhrase})` : ''}:`,
    productsFallbackHeader: (searchQuery) => `"${searchQuery}"-এর জন্য উপলব্ধ পণ্য:`,
    productsItemLine: ({ name, storeName, region, price, stockText }) =>
      `• **${name}** — ${storeName} (${region}) — **₹${price}** (${stockText})`,
    productsInStock: (count) => `${count} স্টকে আছে`,
    productsOutOfStock: 'স্টক নেই',
    productsNotFound: ({ searchQuery }) => `"${searchQuery}"-এর কোনো স্টক পাওয়া যায়নি।`,
    storesSummaryLine: ({ total, city, rural }) =>
      `LOCALLOOP-এ **${total}টি দোকান** রয়েছে: **শহর ${city}**, **গ্রামীণ ${rural}**।`,
    storesInRegionHeading: (region) => `${region}-এর দোকান:`,
    storesFeaturedHeading: 'প্রধান দোকান:',
    storesListLine: ({ name, region, locality, count }) =>
      `• **${name}** (${region} · ${locality}) — ${count}টি পণ্য`,
    defaultGreeting: ({ namePart, city, rural }) =>
      `নমস্কার${namePart}! **${city} শহর** ও **${rural} গ্রামীণ** দোকান, স্টক, কয়েন (₹50 = 1 · 10 = ₹1) বা পেমেন্ট সম্পর্কে জিজ্ঞাসা করুন।`,
  },

  gu: {
    languageName: 'ગુજરાતી (Gujarati)',
    regions: {
      'Bangalore City': 'બેંગલુરુ શહેર',
      'Bengaluru Rural': 'બેંગલુરુ ગ્રામીણ',
    },
    payments: {
      'Credit Card': 'ક્રેડિટ કાર્ડ',
      'Debit Card': 'ડેબિટ કાર્ડ',
      UPI: 'UPI',
      COD: 'COD',
      Paid: 'ચૂકવેલ',
      Pending: 'બાકી',
      Refunded: 'રિફંડ',
    },
    statuses: {
      Pending: 'બાકી',
      Accepted: 'સ્વીકૃત',
      Rejected: 'નામંજૂર',
      Ready: 'તૈયાર',
      Completed: 'પૂર્ણ',
      Cancelled: 'રદ',
    },
    retailerSuggestions: [
      { label: 'આવતા મહિનાનો અંદાજ', query: 'આવતા મહિનાનો અંદાજ' },
      { label: 'ઓછો સ્ટોક', query: 'ઓછો સ્ટોક' },
      { label: 'ગ્રાહક રેટિંગ', query: 'ગ્રાહક રેટિંગ' },
      { label: 'ચુકવણી રીતો', query: 'ચુકવણી રીતો' },
    ],
    guestSuggestions: [
      { label: 'કોઇન્સ નિયમ', query: 'કોઇન્સ નિયમ' },
      { label: 'ચુકવણી રીતો', query: 'ચુકવણી રીતો' },
      { label: 'ગ્રામીણ દુકાનો', query: 'બેંગલુરુ ગ્રામીણ દુકાનો' },
      { label: 'કોફી સ્ટોક શોધો', query: 'કોફી સ્ટોક શોધો' },
    ],
    predictRetailerHeader: ({ storeName, orders, min, max, revenue, profit }) =>
      `${storeName} માટે આવતા મહિનાનો અંદાજ: **${orders} ઓર્ડર** (${min}–${max}), **₹${revenue}** આવક (નફો ₹${profit}).`,
    predictRetailerMix: ({ topPayment, pickupPct }) =>
      `મુખ્ય ચુકવણી: **${topPayment}** · પિકઅપ હિસ્સો: **${pickupPct}%**.`,
    predictRetailerRestock: (list) => `ભલામણ કરેલ રીસ્ટોક: ${list}.`,
    predictRetailerLow: (list) => `ઓછા સ્ટોકવાળી વસ્તુઓ: ${list}.`,
    predictRetailerHealthy: 'આવતા મહિના માટે તમારો સ્ટોક પૂરતો છે.',
    predictRetailerAvailSuffix: (avail) => `(${avail} ઉપલબ્ધ)`,
    predictGuestReply: 'વેપારીઓને મર્ચન્ટ પોર્ટલમાં આવતા મહિનાના ઓર્ડરનો અંદાજ અને સ્ટોક યોજના મળે છે.',
    coinsHeader: 'LOCALLOOP લોયલ્ટી કોઇન્સના નિયમો:',
    coinsEarnBullet: '• **કમાઓ**: ₹50+ ઓર્ડર પર **1 કોઇન** (₹50 નીચે 0).',
    coinsBonusBullet: '• **બોનસ**: એક જ ઓર્ડરમાં **₹15,000+** ખર્ચવા પર **+100 બોનસ કોઇન્સ**.',
    coinsValueBullet: '• **મૂલ્ય**: **10 કોઇન્સ = ₹1** — ચેકઆઉટ પર 10 ના ગુણાંકમાં વાપરો.',
    coinsBalanceLine: ({ coins, rupees }) =>
      `\n\nતમારું બેલેન્સ: **${coins} કોઇન્સ** (**₹${rupees}**, 10 કોઇન્સ = ₹1).`,
    paymentHeader: 'LOCALLOOP પર 4 ચુકવણી વિકલ્પો ઉપલબ્ધ છે:',
    paymentCreditBullet: '• **ક્રેડિટ કાર્ડ**',
    paymentDebitBullet: '• **ડેબિટ કાર્ડ**',
    paymentUpiBullet: '• **UPI** (GPay, PhonePe, Paytm)',
    paymentCodBullet: '• **COD** (કેશ ઓન ડિલિવરી)',
    paymentFooter: 'કોઈપણ ચુકવણી સાથે **લોયલ્ટી કોઇન્સ (10 = ₹1)** વાપરી શકાય છે.',
    ordersCustomerEmpty: 'તમે હજી સુધી કોઈ ઓર્ડર આપ્યો નથી.',
    ordersCustomerHeader: (count) => `તમારા છેલ્લા ${count} ઓર્ડર:`,
    ordersCustomerLine: ({ code, storeName, total, method, payStatus, status }) =>
      `• **${code}** (${storeName}) — ₹${total} (${method}, ${payStatus}) · સ્થિતિ: **${status}**`,
    ordersRetailerSummary: ({ total, active, completed, revenue, repeat }) =>
      `દુકાન સારાંશ: કુલ **${total} ઓર્ડર**, સક્રિય **${active}**, પૂર્ણ **${completed}**, આજની આવક **₹${revenue}**, નિયમિત ગ્રાહકો **${repeat}**.`,
    ordersGuestSignIn: 'તમારા ઓર્ડર જોવા સાઇન ઇન કરો.',
    feedbackWithReviews: ({ avg, count }) =>
      `સરેરાશ રેટિંગ **${avg} / 5** (**${count} સમીક્ષાઓ**).`,
    feedbackEmpty: 'હજી સુધી કોઈ સમીક્ષા નથી.',
    productsFoundHeader: ({ count, regionPhrase }) =>
      `**${count}** વસ્તુઓ મળી${regionPhrase ? ` (${regionPhrase})` : ''}:`,
    productsFallbackHeader: (searchQuery) => `"${searchQuery}" માટે ઉપલબ્ધ વસ્તુઓ:`,
    productsItemLine: ({ name, storeName, region, price, stockText }) =>
      `• **${name}** — ${storeName} (${region}) — **₹${price}** (${stockText})`,
    productsInStock: (count) => `${count} સ્ટોકમાં`,
    productsOutOfStock: 'સ્ટોક નથી',
    productsNotFound: ({ searchQuery }) => `"${searchQuery}" નો સ્ટોક મળ્યો નથી.`,
    storesSummaryLine: ({ total, city, rural }) =>
      `LOCALLOOP માં **${total} દુકાનો** છે: **શહેર ${city}**, **ગ્રામીણ ${rural}**.`,
    storesInRegionHeading: (region) => `${region} ની દુકાનો:`,
    storesFeaturedHeading: 'મુખ્ય દુકાનો:',
    storesListLine: ({ name, region, locality, count }) =>
      `• **${name}** (${region} · ${locality}) — ${count} વસ્તુઓ`,
    defaultGreeting: ({ namePart, city, rural }) =>
      `નમસ્તે${namePart}! **${city} શહેર** અને **${rural} ગ્રામીણ** દુકાનો, સ્ટોક, કોઇન્સ (₹50 = 1 · 10 = ₹1) અથવા ચુકવણી વિશે પૂછો.`,
  },

  pa: {
    languageName: 'ਪੰਜਾਬੀ (Punjabi)',
    regions: {
      'Bangalore City': 'ਬੈਂਗਲੁਰੂ ਸ਼ਹਿਰ',
      'Bengaluru Rural': 'ਬੈਂਗਲੁਰੂ ਪੇਂਡੂ',
    },
    payments: {
      'Credit Card': 'ਕ੍ਰੈਡਿਟ ਕਾਰਡ',
      'Debit Card': 'ਡੈਬਿਟ ਕਾਰਡ',
      UPI: 'UPI',
      COD: 'COD',
      Paid: 'ਭੁਗਤਾਨ ਹੋਇਆ',
      Pending: 'ਬਕਾਇਆ',
      Refunded: 'ਰਿਫੰਡ',
    },
    statuses: {
      Pending: 'ਬਕਾਇਆ',
      Accepted: 'ਮਨਜ਼ੂਰ',
      Rejected: 'ਰੱਦ',
      Ready: 'ਤਿਆਰ',
      Completed: 'ਮੁਕੰਮਲ',
      Cancelled: 'ਰੱਦ ਕੀਤਾ',
    },
    retailerSuggestions: [
      { label: 'ਅਗਲੇ ਮਹੀਨੇ ਦਾ ਅੰਦਾਜ਼ਾ', query: 'ਅਗਲੇ ਮਹੀਨੇ ਦਾ ਅੰਦਾਜ਼ਾ' },
      { label: 'ਘੱਟ ਸਟਾਕ ਚੇਤਾਵਨੀ', query: 'ਘੱਟ ਸਟਾਕ ਚੇਤਾਵਨੀ' },
      { label: 'ਗਾਹਕ ਰੇਟਿੰਗ', query: 'ਗਾਹਕ ਰੇਟਿੰਗ' },
      { label: 'ਭੁਗਤਾਨ ਢੰਗ', query: 'ਭੁਗਤਾਨ ਢੰਗ' },
    ],
    guestSuggestions: [
      { label: 'ਸਿੱਕਿਆਂ ਦਾ ਨਿਯਮ', query: 'ਸਿੱਕਿਆਂ ਦਾ ਨਿਯਮ' },
      { label: 'ਭੁਗਤਾਨ ਢੰਗ', query: 'ਭੁਗਤਾਨ ਢੰਗ' },
      { label: 'ਪੇਂਡੂ ਦੁਕਾਨਾਂ', query: 'ਬੈਂਗਲੁਰੂ ਪੇਂਡੂ ਦੁਕਾਨਾਂ' },
      { label: 'ਕੌਫੀ ਸਟਾਕ ਲੱਭੋ', query: 'ਕੌਫੀ ਸਟਾਕ ਲੱਭੋ' },
    ],
    predictRetailerHeader: ({ storeName, orders, min, max, revenue, profit }) =>
      `${storeName} ਲਈ ਅਗਲੇ ਮਹੀਨੇ ਦਾ ਅੰਦਾਜ਼ਾ: **${orders} ਆਰਡਰ** (${min}–${max}), **₹${revenue}** ਆਮਦਨ (ਮੁਨਾਫ਼ਾ ₹${profit}).`,
    predictRetailerMix: ({ topPayment, pickupPct }) =>
      `ਮੁੱਖ ਭੁਗਤਾਨ: **${topPayment}** · ਪਿਕਅੱਪ ਹਿੱਸਾ: **${pickupPct}%**.`,
    predictRetailerRestock: (list) => `ਸਿਫਾਰਸ਼ੀ ਰੀਸਟਾਕ: ${list}.`,
    predictRetailerLow: (list) => `ਘੱਟ ਸਟਾਕ ਵਾਲੀਆਂ ਚੀਜ਼ਾਂ: ${list}.`,
    predictRetailerHealthy: 'ਅਗਲੇ ਮਹੀਨੇ ਲਈ ਤੁਹਾਡਾ ਸਟਾਕ ਵਧੀਆ ਹੈ।',
    predictRetailerAvailSuffix: (avail) => `(${avail} ਉਪਲਬਧ)`,
    predictGuestReply: 'ਦੁਕਾਨਦਾਰਾਂ ਨੂੰ ਮਰਚੈਂਟ ਪੋਰਟਲ ਵਿੱਚ ਅਗਲੇ ਮਹੀਨੇ ਦਾ ਆਰਡਰ ਅੰਦਾਜ਼ਾ ਅਤੇ ਸਟਾਕ ਯੋਜਨਾ ਮਿਲਦੀ ਹੈ।',
    coinsHeader: 'LOCALLOOP ਲਾਇਲਟੀ ਸਿੱਕਿਆਂ ਦੇ ਨਿਯਮ:',
    coinsEarnBullet: '• **ਕਮਾਓ**: ₹50+ ਆਰਡਰ ਤੇ **1 ਸਿੱਕਾ** (₹50 ਤੋਂ ਘੱਟ 0)।',
    coinsBonusBullet: '• **ਬੋਨਸ**: ਇੱਕ ਆਰਡਰ ਵਿੱਚ **₹15,000+** ਖਰਚਣ ਤੇ **+100 ਬੋਨਸ ਸਿੱਕੇ**।',
    coinsValueBullet: '• **ਕੀਮਤ**: **10 ਸਿੱਕੇ = ₹1** — ਚੈੱਕਆਊਟ ਤੇ 10 ਦੇ ਗੁਣਜ ਵਿੱਚ ਵਰਤੋ।',
    coinsBalanceLine: ({ coins, rupees }) =>
      `\n\nਤੁਹਾਡਾ ਬੈਲੇਂਸ: **${coins} ਸਿੱਕੇ** (**₹${rupees}**, 10 ਸਿੱਕੇ = ₹1)।`,
    paymentHeader: 'LOCALLOOP ਤੇ 4 ਭੁਗਤਾਨ ਵਿਕਲਪ ਹਨ:',
    paymentCreditBullet: '• **ਕ੍ਰੈਡਿਟ ਕਾਰਡ**',
    paymentDebitBullet: '• **ਡੈਬਿਟ ਕਾਰਡ**',
    paymentUpiBullet: '• **UPI** (GPay, PhonePe, Paytm)',
    paymentCodBullet: '• **COD** (ਕੈਸ਼ ਆਨ ਡਿਲੀਵਰੀ)',
    paymentFooter: 'ਕਿਸੇ ਵੀ ਭੁਗਤਾਨ ਨਾਲ **ਲਾਇਲਟੀ ਸਿੱਕੇ (10 = ₹1)** ਵਰਤੇ ਜਾ ਸਕਦੇ ਹਨ।',
    ordersCustomerEmpty: 'ਤੁਸੀਂ ਅਜੇ ਕੋਈ ਆਰਡਰ ਨਹੀਂ ਦਿੱਤਾ ਹੈ।',
    ordersCustomerHeader: (count) => `ਤੁਹਾਡੇ ਤਾਜ਼ਾ ${count} ਆਰਡਰ:`,
    ordersCustomerLine: ({ code, storeName, total, method, payStatus, status }) =>
      `• **${code}** (${storeName}) — ₹${total} (${method}, ${payStatus}) · ਸਥਿਤੀ: **${status}**`,
    ordersRetailerSummary: ({ total, active, completed, revenue, repeat }) =>
      `ਦੁਕਾਨ ਸਾਰ: ਕੁੱਲ **${total} ਆਰਡਰ**, ਸਰਗਰਮ **${active}**, ਮੁਕੰਮਲ **${completed}**, ਅੱਜ ਦੀ ਆਮਦਨ **₹${revenue}**, ਪੱਕੇ ਗਾਹਕ **${repeat}**।`,
    ordersGuestSignIn: 'ਆਪਣੇ ਆਰਡਰ ਦੇਖਣ ਲਈ ਸਾਈਨ ਇਨ ਕਰੋ।',
    feedbackWithReviews: ({ avg, count }) =>
      `ਔਸਤ ਰੇਟਿੰਗ **${avg} / 5** (**${count} ਸਮੀਖਿਆਵਾਂ**)।`,
    feedbackEmpty: 'ਅਜੇ ਕੋਈ ਸਮੀਖਿਆ ਨਹੀਂ ਹੈ।',
    productsFoundHeader: ({ count, regionPhrase }) =>
      `**${count}** ਉਤਪਾਦ ਮਿਲੇ${regionPhrase ? ` (${regionPhrase})` : ''}:`,
    productsFallbackHeader: (searchQuery) => `"${searchQuery}" ਲਈ ਉਪਲਬਧ ਚੀਜ਼ਾਂ:`,
    productsItemLine: ({ name, storeName, region, price, stockText }) =>
      `• **${name}** — ${storeName} (${region}) — **₹${price}** (${stockText})`,
    productsInStock: (count) => `${count} ਸਟਾਕ ਵਿੱਚ`,
    productsOutOfStock: 'ਸਟਾਕ ਨਹੀਂ',
    productsNotFound: ({ searchQuery }) => `"${searchQuery}" ਦਾ ਸਟਾਕ ਨਹੀਂ ਮਿਲਿਆ।`,
    storesSummaryLine: ({ total, city, rural }) =>
      `LOCALLOOP ਤੇ **${total} ਦੁਕਾਨਾਂ** ਹਨ: **ਸ਼ਹਿਰ ${city}**, **ਪੇਂਡੂ ${rural}**।`,
    storesInRegionHeading: (region) => `${region} ਦੀਆਂ ਦੁਕਾਨਾਂ:`,
    storesFeaturedHeading: 'ਪ੍ਰਮੁੱਖ ਦੁਕਾਨਾਂ:',
    storesListLine: ({ name, region, locality, count }) =>
      `• **${name}** (${region} · ${locality}) — ${count} ਚੀਜ਼ਾਂ`,
    defaultGreeting: ({ namePart, city, rural }) =>
      `ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ${namePart}! **${city} ਸ਼ਹਿਰ** ਅਤੇ **${rural} ਪੇਂਡੂ** ਦੁਕਾਨਾਂ, ਸਟਾਕ, ਸਿੱਕਿਆਂ (₹50 = 1 · 10 = ₹1) ਜਾਂ ਭੁਗਤਾਨ ਬਾਰੇ ਪੁੱਛੋ।`,
  },

  or: {
    languageName: 'ଓଡ଼ିଆ (Odia)',
    regions: {
      'Bangalore City': 'ବେଙ୍ଗାଲୁରୁ ସହର',
      'Bengaluru Rural': 'ବେଙ୍ଗାଲୁରୁ ଗ୍ରାମୀଣ',
    },
    payments: {
      'Credit Card': 'କ୍ରେଡିଟ୍ କାର୍ଡ',
      'Debit Card': 'ଡେବିଟ୍ କାର୍ଡ',
      UPI: 'UPI',
      COD: 'COD',
      Paid: 'ପୈଠ ହୋଇଛି',
      Pending: 'ବାକି ଅଛି',
      Refunded: 'ଫେରସ୍ତ',
    },
    statuses: {
      Pending: 'ବାକି ଅଛି',
      Accepted: 'ଗୃହୀତ',
      Rejected: 'ପ୍ରତ୍ୟାଖ୍ୟାନ',
      Ready: 'ପ୍ରସ୍ତୁତ',
      Completed: 'ସମ୍ପୂର୍ଣ୍ଣ',
      Cancelled: 'ବାତିଲ୍',
    },
    retailerSuggestions: [
      { label: 'ଆଗାମୀ ମାସ ପୂର୍ବାନୁମାନ', query: 'ଆଗାମୀ ମାସ ପୂର୍ବାନୁମାନ' },
      { label: 'କମ୍ ଷ୍ଟକ୍ ସତର୍କତା', query: 'କମ୍ ଷ୍ଟକ୍ ସତର୍କତା' },
      { label: 'ଗ୍ରାହକ ରେଟିଂ', query: 'ଗ୍ରାହକ ରେଟିଂ' },
      { label: 'ପେମେଣ୍ଟ୍ ଉପାୟ', query: 'ପେମେଣ୍ଟ୍ ଉପାୟ' },
    ],
    guestSuggestions: [
      { label: 'କଏନ୍ ନିୟମ', query: 'କଏନ୍ ନିୟମ' },
      { label: 'ପେମେଣ୍ଟ୍ ଉପାୟ', query: 'ପେମେଣ୍ଟ୍ ଉପାୟ' },
      { label: 'ଗ୍ରାମୀଣ ଦୋକାନ', query: 'ବେଙ୍ଗାଲୁରୁ ଗ୍ରାମୀଣ ଦୋକାନ' },
      { label: 'କଫି ଷ୍ଟକ୍ ଖୋଜନ୍ତୁ', query: 'କଫି ଷ୍ଟକ୍ ଖୋଜନ୍ତୁ' },
    ],
    predictRetailerHeader: ({ storeName, orders, min, max, revenue, profit }) =>
      `${storeName} ଆଗାମୀ ମାସ ପୂର୍ବାନୁମାନ: **${orders} ଅର୍ଡର** (${min}–${max}), **₹${revenue}** ଆୟ (ଲାଭ ₹${profit}).`,
    predictRetailerMix: ({ topPayment, pickupPct }) =>
      `ମୁଖ୍ୟ ପେମେଣ୍ଟ୍: **${topPayment}** · ପିକଅପ୍: **${pickupPct}%**.`,
    predictRetailerRestock: (list) => `ସୁପାରିଶ ରିଷ୍ଟକ୍: ${list}.`,
    predictRetailerLow: (list) => `କମ୍ ଷ୍ଟକ୍ ସାମଗ୍ରୀ: ${list}.`,
    predictRetailerHealthy: 'ଆଗାମୀ ମାସ ପାଇଁ ଆପଣଙ୍କ ଷ୍ଟକ୍ ଭଲ ଅଛି।',
    predictRetailerAvailSuffix: (avail) => `(${avail} ଉପଲବ୍ଧ)`,
    predictGuestReply: 'ଦୋକାନୀମାନଙ୍କୁ ଆଗାମୀ ମାସର ଅର୍ଡର ପୂର୍ବାନୁମାନ ଓ ଷ୍ଟକ୍ ଯୋଜନା ମିଳିଥାଏ।',
    coinsHeader: 'LOCALLOOP ଲୟାଲ୍ଟି କଏନ୍ ନିୟମ:',
    coinsEarnBullet: '• **ରୋଜଗାର**: ₹50+ ଅର୍ଡରରେ **1 କଏନ୍** (₹50 ତଳେ 0)।',
    coinsBonusBullet: '• **ବୋନସ୍**: ଗୋଟିଏ ଅର୍ଡରରେ **₹15,000+** ଖର୍ଚ୍ଚ କଲେ **+100 ବୋନସ୍ କଏନ୍**।',
    coinsValueBullet: '• **ମୂଲ୍ୟ**: **10 କଏନ୍ = ₹1** — ଚେକ୍ଆଉଟ୍ରେ 10 ଗୁଣିତକରେ ବ୍ୟବହାର କରନ୍ତୁ।',
    coinsBalanceLine: ({ coins, rupees }) =>
      `\n\nଆପଣଙ୍କ ବାଲାନ୍ସ: **${coins} କଏନ୍** (**₹${rupees}**, 10 କଏନ୍ = ₹1)।`,
    paymentHeader: 'LOCALLOOP ରେ 4ଟି ପେମେଣ୍ଟ୍ ଉପାୟ ଅଛି:',
    paymentCreditBullet: '• **କ୍ରେଡିଟ୍ କାର୍ଡ**',
    paymentDebitBullet: '• **ଡେବିଟ୍ କାର୍ଡ**',
    paymentUpiBullet: '• **UPI** (GPay, PhonePe, Paytm)',
    paymentCodBullet: '• **COD** (କ୍ୟାଶ୍ ଅନ୍ ଡେଲିଭରି)',
    paymentFooter: 'ଯେକୌଣସି ପେମେଣ୍ଟ୍ ସହ **ଲୟାଲ୍ଟି କଏନ୍ (10 = ₹1)** ବ୍ୟବହାର କରିପାରିବେ।',
    ordersCustomerEmpty: 'ଆପଣ ଏପର୍ଯ୍ୟନ୍ତ କୌଣସି ଅର୍ଡର ଦେଇନାହାନ୍ତି।',
    ordersCustomerHeader: (count) => `ଆପଣଙ୍କ ସଦ୍ୟତମ ${count} ଅର୍ଡର:`,
    ordersCustomerLine: ({ code, storeName, total, method, payStatus, status }) =>
      `• **${code}** (${storeName}) — ₹${total} (${method}, ${payStatus}) · ସ୍ଥିତି: **${status}**`,
    ordersRetailerSummary: ({ total, active, completed, revenue, repeat }) =>
      `ଦୋକାନ ସାରାଂଶ: ମୋଟ **${total} ଅର୍ଡର**, ସକ୍ରିୟ **${active}**, ସମ୍ପୂର୍ଣ୍ଣ **${completed}**, ଆଜିର ଆୟ **₹${revenue}**, ନିୟମିତ ଗ୍ରାହକ **${repeat}**।`,
    ordersGuestSignIn: 'ଅର୍ଡର ଦେଖିବାକୁ ସାଇନ୍ ଇନ୍ କରନ୍ତୁ।',
    feedbackWithReviews: ({ avg, count }) =>
      `ହାରାହାରି ରେଟିଂ **${avg} / 5** (**${count} ମତାମତ**)।`,
    feedbackEmpty: 'ଏପର୍ଯ୍ୟନ୍ତ କୌଣସି ମତାମତ ନାହିଁ।',
    productsFoundHeader: ({ count, regionPhrase }) =>
      `**${count}** ସାମଗ୍ରୀ ମିଳିଲା${regionPhrase ? ` (${regionPhrase})` : ''}:`,
    productsFallbackHeader: (searchQuery) => `"${searchQuery}" ପାଇଁ ଉପଲବ୍ଧ ସାମଗ୍ରୀ:`,
    productsItemLine: ({ name, storeName, region, price, stockText }) =>
      `• **${name}** — ${storeName} (${region}) — **₹${price}** (${stockText})`,
    productsInStock: (count) => `${count} ଷ୍ଟକ୍ରେ`,
    productsOutOfStock: 'ଷ୍ଟକ୍ ନାହିଁ',
    productsNotFound: ({ searchQuery }) => `"${searchQuery}" ପାଇଁ ଷ୍ଟକ୍ ମିଳିଲା ନାହିଁ।`,
    storesSummaryLine: ({ total, city, rural }) =>
      `LOCALLOOP ରେ **${total}ଟି ଦୋକାନ** ଅଛି: **ସହର ${city}**, **ଗ୍ରାମୀଣ ${rural}**।`,
    storesInRegionHeading: (region) => `${region} ଦୋକାନଗୁଡ଼ିକ:`,
    storesFeaturedHeading: 'ପ୍ରମୁଖ ଦୋକାନଗୁଡ଼ିକ:',
    storesListLine: ({ name, region, locality, count }) =>
      `• **${name}** (${region} · ${locality}) — ${count} ସାମଗ୍ରୀ`,
    defaultGreeting: ({ namePart, city, rural }) =>
      `ନମସ୍କାର${namePart}! **${city} ସହର** ଓ **${rural} ଗ୍ରାମୀଣ** ଦୋକାନ, ଷ୍ଟକ୍, କଏନ୍ (₹50 = 1 · 10 = ₹1) କିମ୍ବା ପେମେଣ୍ଟ୍ ବିଷୟରେ ପଚାରନ୍ତୁ।`,
  },
};

export function isSupportedIndianLanguage(value: unknown): value is IndianLanguageCode {
  return (
    typeof value === 'string' &&
    (INDIAN_LANGUAGE_CODES as readonly string[]).includes(value)
  );
}

export function getChatbotLocalePack(language?: IndianLanguageCode): ChatbotLocalePack {
  if (language && isSupportedIndianLanguage(language)) {
    return CHATBOT_LOCALES[language];
  }
  return CHATBOT_LOCALES['en-IN'];
}

export const PREDICT_KEYWORDS = [
  'predict',
  'forecast',
  'next month',
  'restock',
  'low stock',
  'ಮುನ್ಸೂಚನೆ',
  'ಮುಂದಿನ ತಿಂಗಳು',
  'ಮುಂದಿನ ತಿಂಗಳ',
  'ಕಡಿಮೆ ಸ್ಟಾಕ್',
  'पूर्वानुमान',
  'अनुमान',
  'अगले माह',
  'अगले महीने',
  'कम स्टॉक',
  'கணிப்பு',
  'அடுத்த மாத',
  'குறைந்த இருப்பு',
  'అంచనా',
  'తదుపరి నెల',
  'వచ్చే నెల',
  'తక్కువ స్టాక్',
  'പ്രവചനം',
  'അടുത്ത മാസ',
  'കുറഞ്ഞ സ്റ്റോക്ക്',
  'अंदाज',
  'पुढील महिन्या',
  'कमी स्टॉक',
  'পূর্বাভাস',
  'পরের মাসের',
  'আগামী মাস',
  'কম স্টক',
  'અંદાજ',
  'આવતા મહિના',
  'ઓછો સ્ટોક',
  'ਅੰਦਾਜ਼ਾ',
  'ਅਗਲੇ ਮਹੀਨੇ',
  'ਘੱਟ ਸਟਾਕ',
  'ପୂର୍ବାନୁମାନ',
  'ଆଗାମୀ ମାସ',
  'କମ୍ ଷ୍ଟକ୍',
] as const;

export const LOYALTY_KEYWORDS = [
  'coin',
  'loyalty',
  'point',
  'reward',
  '15000',
  '15,000',
  'ನಾಣ್ಯ',
  'ಲಾಯಲ್ಟಿ',
  'कॉइन',
  'कॉइन्स',
  'सिक्के',
  'लॉयल्टी',
  'நாணய',
  'லாயல்டி',
  'కాయిన్',
  'లాయల్టీ',
  'കോയിൻ',
  'ലോയൽറ്റി',
  'কয়েন',
  'লয়্যালটি',
  'કોઇન',
  'લોયલ્ટી',
  'ਸਿੱਕੇ',
  'ਸਿੱਕਿਆਂ',
  'ਲਾਇਲਟੀ',
  'କଏନ୍',
  'ଲୟାଲ୍ଟି',
] as const;

export const PAYMENT_KEYWORDS = [
  'payment',
  'gateway',
  'upi',
  'credit',
  'debit',
  'cod',
  'cash on delivery',
  'checkout',
  'ಪಾವತಿ',
  'ಕ್ರೆಡಿಟ್',
  'ಡೆಬಿಟ್',
  'भुगतान',
  'पेमेंट',
  'क्रेडिट',
  'डेबिट',
  'கட்டண',
  'கிரெடிட்',
  'చెల్లింపు',
  'పేమెంట్',
  'പേയ്',
  'পেমেন্ট',
  'ચુકવણી',
  'ਭੁਗਤਾਨ',
  'ପେମେଣ୍ଟ୍',
] as const;

export const ORDER_KEYWORDS = [
  'my order',
  'order status',
  'track order',
  'recent order',
  'ನನ್ನ ಆರ್ಡರ್',
  'ಆರ್ಡರ್ ಸ್ಥಿತಿ',
  'मेरे ऑर्डर',
  'ऑर्डर स्थिति',
  'माझे ऑर्डर',
  'என் ஆர்டர்',
  'నా ఆర్డర్',
  'എന്റെ ഓർഡർ',
  'আমার অর্ডার',
  'મારા ઓર્ડર',
  'ਮੇਰੇ ਆਰਡਰ',
  'ମୋ ଅର୍ଡର',
] as const;

export const FEEDBACK_KEYWORDS = [
  'feedback',
  'rating',
  'review',
  'ಪ್ರತಿಕ್ರಿಯೆ',
  'ರೇಟಿಂಗ್',
  'प्रतिक्रिया',
  'रेटिंग',
  'मதிப்பீடு',
  'கருத்து',
  'అభిప్రాయం',
  'ఫీడ్',
  'రేటింగ్',
  'അഭിപ്രായം',
  'റേറ്റിംഗ്',
  'মতামত',
  'রেটিং',
  'પ્રતિભાવ',
  'રેટિંગ',
  'ਫੀਡਬੈਕ',
  'ਰੇਟਿੰਗ',
  'ମତାମତ',
  'ରେଟିଂ',
] as const;

export const STORE_QUERY_KEYWORDS = [
  'store',
  'shop',
  'bangalore',
  'bengaluru',
  'rural',
  'city',
  'where',
  'region',
  'area',
  'location',
  'ಅಂಗಡಿ',
  'ಬೆಂಗಳೂರು',
  'ನಗರ',
  'ಗ್ರಾಮೀಣ',
  'दुकान',
  'दुकाने',
  'बेंगलुरु',
  'शहर',
  'ग्रामीण',
  'स्टोर',
  'கடை',
  'பெங்களூர்',
  'நகரம்',
  'கிராம',
  'షాపు',
  'దుకాణ',
  'బెంగళూరు',
  'సిటీ',
  'గ్రామీణ',
  'കട',
  'ബെംഗളൂരു',
  'സിറ്റി',
  'റൂറൽ',
  'बेंगळुरू',
  'দোকান',
  'বেঙ্গালুরু',
  'শহর',
  'গ্রামীণ',
  'દુકાન',
  'બેંગલુરુ',
  'શહેર',
  'ગ્રામીણ',
  'ਦੁਕਾਨ',
  'ਬੈਂਗਲੁਰੂ',
  'ਸ਼ਹਿਰ',
  'ਪੇਂਡੂ',
  'ଦୋକାନ',
  'ବେଙ୍ଗାଲୁରୁ',
  'ସହର',
  'ଗ୍ରାମୀଣ',
] as const;

export const RURAL_KEYWORDS = [
  'rural',
  'devanahalli',
  'hoskote',
  'doddaballapur',
  'nelamangala',
  'ಗ್ರಾಮೀಣ',
  'ग्रामीण',
  'கிராம',
  'గ్రామీణ',
  'റൂറൽ',
  'গ্রামীণ',
  'ગ્રામીણ',
  'ਪੇਂਡੂ',
  'ଗ୍ରାମୀଣ',
] as const;

export const CITY_KEYWORDS = [
  'city',
  'indiranagar',
  'koramangala',
  'jayanagar',
  'whitefield',
  'malleswaram',
  'ನಗರ',
  'शहर',
  'நகர',
  'సిటీ',
  'സിറ്റി',
  'শহর',
  'શહેર',
  'ਸ਼ਹਿਰ',
  'ସହର',
] as const;

export const PRODUCT_LOOKUP_HINT_KEYWORDS = [
  'find',
  'buy',
  'stock',
  'price',
  'ಹುಡುಕಿ',
  'ಸ್ಟಾಕ್',
  'खोजें',
  'स्टॉक',
  'தேடு',
  'இருப்பு',
  'వెతుకు',
  'స్టాక్',
  'സ്റ്റോക്ക്',
  'शोधा',
  'খুঁজুন',
  'શોધો',
  'ਲੱਭੋ',
  'ଖୋଜନ୍ତୁ',
] as const;

export const NATIVE_PRODUCT_SYNONYMS: ReadonlyArray<readonly [string, string]> = [
  ['ಕಾಫಿ', 'coffee'],
  ['कॉफी', 'coffee'],
  ['कॉफ़ी', 'coffee'],
  ['காபி', 'coffee'],
  ['కాఫీ', 'coffee'],
  ['കാപ്പി', 'coffee'],
  ['কফি', 'coffee'],
  ['કોફી', 'coffee'],
  ['ਕੌਫੀ', 'coffee'],
  ['କଫି', 'coffee'],
  ['ಎಣ್ಣೆ', 'oil'],
  ['तेल', 'oil'],
  ['எண்ணெய்', 'oil'],
  ['నూనె', 'oil'],
  ['എണ്ണ', 'oil'],
  ['তেল', 'oil'],
  ['તેલ', 'oil'],
  ['ਤੇਲ', 'oil'],
  ['ତେଲ', 'oil'],
  ['ಹಾಲು', 'milk'],
  ['दूध', 'milk'],
  ['பால்', 'milk'],
  ['పాలు', 'milk'],
  ['പാൽ', 'milk'],
  ['दुध', 'milk'],
  ['দুধ', 'milk'],
  ['દૂધ', 'milk'],
  ['ਦੁੱਧ', 'milk'],
  ['କ୍ଷୀର', 'milk'],
  ['ಅಕ್ಕಿ', 'rice'],
  ['चावल', 'rice'],
  ['அரிசி', 'rice'],
  ['బియ్యం', 'rice'],
  ['അരി', 'rice'],
  ['तांदूळ', 'rice'],
  ['চাল', 'rice'],
  ['ચોખા', 'rice'],
  ['ਚੌਲ', 'rice'],
  ['ଚାଉଳ', 'rice'],
  ['ಚಹಾ', 'tea'],
  ['ಚಾಯ್', 'tea'],
  ['चाय', 'tea'],
  ['தேநீர்', 'tea'],
  ['టీ', 'tea'],
  ['ചായ', 'tea'],
  ['चहा', 'tea'],
  ['চা', 'tea'],
  ['ચા', 'tea'],
  ['ਚਾਹ', 'tea'],
  ['ଚା', 'tea'],
  ['ಜೇನು', 'honey'],
  ['शहद', 'honey'],
  ['தேன்', 'honey'],
  ['తేనె', 'honey'],
  ['തേൻ', 'honey'],
  ['मध', 'honey'],
  ['মধু', 'honey'],
  ['મધ', 'honey'],
  ['ਸ਼ਹਿਦ', 'honey'],
  ['ମହୁ', 'honey'],
];

export const LANGUAGE_SWITCH_CONFIRMATIONS: Record<IndianLanguageCode, string> = {
  'en-IN':
    'Switched interface & assistant to **English (India)**. How can I help you with local shops, Loyalty Coins, payments, or multi-year plans?',
  kn: 'ಭಾಷೆಯನ್ನು **ಕನ್ನಡ (Kannada)** ಗೆ ಬದಲಾಯಿಸಲಾಗಿದೆ. ಸ್ಥಳೀಯ ಅಂಗಡಿಗಳು, ಸ್ಟಾಕ್, ನಾಣ್ಯಗಳು ಅಥವಾ ಪಾವತಿಗಳ ಬಗ್ಗೆ ಕೇಳಿ.',
  hi: 'भाषा बदलकर **हिन्दी (Hindi)** कर दी गई है। अब आप दुकानें, स्टॉक, कॉइन्स, भुगतान या वार्षिक प्लान के बारे में पूछ सकते हैं।',
  ta: 'மொழி **தமிழ் (Tamil)** ஆக மாற்றப்பட்டது. உள்ளூர் கடைகள், இருப்பு, நாணயங்கள் அல்லது கட்டணம் பற்றி கேளுங்கள்.',
  te: 'భాష **తెలుగు (Telugu)** లోకి మార్చబడింది. స్థానిక షాపులు, స్టాక్, కాయిన్స్ లేదా చెల్లింపుల గురించి అడగండి.',
  ml: 'ഭാഷ **മലയാളം (Malayalam)** ആക്കി മാറ്റി. കടകൾ, സ്റ്റോക്ക്, കോയിനുകൾ അല്ലെങ്കിൽ പേയ്‌മെന്റ് ചോദിക്കൂ.',
  mr: 'भाषा **मराठी (Marathi)** मध्ये बदलली आहे. दुकाने, स्टॉक, कॉइन्स किंवा पेमेंटबद्दल विचारा.',
  bn: 'ভাষা পরিবর্তন করে **বাংলা (Bengali)** করা হয়েছে। দোকান, স্টক, কয়েন বা পেমেন্ট সম্পর্কে জিজ্ঞাসা করুন।',
  gu: 'ભાષા બદલીને **ગુજરાતી (Gujarati)** કરવામાં આવી છે. દુકાનો, સ્ટોક, કોઇન્સ અથવા ચુકવણી વિશે પૂછો.',
  pa: 'ਭਾਸ਼ਾ ਬਦਲ ਕੇ **ਪੰਜਾਬੀ (Punjabi)** ਕਰ ਦਿੱਤੀ ਗਈ ਹੈ। ਦੁਕਾਨਾਂ, ਸਟਾਕ, ਸਿੱਕੇ ਜਾਂ ਭੁਗਤਾਨ ਬਾਰੇ ਪੁੱਛੋ।',
  or: 'ଭାଷା **ଓଡ଼ିଆ (Odia)** କୁ ପରିବର୍ତ୍ତନ କରାଯାଇଛି। ଦୋକାନ, ଷ୍ଟକ୍, କଏନ୍ କିମ୍ବା ପେମେଣ୍ଟ୍ ବିଷୟରେ ପଚାରନ୍ତୁ।',
};

export const FOREIGN_LANGUAGE_NOTICES: Record<IndianLanguageCode, string> = {
  'en-IN':
    'LOCALLOOP strictly supports **Indian languages only** (`English (India)`, `Kannada`, `Hindi`, `Tamil`, `Telugu`, `Malayalam`, `Marathi`, `Bengali`, `Gujarati`, `Punjabi`, `Odia`). Pick any supported Indian language above or ask `"change language to Hindi / Kannada / Tamil"`.',
  kn: 'LOCALLOOP ಕೇವಲ **ಭಾರತೀಯ ಭಾಷೆಗಳನ್ನು ಮಾತ್ರ** ಬೆಂಬಲಿಸುತ್ತದೆ (`English (India)`, `ಕನ್ನಡ`, `हिन्दी`, `தமிழ்`, `తెలుగు`, `മലയാളം`, `मराठी`, `বাংলা`, `ગુજરાતી`, `ਪੰਜਾਬੀ`, `ଓଡ଼ିଆ`).',
  hi: 'LOCALLOOP केवल **भारतीय भाषाओं** (`English (India)`, `ಕನ್ನಡ`, `हिन्दी`, `தமிழ்`, `తెలుగు`, `മലയാളം`, `मराठी`, `বাংলা`, `ગુજરાતી`, `ਪੰਜਾਬੀ`, `ଓଡ଼ିଆ`) का समर्थन करता है।',
  ta: 'LOCALLOOP **இந்திய மொழிகளை மட்டுமே** ஆதரிக்கிறது (`English (India)`, `ಕನ್ನಡ`, `हिन्दी`, `தமிழ்`, `తెలుగు`, `മലയാളം`, `मराठी`, `বাংলা`, `ગુજરાતી`, `ਪੰਜਾਬੀ`, `ଓଡ଼ିଆ`).',
  te: 'LOCALLOOP కేవలం **భారతీయ భాషలకు మాత్రమే** మద్దతు ఇస్తుంది (`English (India)`, `ಕನ್ನಡ`, `हिन्दी`, `தமிழ்`, `తెలుగు`, `മലയാളം`, `मराठी`, `বাংলা`, `ગુજરાતી`, `ਪੰਜਾਬੀ`, `ଓଡ଼ିଆ`).',
  ml: 'LOCALLOOP **ഇന്ത്യൻ ഭാഷകൾക്ക് മാത്രമേ** പിന്തുണ നൽകുന്നുള്ളൂ (`English (India)`, `ಕನ್ನಡ`, `हिन्दी`, `தமிழ்`, `తెలుగు`, `മലയാളം`, `मराठी`, `বাংলা`, `ગુજરાતી`, `ਪੰਜਾਬੀ`, `ଓଡ଼ିଆ`).',
  mr: 'LOCALLOOP फक्त **भारतीय भाषांचेच** समर्थन करते (`English (India)`, `ಕನ್ನಡ`, `हिन्दी`, `தமிழ்`, `తెలుగు`, `മലയാളം`, `मराठी`, `বাংলা`, `ગુજરાતી`, `ਪੰਜਾਬੀ`, `ଓଡ଼ିଆ`).',
  bn: 'LOCALLOOP শুধুমাত্র **ভারতীয় ভাষা** সমর্থন করে (`English (India)`, `ಕನ್ನಡ`, `हिन्दी`, `தமிழ்`, `తెలుగు`, `മലയാളം`, `मराठी`, `বাংলা`, `ગુજરાતી`, `ਪੰਜਾਬੀ`, `ଓଡ଼ିଆ`).',
  gu: 'LOCALLOOP માત્ર **ભારતીય ભાષાઓને** સમર્થન આપે છે (`English (India)`, `ಕನ್ನಡ`, `हिन्दी`, `தமிழ்`, `తెలుగు`, `മലയാളം`, `मराठी`, `বাংলা`, `ગુજરાતી`, `ਪੰਜਾਬੀ`, `ଓଡ଼ିଆ`).',
  pa: 'LOCALLOOP ਸਿਰਫ਼ **ਭਾਰਤੀ ਭਾਸ਼ਾਵਾਂ** ਦਾ ਸਮਰਥਨ ਕਰਦਾ ਹੈ (`English (India)`, `ಕನ್ನಡ`, `हिन्दी`, `தமிழ்`, `తెలుగు`, `മലയാളം`, `मराठी`, `বাংলা`, `ગુજરાતી`, `ਪੰਜਾਬੀ`, `ଓଡ଼ିଆ`).',
  or: 'LOCALLOOP କେବଳ **ଭାରତୀୟ ଭାଷା** ସମର୍ଥନ କରେ (`English (India)`, `ಕನ್ನಡ`, `हिन्दी`, `தமிழ்`, `తెలుగు`, `മലയാളം`, `मराठी`, `বাংলা`, `ગુજરાતી`, `ਪੰਜਾਬੀ`, `ଓଡ଼ିଆ`).',
};

const LANGUAGE_TRIGGER_STEMS = [
  'language',
  'lang',
  'bhasha',
  'switch',
  'change',
  'convert',
  'translate',
  'speak',
  'talk',
  'reply',
  'ಭಾಷೆ',
  'ಬದಲಿಸಿ',
  'भाषा',
  'बदलो',
  'बदलें',
  'மொழி',
  'மாற்று',
  'భాష',
  'మార్చు',
  'ഭാഷ',
  'മാറ്റുക',
  'ভাষা',
  'ભાષા',
  'ਭਾਸ਼ਾ',
  'ଭାଷା',
] as const;

const INDIAN_LANGUAGE_ALIASES: ReadonlyArray<{
  code: IndianLanguageCode;
  ascii: readonly string[];
  native: readonly string[];
}> = [
  { code: 'kn', ascii: ['kannada', 'kanada'], native: ['ಕನ್ನಡ'] },
  { code: 'hi', ascii: ['hindi'], native: ['हिन्दी', 'हिंदी'] },
  { code: 'ta', ascii: ['tamil', 'thamizh'], native: ['தமிழ்'] },
  { code: 'te', ascii: ['telugu'], native: ['తెలుగు'] },
  { code: 'ml', ascii: ['malayalam'], native: ['മലയാളം'] },
  { code: 'mr', ascii: ['marathi'], native: ['मराठी'] },
  { code: 'bn', ascii: ['bengali', 'bangla'], native: ['বাংলা'] },
  { code: 'gu', ascii: ['gujarati', 'gujrati'], native: ['ગુજરાતી'] },
  { code: 'pa', ascii: ['punjabi', 'panjabi'], native: ['ਪੰਜਾਬੀ'] },
  { code: 'or', ascii: ['odia', 'oriya'], native: ['ଓଡ଼ିଆ'] },
  { code: 'en-IN', ascii: ['english', 'en-in', 'angrezi'], native: [] },
];

const FOREIGN_LANGUAGE_ALIASES = [
  'french',
  'spanish',
  'german',
  'italian',
  'portuguese',
  'russian',
  'japanese',
  'chinese',
  'mandarin',
  'korean',
  'arabic',
  'dutch',
  'turkish',
] as const;

export type LanguageIntentResult =
  | { kind: 'switch'; targetCode: IndianLanguageCode }
  | { kind: 'unsupported_foreign'; requestedName: string }
  | null;

export function detectLanguageIntent(rawMessage: string): LanguageIntentResult {
  const trimmed = rawMessage.trim();
  const lower = trimmed.toLowerCase();
  if (!lower) {
    return null;
  }

  const hasTrigger = LANGUAGE_SWITCH_REG_HIT(lower);
  const wordCount = trimmed.split(/\s+/).length;

  for (const foreign of FOREIGN_LANGUAGE_ALIASES) {
    if (new RegExp(`\\b${foreign}\\b`, 'i').test(lower) && (hasTrigger || wordCount <= 4)) {
      return { kind: 'unsupported_foreign', requestedName: foreign };
    }
  }

  for (const entry of INDIAN_LANGUAGE_ALIASES) {
    const matchedNative = entry.native.some((n) => lower.includes(n.toLowerCase()));
    const matchedAscii = entry.ascii.some((a) =>
      new RegExp(`\\b${a}\\b`, 'i').test(lower),
    );
    if ((matchedNative || matchedAscii) && (hasTrigger || wordCount <= 3)) {
      return { kind: 'switch', targetCode: entry.code };
    }
  }

  return null;
}

function LANGUAGE_SWITCH_REG_HIT(lower: string): boolean {
  return LANGUAGE_TRIGGER_STEMS.some((stem) => lower.includes(stem));
}
