import { describe, expect, it } from 'vitest';
import {
  buildAssetFetchHeaders,
  buildHtmlResponseMetadata,
  resolveHtmlRouteDecision,
} from '../../worker/localeRouting';
import { buildInitialRootHtml, buildStructuredDataJsonLd } from '../../worker/seoGeo';

describe('worker locale routing', () => {
  it('301-redirects missing trailing slash and non-canonical casing while keeping non-lang params', () => {
    expect(resolveHtmlRouteDecision(new URL('https://iquit.click/en'))).toEqual({
      kind: 'redirect',
      status: 301,
      location: 'https://iquit.click/en/',
    });
    expect(resolveHtmlRouteDecision(new URL('https://iquit.click/zh-tw'))).toEqual({
      kind: 'redirect',
      status: 301,
      location: 'https://iquit.click/zh-tw/',
    });
    expect(resolveHtmlRouteDecision(new URL('https://iquit.click/zh-TW?country=TW&lang=en'))).toEqual(
      {
        kind: 'redirect',
        status: 301,
        location: 'https://iquit.click/zh-tw/?country=TW',
      },
    );
    expect(resolveHtmlRouteDecision(new URL('https://iquit.click/zh-TW/'))).toEqual({
      kind: 'redirect',
      status: 301,
      location: 'https://iquit.click/zh-tw/',
    });
    expect(resolveHtmlRouteDecision(new URL('https://iquit.click/zh-hk'))).toEqual({
      kind: 'redirect',
      status: 301,
      location: 'https://iquit.click/zh-hk/',
    });
    expect(resolveHtmlRouteDecision(new URL('https://iquit.click/zh-HK/?ref=lihk'))).toEqual({
      kind: 'redirect',
      status: 301,
      location: 'https://iquit.click/zh-hk/?ref=lihk',
    });
  });

  it('301-redirects legacy ?lang= on / and /index.html while preserving other params', () => {
    expect(resolveHtmlRouteDecision(new URL('https://iquit.click/?lang=zh-TW'))).toEqual({
      kind: 'redirect',
      status: 301,
      location: 'https://iquit.click/zh-tw/',
    });
    expect(resolveHtmlRouteDecision(new URL('https://iquit.click/?lang=zh-HK'))).toEqual({
      kind: 'redirect',
      status: 301,
      location: 'https://iquit.click/zh-hk/',
    });
    expect(resolveHtmlRouteDecision(new URL('http://127.0.0.1:8787/index.html?lang=en&country=TW'))).toEqual(
      {
        kind: 'redirect',
        status: 301,
        location: 'http://127.0.0.1:8787/en/?country=TW',
      },
    );
    expect(resolveHtmlRouteDecision(new URL('https://iquit.click/?lang=invalid'))).toEqual({
      kind: 'root',
    });
  });

  it('routes canonical locale subpaths, root, and passthrough paths correctly', () => {
    expect(resolveHtmlRouteDecision(new URL('https://iquit.click/en/'))).toEqual({
      kind: 'locale',
      locale: 'en',
    });
    expect(resolveHtmlRouteDecision(new URL('https://iquit.click/zh-tw/'))).toEqual({
      kind: 'locale',
      locale: 'zh-TW',
    });
    expect(resolveHtmlRouteDecision(new URL('https://iquit.click/zh-hk/'))).toEqual({
      kind: 'locale',
      locale: 'zh-HK',
    });
    expect(resolveHtmlRouteDecision(new URL('https://iquit.click/'))).toEqual({
      kind: 'root',
    });
    expect(resolveHtmlRouteDecision(new URL('https://iquit.click/index.html'))).toEqual({
      kind: 'root',
    });
    expect(resolveHtmlRouteDecision(new URL('https://iquit.click/sitemap.xml'))).toEqual({
      kind: 'sitemap',
    });
    expect(resolveHtmlRouteDecision(new URL('https://iquit.click/about'))).toEqual({
      kind: 'geo-redirect',
      status: 302,
      subpath: 'about/',
      search: '',
    });
    expect(resolveHtmlRouteDecision(new URL('https://iquit.click/about?lang=zh-HK'))).toEqual({
      kind: 'redirect',
      status: 301,
      location: 'https://iquit.click/zh-hk/about/',
    });
    expect(resolveHtmlRouteDecision(new URL('https://iquit.click/pulse'))).toEqual({
      kind: 'geo-redirect',
      status: 302,
      subpath: 'pulse/',
      search: '',
    });
    expect(resolveHtmlRouteDecision(new URL('https://iquit.click/templates/micromanager'))).toEqual({
      kind: 'geo-redirect',
      status: 302,
      subpath: 'templates/micromanager/',
      search: '',
    });
    expect(resolveHtmlRouteDecision(new URL('https://iquit.click/en/extra'))).toEqual({
      kind: 'not-found',
      locale: 'en',
    });
    expect(resolveHtmlRouteDecision(new URL('https://iquit.click/zh-tw/templates/nonexistent/'))).toEqual({
      kind: 'not-found',
      locale: 'zh-TW',
    });
    expect(resolveHtmlRouteDecision(new URL('https://iquit.click/robots.txt'))).toEqual({
      kind: 'passthrough',
    });
  });

  it('routes canonical Phase 2 & Phase 3 content pages and 301-normalizes casing and slashes', () => {
    expect(resolveHtmlRouteDecision(new URL('https://iquit.click/en/pulse/'))).toEqual({
      kind: 'pulse',
      locale: 'en',
    });
    expect(resolveHtmlRouteDecision(new URL('https://iquit.click/zh-tw/about/'))).toEqual({
      kind: 'about',
      locale: 'zh-TW',
    });
    expect(resolveHtmlRouteDecision(new URL('https://iquit.click/zh-hk/templates/'))).toEqual({
      kind: 'templates-hub',
      locale: 'zh-HK',
    });
    expect(resolveHtmlRouteDecision(new URL('https://iquit.click/en/templates/passive-aggressive/'))).toEqual({
      kind: 'templates-spice',
      locale: 'en',
      spice: 3,
    });
    expect(resolveHtmlRouteDecision(new URL('https://iquit.click/zh-tw/templates/micromanager/'))).toEqual({
      kind: 'templates-culprit',
      locale: 'zh-TW',
      culprit: 'micromanager',
    });
    expect(resolveHtmlRouteDecision(new URL('https://iquit.click/zh-TW/Templates/HR-Safe?lang=en'))).toEqual({
      kind: 'redirect',
      status: 301,
      location: 'https://iquit.click/zh-tw/templates/hr-safe/',
    });
    expect(resolveHtmlRouteDecision(new URL('https://iquit.click/en/pulse'))).toEqual({
      kind: 'redirect',
      status: 301,
      location: 'https://iquit.click/en/pulse/',
    });
  });

  it('strips conditional cache headers before fetching HTML assets', () => {
    const headers = buildAssetFetchHeaders(
      new Headers({
        Accept: 'text/html',
        'If-None-Match': '"abc123"',
        'If-Modified-Since': 'Sat, 19 Dec 2026 00:00:00 GMT',
      }),
    );

    expect(headers.get('accept')).toBe('text/html');
    expect(headers.get('if-none-match')).toBeNull();
    expect(headers.get('if-modified-since')).toBeNull();
  });

  it('builds deterministic SEO/GEO metadata, JSON-LD, OG image, and SSR shell for canonical locale routes', () => {
    const zhMeta = buildHtmlResponseMetadata({
      isCanonicalLocaleRoute: true,
      defaultLocale: 'zh-TW',
      seoLocale: 'zh-TW',
    });

    expect(zhMeta.canonicalUrl).toBe('https://iquit.click/zh-tw/');
    expect(zhMeta.ogImageUrl).toBe('https://iquit.click/og-zh-tw.png');
    expect(zhMeta.ogImageAlt).toContain('離職按鈕');
    expect(zhMeta.cacheControl).toBe('public, max-age=0, must-revalidate');
    expect(zhMeta.vary).toBeNull();
    expect(zhMeta.headTagsHtml).toContain('<meta name="x-default-locale" content="zh-TW" />');
    expect(zhMeta.headTagsHtml).toContain('<meta property="og:locale" content="zh_TW" />');
    expect(zhMeta.headTagsHtml).toContain('<meta property="og:locale:alternate" content="en_US" />');
    expect(zhMeta.headTagsHtml).toContain('<meta property="og:locale:alternate" content="zh_HK" />');
    expect(zhMeta.headTagsHtml).toContain('<link rel="canonical" href="https://iquit.click/zh-tw/" />');
    expect(zhMeta.headTagsHtml).toContain('<link rel="alternate" hreflang="en" href="https://iquit.click/en/" />');
    expect(zhMeta.headTagsHtml).toContain('<link rel="alternate" hreflang="zh-Hant-TW" href="https://iquit.click/zh-tw/" />');
    expect(zhMeta.headTagsHtml).toContain('<link rel="alternate" hreflang="zh-Hant-HK" href="https://iquit.click/zh-hk/" />');
    expect(zhMeta.headTagsHtml).toContain('<link rel="alternate" hreflang="x-default" href="https://iquit.click/en/" />');
    expect(zhMeta.headTagsHtml).toContain('<script type="application/ld+json">');
    expect(zhMeta.initialRootHtml).toContain('<h1');
    expect(zhMeta.initialRootHtml).toContain('離職');
    expect(zhMeta.initialRootHtml).toContain('無意義會議');

    const hkMeta = buildHtmlResponseMetadata({
      isCanonicalLocaleRoute: true,
      defaultLocale: 'zh-HK',
      seoLocale: 'zh-HK',
    });
    expect(hkMeta.canonicalUrl).toBe('https://iquit.click/zh-hk/');
    expect(hkMeta.ogImageUrl).toBe('https://iquit.click/og-zh-hk.png');
    expect(hkMeta.cacheControl).toBe('public, max-age=0, must-revalidate');
    expect(hkMeta.vary).toBeNull();
    expect(hkMeta.headTagsHtml).toContain('<meta name="x-default-locale" content="zh-HK" />');
    expect(hkMeta.headTagsHtml).toContain('<meta property="og:locale" content="zh_HK" />');
    expect(hkMeta.headTagsHtml).toContain('<meta property="og:locale:alternate" content="en_US" />');
    expect(hkMeta.headTagsHtml).toContain('<meta property="og:locale:alternate" content="zh_TW" />');
    expect(hkMeta.headTagsHtml).toContain('<link rel="canonical" href="https://iquit.click/zh-hk/" />');
    expect(hkMeta.initialRootHtml).toContain('辭職');
    expect(hkMeta.initialRootHtml).toContain('老細 mon 到實');
  });

  it('keeps geo-varying cache headers on / while consolidating canonical to matched locale URL', () => {
    const rootEnMeta = buildHtmlResponseMetadata({
      isCanonicalLocaleRoute: false,
      defaultLocale: 'en',
      seoLocale: 'en',
    });

    expect(rootEnMeta.canonicalUrl).toBe('https://iquit.click/en/');
    expect(rootEnMeta.ogImageUrl).toBe('https://iquit.click/og-en.png');
    expect(rootEnMeta.cacheControl).toBe('private, no-store');
    expect(rootEnMeta.vary).toBe('CF-IPCountry');
    expect(rootEnMeta.headTagsHtml).toContain('<meta property="og:locale" content="en_US" />');
    expect(rootEnMeta.headTagsHtml).toContain('<meta property="og:locale:alternate" content="zh_TW" />');
    expect(rootEnMeta.headTagsHtml).toContain('<meta property="og:locale:alternate" content="zh_HK" />');
    expect(rootEnMeta.headTagsHtml).toContain('<link rel="canonical" href="https://iquit.click/en/" />');
    expect(rootEnMeta.headTagsHtml).toContain('<link rel="alternate" hreflang="x-default" href="https://iquit.click/en/" />');

    const rootTwMeta = buildHtmlResponseMetadata({
      isCanonicalLocaleRoute: false,
      defaultLocale: 'zh-TW',
      seoLocale: 'zh-TW',
    });
    expect(rootTwMeta.canonicalUrl).toBe('https://iquit.click/zh-tw/');
    expect(rootTwMeta.cacheControl).toBe('private, no-store');
    expect(rootTwMeta.vary).toBe('CF-IPCountry');
  });

  it('emits valid WebApplication + FAQPage JSON-LD and semantic initial HTML for all locales', () => {
    const cases = [
      { locale: 'en' as const, url: 'https://iquit.click/en/', lang: 'en', image: 'https://iquit.click/og-en.png' },
      { locale: 'zh-TW' as const, url: 'https://iquit.click/zh-tw/', lang: 'zh-Hant-TW', image: 'https://iquit.click/og-zh-tw.png' },
      { locale: 'zh-HK' as const, url: 'https://iquit.click/zh-hk/', lang: 'zh-Hant-HK', image: 'https://iquit.click/og-zh-hk.png' },
    ];

    for (const c of cases) {
      const raw = buildStructuredDataJsonLd(c.locale, c.url);
      expect(raw).not.toContain('</script>');
      const parsed = JSON.parse(raw) as { '@context': string; '@graph': Array<Record<string, unknown>> };
      expect(parsed['@context']).toBe('https://schema.org');
      expect(parsed['@graph']).toHaveLength(2);

      const app = parsed['@graph'][0];
      expect(app['@type']).toBe('WebApplication');
      expect(app.url).toBe(c.url);
      expect(app.inLanguage).toBe(c.lang);
      expect(app.image).toBe(c.image);
      expect(app.isAccessibleForFree).toBe(true);

      const faq = parsed['@graph'][1];
      expect(faq['@type']).toBe('FAQPage');
      expect(Array.isArray(faq.mainEntity)).toBe(true);
      expect((faq.mainEntity as unknown[]).length).toBe(4);

      const html = buildInitialRootHtml(c.locale);
      expect(html).toContain('<main');
      expect(html).toContain('href="/en/"');
      expect(html).toContain('href="/zh-tw/"');
      expect(html).toContain('href="/zh-hk/"');
      expect(html).toContain('<dl');
    }
  });
});
