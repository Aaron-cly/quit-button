import {
  type Locale,
  isLocale,
  parseLocaleParam,
  resolveLocaleFromCountry,
} from './locale';

export { isLocale, parseLocaleParam, resolveLocaleFromCountry };

const ZH_TW_TIMEZONES = new Set([
  'Asia/Taipei',
  'Asia/Shanghai',
  'Asia/Chongqing',
  'Asia/Harbin',
  'Asia/Urumqi',
]);

/**
 * Reads explicit `?lang=` query parameter from a search string (defaults to window.location.search).
 */
export function readUrlLocaleOverride(search?: string): Locale | null {
  const rawSearch =
    search !== undefined
      ? search
      : typeof window !== 'undefined'
        ? window.location.search
        : '';
  if (!rawSearch) return null;
  try {
    const params = new URLSearchParams(rawSearch);
    return parseLocaleParam(params.get('lang'));
  } catch {
    return null;
  }
}

/**
 * Reads the Cloudflare Worker-injected `<meta name="x-default-locale" content="en|zh-TW">` tag.
 * Returns null in standalone Vite dev where the Worker doesn't rewrite index.html.
 */
export function readInjectedDefaultLocale(): Locale | null {
  if (typeof document === 'undefined') return null;
  const meta = document.querySelector('meta[name="x-default-locale"]');
  const content = meta?.getAttribute('content');
  return parseLocaleParam(content);
}

/**
 * Local-dev fallback when no Worker-injected meta tag exists.
 * Mirrors the TW/CN-only policy by checking TW/CN IANA timezones or `-TW` / `-CN` browser region subtags.
 */
export function detectClientFallbackLocale(options?: {
  timeZone?: string | null;
  languages?: readonly string[] | null;
}): Locale {
  let timeZone = options?.timeZone;
  if (timeZone === undefined) {
    try {
      timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
      timeZone = null;
    }
  }
  if (typeof timeZone === 'string' && ZH_TW_TIMEZONES.has(timeZone)) {
    return 'zh-TW';
  }

  let languages = options?.languages;
  if (languages === undefined && typeof navigator !== 'undefined') {
    languages =
      Array.isArray(navigator.languages) && navigator.languages.length > 0
        ? navigator.languages
        : navigator.language
          ? [navigator.language]
          : [];
  }

  if (languages) {
    for (const lang of languages) {
      const normalized = lang.trim().toLowerCase().replace(/_/g, '-');
      // Only match explicit TW or CN region tags (never HK, MO, SG, etc.)
      if (/(?:^|-)(tw|cn)$/.test(normalized)) {
        return 'zh-TW';
      }
    }
  }

  return 'en';
}

export interface ResolveInitialLocaleOptions {
  savedPreference?: Locale;
  urlSearch?: string;
  injectedDefault?: Locale | null;
  fallbackLocale?: Locale;
}

/**
 * Locale detection precedence:
 * 1. URL query override (`?lang=en` or `?lang=zh-TW`)
 * 2. Saved explicit user preference in localStorage
 * 3. Cloudflare Worker edge-injected `<meta name="x-default-locale">`
 * 4. Local-dev client fallback (timezone / region subtag)
 */
export function resolveInitialLocale(options: ResolveInitialLocaleOptions = {}): Locale {
  const fromUrl = readUrlLocaleOverride(options.urlSearch);
  if (fromUrl) return fromUrl;

  if (isLocale(options.savedPreference)) {
    return options.savedPreference;
  }

  const fromMeta =
    options.injectedDefault !== undefined
      ? options.injectedDefault
      : readInjectedDefaultLocale();
  if (fromMeta) return fromMeta;

  return options.fallbackLocale ?? detectClientFallbackLocale();
}
