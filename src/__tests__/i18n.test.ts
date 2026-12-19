import { describe, expect, it } from 'vitest';
import { getCulpritLabel, getCulprits } from '../data/culprits';
import { getSpiceMeta, getTemplate, getTemplates, renderLetter } from '../data/templates';
import {
  buildLocaleUrl,
  detectClientFallbackLocale,
  getCanonicalLocaleUrl,
  getLocalePath,
  localizeLocation,
  parseLocaleParam,
  parseLocalePathname,
  readUrlPathLocaleOverride,
  resolveInitialLocale,
  resolveLocaleFromCountry,
} from '../i18n';
import { computeTopCulpritShares, formatQuotedCulprit } from '../lib/eventFeed';
import { buildCheckInReport, getOfficePingForImpact } from '../lib/officeIntervention';
import { wrapTextParagraphs } from '../lib/shareCard';
import {
  createDefaultLocalState,
  formatShortDate,
  getDefaultLastDay,
  getRepeatCallout,
  syncUntouchedDefaultFields,
} from '../lib/storage';
import type { CulpritId, SpiceLevel } from '../types/protocol';

const ALL_CULPRITS: readonly CulpritId[] = [
  'general',
  'pointless-meeting',
  'micromanager',
  'meaningless-work',
  'were-a-family',
  'no-raise',
  'office-politics',
  'rto-mandate',
  'reorg-layoffs',
];

const ALL_SPICES: readonly SpiceLevel[] = [1, 2, 3, 4];

