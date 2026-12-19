import { SPICE_LEVEL_TO_SLUG, parseSpiceSlug } from '../src/data/templateCatalog';
import {
  DOCUMENT_SEO_META,
  LOCALE_META,
  type Locale,
  SUPPORTED_LOCALES,
  buildLocaleUrl,
  getCanonicalLocaleUrl,
  getLocalePath,
  getOgImageUrl,
  parseLocaleParam,
  parseLocalePathname,
} from '../src/i18n/locale';
import { type CulpritId, type SpiceLevel, isValidCulprit } from '../src/types/protocol';
import { buildInitialRootHtml, buildStructuredDataJsonLd } from './seoGeo';

export type HtmlRouteDecision =
  | { kind: 'redirect'; status: 301; location: string }
  | { kind: 'geo-redirect'; status: 302; subpath: string; search: string }
  | { kind: 'sitemap' }
  | { kind: 'locale'; locale: Locale }
  | { kind: 'root' }
  | { kind: 'pulse'; locale: Locale }
  | { kind: 'about'; locale: Locale }
  | { kind: 'templates-hub'; locale: Locale }
  | { kind: 'templates-spice'; locale: Locale; spice: SpiceLevel }
  | { kind: 'templates-culprit'; locale: Locale; culprit: CulpritId }
  | { kind: 'not-found'; locale: Locale }
  | { kind: 'passthrough' };

const SLUG_TO_LOCALE: Record<string, Locale> = Object.fromEntries(
  SUPPORTED_LOCALES.map((locale) => [LOCALE_META[locale].slug, locale]),
);

function stripLangQuery(search: string): string {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  params.delete('lang');
  const next = params.toString();
  return next ? `?${next}` : '';
}

function resolveCanonicalSubpage(
  segments: readonly string[],
):
  | { kind: 'pulse'; canonicalSubpath: 'pulse/' }
  | { kind: 'about'; canonicalSubpath: 'about/' }
  | { kind: 'templates-hub'; canonicalSubpath: 'templates/' }
  | { kind: 'templates-spice'; spice: SpiceLevel; canonicalSubpath: string }
  | { kind: 'templates-culprit'; culprit: CulpritId; canonicalSubpath: string }
  | null {
  if (segments.length === 1) {
    const first = segments[0].toLowerCase();
    if (first === 'pulse') return { kind: 'pulse', canonicalSubpath: 'pulse/' };
    if (first === 'about') return { kind: 'about', canonicalSubpath: 'about/' };
    if (first === 'templates') return { kind: 'templates-hub', canonicalSubpath: 'templates/' };
    return null;
  }

  if (segments.length === 2 && segments[0].toLowerCase() === 'templates') {
    const rawCategory = segments[1].toLowerCase();
    const spice = parseSpiceSlug(rawCategory);
    if (spice !== null) {
      return {
        kind: 'templates-spice',
        spice,
        canonicalSubpath: `templates/${SPICE_LEVEL_TO_SLUG[spice]}/`,
      };
    }
    if (isValidCulprit(rawCategory)) {
      return {
        kind: 'templates-culprit',
        culprit: rawCategory,
        canonicalSubpath: `templates/${rawCategory}/`,
      };
    }
  }

  return null;
}

/**
 * Resolves Worker routing behavior for GET/HEAD HTML & sitemap requests.
 * - `/sitemap.xml` serves the dynamic multilingual XML sitemap.
 * - Non-canonical locale slugs or subpage casing/trailing slashes 301-redirect to canonical URLs.
 * - Legacy `/?lang=...` and `/index.html?lang=...` 301-redirect to the canonical locale subpath.
 * - Unprefixed content paths (`/pulse`, `/about`, `/templates`, `/templates/{slug}`) redirect to
 *   their localized canonical equivalent (`301` when `?lang=` is explicit, `302` geo-routed otherwise).
 * - Canonical locale routes (`/en/`, `/zh-tw/`, `/zh-hk/`) and content subpages (`pulse/`, `about/`,
 *   `templates/`, `templates/{spice|culprit}/`) render deterministic localized HTML.
 * - Unknown paths inside a valid locale prefix return `{ kind: 'not-found', locale }` for a genuine 404.
 */
