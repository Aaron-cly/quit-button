import { describe, expect, it } from 'vitest';
import {
  buildAssetFetchHeaders,
  buildHtmlResponseMetadata,
  resolveHtmlRouteDecision,
} from '../../worker/localeRouting';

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
    expect(resolveHtmlRouteDecision(new URL('https://iquit.click/about'))).toEqual({
      kind: 'passthrough',
    });
    expect(resolveHtmlRouteDecision(new URL('https://iquit.click/en/extra'))).toEqual({
      kind: 'passthrough',
    });
    expect(resolveHtmlRouteDecision(new URL('https://iquit.click/robots.txt'))).toEqual({
      kind: 'passthrough',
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

  it('builds deterministic SEO metadata and caching headers for canonical locale routes', () => {
    const zhMeta = buildHtmlResponseMetadata({
      isCanonicalLocaleRoute: true,
      defaultLocale: 'zh-TW',
      seoLocale: 'zh-TW',
    });

    expect(zhMeta.canonicalUrl).toBe('https://iquit.click/zh-tw/');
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
    expect(zhMeta.headTagsHtml).toContain('<link rel="alternate" hreflang="x-default" href="https://iquit.click/" />');

    const hkMeta = buildHtmlResponseMetadata({
      isCanonicalLocaleRoute: true,
      defaultLocale: 'zh-HK',
      seoLocale: 'zh-HK',
    });
    expect(hkMeta.canonicalUrl).toBe('https://iquit.click/zh-hk/');
    expect(hkMeta.cacheControl).toBe('public, max-age=0, must-revalidate');
    expect(hkMeta.vary).toBeNull();
    expect(hkMeta.headTagsHtml).toContain('<meta name="x-default-locale" content="zh-HK" />');
    expect(hkMeta.headTagsHtml).toContain('<meta property="og:locale" content="zh_HK" />');
    expect(hkMeta.headTagsHtml).toContain('<meta property="og:locale:alternate" content="en_US" />');
    expect(hkMeta.headTagsHtml).toContain('<meta property="og:locale:alternate" content="zh_TW" />');
    expect(hkMeta.headTagsHtml).toContain('<link rel="canonical" href="https://iquit.click/zh-hk/" />');
  });

  it('keeps geo-varying cache headers and root canonical on /', () => {
    const rootMeta = buildHtmlResponseMetadata({
      isCanonicalLocaleRoute: false,
      defaultLocale: 'en',
      seoLocale: 'en',
    });

    expect(rootMeta.canonicalUrl).toBe('https://iquit.click/');
    expect(rootMeta.cacheControl).toBe('private, no-store');
    expect(rootMeta.vary).toBe('CF-IPCountry');
    expect(rootMeta.headTagsHtml).toContain('<meta property="og:locale" content="en_US" />');
    expect(rootMeta.headTagsHtml).toContain('<meta property="og:locale:alternate" content="zh_TW" />');
    expect(rootMeta.headTagsHtml).toContain('<meta property="og:locale:alternate" content="zh_HK" />');
    expect(rootMeta.headTagsHtml).toContain('<link rel="canonical" href="https://iquit.click/" />');
  });
});