describe('i18n region & locale detection', () => {
  it('defaults to zh-HK for HK/MO, zh-TW for TW/CN, and en for all other regions', () => {
    expect(resolveLocaleFromCountry('HK')).toBe('zh-HK');
    expect(resolveLocaleFromCountry('MO')).toBe('zh-HK');
    expect(resolveLocaleFromCountry('hk')).toBe('zh-HK');
    expect(resolveLocaleFromCountry(' mo ')).toBe('zh-HK');

    expect(resolveLocaleFromCountry('TW')).toBe('zh-TW');
    expect(resolveLocaleFromCountry('CN')).toBe('zh-TW');
    expect(resolveLocaleFromCountry('tw')).toBe('zh-TW');
    expect(resolveLocaleFromCountry(' cn ')).toBe('zh-TW');

    expect(resolveLocaleFromCountry('US')).toBe('en');
    expect(resolveLocaleFromCountry('SG')).toBe('en');
    expect(resolveLocaleFromCountry('JP')).toBe('en');
    expect(resolveLocaleFromCountry('GB')).toBe('en');
    expect(resolveLocaleFromCountry('')).toBe('en');
    expect(resolveLocaleFromCountry(null)).toBe('en');
    expect(resolveLocaleFromCountry(undefined)).toBe('en');
  });

  it('parses ?lang= query params cleanly', () => {
    expect(parseLocaleParam('en')).toBe('en');
    expect(parseLocaleParam('EN-us')).toBe('en');
    expect(parseLocaleParam('zh-HK')).toBe('zh-HK');
    expect(parseLocaleParam('zh-hk')).toBe('zh-HK');
    expect(parseLocaleParam('zh-Hant-HK')).toBe('zh-HK');
    expect(parseLocaleParam('zh_MO')).toBe('zh-HK');
    expect(parseLocaleParam('yue')).toBe('zh-HK');
    expect(parseLocaleParam('yue-Hant-HK')).toBe('zh-HK');
    expect(parseLocaleParam('cantonese')).toBe('zh-HK');
    expect(parseLocaleParam('zh-TW')).toBe('zh-TW');
    expect(parseLocaleParam('zh-tw')).toBe('zh-TW');
    expect(parseLocaleParam('zh_Hant')).toBe('zh-TW');
    expect(parseLocaleParam('zh-Hant-TW')).toBe('zh-TW');
    expect(parseLocaleParam('fr')).toBeNull();
    expect(parseLocaleParam('')).toBeNull();
    expect(parseLocaleParam(null)).toBeNull();
  });

  it('detects HK/MO and TW/CN client fallbacks via timezone or language subtag', () => {
    expect(detectClientFallbackLocale({ timeZone: 'Asia/Hong_Kong', languages: ['en-US'] })).toBe(
      'zh-HK',
    );
    expect(detectClientFallbackLocale({ timeZone: 'Asia/Macau', languages: ['en-US'] })).toBe(
      'zh-HK',
    );
    expect(detectClientFallbackLocale({ timeZone: 'America/New_York', languages: ['zh-HK'] })).toBe(
      'zh-HK',
    );
    expect(detectClientFallbackLocale({ timeZone: 'America/New_York', languages: ['yue-HK'] })).toBe(
      'zh-HK',
    );
    expect(detectClientFallbackLocale({ timeZone: 'Asia/Taipei', languages: ['en-US'] })).toBe(
      'zh-TW',
    );
    expect(detectClientFallbackLocale({ timeZone: 'Asia/Shanghai', languages: ['en-US'] })).toBe(
      'zh-TW',
    );
    expect(detectClientFallbackLocale({ timeZone: 'Asia/Urumqi', languages: [] })).toBe('zh-TW');
    expect(detectClientFallbackLocale({ timeZone: 'America/New_York', languages: ['zh-TW'] })).toBe(
      'zh-TW',
    );
    expect(detectClientFallbackLocale({ timeZone: 'America/New_York', languages: ['zh-CN'] })).toBe(
      'zh-TW',
    );

    // SG, JP, US stay English
    expect(detectClientFallbackLocale({ timeZone: 'Asia/Singapore', languages: ['zh-SG'] })).toBe(
      'en',
    );
    expect(detectClientFallbackLocale({ timeZone: 'Asia/Tokyo', languages: ['ja-JP'] })).toBe('en');
    expect(detectClientFallbackLocale({ timeZone: 'America/New_York', languages: ['en-US'] })).toBe(
      'en',
    );
  });

  it('builds and parses canonical locale subpaths cleanly', () => {
    expect(getLocalePath('en')).toBe('/en/');
    expect(getLocalePath('zh-TW')).toBe('/zh-tw/');
    expect(getLocalePath('zh-HK')).toBe('/zh-hk/');
    expect(getCanonicalLocaleUrl('en')).toBe('https://iquit.click/en/');
    expect(getCanonicalLocaleUrl('zh-TW')).toBe('https://iquit.click/zh-tw/');
    expect(getCanonicalLocaleUrl('zh-HK')).toBe('https://iquit.click/zh-hk/');
    expect(getCanonicalLocaleUrl('zh-TW', 'http://localhost:5173/')).toBe(
      'http://localhost:5173/zh-tw/',
    );

    expect(parseLocalePathname('/en/')).toEqual({
      locale: 'en',
      canonicalPath: '/en/',
      needsRedirect: false,
    });
    expect(parseLocalePathname('/zh-tw/')).toEqual({
      locale: 'zh-TW',
      canonicalPath: '/zh-tw/',
      needsRedirect: false,
    });
    expect(parseLocalePathname('/zh-hk/')).toEqual({
      locale: 'zh-HK',
      canonicalPath: '/zh-hk/',
      needsRedirect: false,
    });
    expect(parseLocalePathname('/zh-HK')).toEqual({
      locale: 'zh-HK',
      canonicalPath: '/zh-hk/',
      needsRedirect: true,
    });
    expect(parseLocalePathname('/zh-HK/')).toEqual({
      locale: 'zh-HK',
      canonicalPath: '/zh-hk/',
      needsRedirect: true,
    });
    expect(parseLocalePathname('/en')).toEqual({
      locale: 'en',
      canonicalPath: '/en/',
      needsRedirect: true,
    });
    expect(parseLocalePathname('/zh-tw')).toEqual({
      locale: 'zh-TW',
      canonicalPath: '/zh-tw/',
      needsRedirect: true,
    });
    expect(parseLocalePathname('/zh-TW')).toEqual({
      locale: 'zh-TW',
      canonicalPath: '/zh-tw/',
      needsRedirect: true,
    });
    expect(parseLocalePathname('/zh-TW/')).toEqual({
      locale: 'zh-TW',
      canonicalPath: '/zh-tw/',
      needsRedirect: true,
    });
    expect(parseLocalePathname('/EN/')).toEqual({
      locale: 'en',
      canonicalPath: '/en/',
      needsRedirect: true,
    });

    expect(parseLocalePathname('/')).toBeNull();
    expect(parseLocalePathname('/about')).toBeNull();
    expect(parseLocalePathname('/en/foo')).toBeNull();
    expect(parseLocalePathname('/en//')).toBeNull();
    expect(parseLocalePathname('/assets/index.js')).toBeNull();

    expect(readUrlPathLocaleOverride('/zh-tw/')).toBe('zh-TW');
    expect(readUrlPathLocaleOverride('/zh-TW')).toBe('zh-TW');
    expect(readUrlPathLocaleOverride('/zh-hk/')).toBe('zh-HK');
    expect(readUrlPathLocaleOverride('/zh-HK')).toBe('zh-HK');
    expect(readUrlPathLocaleOverride('/en/')).toBe('en');
    expect(readUrlPathLocaleOverride('/')).toBeNull();
  });

  it('builds locale URLs stripping lang while preserving other params and hash', () => {
    expect(buildLocaleUrl('zh-TW', '', '')).toBe('/zh-tw/');
    expect(buildLocaleUrl('en', '?lang=zh-TW', '')).toBe('/en/');
    expect(buildLocaleUrl('zh-TW', '?country=TW&lang=en&ref=threads', '#draft')).toBe(
      '/zh-tw/?country=TW&ref=threads#draft',
    );
    expect(buildLocaleUrl('en', 'country=US', 'top')).toBe('/en/?country=US#top');
  });

  it('follows strict precedence: URL subpath > ?lang= > saved preference > Worker meta > fallback', () => {
    expect(
      resolveInitialLocale({
        pathname: '/zh-tw/',
        urlSearch: '?lang=en',
        savedPreference: 'en',
        injectedDefault: 'en',
        fallbackLocale: 'en',
      }),
    ).toBe('zh-TW');

    expect(
      resolveInitialLocale({
        pathname: '/en',
        urlSearch: '?lang=zh-TW',
        savedPreference: 'zh-TW',
        injectedDefault: 'zh-TW',
        fallbackLocale: 'zh-TW',
      }),
    ).toBe('en');

    expect(
      resolveInitialLocale({
        pathname: '/',
        urlSearch: '?lang=en',
        savedPreference: 'zh-TW',
        injectedDefault: 'zh-TW',
        fallbackLocale: 'zh-TW',
      }),
    ).toBe('en');

    expect(
      resolveInitialLocale({
        pathname: '/',
        urlSearch: '?lang=zh-TW',
        savedPreference: 'en',
        injectedDefault: 'en',
        fallbackLocale: 'en',
      }),
    ).toBe('zh-TW');

    expect(
      resolveInitialLocale({
        pathname: '/',
        urlSearch: '',
        savedPreference: 'zh-TW',
        injectedDefault: 'en',
        fallbackLocale: 'en',
      }),
    ).toBe('zh-TW');

    expect(
      resolveInitialLocale({
        pathname: '/',
        urlSearch: '',
        savedPreference: undefined,
        injectedDefault: 'zh-TW',
        fallbackLocale: 'en',
      }),
    ).toBe('zh-TW');

    expect(
      resolveInitialLocale({
        pathname: '/',
        urlSearch: '',
        savedPreference: undefined,
        injectedDefault: null,
        fallbackLocale: 'zh-TW',
      }),
    ).toBe('zh-TW');

    expect(
      resolveInitialLocale({
        pathname: '/',
        urlSearch: '?lang=zh-HK',
        savedPreference: 'en',
        injectedDefault: 'zh-TW',
        fallbackLocale: 'en',
      }),
    ).toBe('zh-HK');

    expect(
      resolveInitialLocale({
        pathname: '/zh-hk/',
        urlSearch: '?lang=en',
        savedPreference: 'en',
        injectedDefault: 'zh-TW',
        fallbackLocale: 'en',
      }),
    ).toBe('zh-HK');
  });
});

