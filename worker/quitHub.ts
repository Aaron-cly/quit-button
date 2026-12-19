import { DurableObject } from 'cloudflare:workers';
import {
  ALL_TIME_ONLY_TICK_MS,
  BUCKET_MS,
  MAX_HITS_PER_FRAME,
  MAX_PAYLOAD_BYTES,
  PRESENCE_THRESHOLD,
  PRUNE_AFTER_BUCKETS,
  RECENT_EVENTS_STORED_LIMIT,
  ROLLING_WINDOW_BUCKETS,
  getAdaptiveTickMs,
} from '../src/config';
import {
  HEARTBEAT_PING,
  HEARTBEAT_PONG,
  type SignalMilestone,
  type SpecificCulpritId,
  encodeWireEvent,
  parseInboundCulprit,
  parseInboundHits,
  parseInboundMilestone,
} from '../src/types/protocol';
import { AlarmScheduler } from './alarmScheduler';
import { HubEngine, type SocketSignalState } from './hubState';

interface SocketAttachment extends SocketSignalState {
  ipHash: string;
}

const FALLBACK_LOCATIONS = [
  'an open-plan office',
  'a Slack huddle',
  'a quiet cubicle',
  'somewhere nearby',
] as const;

const COUNTRY_NAMES: Record<string, string> = {
  US: 'the US',
  GB: 'the UK',
  CA: 'Canada',
  AU: 'Australia',
  DE: 'Germany',
  FR: 'France',
  NL: 'the Netherlands',
  SE: 'Sweden',
  NO: 'Norway',
  DK: 'Denmark',
  IE: 'Ireland',
  CH: 'Switzerland',
  ES: 'Spain',
  IT: 'Italy',
  PT: 'Portugal',
  PL: 'Poland',
  JP: 'Japan',
  KR: 'South Korea',
  SG: 'Singapore',
  IN: 'India',
  NZ: 'New Zealand',
  BR: 'Brazil',
  MX: 'Mexico',
  TW: 'Taiwan',
  CN: 'China',
  HK: 'Hong Kong',
  IL: 'Israel',
};

const encoder = new TextEncoder();

function sanitizeLocation(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return null;
  return cleaned.slice(0, 32);
}

function deterministicFallback(seedHex: string): string {
  let acc = 0;
  for (let i = 0; i < Math.min(seedHex.length, 8); i++) {
    acc = (acc * 31 + seedHex.charCodeAt(i)) >>> 0;
  }
  return FALLBACK_LOCATIONS[acc % FALLBACK_LOCATIONS.length];
}

