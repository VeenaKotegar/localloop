import { INDIAN_LANGUAGE_CODES, type IndianLanguageCode } from '../common/types';
import {
  CHATBOT_LOCALES,
  detectLanguageIntent,
  getChatbotLocalePack,
  isSupportedIndianLanguage,
  LOYALTY_KEYWORDS,
  NATIVE_PRODUCT_SYNONYMS,
  PAYMENT_KEYWORDS,
  PREDICT_KEYWORDS,
  STORE_QUERY_KEYWORDS,
} from './chatbot-i18n.util';

describe('Indian-Only Multi-Language Chatbot Localization', () => {
  it('supports strictly the 11 configured Indian languages and rejects foreign language codes', () => {
    expect(INDIAN_LANGUAGE_CODES).toEqual([
      'en-IN',
      'kn',
      'hi',
      'ta',
      'te',
      'ml',
      'mr',
      'bn',
      'gu',
      'pa',
      'or',
    ]);
    expect(Object.keys(CHATBOT_LOCALES)).toEqual([...INDIAN_LANGUAGE_CODES]);

    for (const code of INDIAN_LANGUAGE_CODES) {
      expect(isSupportedIndianLanguage(code)).toBe(true);
      const pack = getChatbotLocalePack(code);
      expect(pack.retailerSuggestions.length).toBe(4);
      expect(pack.guestSuggestions.length).toBe(4);
      expect(pack.regions['Bangalore City'].length).toBeGreaterThan(0);
      expect(pack.regions['Bengaluru Rural'].length).toBeGreaterThan(0);
    }

    for (const foreign of ['en-US', 'en-GB', 'fr', 'es', 'de', 'ja', 'zh', 'ar']) {
      expect(isSupportedIndianLanguage(foreign)).toBe(false);
    }
  });

  it('provides localized loyalty (10 Coins = ₹1) and payment details across every Indian language', () => {
    for (const code of INDIAN_LANGUAGE_CODES as readonly IndianLanguageCode[]) {
      const pack = getChatbotLocalePack(code);
      expect(pack.coinsEarnBullet).toContain('₹50');
      expect(pack.coinsBonusBullet).toContain('15,000');
      expect(pack.coinsValueBullet).toContain('10');
      expect(pack.coinsValueBullet).toContain('₹1');
      expect(pack.paymentUpiBullet).toContain('UPI');
      expect(pack.paymentCodBullet).toContain('COD');
    }
  });

  it('recognizes all localized suggestion pill queries in backend intent matching', () => {
    for (const code of INDIAN_LANGUAGE_CODES) {
      const pack = CHATBOT_LOCALES[code];
      const [sugPredict, sugLowStock, , sugPay] = pack.retailerSuggestions;
      const [sugCoins, sugGuestPay, sugStores, sugProduct] = pack.guestSuggestions;

      expect(
        PREDICT_KEYWORDS.some((kw) => sugPredict.query.toLowerCase().includes(kw.toLowerCase())),
      ).toBe(true);
      expect(
        PREDICT_KEYWORDS.some((kw) => sugLowStock.query.toLowerCase().includes(kw.toLowerCase())),
      ).toBe(true);
      expect(
        PAYMENT_KEYWORDS.some((kw) => sugPay.query.toLowerCase().includes(kw.toLowerCase())),
      ).toBe(true);
      expect(
        LOYALTY_KEYWORDS.some((kw) => sugCoins.query.toLowerCase().includes(kw.toLowerCase())),
      ).toBe(true);
      expect(
        PAYMENT_KEYWORDS.some((kw) => sugGuestPay.query.toLowerCase().includes(kw.toLowerCase())),
      ).toBe(true);
      expect(
        STORE_QUERY_KEYWORDS.some((kw) => sugStores.query.toLowerCase().includes(kw.toLowerCase())),
      ).toBe(true);

      const matchesProductHint =
        sugProduct.query.toLowerCase().includes('oil') ||
        sugProduct.query.toLowerCase().includes('coffee') ||
        NATIVE_PRODUCT_SYNONYMS.some(([nativeTerm]) => sugProduct.query.includes(nativeTerm));
      expect(matchesProductHint).toBe(true);
    }
  });

  it('detects natural-language and typoed Indian language switch requests while rejecting foreign languages', () => {
    expect(detectLanguageIntent('change the languageto hindi')).toEqual({
      kind: 'switch',
      targetCode: 'hi',
    });
    expect(detectLanguageIntent('switch to kannada')).toEqual({
      kind: 'switch',
      targetCode: 'kn',
    });
    expect(detectLanguageIntent('தமிழ்')).toEqual({
      kind: 'switch',
      targetCode: 'ta',
    });
    expect(detectLanguageIntent('change language to french')).toEqual({
      kind: 'unsupported_foreign',
      requestedName: 'french',
    });
    expect(detectLanguageIntent('Find coffee in stock')).toBeNull();
  });
});