describe('zh-HK resignation template matrix (36 unique Cantonese templates)', () => {
  it('contains all 36 unique (culprit, spice) combinations with valid 4-paragraph structure', () => {
    const templates = getTemplates('zh-HK');
    expect(templates).toHaveLength(36);

    const keys = new Set(templates.map((t) => `${t.culprit}:${t.spice}`));
    expect(keys.size).toBe(36);

    for (const culprit of ALL_CULPRITS) {
      for (const spice of ALL_SPICES) {
        const tmpl = getTemplate(culprit, spice, 'zh-HK');
        expect(tmpl.culprit).toBe(culprit);
        expect(tmpl.spice).toBe(spice);

        const paragraphs = tmpl.body.split('\n\n');
        expect(paragraphs).toHaveLength(4);
        expect(paragraphs[1]).not.toContain('{lastDay}');
        expect(paragraphs[2]).toContain('{lastDay}');

        const rendered = renderLetter({
          culprit,
          spice,
          bossName: '陳經理',
          yourName: '陳大文',
          lastDay: '2026年12月31日',
          locale: 'zh-HK',
        });

        expect(rendered.subject).not.toMatch(/\{[a-zA-Z]+\}/);
        expect(rendered.body).not.toMatch(/\{[a-zA-Z]+\}/);
        expect(rendered.body).toContain('陳經理');
        expect(rendered.body).toContain('陳大文');
        expect(rendered.body).toContain('2026年12月31日');
        expect(rendered.body.length).toBeGreaterThanOrEqual(55);
        expect(rendered.body.length).toBeLessThanOrEqual(240);
      }
    }
  });

  it('uses zh-HK fallback defaults and Chinese sentence punctuation for customReason', () => {
    const rendered = renderLetter({
      culprit: 'general',
      spice: 2,
      bossName: '  ',
      yourName: '',
      lastDay: '',
      customReason: '我要去歎凍檸茶',
      locale: 'zh-HK',
    });

    expect(rendered.bossName).toBe('老細');
    expect(rendered.yourName).toBe('陳大文');
    expect(rendered.lastDay).toBe('兩個禮拜後');
    expect(rendered.body).toContain('我要去歎凍檸茶。');
  });
});

