import { SITE_URL } from '../src/config';
import {
  LOCALE_META,
  type Locale,
  SUPPORTED_LOCALES,
  buildLocaleUrl,
  getCanonicalLocaleUrl,
  parseLocaleParam,
  parseLocalePathname,
} from '../src/i18n/locale';

export type HtmlRouteDecision =
  | { kind: 'redirect'; status: 301; location: string }
  | { kind: 'locale'; locale: Locale }
  | { kind: 'root' }
  | { kind: 'passthrough' };

/**
 * Resolves Worker routing behavior for GET/HEAD HTML requests.
 * - Non-canonical locale slugs (missing trailing slash or wrong casing) 301-redirect to canonical.
 * - Legacy `/?lang=...` and `/index.html?lang=...` 301-redirect to the canonical locale subpath.
 * - Canonical locale subpaths (`/en/`, `/zh-tw/`, `/zh-hk/`) render deterministic SEO metadata for that locale.
 * - `/` and `/index.html` without `?lang=` render geo-detected HTML with `Vary: CF-IPCountry`.
 */
export function resolveHtmlRouteDecision(url: URL): HtmlRouteDecision {
  const parsedPath = parseLocalePathname(url.pathname);
  if (parsedPath) {
    if (parsedPath.needsRedirect) {
      const targetPath = buildLocaleUrl(parsedPath.locale, url.search);
      return {
        kind: 'redirect',
        status: 301,
        location: `${url.origin}${targetPath}`,
      };
    }
    return { kind: 'locale', locale: parsedPath.locale };
  }

  if (url.pathname === '/' || url.pathname === '/index.html') {
    const queryLocale = parseLocaleParam(url.searchParams.get('lang'));
    if (queryLocale) {
      const targetPath = buildLocaleUrl(queryLocale, url.search);
      return {
        kind: 'redirect',
        status: 301,
        location: `${url.origin}${targetPath}`,
      };
    }
    return { kind: 'root' };
  }

  return { kind: 'passthrough' };
}

/**
 * Strips conditional cache headers before fetching `/` from ASSETS so `HTMLRewriter`
 * always receives a full HTML body instead of a 304 response.
 */
export function buildAssetFetchHeaders(requestHeaders: Headers): Headers {
  const headers = new Headers(requestHeaders);
  headers.delete('if-none-match');
  headers.delete('if-modified-since');
  return headers;
}

/**
 * Computes canonical / OG URL and caching headers for rewritten HTML responses.
 */
export function buildHtmlResponseMetadata(options: {
  isCanonicalLocaleRoute: boolean;
  defaultLocale: Locale;
  seoLocale: Locale;
}): {
  canonicalUrl: string;
  cacheControl: string;
  vary: string | null;
  headTagsHtml: string;
} {
  const rootUrl = `https://${SITE_URL}/`;
  const canonicalUrl = options.isCanonicalLocaleRoute
    ? getCanonicalLocaleUrl(options.seoLocale)
    : rootUrl;

  const altLocaleTags = SUPPORTED_LOCALES.filter((loc) => loc !== options.seoLocale).map(
    (loc) => `<meta property="og:locale:alternate" content="${LOCALE_META[loc].ogLocale}" />`,
  );

  const hreflangTags = SUPPORTED_LOCALES.map(
    (loc) =>
      `<link rel="alternate" hreflang="${LOCALE_META[loc].htmlLang}" href="${getCanonicalLocaleUrl(loc)}" />`,
  );

  const headTagsHtml = [
    `<meta name="x-default-locale" content="${options.defaultLocale}" />`,
    `<meta property="og:locale" content="${LOCALE_META[options.seoLocale].ogLocale}" />`,
    ...altLocaleTags,
    `<link rel="canonical" href="${canonicalUrl}" />`,
    ...hreflangTags,
    `<link rel="alternate" hreflang="x-default" href="${rootUrl}" />`,
  ].join('');

  return {
    canonicalUrl,
    cacheControl: options.isCanonicalLocaleRoute
      ? 'public, max-age=0, must-revalidate'
      : 'private, no-store',
    vary: options.isCanonicalLocaleRoute ? null : 'CF-IPCountry',
    headTagsHtml,
  };
}
