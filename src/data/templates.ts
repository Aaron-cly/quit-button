import { type Locale, getMessages } from '../i18n';
import type { CulpritId, SpiceLevel } from '../types/protocol';
import {
  type LetterTemplate,
  TEMPLATES,
  formatReasonClause,
  getTemplate,
  getTemplates,
} from './templateCatalog';

export { TEMPLATES, getTemplate, getTemplates };
export type { LetterTemplate };

export interface SpiceMeta {
  level: SpiceLevel;
  shortLabel: string;
  name: string;
  color: string;
}

const SPICE_COLORS: Record<SpiceLevel, string> = {
  1: '#38bdf8',
  2: '#67e8f9',
  3: '#f59e0b',
  4: '#ff3b30',
};

export function getSpiceMeta(locale: Locale = 'en'): Record<SpiceLevel, SpiceMeta> {
  const copy = getMessages(locale).spice;
  return {
    1: { level: 1, shortLabel: copy[1].shortLabel, name: copy[1].name, color: SPICE_COLORS[1] },
    2: { level: 2, shortLabel: copy[2].shortLabel, name: copy[2].name, color: SPICE_COLORS[2] },
    3: { level: 3, shortLabel: copy[3].shortLabel, name: copy[3].name, color: SPICE_COLORS[3] },
    4: { level: 4, shortLabel: copy[4].shortLabel, name: copy[4].name, color: SPICE_COLORS[4] },
  };
}

export const SPICE_META: Record<SpiceLevel, SpiceMeta> = getSpiceMeta('en');

export interface RenderLetterInput {
  culprit: CulpritId | null;
  spice: SpiceLevel;
  bossName: string;
  yourName: string;
  lastDay: string;
  customReason?: string;
  locale?: Locale;
}

export interface RenderedLetter {
  bossName: string;
  yourName: string;
  lastDay: string;
  subject: string;
  body: string;
  template: LetterTemplate;
}

export function renderLetter(input: RenderLetterInput): RenderedLetter {
  const locale = input.locale ?? 'en';
  const defaults = getMessages(locale).defaults;
  const template = getTemplate(input.culprit, input.spice, locale);
  const bossName = input.bossName.trim() || defaults.bossName;
  const yourName = input.yourName.trim() || defaults.yourName;
  const lastDay = input.lastDay.trim() || defaults.lastDayFallback;
  const reasonClause = formatReasonClause(input.customReason, template.defaultReason, locale);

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