describe('zh-TW resignation template matrix (36 unique templates)', () => {
  it('contains all 36 unique (culprit, spice) combinations with valid 4-paragraph structure', () => {
    const templates = getTemplates('zh-TW');
    expect(templates).toHaveLength(36);

    const keys = new Set(templates.map((t) => `${t.culprit}:${t.spice}`));
    expect(keys.size).toBe(36);

    for (const culprit of ALL_CULPRITS) {
      for (const spice of ALL_SPICES) {
        const tmpl = getTemplate(culprit, spice, 'zh-TW');
        expect(tmpl.culprit).toBe(culprit);
        expect(tmpl.spice).toBe(spice);

        const paragraphs = tmpl.body.split('\n\n');
        expect(paragraphs).toHaveLength(4);
        expect(paragraphs[1]).not.toContain('{lastDay}');
        expect(paragraphs[2]).toContain('{lastDay}');

        const rendered = renderLetter({
          culprit,
          spice,
          bossName: '陳經理',
          yourName: '林小明',
          lastDay: '2026年12月31日',
          locale: 'zh-TW',
        });

        expect(rendered.subject).not.toMatch(/\{[a-zA-Z]+\}/);
        expect(rendered.body).not.toMatch(/\{[a-zA-Z]+\}/);
        expect(rendered.body).toContain('陳經理');
        expect(rendered.body).toContain('林小明');
        expect(rendered.body).toContain('2026年12月31日');
        expect(rendered.body.length).toBeGreaterThanOrEqual(55);
        expect(rendered.body.length).toBeLessThanOrEqual(240);
      }
    }
  });

  it('uses zh-TW fallback defaults and Chinese sentence punctuation for customReason', () => {
    const rendered = renderLetter({
      culprit: 'general',
      spice: 1,
      bossName: '  ',
      yourName: '',
      lastDay: '',
      customReason: '我要去開咖啡廳',
      locale: 'zh-TW',
    });

    expect(rendered.bossName).toBe('主管');
    expect(rendered.yourName).toBe('林小明');
    expect(rendered.lastDay).toBe('兩週後');
    expect(rendered.body).toContain('我要去開咖啡廳。');

    const withExclamation = renderLetter({
      culprit: 'general',
      spice: 1,
      bossName: '主管',
      yourName: '林小明',
      lastDay: '明天',
      customReason: '真的受夠了！',
      locale: 'zh-TW',
    });
    expect(withExclamation.body).toContain('真的受夠了！');
    expect(withExclamation.body).not.toContain('真的受夠了！。');
  });
});

