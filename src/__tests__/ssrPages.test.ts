import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  SPICE_LEVEL_TO_SLUG,
  getTemplates,
  renderTemplateWithDefaults,
} from '../data/templateCatalog';
import { SUPPORTED_LOCALES } from '../i18n/locale';
import { parseDraftDeepLink, stripDraftDeepLinkParams } from '../lib/draftDeepLink';
import {
  type InitStatePayload,
  VALID_CULPRITS,
  VALID_SPICE_LEVELS,
} from '../types/protocol';
import {
  renderAboutPage,
  renderNotFoundPage,
  renderPulsePage,
} from '../../worker/pulseAndAboutPages';
import { buildSitemapXml, getAllCanonicalUrls } from '../../worker/sitemap';
import {
  renderTemplatesCulpritPage,
  renderTemplatesHubPage,
  renderTemplatesSpicePage,
} from '../../worker/templatePages';

function extractJsonLd(html: string): { '@context': string; '@graph': Array<Record<string, unknown>> } {
  const match = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html);
  expect(match, 'Expected JSON-LD script block').not.toBeNull();
  return JSON.parse(match![1]);
}

describe('Phase 2 SSR pages (Live Pulse, About/FAQ, 404)', () => {
  it('renders Live Pulse honestly in cold-start and populated states across all locales', () => {
    const now = Date.UTC(2026, 11, 20, 12, 0, 0);

    const coldState: InitStatePayload = {
      type: 'init',
      wantToQuit24h: 0,
      allTimePresses: 0,
      activeUsers: null,
      lastSignalAt: null,
      recentEvents: [],
      topCulprits: [],
    };

    const coldHtml = renderPulsePage('en', coldState, now);
    expect(coldHtml).toContain('Live Workplace Quit Pulse');
    expect(coldHtml).toContain('No presses logged in the last 24h yet');
    expect(coldHtml).toContain('Quiet desk');
    expect(coldHtml).toContain('<link rel="canonical" href="https://iquit.click/en/pulse/" />');
    expect(coldHtml).toContain('hreflang="x-default" href="https://iquit.click/en/pulse/"');
    expect(coldHtml).toContain('datetime="2026-12-20T12:00:00.000Z"');

    const populatedState: InitStatePayload = {
      type: 'init',
      wantToQuit24h: 42,
      allTimePresses: 1234,
      activeUsers: 7,
      lastSignalAt: now - 30_000,
      recentEvents: [
        {
          id: 'evt-1',
          kind: 'press',
          location: 'Taipei',
          culprit: 'micromanager',
          milestone: 'desk-shattered',
          ts: now - 30_000,
        },
      ],
      topCulprits: [
        { culprit: 'pointless-meeting', count: 15 },
        { culprit: 'micromanager', count: 10 },
      ],
    };

    for (const locale of SUPPORTED_LOCALES) {
      const html = renderPulsePage(locale, populatedState, now);
      expect(html).toContain('42');
      expect(html).toContain('1,234');
      expect(html).toContain('60%');
      expect(html).toContain('40%');
      expect(html).toContain('/api/state');

      const ld = extractJsonLd(html);
      expect(ld['@context']).toBe('https://schema.org');
      const types = ld['@graph'].map((n) => n['@type']);
      expect(types).toEqual(['WebPage', 'Dataset', 'BreadcrumbList']);
    }

    const twHtml = renderPulsePage('zh-TW', populatedState, now);
    expect(twHtml).toContain('台北');
    expect(twHtml).toContain('無意義會議');

    const hkHtml = renderPulsePage('zh-HK', populatedState, now);
    expect(hkHtml).toContain('老細 mon 到實');

    // Presence below threshold stays masked even if passed in payload
    const maskedHtml = renderPulsePage('en', { ...populatedState, activeUsers: 2 }, now);
    expect(maskedHtml).not.toContain('2 connected live');
  });

  it('renders About & FAQ pages with valid AboutPage + FAQPage + BreadcrumbList JSON-LD', () => {
    for (const locale of SUPPORTED_LOCALES) {
      const html = renderAboutPage(locale);
      const ld = extractJsonLd(html);
      const types = ld['@graph'].map((n) => n['@type']);
      expect(types).toEqual(['AboutPage', 'FAQPage', 'BreadcrumbList']);
      const faq = ld['@graph'][1] as { mainEntity: unknown[] };
      expect(faq.mainEntity.length).toBe(6);
      expect(html).toContain('hreflang="x-default" href="https://iquit.click/en/about/"');
    }
  });

  it('renders a safe noindex 404 page escaping untrusted paths', () => {
    const html = renderNotFoundPage('en', '/en/<script>alert(1)</script>');
    expect(html).toContain('<meta name="robots" content="noindex, follow" />');
    expect(html).not.toContain('<link rel="canonical"');
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });
});

