import {
  ACTOR_SIGNALS_MAX,
  BUCKET_MS,
  ENRICH_IP_MAX_IN_WINDOW,
  ENRICH_IP_WINDOW_MS,
  HITS_IP_MAX_IN_WINDOW,
  HITS_IP_WINDOW_MS,
  MAX_HITS_PER_FRAME,
  MAX_TICK_EVENTS,
  PRESS_IP_MAX_IN_WINDOW,
  PRESS_IP_WINDOW_MS,
  PRESS_SOCKET_COOLDOWN_MS,
  RECENT_EVENTS_STORED_LIMIT,
  RECENT_EVENTS_WIRE_LIMIT,
  ROLLING_WINDOW_BUCKETS,
  SIGNAL_MERGE_WINDOW_MS,
} from '../src/config';
import {
  CULPRIT_TO_INDEX,
  SPECIFIC_CULPRITS,
  type SignalMilestone,
  type SpecificCulpritId,
  type TickerEvent,
  type WireInitMessage,
  type WireTickMessage,
  encodeWireEvent,
  encodeWireInit,
  isValidCulprit,
  isValidMilestone,
} from '../src/types/protocol';

export interface ActorSignalRecord {
  eventId: string;
  location: string;
  culprit: SpecificCulpritId | null;
  culpritBucketId: number | null;
  milestone: SignalMilestone | null;
  ts: number;
}

export interface SocketSignalState {
  location: string;
  lastPressAt: number;
  lastEventId: string | null;
  lastCulprit: SpecificCulpritId | null;
  lastCulpritBucketId: number | null;
  lastMilestone: SignalMilestone | null;
}

export interface HydratedHubData {
  pressBuckets: Array<{ bucketId: number; count: number }>;
  culpritBuckets: Array<{ bucketId: number; culprit: string; count: number }>;
  recentEvents: Array<{
    id: string;
    location: string;
    culprit: string | null;
    milestone: string | null;
    actorKey: string | null;
    bucketId: number | null;
    ts: number;
  }>;
  lastSignalAt: number | null;
  eventSeq: number;
  allTimePresses?: number;
}

export interface SqlFlushBatch {
  pressBuckets: Array<{ bucketId: number; count: number }>;
  culpritBuckets: Array<{ bucketId: number; culprit: SpecificCulpritId; count: number }>;
  lastSignalAt: number | null;
  updateLastSignalAt: boolean;
  allTimePresses: number | null;
  eventSeq: number | null;
  recentEvents: Array<{ event: TickerEvent; actorKey: string | null; bucketId: number | null }> | null;
}

const MILESTONE_RANK: Record<SignalMilestone, number> = {
  'desk-shattered': 1,
  'button-broken': 2,
  'rage-pressed-100': 3,
  'button-resigned-300': 4,
};

export function mergeMilestone(
  existing: SignalMilestone | null,
  incoming: SignalMilestone | null,
): SignalMilestone | null {
  if (!existing) return incoming;
  if (!incoming) return existing;
  return MILESTONE_RANK[incoming] > MILESTONE_RANK[existing] ? incoming : existing;
}

export function toActorKey(ipHash: string): string {
  return ipHash.slice(0, 16);
}

function eventPriority(ev: TickerEvent): number {
  let score = 0;
  if (ev.milestone === 'button-resigned-300') score += 500;
  else if (ev.milestone === 'rage-pressed-100') score += 400;
  else if (ev.milestone === 'button-broken') score += 300;
  else if (ev.milestone === 'desk-shattered') score += 200;
  if (ev.culprit && ev.culprit !== 'general') score += 100;
  return score;
}

