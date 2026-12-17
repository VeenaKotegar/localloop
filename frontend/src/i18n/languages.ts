import type { IndianLanguageCode } from '../types';

export interface IndianLanguageOption {
  code: IndianLanguageCode;
  englishName: string;
  nativeName: string;
  regionLabel: string;
  htmlLang: string;
}

/**
 * Strictly Indian languages supported across LOCALLOOP (English India + 10 major Indian languages).
 */
export const INDIAN_LANGUAGES: readonly IndianLanguageOption[] = [
  { code: 'en-IN', englishName: 'English (India)', nativeName: 'English (IN)', regionLabel: 'Pan-India', htmlLang: 'en-IN' },
  { code: 'kn', englishName: 'Kannada', nativeName: 'ಕನ್ನಡ', regionLabel: 'Karnataka · Bengaluru', htmlLang: 'kn' },
  { code: 'hi', englishName: 'Hindi', nativeName: 'हिन्दी', regionLabel: 'Pan-India', htmlLang: 'hi' },
  { code: 'ta', englishName: 'Tamil', nativeName: 'தமிழ்', regionLabel: 'Tamil Nadu', htmlLang: 'ta' },
  { code: 'te', englishName: 'Telugu', nativeName: 'తెలుగు', regionLabel: 'Andhra & Telangana', htmlLang: 'te' },
  { code: 'ml', englishName: 'Malayalam', nativeName: 'മലയാളം', regionLabel: 'Kerala', htmlLang: 'ml' },
  { code: 'mr', englishName: 'Marathi', nativeName: 'मराठी', regionLabel: 'Maharashtra', htmlLang: 'mr' },
  { code: 'bn', englishName: 'Bengali', nativeName: 'বাংলা', regionLabel: 'West Bengal', htmlLang: 'bn' },
  { code: 'gu', englishName: 'Gujarati', nativeName: 'ગુજરાતી', regionLabel: 'Gujarat', htmlLang: 'gu' },
  { code: 'pa', englishName: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', regionLabel: 'Punjab', htmlLang: 'pa' },
  { code: 'or', englishName: 'Odia', nativeName: 'ଓଡ଼ିଆ', regionLabel: 'Odisha', htmlLang: 'or' },
] as const;

export const INDIAN_LANGUAGE_CODES: readonly IndianLanguageCode[] = INDIAN_LANGUAGES.map(
  (lang) => lang.code,
);

export function isIndianLanguageCode(value: string): value is IndianLanguageCode {
  return (INDIAN_LANGUAGE_CODES as readonly string[]).includes(value);
}

export function getIndianLanguageMeta(code: IndianLanguageCode): IndianLanguageOption {
  return INDIAN_LANGUAGES.find((lang) => lang.code === code) ?? INDIAN_LANGUAGES[0];
}

export function formatText(
  template: string,
  vars?: Record<string, string | number>,
): string {
  if (!vars) {
    return template;
  }
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key: string) =>
    key in vars ? String(vars[key]) : match,
  );
}
