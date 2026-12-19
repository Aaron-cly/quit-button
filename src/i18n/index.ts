import { EN_MESSAGES } from './en';
import { LOCALE_META, type Locale, SUPPORTED_LOCALES } from './locale';
import type { Messages } from './types';
import { ZH_HK_MESSAGES } from './zh-HK';
import { ZH_TW_MESSAGES } from './zh-TW';

export {
  DOCUMENT_SEO_META,
  LOCALE_META,
  SUPPORTED_LOCALES,
  buildLocaleUrl,
  getCanonicalLocaleUrl,
  getLocalePath,
  getOgImageUrl,
  isChineseLocale,
  isLocale,
  parseLocaleParam,
  parseLocalePathname,
  resolveLocaleFromCountry,
} from './locale';
export type {
  DocumentSeoMeta,
  Locale,
  LocaleMeta,
  ParsedLocalePathname,
} from './locale';
export type { DeskStatusKey, Messages, SpecificCulpritId, SpiceDisplayCopy } from './types';
export {
  detectClientFallbackLocale,
  readInjectedDefaultLocale,
  readUrlLocaleOverride,
  readUrlPathLocaleOverride,
  resolveInitialLocale,
} from './detect';
export { localizeLocation } from './locations';

const MESSAGES_BY_LOCALE: Record<Locale, Messages> = {
  en: EN_MESSAGES,
  'zh-TW': ZH_TW_MESSAGES,
  'zh-HK': ZH_HK_MESSAGES,
};

export function getMessages(locale: Locale = 'en'): Messages {
  return MESSAGES_BY_LOCALE[locale] ?? EN_MESSAGES;
}

export function getNextLocale(current: Locale): Locale {
  const idx = SUPPORTED_LOCALES.indexOf(current);
  return SUPPORTED_LOCALES[(idx + 1) % SUPPORTED_LOCALES.length];
}

export function getLocaleMeta(locale: Locale) {
  return LOCALE_META[locale] ?? LOCALE_META.en;
}