export function resolveHtmlRouteDecision(url: URL): HtmlRouteDecision {
  if (url.pathname === '/sitemap.xml') {
    return { kind: 'sitemap' };
  }

  const parsedRootLocale = parseLocalePathname(url.pathname);
  if (parsedRootLocale) {
    if (parsedRootLocale.needsRedirect) {
      const targetPath = buildLocaleUrl(parsedRootLocale.locale, url.search);
      return {
        kind: 'redirect',
        status: 301,
        location: `${url.origin}${targetPath}`,
      };
    }
    return { kind: 'locale', locale: parsedRootLocale.locale };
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

  const rawSegments = url.pathname.split('/').filter(Boolean);
  if (rawSegments.length === 0) {
    return { kind: 'passthrough' };
  }

  const firstLower = rawSegments[0].toLowerCase();
  const locale = SLUG_TO_LOCALE[firstLower];
  if (locale) {
    const subSegments = rawSegments.slice(1);
    const matchedSubpage = resolveCanonicalSubpage(subSegments);
    if (!matchedSubpage) {
      return { kind: 'not-found', locale };
    }

    const canonicalPath = `${getLocalePath(locale)}${matchedSubpage.canonicalSubpath}`;
    const cleanedSearch = stripLangQuery(url.search);
    if (url.pathname !== canonicalPath || url.search !== cleanedSearch) {
      return {
        kind: 'redirect',
        status: 301,
        location: `${url.origin}${canonicalPath}${cleanedSearch}`,
      };
    }

    if (matchedSubpage.kind === 'pulse') {
      return { kind: 'pulse', locale };
    }
    if (matchedSubpage.kind === 'about') {
      return { kind: 'about', locale };
    }
    if (matchedSubpage.kind === 'templates-hub') {
      return { kind: 'templates-hub', locale };
    }
    if (matchedSubpage.kind === 'templates-spice') {
      return { kind: 'templates-spice', locale, spice: matchedSubpage.spice };
    }
    return { kind: 'templates-culprit', locale, culprit: matchedSubpage.culprit };
  }

  // Unprefixed convenience paths (/pulse, /about, /templates, /templates/{category})
  const unprefixedSubpage = resolveCanonicalSubpage(rawSegments);
  if (unprefixedSubpage) {
    const cleanedSearch = stripLangQuery(url.search);
    const explicitLocale = parseLocaleParam(url.searchParams.get('lang'));
    if (explicitLocale) {
      return {
        kind: 'redirect',
        status: 301,
        location: `${url.origin}${getLocalePath(explicitLocale)}${unprefixedSubpage.canonicalSubpath}${cleanedSearch}`,
      };
    }
    return {
      kind: 'geo-redirect',
      status: 302,
      subpath: unprefixedSubpage.canonicalSubpath,
      search: cleanedSearch,
    };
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
 * Computes canonical / OG / JSON-LD / SSR shell metadata and caching headers for rewritten HTML responses.
 * - Canonical always resolves to the matched locale URL (`/en/`, `/zh-tw/`, `/zh-hk/`) so `/` never splits
 *   ranking or citation signals with `/en/` for US crawlers while still serving instant geo-detected 200 HTML.
 * - `hreflang="x-default"` points to `https://iquit.click/en/` (the self-canonical global fallback locale).
 */
export function buildHtmlResponseMetadata(options: {
  isCanonicalLocaleRoute: boolean;
  defaultLocale: Locale;
  seoLocale: Locale;
}): {
  canonicalUrl: string;
  ogImageUrl: string;
  ogImageAlt: string;
  cacheControl: string;
  vary: string | null;
  headTagsHtml: string;
  initialRootHtml: string;
} {
  const canonicalUrl = getCanonicalLocaleUrl(options.seoLocale);
  const xDefaultUrl = getCanonicalLocaleUrl('en');
  const ogImageUrl = getOgImageUrl(options.seoLocale);
  const ogImageAlt = DOCUMENT_SEO_META[options.seoLocale].ogImageAlt;

  const altLocaleTags = SUPPORTED_LOCALES.filter((loc) => loc !== options.seoLocale).map(
    (loc) => `<meta property="og:locale:alternate" content="${LOCALE_META[loc].ogLocale}" />`,
  );

  const hreflangTags = SUPPORTED_LOCALES.map(
    (loc) =>
      `<link rel="alternate" hreflang="${LOCALE_META[loc].htmlLang}" href="${getCanonicalLocaleUrl(loc)}" />`,
  );

  const jsonLd = buildStructuredDataJsonLd(options.seoLocale, canonicalUrl);

  const headTagsHtml = [
    `<meta name="x-default-locale" content="${options.defaultLocale}" />`,
    `<meta property="og:locale" content="${LOCALE_META[options.seoLocale].ogLocale}" />`,
    ...altLocaleTags,
    `<link rel="canonical" href="${canonicalUrl}" />`,
    ...hreflangTags,
    `<link rel="alternate" hreflang="x-default" href="${xDefaultUrl}" />`,
    `<script type="application/ld+json">${jsonLd}</script>`,
  ].join('');

  return {
    canonicalUrl,
    ogImageUrl,
    ogImageAlt,
    cacheControl: options.isCanonicalLocaleRoute
      ? 'public, max-age=0, must-revalidate'
      : 'private, no-store',
    vary: options.isCanonicalLocaleRoute ? null : 'CF-IPCountry',
    headTagsHtml,
    initialRootHtml: buildInitialRootHtml(options.seoLocale),
  };
}
