import { type Locale, getMessages } from '../i18n';
import type { CulpritId } from '../types/protocol';

export interface CulpritOption {
  id: Exclude<CulpritId, 'general'>;
  label: string;
}

const CULPRIT_IDS: readonly Exclude<CulpritId, 'general'>[] = [
  'pointless-meeting',
  'micromanager',
  'meaningless-work',
  'were-a-family',
  'no-raise',
  'office-politics',
  'rto-mandate',
  'reorg-layoffs',
] as const;

export function getCulprits(locale: Locale = 'en'): readonly CulpritOption[] {
  const labels = getMessages(locale).culprits.labels;
  return CULPRIT_IDS.map((id) => ({ id, label: labels[id] }));
}

export const CULPRITS: readonly CulpritOption[] = getCulprits('en');

export function getCulpritLabel(
  id: CulpritId | null | undefined,
  locale: Locale = 'en',
): string | null {
  if (!id || id === 'general') return null;
  const labels = getMessages(locale).culprits.labels;
  return labels[id] ?? null;
}