function extractLocation(request: Request, ipHash: string): string {
  const cf = (request as Request & { cf?: IncomingRequestCfProperties }).cf;
  const city = sanitizeLocation(cf?.city);
  if (city) return city;

  const countryCode = typeof cf?.country === 'string' ? cf.country.toUpperCase() : '';
  if (countryCode && COUNTRY_NAMES[countryCode]) {
    return COUNTRY_NAMES[countryCode];
  }

  return deterministicFallback(ipHash);
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

async function readBoundedText(
  request: Request,
  maxBytes: number,
): Promise<{ ok: true; text: string } | { ok: false }> {
  const contentLength = request.headers.get('Content-Length');
  if (contentLength !== null) {
    const parsedLength = Number(contentLength);
    if (Number.isFinite(parsedLength) && parsedLength > maxBytes) {
      return { ok: false };
    }
  }

  if (!request.body) {
    return { ok: true, text: '' };
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel();
        return { ok: false };
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return { ok: true, text: new TextDecoder().decode(combined) };
}

function normalizeAttachment(raw: unknown): SocketAttachment {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Partial<SocketAttachment>;
  return {
    location: typeof obj.location === 'string' ? obj.location : FALLBACK_LOCATIONS[0],
    ipHash: typeof obj.ipHash === 'string' ? obj.ipHash : 'unknown',
    lastPressAt: typeof obj.lastPressAt === 'number' ? obj.lastPressAt : 0,
    lastEventId: typeof obj.lastEventId === 'string' ? obj.lastEventId : null,
    lastCulprit: obj.lastCulprit ?? null,
    lastCulpritBucketId:
      typeof obj.lastCulpritBucketId === 'number' ? obj.lastCulpritBucketId : null,
    lastMilestone: obj.lastMilestone ?? null,
  };
}

export class QuitHubDO extends DurableObject {
  private readonly ephemeralSalt: string;
  private readonly engine = new HubEngine();
  private readonly alarmScheduler: AlarmScheduler;
  private lastPruneBucket = 0;

  constructor(ctx: DurableObjectState, env: Record<string, unknown>) {
    super(ctx, env);

    this.alarmScheduler = new AlarmScheduler({
      getAlarm: () => this.ctx.storage.getAlarm(),
      setAlarm: (scheduledTime) => this.ctx.storage.setAlarm(scheduledTime),
    });

    // Answer 1-byte heartbeat pings at the edge without waking the DO from hibernation
    this.ctx.setWebSocketAutoResponse(
      new WebSocketRequestResponsePair(HEARTBEAT_PING, HEARTBEAT_PONG),
    );

    // Ephemeral per-instance salt held strictly in RAM (never persisted)
    const saltBytes = new Uint8Array(16);
    crypto.getRandomValues(saltBytes);
    this.ephemeralSalt = Array.from(saltBytes, (b) => b.toString(16).padStart(2, '0')).join('');

    this.ctx.blockConcurrencyWhile(async () => {
      const sql = this.ctx.storage.sql;
      sql.exec(`
        CREATE TABLE IF NOT EXISTS press_buckets (
          bucket_id INTEGER PRIMARY KEY,
          count INTEGER NOT NULL
        );
      `);
      sql.exec(`
        CREATE TABLE IF NOT EXISTS culprit_buckets (
          bucket_id INTEGER NOT NULL,
          culprit TEXT NOT NULL,
          count INTEGER NOT NULL,
          PRIMARY KEY (bucket_id, culprit)
        );
      `);
      sql.exec(`
        CREATE TABLE IF NOT EXISTS meta (
          key TEXT PRIMARY KEY,
          value INTEGER NOT NULL
        );
      `);
      sql.exec(`
        CREATE TABLE IF NOT EXISTS recent_events (
          seq INTEGER PRIMARY KEY AUTOINCREMENT,
          id TEXT NOT NULL,
          kind TEXT NOT NULL,
          location TEXT NOT NULL,
          culprit TEXT,
          milestone TEXT,
          actor_key TEXT,
          bucket_id INTEGER,
          spice INTEGER,
          ts INTEGER NOT NULL
        );
      `);

      // Backward-compatible schema migration for existing DO SQLite databases
      const existingColumns = new Set(
        [...sql.exec<{ name: string }>('PRAGMA table_info(recent_events)')].map((col) => col.name),
      );
      if (!existingColumns.has('milestone')) {
        sql.exec('ALTER TABLE recent_events ADD COLUMN milestone TEXT;');
      }
      if (!existingColumns.has('actor_key')) {
        sql.exec('ALTER TABLE recent_events ADD COLUMN actor_key TEXT;');
      }
      if (!existingColumns.has('bucket_id')) {
        sql.exec('ALTER TABLE recent_events ADD COLUMN bucket_id INTEGER;');
      }

      // Hydrate RAM state once on DO wake/cold boot
      const now = Date.now();
      const currentBucket = Math.floor(now / BUCKET_MS);
      const minBucketExclusive = currentBucket - ROLLING_WINDOW_BUCKETS;

      const pressBuckets = [
        ...sql.exec<{ bucket_id: number; count: number }>(
          'SELECT bucket_id, count FROM press_buckets WHERE bucket_id > ?',
          minBucketExclusive,
        ),
      ].map((r) => ({ bucketId: Number(r.bucket_id), count: Number(r.count) }));

      const culpritBuckets = [
        ...sql.exec<{ bucket_id: number; culprit: string; count: number }>(
          'SELECT bucket_id, culprit, count FROM culprit_buckets WHERE bucket_id > ? AND count > 0',
          minBucketExclusive,
        ),
      ].map((r) => ({
        bucketId: Number(r.bucket_id),
        culprit: r.culprit,
        count: Number(r.count),
      }));

      const recentEvents = [
        ...sql.exec<{
          id: string;
          location: string;
          culprit: string | null;
          milestone: string | null;
          actor_key: string | null;
          bucket_id: number | null;
          ts: number;
        }>(
          `SELECT id, location, culprit, milestone, actor_key, bucket_id, ts
           FROM recent_events
           WHERE kind = 'press'
           ORDER BY seq DESC
           LIMIT ?`,
          RECENT_EVENTS_STORED_LIMIT,
        ),
      ].map((r) => ({
        id: r.id,
        location: r.location,
        culprit: r.culprit,
        milestone: r.milestone,
        actorKey: r.actor_key,
        bucketId: r.bucket_id !== null ? Number(r.bucket_id) : null,
        ts: Number(r.ts),
      }));

      const metaRows = [...sql.exec<{ key: string; value: number }>('SELECT key, value FROM meta')];
      let lastSignalAt: number | null = null;
      let storedEventSeq: number | null = null;
      let storedAllTimePresses: number | null = null;
      for (const row of metaRows) {
        if (row.key === 'last_signal_at') lastSignalAt = Number(row.value);
        if (row.key === 'event_seq') storedEventSeq = Number(row.value);
        if (row.key === 'all_time_presses') storedAllTimePresses = Number(row.value);
      }

      // Upgrade path: seed all_time_presses honestly from any stored press_buckets once
      const sumPressRow = sql
        .exec<{ total: number | null }>('SELECT COALESCE(SUM(count), 0) AS total FROM press_buckets')
        .one();
      const sumAllStoredPresses = Math.max(0, Number(sumPressRow?.total ?? 0));
      const allTimePresses = Math.max(storedAllTimePresses ?? 0, sumAllStoredPresses);
      if (storedAllTimePresses === null && sumAllStoredPresses > 0) {
        sql.exec(
          `INSERT INTO meta (key, value) VALUES ('all_time_presses', ?)
           ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
          sumAllStoredPresses,
        );
      }

      const maxSeqRow = sql
        .exec<{ max_seq: number | null }>('SELECT MAX(seq) AS max_seq FROM recent_events')
        .one();
      const maxSeq = Number(maxSeqRow?.max_seq ?? 0);
      const eventSeq = Math.max(storedEventSeq ?? 0, maxSeq);

      this.engine.hydrate(
        {
          pressBuckets,
          culpritBuckets,
          recentEvents,
          lastSignalAt,
          eventSeq,
          allTimePresses,
        },
        now,
      );
    });
  }

  private async hashIp(request: Request): Promise<string> {
    const rawIp =
      request.headers.get('CF-Connecting-IP') ??
      request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ??
      'local-dev';
    const digest = await crypto.subtle.digest(
      'SHA-256',
      encoder.encode(`${this.ephemeralSalt}:${rawIp}`),
    );
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  }

  private getRawActiveUsers(): number {
    return this.ctx.getWebSockets().length;
  }

  private getVisibleActiveUsers(): number | null {
    const count = this.getRawActiveUsers();
    return count >= PRESENCE_THRESHOLD ? count : null;
  }

  private maybePruneBuckets(currentBucket: number): void {
    if (currentBucket <= this.lastPruneBucket) return;
    this.lastPruneBucket = currentBucket;
    const cutoffBucket = currentBucket - PRUNE_AFTER_BUCKETS;
    this.ctx.storage.sql.exec('DELETE FROM press_buckets WHERE bucket_id < ?', cutoffBucket);
    this.ctx.storage.sql.exec('DELETE FROM culprit_buckets WHERE bucket_id < ?', cutoffBucket);
  }

  private flushSqlBatch(): void {
    const batch = this.engine.drainSqlFlushBatch();
    if (!batch) return;

    const sql = this.ctx.storage.sql;
    this.ctx.storage.transactionSync(() => {
      for (const row of batch.pressBuckets) {
        if (row.count > 0) {
          sql.exec(
            `INSERT INTO press_buckets (bucket_id, count) VALUES (?, ?)
             ON CONFLICT(bucket_id) DO UPDATE SET count = excluded.count`,
            row.bucketId,
            row.count,
          );
        } else {
          sql.exec('DELETE FROM press_buckets WHERE bucket_id = ?', row.bucketId);
        }
      }

      for (const row of batch.culpritBuckets) {
        if (row.count > 0) {
          sql.exec(
            `INSERT INTO culprit_buckets (bucket_id, culprit, count) VALUES (?, ?, ?)
             ON CONFLICT(bucket_id, culprit) DO UPDATE SET count = excluded.count`,
            row.bucketId,
            row.culprit,
            row.count,
          );
        } else {
          sql.exec(
            'DELETE FROM culprit_buckets WHERE bucket_id = ? AND culprit = ?',
            row.bucketId,
            row.culprit,
          );
        }
      }

      if (batch.updateLastSignalAt && batch.lastSignalAt !== null) {
        sql.exec(
          `INSERT INTO meta (key, value) VALUES ('last_signal_at', ?)
           ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
          batch.lastSignalAt,
        );
      }

      if (batch.allTimePresses !== null) {
        sql.exec(
          `INSERT INTO meta (key, value) VALUES ('all_time_presses', ?)
           ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
          batch.allTimePresses,
        );
      }

      if (batch.eventSeq !== null) {
        sql.exec(
          `INSERT INTO meta (key, value) VALUES ('event_seq', ?)
           ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
          batch.eventSeq,
        );
      }

      if (batch.recentEvents !== null) {
        sql.exec('DELETE FROM recent_events');
        // Insert oldest-to-newest so ORDER BY seq DESC restores newest-first
        for (let i = batch.recentEvents.length - 1; i >= 0; i--) {
          const item = batch.recentEvents[i];
          sql.exec(
            `INSERT INTO recent_events (id, kind, location, culprit, milestone, actor_key, bucket_id, spice, ts)
             VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?)`,
            item.event.id,
            item.event.kind,
            item.event.location,
            item.event.culprit,
            item.event.milestone ?? null,
            item.actorKey,
            item.bucketId,
            item.event.ts,
          );
        }
      }
    });
  }

  private async scheduleTick(now = Date.now(), urgent = true): Promise<void> {
    const rawActiveUsers = this.getRawActiveUsers();
    const adaptiveMs = rawActiveUsers > 0 ? getAdaptiveTickMs(rawActiveUsers) : 500;
    const delayMs = urgent ? adaptiveMs : Math.max(adaptiveMs, ALL_TIME_ONLY_TICK_MS);
    await this.alarmScheduler.schedule(now + delayMs, now);
  }

  private broadcastSerialized(serialized: string, sockets: readonly WebSocket[]): void {
    for (const ws of sockets) {
      try {
        ws.send(serialized);
      } catch {
        try {
          ws.close(1011, 'Send failed');
        } catch {
          // Ignore already closed socket
        }
      }
    }
  }

  private parseInboundFields(
    parsed: Record<string, unknown>,
    defaultHits: number,
  ): {
    ok: boolean;
    culprit: SpecificCulpritId | null;
    milestone: SignalMilestone | null;
    hits: number;
    error?: string;
  } {
    const rawCulprit = parsed.c !== undefined ? parsed.c : parsed.culprit;
    const culpritCheck = parseInboundCulprit(rawCulprit);
    if (!culpritCheck.ok) {
      return { ok: false, culprit: null, milestone: null, hits: defaultHits, error: 'Invalid culprit' };
    }

    const rawMilestone = parsed.m !== undefined ? parsed.m : parsed.milestone;
    const milestoneCheck = parseInboundMilestone(rawMilestone);
    if (!milestoneCheck.ok) {
      return { ok: false, culprit: null, milestone: null, hits: defaultHits, error: 'Invalid milestone' };
    }

    const rawHits = parsed.n !== undefined ? parsed.n : parsed.hits;
    const hitsCheck = parseInboundHits(rawHits, {
      defaultValue: defaultHits,
      max: MAX_HITS_PER_FRAME,
    });
    if (!hitsCheck.ok) {
      return { ok: false, culprit: null, milestone: null, hits: defaultHits, error: 'Invalid hit count' };
    }

    return {
      ok: true,
      culprit: culpritCheck.value,
      milestone: milestoneCheck.value,
      hits: hitsCheck.value,
    };
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    // WebSocket Upgrade
    if (url.pathname === '/ws') {
      const upgradeHeader = request.headers.get('Upgrade');
      if (!upgradeHeader || upgradeHeader.toLowerCase() !== 'websocket') {
        return new Response('Expected WebSocket upgrade', { status: 426 });
      }

      const ipHash = await this.hashIp(request);
      const location = extractLocation(request, ipHash);

      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);

      this.ctx.acceptWebSocket(server);
      const attachment: SocketAttachment = {
        location,
        ipHash,
        lastPressAt: 0,
        lastEventId: null,
        lastCulprit: null,
        lastCulpritBucketId: null,
        lastMilestone: null,
      };
      server.serializeAttachment(attachment);

      const now = Date.now();
      const rawActiveUsers = this.getRawActiveUsers();
      const visibleActiveUsers = this.getVisibleActiveUsers();
      const snapshot = this.engine.getWireInit(visibleActiveUsers, now);
      try {
        server.send(JSON.stringify(snapshot));
      } catch {
        // Ignore immediate close
      }

      if (rawActiveUsers === 1 && !this.engine.hasDirtySqlWrites()) {
        // Sole connected socket just got the full init snapshot — no follow-up tick needed
        this.engine.syncBroadcastBaseline(visibleActiveUsers);
      } else {
        const hasUrgent = this.engine.hasUrgentPendingBroadcast(visibleActiveUsers, now);
        if (
          hasUrgent ||
          this.engine.hasPendingBroadcast(visibleActiveUsers, now) ||
          this.engine.hasDirtySqlWrites()
        ) {
          await this.scheduleTick(now, hasUrgent);
        }
      }

      return new Response(null, { status: 101, webSocket: client });
    }

    // HTTP Fallback: GET /api/state (edge-cached in worker/index.ts for 3s)
    if (url.pathname === '/api/state' && request.method === 'GET') {
      return jsonResponse(this.engine.getWireInit(this.getVisibleActiveUsers(), Date.now()));
    }

    // HTTP Fallback & sendBeacon: POST /api/press & POST /api/enrich
    if (
      (url.pathname === '/api/press' || url.pathname === '/api/enrich') &&
      request.method === 'POST'
    ) {
      const bodyResult = await readBoundedText(request, MAX_PAYLOAD_BYTES);
      if (!bodyResult.ok) {
        return jsonResponse({ error: 'Payload too large' }, 413);
      }
      const rawText = bodyResult.text;

      let parsed: Record<string, unknown>;
      try {
        const obj = rawText.trim() ? JSON.parse(rawText) : {};
        if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
          return jsonResponse({ error: 'Invalid JSON payload' }, 400);
        }
        parsed = obj as Record<string, unknown>;
      } catch {
        return jsonResponse({ error: 'Invalid JSON payload' }, 400);
      }

      const fields = this.parseInboundFields(parsed, url.pathname === '/api/press' ? 1 : 0);
      if (!fields.ok) {
        return jsonResponse({ error: fields.error ?? 'Invalid payload' }, 400);
      }

      const ipHash = await this.hashIp(request);
      const location = extractLocation(request, ipHash);
      const now = Date.now();

      if (url.pathname === '/api/press') {
        const result = this.engine.recordPress({
          location,
          culprit: fields.culprit,
          milestone: fields.milestone,
          hits: fields.hits,
          ipHash,
          now,
        });
        if (result.accepted) {
          await this.scheduleTick(now, true);
        } else if (result.hitsAccepted > 0) {
          await this.scheduleTick(now, false);
        }
        return jsonResponse({
          ok: true,
          accepted: result.accepted,
          e: result.event ? encodeWireEvent(result.event, now, false) : null,
          s: this.engine.getWireInit(this.getVisibleActiveUsers(), now),
        });
      }

      const result = this.engine.recordEnrich({
        culprit: fields.culprit,
        milestone: fields.milestone,
        hits: fields.hits,
        ipHash,
        now,
      });
      if (result.accepted) {
        await this.scheduleTick(now, true);
      } else if (result.hitsAccepted > 0) {
        await this.scheduleTick(now, false);
      }
      return jsonResponse({
        ok: true,
        accepted: result.accepted,
        e: result.event ? encodeWireEvent(result.event, now, false) : null,
        s: this.engine.getWireInit(this.getVisibleActiveUsers(), now),
      });
    }

    return new Response('Not Found', { status: 404 });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    if (typeof message !== 'string') return;
    if (message === HEARTBEAT_PING) {
      try {
        ws.send(HEARTBEAT_PONG);
      } catch {
        // Ignore closed socket
      }
      return;
    }
    if (encoder.encode(message).byteLength > MAX_PAYLOAD_BYTES) return;

    let parsed: Record<string, unknown>;
    try {
      const obj = JSON.parse(message);
      if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return;
      parsed = obj as Record<string, unknown>;
    } catch {
      return;
    }

    if (parsed.type === 'ping') {
      try {
        ws.send('{"type":"pong"}');
      } catch {
        // Ignore closed socket
      }
      return;
    }

    const isPress = parsed.t === 'p' || parsed.type === 'press';
    const isEnrich = parsed.t === 'e' || parsed.type === 'enrich';
    if (!isPress && !isEnrich) return;

    const fields = this.parseInboundFields(parsed, isPress ? 1 : 0);
    if (!fields.ok) return;

    const now = Date.now();
    const attachment = normalizeAttachment(ws.deserializeAttachment());

    if (isPress) {
      const result = this.engine.recordPress({
        location: attachment.location,
        culprit: fields.culprit,
        milestone: fields.milestone,
        hits: fields.hits,
        ipHash: attachment.ipHash,
        now,
        socketState: attachment,
      });
      if (result.accepted && result.actorRecord) {
        attachment.lastPressAt = now;
        attachment.lastEventId = result.actorRecord.eventId;
        attachment.lastCulprit = result.actorRecord.culprit;
        attachment.lastCulpritBucketId = result.actorRecord.culpritBucketId;
        attachment.lastMilestone = result.actorRecord.milestone;
        ws.serializeAttachment(attachment);
        await this.scheduleTick(now, true);
      } else if (result.hitsAccepted > 0) {
        await this.scheduleTick(now, false);
      }
      return;
    }

    const result = this.engine.recordEnrich({
      culprit: fields.culprit,
      milestone: fields.milestone,
      hits: fields.hits,
      ipHash: attachment.ipHash,
      now,
      socketState: attachment,
    });
    if (result.accepted && result.actorRecord) {
      attachment.lastEventId = result.actorRecord.eventId;
      attachment.lastCulprit = result.actorRecord.culprit;
      attachment.lastCulpritBucketId = result.actorRecord.culpritBucketId;
      attachment.lastMilestone = result.actorRecord.milestone;
      ws.serializeAttachment(attachment);
      await this.scheduleTick(now, true);
    } else if (result.hitsAccepted > 0) {
      await this.scheduleTick(now, false);
    }
  }

  async webSocketClose(ws: WebSocket, code: number, reason: string): Promise<void> {
    try {
      ws.close(code, reason);
    } catch {
      // Already closed
    }
    const now = Date.now();
    const visibleActiveUsers = this.getVisibleActiveUsers();
    const hasUrgent = this.engine.hasUrgentPendingBroadcast(visibleActiveUsers, now);
    if (
      hasUrgent ||
      this.engine.hasPendingBroadcast(visibleActiveUsers, now) ||
      this.engine.hasDirtySqlWrites()
    ) {
      await this.scheduleTick(now, hasUrgent);
    }
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    try {
      ws.close(1011, 'WebSocket error');
    } catch {
      // Already closed
    }
    const now = Date.now();
    const visibleActiveUsers = this.getVisibleActiveUsers();
    const hasUrgent = this.engine.hasUrgentPendingBroadcast(visibleActiveUsers, now);
    if (
      hasUrgent ||
      this.engine.hasPendingBroadcast(visibleActiveUsers, now) ||
      this.engine.hasDirtySqlWrites()
    ) {
      await this.scheduleTick(now, hasUrgent);
    }
  }

  async alarm(): Promise<void> {
    this.alarmScheduler.onAlarmFired();

    const now = Date.now();
    this.flushSqlBatch();
    this.maybePruneBuckets(Math.floor(now / BUCKET_MS));

    const sockets = this.ctx.getWebSockets();
    if (sockets.length === 0) {
      this.engine.syncBroadcastBaseline(null);
      return;
    }

    const visibleActiveUsers = sockets.length >= PRESENCE_THRESHOLD ? sockets.length : null;
    const delta = this.engine.buildTickDelta(visibleActiveUsers, now);
    if (!delta) return;

    this.broadcastSerialized(JSON.stringify(delta), sockets);
  }
}
