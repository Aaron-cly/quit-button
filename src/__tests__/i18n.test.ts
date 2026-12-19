import { describe, expect, it } from 'vitest';
import { getCulpritLabel, getCulprits } from '../data/culprits';
import { getSpiceMeta, getTemplate, getTemplates, renderLetter } from '../data/templates';
import {
  detectClientFallbackLocale,
  localizeLocation,
  parseLocaleParam,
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
  it('defaults to zh-TW strictly for TW and CN, and en for all other regions', () => {
    expect(resolveLocaleFromCountry('TW')).toBe('zh-TW');
    expect(resolveLocaleFromCountry('CN')).toBe('zh-TW');
    expect(resolveLocaleFromCountry('tw')).toBe('zh-TW');
    expect(resolveLocaleFromCountry(' cn ')).toBe('zh-TW');

    expect(resolveLocaleFromCountry('US')).toBe('en');
    expect(resolveLocaleFromCountry('HK')).toBe('en');
    expect(resolveLocaleFromCountry('MO')).toBe('en');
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
    expect(parseLocaleParam('zh-TW')).toBe('zh-TW');
    expect(parseLocaleParam('zh-tw')).toBe('zh-TW');
    expect(parseLocaleParam('zh_Hant')).toBe('zh-TW');
    expect(parseLocaleParam('zh-Hant-TW')).toBe('zh-TW');
    expect(parseLocaleParam('fr')).toBeNull();
    expect(parseLocaleParam('')).toBeNull();
    expect(parseLocaleParam(null)).toBeNull();
  });

  it('detects TW/CN client fallback via timezone or region subtag only', () => {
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

    // HK, SG, JP, US stay English
    expect(detectClientFallbackLocale({ timeZone: 'Asia/Hong_Kong', languages: ['zh-HK'] })).toBe(
      'en',
    );
    expect(detectClientFallbackLocale({ timeZone: 'Asia/Singapore', languages: ['zh-SG'] })).toBe(
      'en',
    );
    expect(detectClientFallbackLocale({ timeZone: 'Asia/Tokyo', languages: ['ja-JP'] })).toBe('en');
    expect(detectClientFallbackLocale({ timeZone: 'America/New_York', languages: ['en-US'] })).toBe(
      'en',
    );
  });

  it('follows strict precedence: URL query > saved preference > Worker meta > fallback', () => {
    expect(
      resolveInitialLocale({
        urlSearch: '?lang=en',
        savedPreference: 'zh-TW',
        injectedDefault: 'zh-TW',
        fallbackLocale: 'zh-TW',
      }),
    ).toBe('en');

    expect(
      resolveInitialLocale({
        urlSearch: '?lang=zh-TW',
        savedPreference: 'en',
        injectedDefault: 'en',
        fallbackLocale: 'en',
      }),
    ).toBe('zh-TW');

    expect(
      resolveInitialLocale({
        urlSearch: '',
        savedPreference: 'zh-TW',
        injectedDefault: 'en',
        fallbackLocale: 'en',
      }),
    ).toBe('zh-TW');

    expect(
      resolveInitialLocale({
        urlSearch: '',
        savedPreference: undefined,
        injectedDefault: 'zh-TW',
        fallbackLocale: 'en',
      }),
    ).toBe('zh-TW');

    expect(
      resolveInitialLocale({
        urlSearch: '',
        savedPreference: undefined,
        injectedDefault: null,
        fallbackLocale: 'zh-TW',
      }),
    ).toBe('zh-TW');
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

    expect(localizeLocation('an open-plan office', 'zh-TW')).toBe('某間開放式辦公室');
    expect(localizeLocation('Taiwan', 'zh-TW')).toBe('台灣');
    expect(localizeLocation('China', 'zh-TW')).toBe('中國');
    expect(localizeLocation('Taipei', 'zh-TW')).toBe('台北');
    expect(localizeLocation('Reykjavik', 'zh-TW')).toBe('Reykjavik');
    expect(localizeLocation('Taipei', 'en')).toBe('Taipei');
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