describe('Phase 3 SSR Resignation Template Library (all 108 templates)', () => {
  it('renders hub, all 12 spice pages, and all 27 culprit pages with zero uninterpolated placeholders', () => {
    let totalRenderedAcrossCulprits = 0;

    for (const locale of SUPPORTED_LOCALES) {
      const hubHtml = renderTemplatesHubPage(locale);
      const hubLd = extractJsonLd(hubHtml);
      expect(hubLd['@graph'].map((n) => n['@type'])).toEqual([
        'CollectionPage',
        'ItemList',
        'BreadcrumbList',
      ]);
      expect(hubHtml).toContain('data-copy-text=');
      expect(hubHtml).toContain('draft=1');
      expect(hubHtml).not.toContain('{bossName}');
      expect(hubHtml).not.toContain('{yourName}');
      expect(hubHtml).not.toContain('{lastDay}');
      expect(hubHtml).not.toContain('{reasonClause}');

      for (const spice of VALID_SPICE_LEVELS) {
        const html = renderTemplatesSpicePage(locale, spice);
        const ld = extractJsonLd(html);
        expect(ld['@graph'].map((n) => n['@type'])).toEqual([
          'CollectionPage',
          'ItemList',
          'BreadcrumbList',
        ]);
        const list = ld['@graph'][1] as { numberOfItems: number };
        expect(list.numberOfItems).toBe(9);
        expect(html).toContain(`/templates/${SPICE_LEVEL_TO_SLUG[spice]}/`);
        expect(html).not.toContain('{bossName}');
        expect(html).not.toContain('{reasonClause}');
      }

      for (const culprit of VALID_CULPRITS) {
        const html = renderTemplatesCulpritPage(locale, culprit);
        const ld = extractJsonLd(html);
        const list = ld['@graph'][1] as { numberOfItems: number };
        expect(list.numberOfItems).toBe(4);
        totalRenderedAcrossCulprits += list.numberOfItems;
        expect(html).not.toContain('{bossName}');
        expect(html).not.toContain('{yourName}');
        expect(html).not.toContain('{lastDay}');
        expect(html).not.toContain('{reasonClause}');

        // Every template for this locale + culprit is visibly rendered
        const templates = getTemplates(locale).filter((t) => t.culprit === culprit);
        expect(templates).toHaveLength(4);
        for (const tpl of templates) {
          const preview = renderTemplateWithDefaults(tpl, locale);
          expect(html).toContain(preview.subject.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'));
        }
      }
    }

    expect(totalRenderedAcrossCulprits).toBe(108);
  });
});

describe('Dynamic XML sitemap & static mirror', () => {
  it('emits all 51 canonical URLs with bidirectional hreflang and matches public/sitemap.xml', () => {
    const urls = getAllCanonicalUrls();
    expect(urls).toHaveLength(51);
    expect(new Set(urls).size).toBe(51);

    const xml = buildSitemapXml();
    const locMatches = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
    expect(locMatches).toEqual(urls);

    const hreflangMatches = xml.match(/<xhtml:link /g) ?? [];
    expect(hreflangMatches).toHaveLength(51 * 4);

    const staticPath = path.resolve(process.cwd(), 'public/sitemap.xml');
    const staticXml = fs.readFileSync(staticPath, 'utf8');
    expect(staticXml).toBe(xml);
  });
});

describe('Template Library deep-link parameter parsing', () => {
  it('parses culprit, numeric or slug spice, and draft flag cleanly', () => {
    expect(parseDraftDeepLink('?culprit=micromanager&spice=3&draft=1')).toEqual({
      culprit: 'micromanager',
      hasCulpritParam: true,
      spice: 3,
      openDrawer: true,
      hasAnyParam: true,
    });

    expect(parseDraftDeepLink('?culprit=general&spice=unhinged&draft=true')).toEqual({
      culprit: null,
      hasCulpritParam: true,
      spice: 4,
      openDrawer: true,
      hasAnyParam: true,
    });

    expect(parseDraftDeepLink('?culprit=invalid&spice=99')).toEqual({
      culprit: null,
      hasCulpritParam: true,
      spice: null,
      openDrawer: false,
      hasAnyParam: true,
    });

    expect(parseDraftDeepLink('')).toEqual({
      culprit: null,
      hasCulpritParam: false,
      spice: null,
      openDrawer: false,
      hasAnyParam: false,
    });
  });

  it('strips only deep-link params while preserving unrelated query params', () => {
    expect(stripDraftDeepLinkParams('?culprit=no-raise&spice=2&draft=1&country=TW')).toBe(
      '?country=TW',
    );
    expect(stripDraftDeepLinkParams('?culprit=no-raise&spice=2&draft=1')).toBe('');
  });
});
