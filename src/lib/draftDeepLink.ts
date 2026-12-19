import { parseSpiceSlug } from '../data/templateCatalog';
import {
  type SpecificCulpritId,
  type SpiceLevel,
  normalizeCulprit,
} from '../types/protocol';

export interface ParsedDraftDeepLink {
  culprit: SpecificCulpritId | null;
  hasCulpritParam: boolean;
  spice: SpiceLevel | null;
  openDrawer: boolean;
  hasAnyParam: boolean;
}

function parseSpiceParam(raw: string | null): SpiceLevel | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  if (trimmed === '1') return 1;
  if (trimmed === '2') return 2;
  if (trimmed === '3') return 3;
  if (trimmed === '4') return 4;
  return parseSpiceSlug(trimmed);
}

/**
 * Parses deep-link query params sent from the SSR Resignation Template Library
 * (e.g. `?culprit=micromanager&spice=3&draft=1`).
 */
export function parseDraftDeepLink(search: string): ParsedDraftDeepLink {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const rawCulprit = params.get('culprit');
  const rawSpice = params.get('spice');
  const rawDraft = params.get('draft');

  const culprit = rawCulprit ? normalizeCulprit(rawCulprit.trim().toLowerCase()) : null;
  const hasCulpritParam = rawCulprit !== null;
  const spice = parseSpiceParam(rawSpice);
  const normalizedDraft = rawDraft?.trim().toLowerCase();
  const openDrawer = normalizedDraft === '1' || normalizedDraft === 'true';

  return {
    culprit,
    hasCulpritParam,
    spice,
    openDrawer,
    hasAnyParam: hasCulpritParam || rawSpice !== null || rawDraft !== null,
  };
}

/**
 * Strips consumed deep-link params (`culprit`, `spice`, `draft`) from a query string
 * while preserving unrelated parameters (e.g. `country`, `ref`).
 */
export function stripDraftDeepLinkParams(search: string): string {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  params.delete('culprit');
  params.delete('spice');
  params.delete('draft');
  const next = params.toString();
  return next ? `?${next}` : '';
}
