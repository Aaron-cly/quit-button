import type { CulpritId } from '../types/protocol';

export interface CulpritOption {
  id: Exclude<CulpritId, 'general'>;
  label: string;
}

export const CULPRITS: readonly CulpritOption[] = [
  { id: 'pointless-meeting', label: 'Pointless meeting' },
  { id: 'micromanager', label: 'Micromanager' },
  { id: 'sunday-scaries', label: 'Sunday Scaries' },
  { id: 'were-a-family', label: '"We\'re a family"' },
  { id: 'no-raise', label: 'No raise' },
  { id: 'scope-creep', label: 'Scope Creep' },
  { id: 'rto-mandate', label: 'RTO mandate' },
  { id: 'reorg-layoffs', label: 'Reorg / Layoffs' },
] as const;

const CULPRIT_LABELS: Record<Exclude<CulpritId, 'general'>, string> = {
  'pointless-meeting': 'Pointless meeting',
  micromanager: 'Micromanager',
  'sunday-scaries': 'Sunday Scaries',
  'were-a-family': '"We\'re a family"',
  'no-raise': 'No raise',
  'scope-creep': 'Scope Creep',
  'rto-mandate': 'RTO mandate',
  'reorg-layoffs': 'Reorg / Layoffs',
};

export function getCulpritLabel(id: CulpritId | null | undefined): string | null {
  if (!id || id === 'general') return null;
  return CULPRIT_LABELS[id] ?? null;
}
