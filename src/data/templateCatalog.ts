import { type Locale, isChineseLocale } from '../i18n/locale';
import { EN_TEMPLATES } from '../i18n/templates/en';
import { ZH_HK_TEMPLATES } from '../i18n/templates/zh-HK';
import { ZH_TW_TEMPLATES } from '../i18n/templates/zh-TW';
import type { CulpritId, SpiceLevel } from '../types/protocol';

export interface LetterTemplate {
  spice: SpiceLevel;
  culprit: CulpritId;
  subject: string;
  body: string;
  defaultReason: string;
}

export type SpiceSlug = 'hr-safe' | 'ice-cold' | 'passive-aggressive' | 'unhinged';

export const SPICE_SLUGS: readonly SpiceSlug[] = [
  'hr-safe',
  'ice-cold',
  'passive-aggressive',
  'unhinged',
] as const;

export const SPICE_LEVEL_TO_SLUG: Record<SpiceLevel, SpiceSlug> = {
  1: 'hr-safe',
  2: 'ice-cold',
  3: 'passive-aggressive',
  4: 'unhinged',
};

export const SPICE_SLUG_TO_LEVEL: Record<SpiceSlug, SpiceLevel> = {
  'hr-safe': 1,
  'ice-cold': 2,
  'passive-aggressive': 3,
  unhinged: 4,
};

export function parseSpiceSlug(raw: string): SpiceLevel | null {
  const normalized = raw.trim().toLowerCase() as SpiceSlug;
  return SPICE_SLUG_TO_LEVEL[normalized] ?? null;
}

export const DEFAULT_LETTER_FIELDS: Record<
  Locale,
  { bossName: string; yourName: string; lastDayFallback: string }
> = {
  en: {
    bossName: 'Alex',
    yourName: 'Jordan',
    lastDayFallback: 'in two weeks',
  },
  'zh-TW': {
    bossName: '主管',
    yourName: '林小明',
    lastDayFallback: '兩週後',
  },
  'zh-HK': {
    bossName: '老細',
    yourName: '陳大文',
    lastDayFallback: '兩個禮拜後',
  },
};

export const TEMPLATES: readonly LetterTemplate[] = EN_TEMPLATES;

const EN_TEMPLATE_MAP = new Map<string, LetterTemplate>(
  EN_TEMPLATES.map((t) => [`${t.culprit}:${t.spice}`, t]),
);

const ZH_TW_TEMPLATE_MAP = new Map<string, LetterTemplate>(
  ZH_TW_TEMPLATES.map((t) => [`${t.culprit}:${t.spice}`, t]),
);

const ZH_HK_TEMPLATE_MAP = new Map<string, LetterTemplate>(
  ZH_HK_TEMPLATES.map((t) => [`${t.culprit}:${t.spice}`, t]),
);

const TEMPLATES_BY_LOCALE: Record<Locale, readonly LetterTemplate[]> = {
  en: EN_TEMPLATES,
  'zh-TW': ZH_TW_TEMPLATES,
  'zh-HK': ZH_HK_TEMPLATES,
};

const TEMPLATE_MAPS_BY_LOCALE: Record<Locale, Map<string, LetterTemplate>> = {
  en: EN_TEMPLATE_MAP,
  'zh-TW': ZH_TW_TEMPLATE_MAP,
  'zh-HK': ZH_HK_TEMPLATE_MAP,
};

export function getTemplates(locale: Locale = 'en'): readonly LetterTemplate[] {
  return TEMPLATES_BY_LOCALE[locale] ?? EN_TEMPLATES;
}

export function getTemplate(
  culprit: CulpritId | null,
  spice: SpiceLevel,
  locale: Locale = 'en',
): LetterTemplate {
  const map = TEMPLATE_MAPS_BY_LOCALE[locale] ?? EN_TEMPLATE_MAP;
  const key = `${culprit ?? 'general'}:${spice}`;
  return map.get(key) ?? map.get(`general:${spice}`)!;
}

export function formatReasonClause(
  customReason: string | undefined,
  defaultReason: string,
  locale: Locale,
): string {
  const trimmed = (customReason ?? '').trim();
  if (!trimmed) return defaultReason;
  const endsWithPunctuation = /[.!?…。！？]$/.test(trimmed);
  if (endsWithPunctuation) return trimmed;
  return isChineseLocale(locale) ? `${trimmed}。` : `${trimmed}.`;
}

export interface RenderedTemplatePreview {
  bossName: string;
  yourName: string;
  lastDay: string;
  subject: string;
  body: string;
  template: LetterTemplate;
}

export function renderTemplateWithDefaults(
  template: LetterTemplate,
  locale: Locale = 'en',
): RenderedTemplatePreview {
  const defaults = DEFAULT_LETTER_FIELDS[locale] ?? DEFAULT_LETTER_FIELDS.en;
  const { bossName, yourName, lastDayFallback: lastDay } = defaults;
  const reasonClause = formatReasonClause(undefined, template.defaultReason, locale);

  const interpolate = (text: string) =>
    text
      .replaceAll('{bossName}', bossName)
      .replaceAll('{yourName}', yourName)
      .replaceAll('{lastDay}', lastDay)
      .replaceAll('{reasonClause}', reasonClause);

  return {
    bossName,
    yourName,
    lastDay,
    subject: interpolate(template.subject),
    body: interpolate(template.body),
    template,
  };
}