describe('localized domain helpers', () => {
  it('localizes culprits, spice meta, quoted culprits, and top culprit shares', () => {
    expect(getCulprits('zh-TW')).toHaveLength(8);
    expect(getCulpritLabel('pointless-meeting', 'zh-TW')).toBe('無意義會議');
    expect(getSpiceMeta('zh-TW')[4].name).toBe('徹底失控版');

    expect(formatQuotedCulprit('無意義會議', 'zh-TW')).toBe('「無意義會議」');
    expect(formatQuotedCulprit('「我們是一家人」', 'zh-TW')).toBe('「我們是一家人」');

    const summary = computeTopCulpritShares(
      [
        { culprit: 'pointless-meeting', count: 6 },
        { culprit: 'no-raise', count: 4 },
      ],
      3,
      'zh-TW',
    );
    expect(summary.items[0].label).toBe('無意義會議');
    expect(summary.items[1].label).toBe('不給加薪');
  });

  it('localizes storage dates, repeat callouts, and swaps untouched default fields cleanly', () => {
    const fixedDate = new Date(2026, 4, 1); // May 1, 2026
    expect(getDefaultLastDay(fixedDate, 'zh-TW')).toBe('2026年5月15日');
    expect(formatShortDate('2026-05-01', 'zh-TW')).toBe('5月1日');

    const state = createDefaultLocalState(fixedDate, 'zh-TW');
    expect(state.lastFields.bossName).toBe('主管');
    expect(state.lastFields.yourName).toBe('林小明');

    const callout = getRepeatCallout(state, 10, 'zh-TW');
    expect(callout?.message).toContain('本次已拍下 10 下');

    // Untouched English defaults switch to zh-TW defaults
    const enState = createDefaultLocalState(fixedDate, 'en');
    const swappedToZh = syncUntouchedDefaultFields(enState.lastFields, 'zh-TW', fixedDate);
    expect(swappedToZh).toEqual({
      bossName: '主管',
      yourName: '林小明',
      lastDay: '2026年5月15日',
    });

    // User-edited fields are preserved when switching locale
    const edited = syncUntouchedDefaultFields(
      { bossName: '王總監', yourName: 'Jordan', lastDay: '下週五' },
      'en',
      fixedDate,
    );
    expect(edited).toEqual({
      bossName: '王總監',
      yourName: 'Jordan',
      lastDay: '下週五',
    });
  });

  it('localizes 20x office ping, 60x check-in dossier, and live log locations', () => {
    const ping = getOfficePingForImpact(20, 'zh-TW');
    expect(ping?.sender).toBe('Karen · 人資部');
    expect(ping?.channel).toBe('行事曆邀請');

    const report = buildCheckInReport({
      sessionImpacts: 60,
      desksDestroyed: 2,
      elapsedMs: 12_000,
      culpritLabel: null,
      locale: 'zh-TW',
    });
    expect(report.headline).toBe('兄弟，你真的該找人聊聊了。');
    expect(report.culpritLabel).toBe('說不出口的職業倦怠');
    expect(report.shareText).toContain('60 下');
    expect(report.shareText).toContain('https://iquit.click/zh-tw/');

    expect(localizeLocation('an open-plan office', 'zh-TW')).toBe('某間開放式辦公室');
    expect(localizeLocation('Taiwan', 'zh-TW')).toBe('台灣');
    expect(localizeLocation('China', 'zh-TW')).toBe('中國');
    expect(localizeLocation('Taipei', 'zh-TW')).toBe('台北');
    expect(localizeLocation('Reykjavik', 'zh-TW')).toBe('Reykjavik');
    expect(localizeLocation('Taipei', 'en')).toBe('Taipei');
  });

  it('localizes zh-HK culprits, storage defaults, check-in report, and HK locations', () => {
    const fixedDate = new Date(2026, 4, 1); // May 1, 2026
    expect(getCulprits('zh-HK')).toHaveLength(8);
    expect(getCulpritLabel('pointless-meeting', 'zh-HK')).toBe('開埋啲廢會');
    expect(getSpiceMeta('zh-HK')[4].name).toBe('爆煲劈炮版');
    expect(formatQuotedCulprit('開埋啲廢會', 'zh-HK')).toBe('「開埋啲廢會」');

    expect(getDefaultLastDay(fixedDate, 'zh-HK')).toBe('2026年5月15日');
    expect(formatShortDate('2026-05-01', 'zh-HK')).toBe('5月1日');

    const hkState = createDefaultLocalState(fixedDate, 'zh-HK');
    expect(hkState.lastFields.bossName).toBe('老細');
    expect(hkState.lastFields.yourName).toBe('陳大文');

    const swappedFromTw = syncUntouchedDefaultFields(
      createDefaultLocalState(fixedDate, 'zh-TW').lastFields,
      'zh-HK',
      fixedDate,
    );
    expect(swappedFromTw).toEqual({
      bossName: '老細',
      yourName: '陳大文',
      lastDay: '2026年5月15日',
    });

    const callout = getRepeatCallout(hkState, 10, 'zh-HK');
    expect(callout?.message).toContain('今轉已經撳咗 10 下。');

    const ping = getOfficePingForImpact(20, 'zh-HK');
    expect(ping?.sender).toBe('Karen · HR');
    expect(ping?.message).toContain('入房');

    const report = buildCheckInReport({
      sessionImpacts: 60,
      desksDestroyed: 2,
      elapsedMs: 12_000,
      culpritLabel: null,
      locale: 'zh-HK',
    });
    expect(report.headline).toBe('老友，你真係要搵人傾下偈喇。');
    expect(report.culpritLabel).toBe('講唔出口嘅打工仔內傷');
    expect(report.shareText).toContain('60 下');
    expect(report.shareText).toContain('https://iquit.click/zh-hk/');

    expect(localizeLocation('an open-plan office', 'zh-HK')).toBe('某個開放式寫字樓');
    expect(localizeLocation('San Francisco', 'zh-HK')).toBe('三藩市');
    expect(localizeLocation('Sydney', 'zh-HK')).toBe('悉尼');
    expect(localizeLocation('Italy', 'zh-HK')).toBe('意大利');
    expect(localizeLocation('Hong Kong', 'zh-HK')).toBe('香港');

    const oooTw = getOfficePingForImpact(150, 'zh-TW', 2026);
    expect(oooTw?.sender).toBe('離職按鈕');
    expect(oooTw?.message).toContain('2027');

    const oooHk = getOfficePingForImpact(150, 'zh-HK', 2026);
    expect(oooHk?.sender).toBe('一鍵辭職掣');
    expect(oooHk?.message).toContain('2027');

    expect(getRepeatCallout(hkState, 300, 'zh-HK')?.message).toContain('連粒掣都喺呢間公司捱唔落去');
  });

  it('wraps CJK and mixed CJK/Latin text cleanly without leading punctuation', () => {
    // Mock canvas measureText: CJK char = 20px, ASCII char = 10px
    const mockCtx = {
      measureText(str: string) {
        let width = 0;
        for (const ch of str) {
          width += /[\u3000-\u9fff\uff00-\uffef]/.test(ch) ? 20 : 10;
        }
        return { width } as TextMetrics;
      },
    };

    const sample =
      '既然「我們在這裡都是一家人」，那我也跟您報備一下：我剛花了六小時精修一份 40 頁的 Slack 簡報，現在決定正式搬出去。';
    const lines = wrapTextParagraphs(mockCtx, sample, 160);

    expect(lines.length).toBeGreaterThan(2);
    for (const line of lines) {
      expect(line).not.toMatch(/^[，。！？、；：」』）】〉》…]/);
      expect(line).not.toMatch(/[「『（【〈《]$/);
    }
    // English word stays intact rather than splitting mid-word
    expect(lines.some((line) => line.includes('Slack'))).toBe(true);
  });
});
