import { describe, expect, it } from 'vitest';
import { BUCKET_MS, ROLLING_WINDOW_BUCKETS, getAdaptiveTickMs } from '../config';
import { HubEngine } from '../../worker/hubState';

describe('Adaptive tick schedule', () => {
  it('scales broadcast tick cadence smoothly with active socket count', () => {
    expect(getAdaptiveTickMs(1)).toBe(500);
    expect(getAdaptiveTickMs(10)).toBe(500);
    expect(getAdaptiveTickMs(11)).toBe(1_500);
    expect(getAdaptiveTickMs(50)).toBe(1_500);
    expect(getAdaptiveTickMs(51)).toBe(3_000);
    expect(getAdaptiveTickMs(250)).toBe(3_000);
    expect(getAdaptiveTickMs(251)).toBe(4_000);
    expect(getAdaptiveTickMs(1_000)).toBe(4_000);
    expect(getAdaptiveTickMs(1_001)).toBe(5_000);
  });
});

describe('HubEngine RAM-first state, delta ticks, and decoupled actor enrichment', () => {
  it('omits unchanged fields in delta ticks and returns null when idle or bounced', () => {
    const engine = new HubEngine();
    const t0 = 1_700_000_000_000;
    engine.hydrate(
      { pressBuckets: [], culpritBuckets: [], recentEvents: [], lastSignalAt: null, eventSeq: 0 },
      t0,
    );

    engine.syncBroadcastBaseline(10);
    expect(engine.buildTickDelta(10, t0 + 500)).toBeNull();

    // Presence bounces 10 -> 11 -> 10 before tick fires -> 0 bytes sent
    expect(engine.buildTickDelta(10, t0 + 1000)).toBeNull();

    // Presence changes to 12 -> ONLY u is included
    const presenceOnly = engine.buildTickDelta(12, t0 + 1500);
    expect(presenceOnly).toEqual({ t: 'd', u: 12 });

    // Plain press without culprit -> includes q, l, e, omits u and c
    const res = engine.recordPress({
      location: 'Tokyo',
      culprit: null,
      ipHash: 'actor-tokyo-00000001',
      now: t0 + 2000,
    });
    expect(res.accepted).toBe(true);
    expect(res.event?.id).toBe('1');

    const pressDelta = engine.buildTickDelta(12, t0 + 2500);
    expect(pressDelta).toEqual({
      t: 'd',
      q: 1,
      l: 1,
      e: [['1', 'Tokyo', -1, 0]],
    });
    expect(pressDelta?.u).toBeUndefined();
    expect(pressDelta?.c).toBeUndefined();
  });

  it('supports Option A atomic press with culprit + milestone in 1 call', () => {
    const engine = new HubEngine();
    const t0 = 1_700_000_000_000;
    engine.hydrate(
      { pressBuckets: [], culpritBuckets: [], recentEvents: [], lastSignalAt: null, eventSeq: 0 },
      t0,
    );
    engine.syncBroadcastBaseline(5);

    const res = engine.recordPress({
      location: 'London',
      culprit: 'pointless-meeting',
      milestone: 'desk-shattered',
      ipHash: 'actor-london-000001',
      now: t0 + 100,
    });
    expect(res.accepted).toBe(true);

    const delta = engine.buildTickDelta(5, t0 + 600);
    expect(delta).toEqual({
      t: 'd',
      q: 1,
      l: 1,
      e: [['1', 'London', 0, 1]],
      c: [1, 0, 0, 0, 0, 0, 0, 0],
    });
  });

  it('preserves actor enrichment even after 50+ concurrent presses flush the recent ticker', () => {
    const engine = new HubEngine();
    const t0 = 1_700_000_000_000;
    engine.hydrate(
      { pressBuckets: [], culpritBuckets: [], recentEvents: [], lastSignalAt: null, eventSeq: 0 },
      t0,
    );
    engine.syncBroadcastBaseline(100);

    // User A presses at t0
    const userAHash = 'user-a-0000000000000001';
    const pressA = engine.recordPress({
      location: 'Seattle',
      culprit: null,
      ipHash: userAHash,
      now: t0,
    });
    expect(pressA.accepted).toBe(true);

    // 50 other users press within 2 seconds, completely rolling over the 8-row recent_events table
    for (let i = 0; i < 50; i++) {
      engine.recordPress({
        location: `City-${i}`,
        culprit: null,
        ipHash: `${i.toString(16).padStart(16, '0')}other-user`,
        now: t0 + 100 + i * 20,
      });
    }

    // Drain previous tick
    const burstDelta = engine.buildTickDelta(100, t0 + 1500);
    expect(burstDelta?.q).toBe(51);
    // Tick caps highlight events to MAX_TICK_EVENTS (3)
    expect(burstDelta?.e).toHaveLength(3);

    // User A finishes ReasonModal 2s later and sends enrich -> MUST succeed (not silently dropped!)
    const enrichA = engine.recordEnrich({
      culprit: 'micromanager',
      milestone: 'desk-shattered',
      ipHash: userAHash,
      now: t0 + 2000,
    });
    expect(enrichA.accepted).toBe(true);
    expect(enrichA.event).toMatchObject({
      id: pressA.event!.id,
      location: 'Seattle',
      culprit: 'micromanager',
      milestone: 'desk-shattered',
    });

    const enrichDelta = engine.buildTickDelta(100, t0 + 2500);
    expect(enrichDelta?.c).toEqual([0, 1, 0, 0, 0, 0, 0, 0]);
    expect(enrichDelta?.e).toEqual([[pressA.event!.id, 'Seattle', 1, 1]]);
  });

  it('restores actor enrichment from socket attachment state across DO hibernation', () => {
    const engine = new HubEngine();
    const t0 = 1_700_000_000_000;
    // Simulate cold restart with empty actorSignals RAM map
    engine.hydrate(
      {
        pressBuckets: [{ bucketId: Math.floor(t0 / BUCKET_MS), count: 1 }],
        culpritBuckets: [
          { bucketId: Math.floor(t0 / BUCKET_MS), culprit: 'pointless-meeting', count: 1 },
        ],
        recentEvents: [],
        lastSignalAt: t0,
        eventSeq: 42,
      },
      t0 + 5_000,
    );
    engine.syncBroadcastBaseline(2);

    const enrich = engine.recordEnrich({
      culprit: null,
      milestone: 'button-broken',
      ipHash: 'hibernated-user-0001',
      now: t0 + 10_000,
      socketState: {
        location: 'Singapore',
        lastPressAt: t0,
        lastEventId: '16',
        lastCulprit: 'pointless-meeting',
        lastCulpritBucketId: Math.floor(t0 / BUCKET_MS),
        lastMilestone: 'desk-shattered',
      },
    });
    expect(enrich.accepted).toBe(true);
    expect(enrich.event).toMatchObject({
      id: '16',
      location: 'Singapore',
      culprit: 'pointless-meeting',
      milestone: 'button-broken',
    });
  });

  it('batches 25 presses in one bucket into a single SQLite press_buckets flush row', () => {
    const engine = new HubEngine();
    const t0 = 1_700_000_000_000;
    engine.hydrate(
      { pressBuckets: [], culpritBuckets: [], recentEvents: [], lastSignalAt: null, eventSeq: 0 },
      t0,
    );

    for (let i = 0; i < 25; i++) {
      engine.recordPress({
        location: 'Berlin',
        culprit: i % 2 === 0 ? 'no-raise' : null,
        ipHash: `${i.toString(16).padStart(16, '0')}burst-ip`,
        now: t0 + i * 10,
      });
    }

    const batch = engine.drainSqlFlushBatch();
    expect(batch).not.toBeNull();
    expect(batch!.pressBuckets).toEqual([{ bucketId: Math.floor(t0 / BUCKET_MS), count: 25 }]);
    expect(batch!.culpritBuckets).toEqual([
      { bucketId: Math.floor(t0 / BUCKET_MS), culprit: 'no-raise', count: 13 },
    ]);
    expect(batch!.eventSeq).toBe(25);
    expect(engine.hasDirtySqlWrites()).toBe(false);
  });

  it('evicts expired buckets when the 24h rolling window advances', () => {
    const engine = new HubEngine();
    const t0 = 1_700_000_000_000;
    engine.hydrate(
      { pressBuckets: [], culpritBuckets: [], recentEvents: [], lastSignalAt: null, eventSeq: 0 },
      t0,
    );

    engine.recordPress({
      location: 'Toronto',
      culprit: 'rto-mandate',
      ipHash: 'old-actor-00000001',
      now: t0,
    });

    const initNow = engine.getWireInit(1, t0 + 1000);
    expect(initNow.q).toBe(1);
    expect(initNow.c).toEqual([0, 0, 0, 0, 0, 0, 1, 0]);

    // Advance 24h + 1 bucket -> old bucket expires cleanly
    const tExpired = t0 + (ROLLING_WINDOW_BUCKETS + 1) * BUCKET_MS;
    const initExpired = engine.getWireInit(1, tExpired);
    expect(initExpired.q).toBe(0);
    expect(initExpired.c).toBeUndefined();
  });
});
