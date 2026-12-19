import { SPICE_SLUGS } from '../src/data/templateCatalog';
import { LOCALE_META, SUPPORTED_LOCALES } from '../src/i18n/locale';
import { VALID_CULPRITS } from '../src/types/protocol';
import { buildCanonicalSubpageUrl } from './ssrShell';

/**
 * All canonical locale-relative subpaths included in `sitemap.xml` (17 per locale × 3 locales = 51 URLs).
 */
export const CANONICAL_SUBPATHS: readonly string[] = [
  '',
  'pulse/',
  'about/',
  'templates/',
  ...SPICE_SLUGS.map((slug) => `templates/${slug}/`),
  ...VALID_CULPRITS.map((culprit) => `templates/${culprit}/`),
];

export function getAllCanonicalUrls(): string[] {
  const urls: string[] = [];
  for (const subpath of CANONICAL_SUBPATHS) {
    for (const locale of SUPPORTED_LOCALES) {
      urls.push(buildCanonicalSubpageUrl(locale, subpath));
    }
  }
  return urls;
}

/**
 * Generates the complete multilingual XML sitemap with bidirectional `hreflang` alternates
 * and `x-default` pointing to the English canonical equivalent for every route.
 */
export function buildSitemapXml(): string {
  const entries: string[] = [];

  for (const subpath of CANONICAL_SUBPATHS) {
    const xDefaultHref = buildCanonicalSubpageUrl('en', subpath);
    const alternateLines = [
      ...SUPPORTED_LOCALES.map(
        (altLocale) =>
          `    <xhtml:link rel="alternate" hreflang="${LOCALE_META[altLocale].htmlLang}" href="${buildCanonicalSubpageUrl(altLocale, subpath)}" />`,
      ),
      `    <xhtml:link rel="alternate" hreflang="x-default" href="${xDefaultHref}" />`,
    ].join('\n');

    for (const locale of SUPPORTED_LOCALES) {
      const loc = buildCanonicalSubpageUrl(locale, subpath);
      entries.push(`  <url>\n    <loc>${loc}</loc>\n${alternateLines}\n  </url>`);
    }
  }

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset',
    '  xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
    '  xmlns:xhtml="http://www.w3.org/1999/xhtml"',
    '>',
    ...entries,
    '</urlset>',
    '',
  ].join('\n');
}
