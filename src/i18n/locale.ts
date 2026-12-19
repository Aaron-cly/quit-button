export type Locale = 'en' | 'zh-TW';

export const SUPPORTED_LOCALES: readonly Locale[] = ['en', 'zh-TW'] as const;

export interface LocaleMeta {
  code: Locale;
  label: string;
  shortLabel: string;
  htmlLang: string;
}

export const LOCALE_META: Record<Locale, LocaleMeta> = {
  en: {
    code: 'en',
    label: 'English',
    shortLabel: 'EN',
    htmlLang: 'en',
  },
  'zh-TW': {
    code: 'zh-TW',
    label: '繁體中文',
    shortLabel: '繁中',
    htmlLang: 'zh-Hant-TW',
  },
};

export interface DocumentSeoMeta {
  htmlLang: string;
  title: string;
  description: string;
  ogTitle: string;
  ogDescription: string;
  ogSiteName: string;
  twitterTitle: string;
  twitterDescription: string;
}

export const DOCUMENT_SEO_META: Record<Locale, DocumentSeoMeta> = {
  en: {
    htmlLang: 'en',
    title: 'The Quit Button — Real-Time Solidarity & Instant Resignation Drafts',
    description:
      "Lift the guard, slam the desk button, join thousands staring at 4:47 PM, and generate a ready-to-send resignation email from HR-Safe to Unhinged. Zero sign-up, zero PII.",
    ogTitle: 'The Quit Button',
    ogDescription:
      "Lift the guard, slam the button, and get a resignation draft ready before Friday's emotional amnesia kicks in.",
    ogSiteName: 'The Quit Button',
    twitterTitle: 'The Quit Button',
    twitterDescription:
      'Real-time solidarity for anyone staring at 4:47 PM + 36 instant resignation drafts.',
  },
  'zh-TW': {
    htmlLang: 'zh-Hant-TW',
    title: '離職按鈕 — 即時職場共鳴與一鍵離職信產生器',
    description:
      '掀開安全護蓋、猛拍桌上紅色離職按鈕，和全球正在盯著下午 4:47 的上班族一起發洩，並一鍵產生從「人資安全」到「徹底失控」的 36 種離職信草稿。免註冊、零個資。',
    ogTitle: '離職按鈕 The Quit Button',
    ogDescription:
      '掀開護蓋、拍下按鈕，趁下一次週會前先把離職信草稿準備好。',
    ogSiteName: '離職按鈕',
    twitterTitle: '離職按鈕 The Quit Button',
    twitterDescription:
      '獻給正在盯著下午 4:47 的每個人：即時職場共鳴 + 36 種一鍵離職信草稿。',
  },
};

const TRADITIONAL_CHINESE_COUNTRIES = new Set(['TW', 'CN']);

export function isLocale(value: unknown): value is Locale {
  return value === 'en' || value === 'zh-TW';
}

/**
 * Authoritative region-to-locale mapping:
 * - Taiwan (TW) and Mainland China (CN) default to Traditional Chinese (zh-TW).
 * - All other regions (and unknown/missing country codes) default to English (en).
 */
export function resolveLocaleFromCountry(country: string | null | undefined): Locale {
  if (typeof country !== 'string') return 'en';
  const normalized = country.trim().toUpperCase();
  return TRADITIONAL_CHINESE_COUNTRIES.has(normalized) ? 'zh-TW' : 'en';
}

/**
 * Parses a URL query `?lang=` or meta tag locale value.
 * Returns null if unrecognized.
 */
export function parseLocaleParam(raw: string | null | undefined): Locale | null {
  if (typeof raw !== 'string') return null;
  const normalized = raw.trim().toLowerCase().replace(/_/g, '-');
  if (!normalized) return null;

  if (normalized === 'en' || normalized.startsWith('en-')) {
    return 'en';
  }
  if (
    normalized === 'zh-tw' ||
    normalized === 'zh-hant' ||
    normalized.startsWith('zh-hant-')
  ) {
    return 'zh-TW';
  }
  return null;
}
