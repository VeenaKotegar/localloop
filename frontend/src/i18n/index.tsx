import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type {
  IndianLanguageCode,
  OrderStatus,
  PaymentMethod,
  Region,
  StoreCategory,
} from '../types';
import {
  formatText,
  getIndianLanguageMeta,
  INDIAN_LANGUAGES,
  isIndianLanguageCode,
  type IndianLanguageOption,
} from './languages';
import { enIn, type TranslationMessages } from './locales/enIn';
import { kn } from './locales/kn';
import { hi } from './locales/hi';
import { ta } from './locales/ta';
import { te } from './locales/te';
import { ml } from './locales/ml';
import { mr } from './locales/mr';
import { bn } from './locales/bn';
import { gu } from './locales/gu';
import { pa } from './locales/pa';
import { or } from './locales/or';

const STORAGE_KEY = 'localloop_indian_language';

export const LOCALE_BUNDLES: Record<IndianLanguageCode, TranslationMessages> = {
  'en-IN': enIn,
  kn,
  hi,
  ta,
  te,
  ml,
  mr,
  bn,
  gu,
  pa,
  or,
};

interface I18nContextValue {
  lang: IndianLanguageCode;
  languageMeta: IndianLanguageOption;
  languages: readonly IndianLanguageOption[];
  setLang: (next: IndianLanguageCode) => void;
  t: TranslationMessages;
  tf: (template: string, vars?: Record<string, string | number>) => string;
  regionLabel: (region: Region | 'All' | string) => string;
  categoryLabel: (category: StoreCategory | 'All' | string) => string;
  feedbackCategoryLabel: (category: string) => string;
  statusLabel: (status: OrderStatus | string) => string;
  paymentLabel: (method: PaymentMethod | string) => string;
}

function lookupLabel(entries: Record<string, string>, key: string): string {
  return Object.entries(entries).find(([k]) => k === key)?.[1] ?? key;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function readInitialLanguage(): IndianLanguageCode {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved && isIndianLanguageCode(saved)) {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return 'en-IN';
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<IndianLanguageCode>(readInitialLanguage);

  const setLang = useCallback((next: IndianLanguageCode) => {
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    const meta = getIndianLanguageMeta(lang);
    document.documentElement.lang = meta.htmlLang;
  }, [lang]);

  const value = useMemo<I18nContextValue>(() => {
    const t = LOCALE_BUNDLES[lang];
    const languageMeta = getIndianLanguageMeta(lang);
    return {
      lang,
      languageMeta,
      languages: INDIAN_LANGUAGES,
      setLang,
      t,
      tf: formatText,
      regionLabel: (region) => {
        if (region === 'Bangalore City') return t.common.bangaloreCity;
        if (region === 'Bengaluru Rural') return t.common.bengaluruRural;
        return t.common.allRegions;
      },
      categoryLabel: (category) => lookupLabel(t.categories, category),
      feedbackCategoryLabel: (category) => lookupLabel(t.feedbackCategories, category),
      statusLabel: (status) => lookupLabel(t.statuses, status),
      paymentLabel: (method) => lookupLabel(t.payments, method),
    };
  }, [lang, setLang]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within I18nProvider');
  }
  return ctx;
}

export { INDIAN_LANGUAGES, isIndianLanguageCode, formatText };
