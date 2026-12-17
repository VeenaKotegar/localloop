import type { IndianLanguageCode } from '../types';

export interface IndianLanguageOption {
  code: IndianLanguageCode;
  englishName: string;
  nativeName: string;
  regionLabel: string;
  htmlLang: string;
  speechLang: string;
}

/**
 * Strictly Indian languages supported across LOCALLOOP (English India + 10 major Indian languages).
 */
export const INDIAN_LANGUAGES: readonly IndianLanguageOption[] = [
  { code: 'en-IN', englishName: 'English (India)', nativeName: 'English (IN)', regionLabel: 'Pan-India', htmlLang: 'en-IN', speechLang: 'en-IN' },
  { code: 'kn', englishName: 'Kannada', nativeName: 'ಕನ್ನಡ', regionLabel: 'Karnataka · Bengaluru', htmlLang: 'kn', speechLang: 'kn-IN' },
  { code: 'hi', englishName: 'Hindi', nativeName: 'हिन्दी', regionLabel: 'Pan-India', htmlLang: 'hi', speechLang: 'hi-IN' },
  { code: 'ta', englishName: 'Tamil', nativeName: 'தமிழ்', regionLabel: 'Tamil Nadu', htmlLang: 'ta', speechLang: 'ta-IN' },
  { code: 'te', englishName: 'Telugu', nativeName: 'తెలుగు', regionLabel: 'Andhra & Telangana', htmlLang: 'te', speechLang: 'te-IN' },
  { code: 'ml', englishName: 'Malayalam', nativeName: 'മലയാളം', regionLabel: 'Kerala', htmlLang: 'ml', speechLang: 'ml-IN' },
  { code: 'mr', englishName: 'Marathi', nativeName: 'मराठी', regionLabel: 'Maharashtra', htmlLang: 'mr', speechLang: 'mr-IN' },
  { code: 'bn', englishName: 'Bengali', nativeName: 'বাংলা', regionLabel: 'West Bengal', htmlLang: 'bn', speechLang: 'bn-IN' },
  { code: 'gu', englishName: 'Gujarati', nativeName: 'ગુજરાતી', regionLabel: 'Gujarat', htmlLang: 'gu', speechLang: 'gu-IN' },
  { code: 'pa', englishName: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', regionLabel: 'Punjab', htmlLang: 'pa', speechLang: 'pa-IN' },
  { code: 'or', englishName: 'Odia', nativeName: 'ଓଡ଼ିଆ', regionLabel: 'Odisha', htmlLang: 'or', speechLang: 'or-IN' },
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
