import { describe, expect, it } from 'vitest';
import {
  buildFeedRows,
  computeTopCulpritShares,
  formatQuotedCulprit,
} from '../lib/eventFeed';
import type { TickerEvent } from '../types/protocol';

const makePress = (
  id: string,
  location: string,
  ts: number,
  overrides: Partial<TickerEvent> = {},
): TickerEvent => ({
  id,
  kind: 'press',
  location,
  culprit: null,
  ts,
  ...overrides,
});

describe('formatQuotedCulprit', () => {
  it('wraps unquoted culprit labels in double quotes', () => {
    expect(formatQuotedCulprit('Micromanager')).toBe('"Micromanager"');
  });

  it('does not double-quote already quoted labels', () => {
    expect(formatQuotedCulprit('"We\'re a family"')).toBe('"We\'re a family"');
  });
});

describe('buildFeedRows', () => {
  it('collapses consecutive same-city bare presses case-insensitively and pulls diverse cities forward', () => {
    const events: TickerEvent[] = [
      makePress('1', 'Hong Kong', 5000, { live: true }),
      makePress('2', 'hong kong', 4000),
      makePress('3', 'Hong Kong', 3000),
      makePress('4', 'Hong Kong', 2500),
      makePress('5', 'Tokyo', 2000, { culprit: 'micromanager' }),
      makePress('6', 'Austin', 1000, { milestone: 'button-broken', culprit: 'rto-mandate' }),
    ];

    const rows = buildFeedRows(events, 3);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({
      key: '1',
      location: 'Hong Kong',
      count: 4,
      ts: 5000,
      live: true,
      culprit: null,
      milestone: null,
    });
    expect(rows[1]).toMatchObject({
      key: '5',
      location: 'Tokyo',
      count: 1,
      culprit: 'micromanager',
    });
    expect(rows[2]).toMatchObject({
      key: '6',
      location: 'Austin',
      count: 1,
      milestone: 'button-broken',
      culprit: 'rto-mandate',
    });
  });

  it('continues collapsing trailing events that match the last row at maxRows', () => {
    const events: TickerEvent[] = [
      makePress('1', 'London', 5000),
      makePress('2', 'Tokyo', 4000),
      makePress('3', 'Hong Kong', 3000),
      makePress('4', 'Hong Kong', 2000),
      makePress('5', 'Hong Kong', 1000),
      makePress('6', 'Berlin', 500),
    ];

    const rows = buildFeedRows(events, 3);
    expect(rows).toHaveLength(3);
    expect(rows[2]).toMatchObject({
      key: '3',
      location: 'Hong Kong',
      count: 3,
      ts: 3000,
    });
  });

  it('keeps rows separate when culprit or milestone differs or another city sits between them', () => {
    const events: TickerEvent[] = [
      makePress('1', 'Hong Kong', 5000, { culprit: 'pointless-meeting', milestone: 'desk-shattered' }),
      makePress('2', 'Hong Kong', 4000, { culprit: 'pointless-meeting' }),
      makePress('3', 'Hong Kong', 3000, { culprit: 'micromanager' }),
      makePress('4', 'Tokyo', 2000),
      makePress('5', 'Hong Kong', 1000, { culprit: 'micromanager' }),
    ];

    const rows = buildFeedRows(events, 10);
    expect(rows).toHaveLength(5);
    expect(rows.every((r) => r.count === 1)).toBe(true);
  });

  it('never collapses confirmed sent events', () => {
    const events: TickerEvent[] = [
      { id: 's1', kind: 'sent', location: 'London', culprit: 'no-raise', spice: 2, ts: 3000 },
      { id: 's2', kind: 'sent', location: 'London', culprit: 'no-raise', spice: 2, ts: 2000 },
      makePress('p1', 'London', 1000),
    ];

    const rows = buildFeedRows(events, 3);
    expect(rows).toHaveLength(3);
    expect(rows[0].kind).toBe('sent');
    expect(rows[1].kind).toBe('sent');
    expect(rows[2].kind).toBe('press');
  });
});

describe('computeTopCulpritShares', () => {
  it('returns empty summary when no tallies are present', () => {
    expect(computeTopCulpritShares([], 3)).toEqual({ totalTagged: 0, items: [] });
    expect(computeTopCulpritShares(undefined, 3)).toEqual({ totalTagged: 0, items: [] });
  });

  it('computes percentages against all valid tallies while capping visible items', () => {
    const summary = computeTopCulpritShares(
      [
        { culprit: 'no-raise', count: 1 },
        { culprit: 'pointless-meeting', count: 5 },
        { culprit: 'micromanager', count: 3 },
        { culprit: 'rto-mandate', count: 1 },
      ],
      3,
    );

    expect(summary.totalTagged).toBe(10);
    expect(summary.items).toEqual([
      { culprit: 'pointless-meeting', label: 'Pointless meeting', count: 5, pct: 50 },
      { culprit: 'micromanager', label: 'Micromanager', count: 3, pct: 30 },
      { culprit: 'no-raise', label: 'No raise', count: 1, pct: 10 },
    ]);
  });

  it('ignores non-positive counts', () => {
    const summary = computeTopCulpritShares(
      [
        { culprit: 'micromanager', count: 0 },
        { culprit: 'office-politics', count: 2 },
      ],
      3,
    );
    expect(summary.totalTagged).toBe(2);
    expect(summary.items).toEqual([
      { culprit: 'office-politics', label: 'Office politics', count: 2, pct: 100 },
    ]);
  });
});
