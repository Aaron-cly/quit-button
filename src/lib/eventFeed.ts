import { getCulpritLabel } from '../data/culprits';
import type {
  CulpritTally,
  SignalMilestone,
  SpecificCulpritId,
  SpiceLevel,
  TickerEvent,
} from '../types/protocol';

export interface FeedRow {
  key: string;
  kind: 'press' | 'sent';
  location: string;
  culprit: SpecificCulpritId | null;
  milestone: SignalMilestone | null;
  spice?: SpiceLevel;
  ts: number;
  count: number;
  live: boolean;
}

export interface CulpritShare {
  culprit: SpecificCulpritId;
  label: string;
  count: number;
  pct: number;
}

export interface TopCulpritSummary {
  totalTagged: number;
  items: CulpritShare[];
}

export function formatQuotedCulprit(label: string): string {
  const trimmed = label.trim();
  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    return trimmed;
  }
  return `"${trimmed}"`;
}

export function buildFeedRows(events: readonly TickerEvent[], maxRows = 3): FeedRow[] {
  if (maxRows <= 0 || events.length === 0) return [];

  const rows: Array<FeedRow & { locationKey: string }> = [];

  for (const ev of events) {
    if (ev.kind === 'sent') {
      if (rows.length >= maxRows) break;
      const culprit: SpecificCulpritId | null =
        ev.culprit && ev.culprit !== 'general' ? ev.culprit : null;
      rows.push({
        key: ev.id,
        kind: 'sent',
        location: ev.location,
        locationKey: ev.location.trim().toLowerCase(),
        culprit,
        milestone: null,
        spice: ev.spice,
        ts: ev.ts,
        count: 1,
        live: Boolean(ev.live),
      });
      continue;
    }

    const locationKey = ev.location.trim().toLowerCase();
    const culprit: SpecificCulpritId | null =
      ev.culprit && ev.culprit !== 'general' ? ev.culprit : null;
    const milestone: SignalMilestone | null = ev.milestone ?? null;
    const last = rows[rows.length - 1];

    if (
      last &&
      last.kind === 'press' &&
      last.locationKey === locationKey &&
      last.culprit === culprit &&
      last.milestone === milestone
    ) {
      last.count += 1;
      last.live = last.live || Boolean(ev.live);
      continue;
    }

    if (rows.length >= maxRows) break;

    rows.push({
      key: ev.id,
      kind: 'press',
      location: ev.location,
      locationKey,
      culprit,
      milestone,
      ts: ev.ts,
      count: 1,
      live: Boolean(ev.live),
    });
  }

  return rows.map(({ locationKey: _locationKey, ...row }) => row);
}

export function computeTopCulpritShares(
  tallies: readonly CulpritTally[] | undefined,
  maxItems = 3,
): TopCulpritSummary {
  if (!tallies || tallies.length === 0 || maxItems <= 0) {
    return { totalTagged: 0, items: [] };
  }

  const valid = tallies
    .map((entry) => {
      const label = getCulpritLabel(entry.culprit);
      if (!label || !Number.isFinite(entry.count) || entry.count <= 0) {
        return null;
      }
      return {
        culprit: entry.culprit,
        label,
        count: Math.floor(entry.count),
      };
    })
    .filter((entry): entry is { culprit: SpecificCulpritId; label: string; count: number } =>
      Boolean(entry && entry.count > 0),
    )
    .sort((a, b) => b.count - a.count || a.culprit.localeCompare(b.culprit));

  const totalTagged = valid.reduce((sum, entry) => sum + entry.count, 0);
  if (totalTagged <= 0) {
    return { totalTagged: 0, items: [] };
  }

  const items: CulpritShare[] = valid.slice(0, maxItems).map((entry) => ({
    culprit: entry.culprit,
    label: entry.label,
    count: entry.count,
    pct: Math.round((entry.count / totalTagged) * 100),
  }));

  return { totalTagged, items };
}
