import { describe, expect, it } from 'vitest';
import {
  BUCKET_MS,
  HITS_IP_MAX_IN_WINDOW,
  MAX_HITS_PER_FRAME,
  ROLLING_WINDOW_BUCKETS,
  getAdaptiveTickMs,
} from '../config';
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
      a: 1,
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
      a: 1,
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
    expect(batch!.allTimePresses).toBe(25);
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
    expect(initNow.a).toBe(1);
    expect(initNow.c).toEqual([0, 0, 0, 0, 0, 0, 1, 0]);

    // Advance 24h + 1 bucket -> old bucket expires cleanly, all-time presses persist
    const tExpired = t0 + (ROLLING_WINDOW_BUCKETS + 1) * BUCKET_MS;
    const initExpired = engine.getWireInit(null, tExpired);
    expect(initExpired.q).toBe(0);
    expect(initExpired.a).toBe(1);
    expect(initExpired.u).toBeUndefined();
    expect(initExpired.c).toBeUndefined();
  });

  it('emits u: null when visible activeUsers drops below threshold and stays silent below threshold', () => {
    const engine = new HubEngine();
    const t0 = 1_700_000_000_000;
    engine.hydrate(
      {
        pressBuckets: [],
        culpritBuckets: [],
        recentEvents: [],
        lastSignalAt: null,
        eventSeq: 0,
        allTimePresses: 120,
      },
      t0,
    );

    engine.syncBroadcastBaseline(null);
    expect(engine.buildTickDelta(null, t0 + 500)).toBeNull();
    expect(engine.buildTickDelta(3, t0 + 1000)).toEqual({ t: 'd', u: 3 });
    expect(engine.buildTickDelta(null, t0 + 1500)).toEqual({ t: 'd', u: null });
    expect(engine.buildTickDelta(null, t0 + 2000)).toBeNull();
  });

  it('preserves hydrated allTimePresses even when rolling 24h buckets are empty', () => {
    const engine = new HubEngine();
    const t0 = 1_700_000_000_000;
    engine.hydrate(
      {
        pressBuckets: [],
        culpritBuckets: [],
        recentEvents: [],
        lastSignalAt: t0 - 36 * 60 * 60 * 1000,
        eventSeq: 50,
        allTimePresses: 50,
      },
      t0,
    );
    expect(engine.getWireInit(null, t0)).toMatchObject({ q: 0, a: 50 });

    engine.recordPress({
      location: 'Osaka',
      culprit: null,
      ipHash: 'osaka-user-000001',
      now: t0 + 100,
    });
    expect(engine.getWireInit(null, t0 + 200)).toMatchObject({ q: 1, a: 51 });
    expect(engine.drainSqlFlushBatch()?.allTimePresses).toBe(51);
  });

  it('batches raw hits onto press and hits-only enrich without urgent broadcasts or ticker churn', () => {
    const engine = new HubEngine();
    const t0 = 1_700_000_000_000;
    engine.hydrate(
      { pressBuckets: [], culpritBuckets: [], recentEvents: [], lastSignalAt: null, eventSeq: 0 },
      t0,
    );
    engine.syncBroadcastBaseline(2);

    // 40-click sitting flushed in 1 press call -> q += 1, a += 40
    const press = engine.recordPress({
      location: 'Tokyo',
      culprit: 'pointless-meeting',
      milestone: 'desk-shattered',
      hits: 40,
      ipHash: 'tokyo-actor-000001',
      now: t0 + 100,
    });
    expect(press.accepted).toBe(true);
    expect(press.hitsAccepted).toBe(40);
    expect(engine.buildTickDelta(2, t0 + 600)).toEqual({
      t: 'd',
      q: 1,
      a: 40,
      l: 1,
      e: [['1', 'Tokyo', 0, 1]],
      c: [1, 0, 0, 0, 0, 0, 0, 0],
    });
    expect(engine.drainSqlFlushBatch()?.allTimePresses).toBe(40);

    // Hits-only follow-up enrich (no culprit, no milestone) -> updates ONLY a, non-urgent
    const hitsOnly = engine.recordEnrich({
      culprit: null,
      milestone: null,
      hits: 30,
      ipHash: 'tokyo-actor-000001',
      now: t0 + 1_000,
    });
    expect(hitsOnly.accepted).toBe(false);
    expect(hitsOnly.hitsAccepted).toBe(30);
    expect(engine.hasUrgentPendingBroadcast(2, t0 + 1_000)).toBe(false);
    expect(engine.hasPendingBroadcast(2, t0 + 1_000)).toBe(true);
    expect(engine.buildTickDelta(2, t0 + 11_000)).toEqual({ t: 'd', a: 70 });
    expect(engine.drainSqlFlushBatch()?.allTimePresses).toBe(70);

    // Cooldown-blocked press still credits raw hits up to IP budget without bumping q
    const cooldownPress = engine.recordPress({
      location: 'Tokyo',
      culprit: null,
      hits: 15,
      ipHash: 'tokyo-actor-000001',
      now: t0 + 2_000,
      socketState: {
        location: 'Tokyo',
        lastPressAt: t0 + 100,
        lastEventId: press.actorRecord!.eventId,
        lastCulprit: press.actorRecord!.culprit,
        lastCulpritBucketId: press.actorRecord!.culpritBucketId,
        lastMilestone: press.actorRecord!.milestone,
      },
    });
    expect(cooldownPress.accepted).toBe(false);
    expect(cooldownPress.hitsAccepted).toBe(15);
    expect(engine.getWireInit(2, t0 + 2_000)).toMatchObject({ q: 1, a: 85 });
  });

  it('caps batched hits per frame and per IP window while maintaining a >= q invariant', () => {
    const engine = new HubEngine();
    const t0 = 1_700_000_000_000;
    engine.hydrate(
      { pressBuckets: [], culpritBuckets: [], recentEvents: [], lastSignalAt: null, eventSeq: 0 },
      t0,
    );

    const ip = 'spam-ip-0000000001';
    // Oversized single frame clamped to MAX_HITS_PER_FRAME (200)
    expect(engine.recordEnrich({ culprit: null, milestone: null, hits: 9999, ipHash: ip, now: t0 }).hitsAccepted).toBe(
      MAX_HITS_PER_FRAME,
    );
    expect(engine.recordEnrich({ culprit: null, milestone: null, hits: 200, ipHash: ip, now: t0 + 10 }).hitsAccepted).toBe(
      200,
    );
    // Remaining budget is 100 (500 - 400)
    expect(engine.recordEnrich({ culprit: null, milestone: null, hits: 200, ipHash: ip, now: t0 + 20 }).hitsAccepted).toBe(
      HITS_IP_MAX_IN_WINDOW - 400,
    );
    // Budget exhausted -> 0 raw hits credited on hits-only enrich
    expect(engine.recordEnrich({ culprit: null, milestone: null, hits: 50, ipHash: ip, now: t0 + 30 }).hitsAccepted).toBe(
      0,
    );
    expect(engine.getWireInit(null, t0 + 40)).toMatchObject({ q: 0, a: HITS_IP_MAX_IN_WINDOW });

    // Even with IP hit budget exhausted, an accepted 24h quit press MUST still credit at least +1 to allTimePresses (Δa >= Δq)
    const acceptedPress = engine.recordPress({
      location: 'Tokyo',
      culprit: null,
      hits: 10,
      ipHash: ip,
      now: t0 + 50,
    });
    expect(acceptedPress.accepted).toBe(true);
    expect(acceptedPress.hitsAccepted).toBe(1);
    expect(engine.getWireInit(null, t0 + 60)).toMatchObject({
      q: 1,
      a: HITS_IP_MAX_IN_WINDOW + 1,
    });
  });

  it('ranks rage-pressed-100 above button-broken and encodes milestone index 3 on wire', () => {
    const engine = new HubEngine();
    const t0 = 1_700_000_000_000;
    engine.hydrate(
      { pressBuckets: [], culpritBuckets: [], recentEvents: [], lastSignalAt: null, eventSeq: 0 },
      t0,
    );
    engine.syncBroadcastBaseline(5);

    const ipHash = 'rage-100-actor-00001';
    const press = engine.recordPress({
      location: 'Tokyo',
      culprit: 'no-raise',
      milestone: 'button-broken',
      ipHash,
      now: t0,
    });
    expect(press.accepted).toBe(true);
    engine.buildTickDelta(5, t0 + 500);

    const enrich100 = engine.recordEnrich({
      culprit: null,
      milestone: 'rage-pressed-100',
      ipHash,
      now: t0 + 2_000,
    });
    expect(enrich100.accepted).toBe(true);
    expect(enrich100.event?.milestone).toBe('rage-pressed-100');

    const delta = engine.buildTickDelta(5, t0 + 2_500);
    expect(delta?.e).toEqual([[press.event!.id, 'Tokyo', 4, 3]]);

    // Lower-ranked milestone cannot overwrite rage-pressed-100
    const downgrade = engine.recordEnrich({
      culprit: null,
      milestone: 'desk-shattered',
      ipHash,
      now: t0 + 3_000,
    });
    expect(downgrade.accepted).toBe(false);

    // 300x button-resigned-300 ranks above rage-pressed-100 and encodes index 4
    const enrich300 = engine.recordEnrich({
      culprit: null,
      milestone: 'button-resigned-300',
      ipHash,
      now: t0 + 4_000,
    });
    expect(enrich300.accepted).toBe(true);
    expect(enrich300.event?.milestone).toBe('button-resigned-300');
    const delta300 = engine.buildTickDelta(5, t0 + 4_500);
    expect(delta300?.e).toEqual([[press.event!.id, 'Tokyo', 4, 4]]);
  });
});