function countsEqual(a: readonly number[], b: readonly number[] | null): boolean {
  if (!b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

interface StoredRecentEntry {
  event: TickerEvent;
  actorKey: string | null;
  bucketId: number | null;
}

export class HubEngine {
  private readonly pressBuckets = new Map<number, number>();
  private readonly culpritBuckets = new Map<number, number[]>();
  private readonly culpritTotals = new Array<number>(SPECIFIC_CULPRITS.length).fill(0);
  private wantToQuit24h = 0;
  private allTimePresses = 0;
  private activeBucketId = 0;
  private lastSignalAt: number | null = null;
  private eventSeq = 0;

  private recentEntries: StoredRecentEntry[] = [];
  private readonly actorSignals = new Map<string, ActorSignalRecord>();

  private readonly pressRateByIp = new Map<string, number[]>();
  private readonly enrichRateByIp = new Map<string, number[]>();
  private readonly hitsBudgetByIp = new Map<string, Array<{ ts: number; count: number }>>();

  // Pending delta broadcast state
  private readonly pendingTickEvents = new Map<string, TickerEvent>();
  private lastBroadcastQuit24h: number | null = null;
  private lastBroadcastAllTimePresses: number | null = null;
  private lastBroadcastActiveUsers: number | null = null;
  private lastBroadcastLastSignalAt: number | null = null;
  private lastBroadcastCulpritCounts: number[] | null = null;

  // Pending batched SQLite write tracking
  private readonly dirtyPressBuckets = new Set<number>();
  private readonly dirtyCulpritBuckets = new Set<string>();
  private dirtyLastSignalAt = false;
  private dirtyAllTimePresses = false;
  private dirtyEventSeq = false;
  private dirtyRecentEvents = false;

  hydrate(data: HydratedHubData, now = Date.now()): void {
    this.pressBuckets.clear();
    this.culpritBuckets.clear();
    this.culpritTotals.fill(0);
    this.wantToQuit24h = 0;
    this.recentEntries = [];
    this.actorSignals.clear();

    const currentBucket = Math.floor(now / BUCKET_MS);
    const minBucketExclusive = currentBucket - ROLLING_WINDOW_BUCKETS;
    this.activeBucketId = currentBucket;

    for (const row of data.pressBuckets) {
      if (row.bucketId > minBucketExclusive && row.count > 0) {
        this.pressBuckets.set(row.bucketId, row.count);
        this.wantToQuit24h += row.count;
      }
    }

    for (const row of data.culpritBuckets) {
      if (row.bucketId <= minBucketExclusive || row.count <= 0) continue;
      if (!isValidCulprit(row.culprit) || row.culprit === 'general') continue;
      const idx = CULPRIT_TO_INDEX[row.culprit];
      let arr = this.culpritBuckets.get(row.bucketId);
      if (!arr) {
        arr = new Array<number>(SPECIFIC_CULPRITS.length).fill(0);
        this.culpritBuckets.set(row.bucketId, arr);
      }
      arr[idx] += row.count;
      this.culpritTotals[idx] += row.count;
    }

    const hydratedAllTime = Math.max(0, Math.floor(data.allTimePresses ?? 0));
    this.allTimePresses = Math.max(hydratedAllTime, this.wantToQuit24h);
    this.lastSignalAt = data.lastSignalAt;
    this.eventSeq = Math.max(0, Math.floor(data.eventSeq));

    // Hydrate recent events (expected newest-first) and seed actorSignals for recent actors
    for (const row of data.recentEvents.slice(0, RECENT_EVENTS_STORED_LIMIT)) {
      const culprit: SpecificCulpritId | null =
        isValidCulprit(row.culprit) && row.culprit !== 'general' ? row.culprit : null;
      const milestone: SignalMilestone | null = isValidMilestone(row.milestone)
        ? row.milestone
        : null;
      const event: TickerEvent = {
        id: row.id,
        kind: 'press',
        location: row.location,
        culprit,
        ...(milestone ? { milestone } : {}),
        ts: row.ts,
      };
      this.recentEntries.push({
        event,
        actorKey: row.actorKey,
        bucketId: row.bucketId,
      });

      if (
        row.actorKey &&
        now - row.ts <= SIGNAL_MERGE_WINDOW_MS &&
        !this.actorSignals.has(row.actorKey)
      ) {
        this.setActorSignal(row.actorKey, {
          eventId: row.id,
          location: row.location,
          culprit,
          culpritBucketId: row.bucketId,
          milestone,
          ts: row.ts,
        });
      }
    }

    // Seed broadcast baseline from hydrated state so post-hibernation ticks only emit true deltas
    this.lastBroadcastQuit24h = this.wantToQuit24h;
    this.lastBroadcastAllTimePresses = this.allTimePresses;
    this.lastBroadcastLastSignalAt = this.lastSignalAt;
    this.lastBroadcastCulpritCounts = [...this.culpritTotals];
  }

  ensureWindowCurrent(now: number): void {
    const currentBucket = Math.floor(now / BUCKET_MS);
    if (currentBucket <= this.activeBucketId) return;

    this.activeBucketId = currentBucket;
    const minBucketExclusive = currentBucket - ROLLING_WINDOW_BUCKETS;

    let totalPress = 0;
    for (const [bucketId, count] of this.pressBuckets) {
      if (bucketId <= minBucketExclusive) {
        this.pressBuckets.delete(bucketId);
      } else {
        totalPress += count;
      }
    }
    this.wantToQuit24h = totalPress;

    this.culpritTotals.fill(0);
    for (const [bucketId, counts] of this.culpritBuckets) {
      if (bucketId <= minBucketExclusive) {
        this.culpritBuckets.delete(bucketId);
      } else {
        for (let i = 0; i < SPECIFIC_CULPRITS.length; i++) {
          this.culpritTotals[i] += counts[i];
        }
      }
    }
  }

  private setActorSignal(actorKey: string, record: ActorSignalRecord): void {
    if (this.actorSignals.has(actorKey)) {
      this.actorSignals.delete(actorKey);
    }
    this.actorSignals.set(actorKey, record);
    while (this.actorSignals.size > ACTOR_SIGNALS_MAX) {
      const oldestKey = this.actorSignals.keys().next().value;
      if (oldestKey === undefined) break;
      this.actorSignals.delete(oldestKey);
    }
  }

  private getActorSignal(
    actorKey: string,
    now: number,
    socketState?: SocketSignalState,
  ): ActorSignalRecord | null {
    const existing = this.actorSignals.get(actorKey);
    if (existing) {
      if (now - existing.ts <= SIGNAL_MERGE_WINDOW_MS) {
        // Refresh LRU position
        this.actorSignals.delete(actorKey);
        this.actorSignals.set(actorKey, existing);
        return existing;
      }
      this.actorSignals.delete(actorKey);
    }

    // Fallback to persisted WebSocket attachment state (survives DO hibernation)
    if (
      socketState &&
      socketState.lastEventId &&
      socketState.lastPressAt > 0 &&
      now - socketState.lastPressAt <= SIGNAL_MERGE_WINDOW_MS
    ) {
      const restored: ActorSignalRecord = {
        eventId: socketState.lastEventId,
        location: socketState.location,
        culprit: socketState.lastCulprit,
        culpritBucketId: socketState.lastCulpritBucketId,
        milestone: socketState.lastMilestone,
        ts: socketState.lastPressAt,
      };
      this.setActorSignal(actorKey, restored);
      return restored;
    }

    return null;
  }

  private checkAndRecordIpWindow(
    map: Map<string, number[]>,
    ipHash: string,
    now: number,
    windowMs: number,
    maxInWindow: number,
  ): boolean {
    const cutoff = now - windowMs;
    const prev = map.get(ipHash);
    const active = prev ? prev.filter((ts) => ts > cutoff) : [];

    if (active.length >= maxInWindow) {
      map.set(ipHash, active);
      return false;
    }

    active.push(now);
    map.set(ipHash, active);

    if (map.size > 4096) {
      for (const [key, timestamps] of map) {
        const fresh = timestamps.filter((ts) => ts > cutoff);
        if (fresh.length === 0) map.delete(key);
        else map.set(key, fresh);
      }
    }

    return true;
  }

  private consumeHitsBudget(ipHash: string, requestedHits: number, now: number): number {
    const safeRequested = Math.max(0, Math.floor(requestedHits));
    if (safeRequested === 0) return 0;

    const cutoff = now - HITS_IP_WINDOW_MS;
    const prev = this.hitsBudgetByIp.get(ipHash);
    const active = prev ? prev.filter((entry) => entry.ts > cutoff) : [];

    let used = 0;
    for (const entry of active) {
      used += entry.count;
    }

    const remaining = Math.max(0, HITS_IP_MAX_IN_WINDOW - used);
    const granted = Math.min(safeRequested, remaining);
    if (granted > 0) {
      active.push({ ts: now, count: granted });
    }

    if (active.length > 0) {
      this.hitsBudgetByIp.set(ipHash, active);
    } else {
      this.hitsBudgetByIp.delete(ipHash);
    }

    if (this.hitsBudgetByIp.size > 4096) {
      for (const [key, entries] of this.hitsBudgetByIp) {
        const fresh = entries.filter((entry) => entry.ts > cutoff);
        if (fresh.length === 0) this.hitsBudgetByIp.delete(key);
        else this.hitsBudgetByIp.set(key, fresh);
      }
    }

    return granted;
  }

  private creditAllTimeHits(ipHash: string, requestedHits: number, now: number): number {
    const capped = Math.min(MAX_HITS_PER_FRAME, Math.max(0, Math.floor(requestedHits)));
    if (capped === 0) return 0;
    const granted = this.consumeHitsBudget(ipHash, capped, now);
    if (granted > 0) {
      this.allTimePresses += granted;
      this.dirtyAllTimePresses = true;
    }
    return granted;
  }

  private applyCulpritVote(
    prevCulprit: SpecificCulpritId | null,
    prevBucketId: number | null,
    nextCulprit: SpecificCulpritId | null,
    currentBucket: number,
  ): number | null {
    if (!nextCulprit) {
      return prevBucketId;
    }
    if (prevCulprit === nextCulprit) {
      return prevBucketId ?? currentBucket;
    }

    const minActiveBucketExclusive = currentBucket - ROLLING_WINDOW_BUCKETS;

    if (prevCulprit && prevBucketId !== null) {
      const prevIdx = CULPRIT_TO_INDEX[prevCulprit];
      const prevCounts = this.culpritBuckets.get(prevBucketId);
      if (prevCounts && prevCounts[prevIdx] > 0) {
        prevCounts[prevIdx] -= 1;
        if (prevBucketId > minActiveBucketExclusive) {
          this.culpritTotals[prevIdx] = Math.max(0, this.culpritTotals[prevIdx] - 1);
        }
        this.dirtyCulpritBuckets.add(`${prevBucketId}:${prevIdx}`);
      }
    }

    const targetBucket =
      prevCulprit && prevBucketId !== null && prevBucketId > minActiveBucketExclusive
        ? prevBucketId
        : currentBucket;

    const nextIdx = CULPRIT_TO_INDEX[nextCulprit];
    let targetCounts = this.culpritBuckets.get(targetBucket);
    if (!targetCounts) {
      targetCounts = new Array<number>(SPECIFIC_CULPRITS.length).fill(0);
      this.culpritBuckets.set(targetBucket, targetCounts);
    }
    targetCounts[nextIdx] += 1;
    if (targetBucket > minActiveBucketExclusive) {
      this.culpritTotals[nextIdx] += 1;
    }
    this.dirtyCulpritBuckets.add(`${targetBucket}:${nextIdx}`);

    return targetBucket;
  }

  private upsertRecentEvent(
    event: TickerEvent,
    actorKey: string | null,
    bucketId: number | null,
  ): void {
    const rest = this.recentEntries.filter((entry) => entry.event.id !== event.id);
    this.recentEntries = [{ event, actorKey, bucketId }, ...rest].slice(
      0,
      RECENT_EVENTS_STORED_LIMIT,
    );
    this.dirtyRecentEvents = true;
    this.pendingTickEvents.set(event.id, event);
  }

  recordPress(params: {
    location: string;
    culprit: SpecificCulpritId | null;
    milestone?: SignalMilestone | null;
    hits?: number;
    ipHash: string;
    now?: number;
    socketState?: SocketSignalState;
  }): {
    accepted: boolean;
    hitsAccepted: number;
    event?: TickerEvent;
    actorRecord?: ActorSignalRecord;
  } {
    const now = params.now ?? Date.now();
    this.ensureWindowCurrent(now);
    const requestedHits =
      params.hits === undefined
        ? 1
        : Math.min(MAX_HITS_PER_FRAME, Math.max(1, Math.floor(params.hits)));

    if (params.socketState) {
      if (now - params.socketState.lastPressAt < PRESS_SOCKET_COOLDOWN_MS) {
        const hitsAccepted = this.creditAllTimeHits(params.ipHash, requestedHits, now);
        return { accepted: false, hitsAccepted };
      }
    }

    if (
      !this.checkAndRecordIpWindow(
        this.pressRateByIp,
        params.ipHash,
        now,
        PRESS_IP_WINDOW_MS,
        PRESS_IP_MAX_IN_WINDOW,
      )
    ) {
      const hitsAccepted = this.creditAllTimeHits(params.ipHash, requestedHits, now);
      return { accepted: false, hitsAccepted };
    }

    const currentBucket = Math.floor(now / BUCKET_MS);
    const nextBucketCount = (this.pressBuckets.get(currentBucket) ?? 0) + 1;
    this.pressBuckets.set(currentBucket, nextBucketCount);
    this.wantToQuit24h += 1;
    const budgetGranted = this.consumeHitsBudget(params.ipHash, requestedHits, now);
    const hitsAccepted = Math.max(1, budgetGranted);
    const nextAllTime = Math.max(this.wantToQuit24h, this.allTimePresses + hitsAccepted);
    if (nextAllTime !== this.allTimePresses) {
      this.allTimePresses = nextAllTime;
      this.dirtyAllTimePresses = true;
    }
    this.dirtyPressBuckets.add(currentBucket);

    this.lastSignalAt = now;
    this.dirtyLastSignalAt = true;

    const actorKey = toActorKey(params.ipHash);
    const incomingCulprit = params.culprit ?? null;
    const incomingMilestone = params.milestone ?? null;
    const existing = this.getActorSignal(actorKey, now, params.socketState);

    let event: TickerEvent;
    let actorRecord: ActorSignalRecord;

    if (existing) {
      const mergedCulprit = incomingCulprit ?? existing.culprit;
      const mergedMilestone = mergeMilestone(existing.milestone, incomingMilestone);
      const voteBucket = this.applyCulpritVote(
        existing.culprit,
        existing.culpritBucketId,
        mergedCulprit,
        currentBucket,
      );

      event = {
        id: existing.eventId,
        kind: 'press',
        location: params.location,
        culprit: mergedCulprit,
        ...(mergedMilestone ? { milestone: mergedMilestone } : {}),
        ts: now,
      };
      actorRecord = {
        eventId: event.id,
        location: params.location,
        culprit: mergedCulprit,
        culpritBucketId: voteBucket,
        milestone: mergedMilestone,
        ts: now,
      };
    } else {
      this.eventSeq += 1;
      this.dirtyEventSeq = true;
      const id = this.eventSeq.toString(36);
      const voteBucket = this.applyCulpritVote(null, null, incomingCulprit, currentBucket);

      event = {
        id,
        kind: 'press',
        location: params.location,
        culprit: incomingCulprit,
        ...(incomingMilestone ? { milestone: incomingMilestone } : {}),
        ts: now,
      };
      actorRecord = {
        eventId: id,
        location: params.location,
        culprit: incomingCulprit,
        culpritBucketId: voteBucket,
        milestone: incomingMilestone,
        ts: now,
      };
    }

    this.setActorSignal(actorKey, actorRecord);
    this.upsertRecentEvent(event, actorKey, actorRecord.culpritBucketId);

    return { accepted: true, hitsAccepted, event, actorRecord };
  }

  recordEnrich(params: {
    culprit: SpecificCulpritId | null;
    milestone: SignalMilestone | null;
    hits?: number;
    ipHash: string;
    now?: number;
    socketState?: SocketSignalState;
  }): {
    accepted: boolean;
    hitsAccepted: number;
    event?: TickerEvent;
    actorRecord?: ActorSignalRecord;
  } {
    const now = params.now ?? Date.now();
    this.ensureWindowCurrent(now);

    // Raw hit counts are credited independently of enrichment cooldowns/windows
    // and never touch recent_events, culprit tallies, or lastSignalAt.
    const hitsAccepted =
      params.hits && params.hits > 0
        ? this.creditAllTimeHits(params.ipHash, params.hits, now)
        : 0;

    const incomingCulprit = params.culprit ?? null;
    const incomingMilestone = params.milestone ?? null;
    if (!incomingCulprit && !incomingMilestone) {
      return { accepted: false, hitsAccepted };
    }

    if (
      !this.checkAndRecordIpWindow(
        this.enrichRateByIp,
        params.ipHash,
        now,
        ENRICH_IP_WINDOW_MS,
        ENRICH_IP_MAX_IN_WINDOW,
      )
    ) {
      return { accepted: false, hitsAccepted };
    }

    const actorKey = toActorKey(params.ipHash);
    const existing = this.getActorSignal(actorKey, now, params.socketState);
    if (!existing) {
      return { accepted: false, hitsAccepted };
    }

    const nextCulprit = incomingCulprit ?? existing.culprit;
    const nextMilestone = mergeMilestone(existing.milestone, incomingMilestone);
    if (nextCulprit === existing.culprit && nextMilestone === existing.milestone) {
      return { accepted: false, hitsAccepted };
    }

    const currentBucket = Math.floor(now / BUCKET_MS);
    const voteBucket = this.applyCulpritVote(
      existing.culprit,
      existing.culpritBucketId,
      nextCulprit,
      currentBucket,
    );

    this.lastSignalAt = now;
    this.dirtyLastSignalAt = true;

    const event: TickerEvent = {
      id: existing.eventId,
      kind: 'press',
      location: existing.location,
      culprit: nextCulprit,
      ...(nextMilestone ? { milestone: nextMilestone } : {}),
      ts: now,
    };
    const actorRecord: ActorSignalRecord = {
      eventId: existing.eventId,
      location: existing.location,
      culprit: nextCulprit,
      culpritBucketId: voteBucket,
      milestone: nextMilestone,
      ts: now,
    };

    this.setActorSignal(actorKey, actorRecord);
    this.upsertRecentEvent(event, actorKey, voteBucket);

    return { accepted: true, hitsAccepted, event, actorRecord };
  }

  getWireInit(activeUsers: number | null, now = Date.now()): WireInitMessage {
    this.ensureWindowCurrent(now);
    const events = this.recentEntries
      .slice(0, RECENT_EVENTS_WIRE_LIMIT)
      .map((entry) => entry.event);
    return encodeWireInit(
      {
        wantToQuit24h: this.wantToQuit24h,
        allTimePresses: this.allTimePresses,
        activeUsers,
        lastSignalAt: this.lastSignalAt,
        recentEvents: events,
        culpritCounts: this.culpritTotals,
      },
      now,
    );
  }

  /** Sync broadcast baseline when the sole connected socket just received init */
  syncBroadcastBaseline(activeUsers: number | null): void {
    this.lastBroadcastQuit24h = this.wantToQuit24h;
    this.lastBroadcastAllTimePresses = this.allTimePresses;
    this.lastBroadcastActiveUsers = activeUsers;
    this.lastBroadcastLastSignalAt = this.lastSignalAt;
    this.lastBroadcastCulpritCounts = [...this.culpritTotals];
    this.pendingTickEvents.clear();
  }

  hasUrgentPendingBroadcast(activeUsers: number | null, now = Date.now()): boolean {
    this.ensureWindowCurrent(now);
    if (this.pendingTickEvents.size > 0) return true;
    if (this.wantToQuit24h !== this.lastBroadcastQuit24h) return true;
    if (activeUsers !== this.lastBroadcastActiveUsers) return true;
    if (this.lastSignalAt !== this.lastBroadcastLastSignalAt) return true;
    if (!countsEqual(this.culpritTotals, this.lastBroadcastCulpritCounts)) return true;
    return false;
  }

  hasPendingBroadcast(activeUsers: number | null, now = Date.now()): boolean {
    if (this.hasUrgentPendingBroadcast(activeUsers, now)) return true;
    return this.allTimePresses !== this.lastBroadcastAllTimePresses;
  }

  buildTickDelta(activeUsers: number | null, now = Date.now()): WireTickMessage | null {
    this.ensureWindowCurrent(now);

    const tick: WireTickMessage = { t: 'd' };
    let hasChanges = false;

    if (this.wantToQuit24h !== this.lastBroadcastQuit24h) {
      tick.q = this.wantToQuit24h;
      this.lastBroadcastQuit24h = this.wantToQuit24h;
      hasChanges = true;
    }

    if (this.allTimePresses !== this.lastBroadcastAllTimePresses) {
      tick.a = this.allTimePresses;
      this.lastBroadcastAllTimePresses = this.allTimePresses;
      hasChanges = true;
    }

    if (activeUsers !== this.lastBroadcastActiveUsers) {
      tick.u = activeUsers;
      this.lastBroadcastActiveUsers = activeUsers;
      hasChanges = true;
    }

    if (this.lastSignalAt !== null && this.lastSignalAt !== this.lastBroadcastLastSignalAt) {
      tick.l = Math.max(0, Math.round((now - this.lastSignalAt) / 1000));
      this.lastBroadcastLastSignalAt = this.lastSignalAt;
      hasChanges = true;
    }

    if (this.pendingTickEvents.size > 0) {
      const candidates = [...this.pendingTickEvents.values()];
      candidates.sort((a, b) => eventPriority(b) - eventPriority(a) || b.ts - a.ts);
      const selected = candidates.slice(0, MAX_TICK_EVENTS);
      // Present newest-first
      selected.sort((a, b) => b.ts - a.ts);
      tick.e = selected.map((ev) => encodeWireEvent(ev, now, false));
      this.pendingTickEvents.clear();
      hasChanges = true;
    }

    if (!countsEqual(this.culpritTotals, this.lastBroadcastCulpritCounts)) {
      tick.c = [...this.culpritTotals];
      this.lastBroadcastCulpritCounts = [...this.culpritTotals];
      hasChanges = true;
    }

    return hasChanges ? tick : null;
  }

  hasDirtySqlWrites(): boolean {
    return (
      this.dirtyPressBuckets.size > 0 ||
      this.dirtyCulpritBuckets.size > 0 ||
      this.dirtyLastSignalAt ||
      this.dirtyAllTimePresses ||
      this.dirtyEventSeq ||
      this.dirtyRecentEvents
    );
  }

  drainSqlFlushBatch(): SqlFlushBatch | null {
    if (!this.hasDirtySqlWrites()) return null;

    const pressBuckets: Array<{ bucketId: number; count: number }> = [];
    for (const bucketId of this.dirtyPressBuckets) {
      pressBuckets.push({
        bucketId,
        count: this.pressBuckets.get(bucketId) ?? 0,
      });
    }
    this.dirtyPressBuckets.clear();

    const culpritBuckets: Array<{
      bucketId: number;
      culprit: SpecificCulpritId;
      count: number;
    }> = [];
    for (const key of this.dirtyCulpritBuckets) {
      const [bucketStr, idxStr] = key.split(':');
      const bucketId = Number(bucketStr);
      const idx = Number(idxStr);
      const culprit = SPECIFIC_CULPRITS[idx];
      if (!culprit) continue;
      const counts = this.culpritBuckets.get(bucketId);
      culpritBuckets.push({
        bucketId,
        culprit,
        count: counts ? counts[idx] : 0,
      });
    }
    this.dirtyCulpritBuckets.clear();

    const updateLastSignalAt = this.dirtyLastSignalAt;
    this.dirtyLastSignalAt = false;

    const allTimePresses = this.dirtyAllTimePresses ? this.allTimePresses : null;
    this.dirtyAllTimePresses = false;

    const eventSeq = this.dirtyEventSeq ? this.eventSeq : null;
    this.dirtyEventSeq = false;

    const recentEvents = this.dirtyRecentEvents
      ? this.recentEntries.map((entry) => ({
          event: entry.event,
          actorKey: entry.actorKey,
          bucketId: entry.bucketId,
        }))
      : null;
    this.dirtyRecentEvents = false;

    return {
      pressBuckets,
      culpritBuckets,
      lastSignalAt: this.lastSignalAt,
      updateLastSignalAt,
      allTimePresses,
      eventSeq,
      recentEvents,
    };
  }
}
