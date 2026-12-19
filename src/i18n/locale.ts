import { SITE_URL } from '../config';

export type Locale = 'en' | 'zh-TW' | 'zh-HK';

export const SUPPORTED_LOCALES: readonly Locale[] = ['en', 'zh-TW', 'zh-HK'] as const;

export interface LocaleMeta {
  code: Locale;
  slug: string;
  label: string;
  shortLabel: string;
  htmlLang: string;
  ogLocale: string;
}

export const LOCALE_META: Record<Locale, LocaleMeta> = {
  en: {
    code: 'en',
    slug: 'en',
    label: 'English',
    shortLabel: 'EN',
    htmlLang: 'en',
    ogLocale: 'en_US',
  },
  'zh-TW': {
    code: 'zh-TW',
    slug: 'zh-tw',
    label: '繁體中文',
    shortLabel: '繁中',
    htmlLang: 'zh-Hant-TW',
    ogLocale: 'zh_TW',
  },
  'zh-HK': {
    code: 'zh-HK',
    slug: 'zh-hk',
    label: '廣東話（香港）',
    shortLabel: '廣東話',
    htmlLang: 'zh-Hant-HK',
    ogLocale: 'zh_HK',
  },
};

export interface DocumentSeoMeta {
  htmlLang: string;
  title: string;
  description: string;
  ogTitle: string;
  ogDescription: string;
  ogSiteName: string;
  ogImagePath: string;
  ogImageAlt: string;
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
    ogImagePath: '/og-en.png',
    ogImageAlt:
      'The Quit Button — red desk abort button with its acrylic safety guard flipped open and 4 resignation draft tone levels.',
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
    ogImagePath: '/og-zh-tw.png',
    ogImageAlt:
      '離職按鈕 — 掀開安全護蓋的桌上紅色離職按鈕與四種嗆辣程度離職信草稿預覽圖。',
    twitterTitle: '離職按鈕 The Quit Button',
    twitterDescription:
      '獻給正在盯著下午 4:47 的每個人：即時職場共鳴 + 36 種一鍵離職信草稿。',
  },
  'zh-HK': {
    htmlLang: 'zh-Hant-HK',
    title: '一鍵辭職 — 打工仔即時圍爐＋辭職信生成器',
    description:
      '揭開安全蓋、狂撳枱面粒紅色「一鍵辭職」掣，同全球望住下晝 4:47 等放工嘅打工仔一齊發洩，即刻整出由「HR 過關」到「爆煲劈炮」36 款廣東話辭職信草稿。免登記、零個人資料。',
    ogTitle: '一鍵辭職 The Quit Button',
    ogDescription:
      '揭蓋撳掣，趁老細再約你照肺之前，整定封辭職信睇門口先。',
    ogSiteName: '一鍵辭職',
    ogImagePath: '/og-zh-hk.png',
    ogImageAlt:
      '一鍵辭職 — 揭開安全蓋嘅枱面紅色「一鍵辭職」掣同四級火爆程度辭職信草稿預覽圖。',
    twitterTitle: '一鍵辭職 The Quit Button',
    twitterDescription:
      '獻俾每個望住 4:47 PM 等收工嘅香港打工仔：即時圍爐＋36 款廣東話辭職信草稿。',
  },
};

const CANTONESE_COUNTRIES = new Set(['HK', 'MO']);
const TRADITIONAL_CHINESE_COUNTRIES = new Set(['TW', 'CN']);

export function isLocale(value: unknown): value is Locale {
  return value === 'en' || value === 'zh-TW' || value === 'zh-HK';
}

export function isChineseLocale(locale: Locale): boolean {
  return locale === 'zh-TW' || locale === 'zh-HK';
}

/**
 * Authoritative region-to-locale mapping:
 * - Hong Kong (HK) and Macau (MO) default to Hong Kong Cantonese (zh-HK).
 * - Taiwan (TW) and Mainland China (CN) default to Traditional Chinese (zh-TW).
 * - All other regions (and unknown/missing country codes) default to English (en).
 */
export function resolveLocaleFromCountry(country: string | null | undefined): Locale {
  if (typeof country !== 'string') return 'en';
  const normalized = country.trim().toUpperCase();
  if (CANTONESE_COUNTRIES.has(normalized)) return 'zh-HK';
  if (TRADITIONAL_CHINESE_COUNTRIES.has(normalized)) return 'zh-TW';
  return 'en';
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
    normalized === 'zh-hk' ||
    normalized === 'zh-hant-hk' ||
    normalized === 'zh-mo' ||
    normalized === 'zh-hant-mo' ||
    normalized === 'yue' ||
    normalized.startsWith('yue-') ||
    normalized === 'hk' ||
    normalized === 'cantonese'
  ) {
    return 'zh-HK';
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

const SLUG_TO_LOCALE: Record<string, Locale> = Object.fromEntries(
  SUPPORTED_LOCALES.map((locale) => [LOCALE_META[locale].slug, locale]),
);

export interface ParsedLocalePathname {
  locale: Locale;
  canonicalPath: string;
  needsRedirect: boolean;
}

/**
 * Returns the canonical subpath for a locale (always lowercase with trailing slash).
 */
export function getLocalePath(locale: Locale): string {
  return `/${LOCALE_META[locale].slug}/`;
}

/**
 * Returns the canonical absolute URL for a locale (e.g. `https://iquit.click/zh-tw/`).
 */
export function getCanonicalLocaleUrl(locale: Locale, origin?: string): string {
  const baseOrigin = (origin ?? `https://${SITE_URL}`).replace(/\/+$/, '');
  return `${baseOrigin}${getLocalePath(locale)}`;
}

/**
 * Returns the absolute Open Graph / Twitter preview image URL for a locale.
 */
export function getOgImageUrl(locale: Locale, origin?: string): string {
  const baseOrigin = (origin ?? `https://${SITE_URL}`).replace(/\/+$/, '');
  return `${baseOrigin}${DOCUMENT_SEO_META[locale].ogImagePath}`;
}

/**
 * Parses exact locale root pathnames (`/en`, `/en/`, `/zh-tw`, `/zh-tw/`, `/zh-hk`, `/zh-hk/`, case-insensitively).
 * Returns null for non-locale paths (e.g. `/`, `/about`, `/en/foo`, `/assets/...`).
 */
export function parseLocalePathname(pathname: string): ParsedLocalePathname | null {
  if (!pathname) return null;
  const match = /^\/([^/]+)(\/?)$/.exec(pathname);
  if (!match) return null;

  const rawSlug = match[1].toLowerCase();
  const locale = SLUG_TO_LOCALE[rawSlug];
  if (!locale) return null;

  const canonicalPath = getLocalePath(locale);
  return {
    locale,
    canonicalPath,
    needsRedirect: pathname !== canonicalPath,
  };
}

/**
 * Builds a canonical locale URL string preserving non-`lang` query params and hash.
 */
export function buildLocaleUrl(locale: Locale, search = '', hash = ''): string {
  const canonicalPath = getLocalePath(locale);
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  params.delete('lang');
  const nextSearch = params.toString();
  const formattedSearch = nextSearch ? `?${nextSearch}` : '';
  const formattedHash = hash ? (hash.startsWith('#') ? hash : `#${hash}`) : '';
  return `${canonicalPath}${formattedSearch}${formattedHash}`;
}
