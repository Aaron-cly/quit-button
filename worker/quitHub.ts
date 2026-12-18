import { DurableObject } from 'cloudflare:workers';
import {
  BUCKET_MS,
  MAX_PAYLOAD_BYTES,
  PRESENCE_BROADCAST_COOLDOWN_MS,
  PRESENCE_THRESHOLD,
  PRESS_IP_MAX_IN_WINDOW,
  PRESS_IP_WINDOW_MS,
  PRESS_SOCKET_COOLDOWN_MS,
  PRUNE_AFTER_BUCKETS,
  RECENT_EVENTS_LIMIT,
  ROLLING_WINDOW_BUCKETS,
  SENT_IP_MAX_IN_WINDOW,
  SENT_IP_WINDOW_MS,
  SPIKE_COALESCE_MS,
  SPIKE_MAX_TICKER_PER_SEC,
  SPIKE_THRESHOLD_PER_SEC,
} from '../src/config';
import {
  type CulpritId,
  type InitStatePayload,
  type ServerMessage,
  type SpiceLevel,
  type TickerEvent,
  isValidCulprit,
  isValidSpiceLevel,
} from '../src/types/protocol';

interface SocketAttachment {
  location: string;
  ipHash: string;
  lastPressAt: number;
  hasSent: boolean;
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

export class QuitHubDO extends DurableObject {
  private readonly ephemeralSalt: string;
  private readonly pressRateByIp = new Map<string, number[]>();
  private readonly sentRateByIp = new Map<string, number[]>();
  private recentPressTimestamps: number[] = [];
  private recentTickerBroadcasts: number[] = [];
  private pendingCoalescedBroadcast = false;
  private lastPresenceBroadcastCount: number | null = null;
  private lastPresenceBroadcastAt = 0;
  private lastPruneBucket = 0;

  constructor(ctx: DurableObjectState, env: Record<string, unknown>) {
    super(ctx, env);

    // Answer exact heartbeat pings at the edge without waking the DO from hibernation
    this.ctx.setWebSocketAutoResponse(
      new WebSocketRequestResponsePair('{"type":"ping"}', '{"type":"pong"}'),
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
          spice INTEGER,
          ts INTEGER NOT NULL
        );
      `);
      sql.exec(`INSERT OR IGNORE INTO meta (key, value) VALUES ('all_time_sent', 0);`);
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

  private getActiveUsers(): number | null {
    const count = this.ctx.getWebSockets().length;
    return count >= PRESENCE_THRESHOLD ? count : null;
  }

  private getRolling24hCount(now: number): number {
    const currentBucket = Math.floor(now / BUCKET_MS);
    const minBucketExclusive = currentBucket - ROLLING_WINDOW_BUCKETS;
    const cursor = this.ctx.storage.sql.exec<{ total: number }>(
      'SELECT COALESCE(SUM(count), 0) AS total FROM press_buckets WHERE bucket_id > ?',
      minBucketExclusive,
    );
    const row = cursor.one();
    return Number(row?.total ?? 0);
  }

  private getMetaValue(key: string): number | null {
    const rows = [
      ...this.ctx.storage.sql.exec<{ value: number }>('SELECT value FROM meta WHERE key = ?', key),
    ];
    if (rows.length === 0) return null;
    return Number(rows[0].value);
  }

  private getRecentEvents(): TickerEvent[] {
    const rows = [
      ...this.ctx.storage.sql.exec<{
        id: string;
        kind: string;
        location: string;
        culprit: string | null;
        spice: number | null;
        ts: number;
      }>(
        'SELECT id, kind, location, culprit, spice, ts FROM recent_events ORDER BY seq DESC LIMIT ?',
        RECENT_EVENTS_LIMIT,
      ),
    ];

    return rows.map((row) => ({
      id: row.id,
      kind: row.kind === 'sent' ? 'sent' : 'press',
      location: row.location,
      culprit: isValidCulprit(row.culprit) && row.culprit !== 'general' ? row.culprit : null,
      spice: row.spice !== null && isValidSpiceLevel(row.spice) ? row.spice : undefined,
      ts: Number(row.ts),
    }));
  }

  private getInitSnapshot(now = Date.now()): InitStatePayload {
    return {
      type: 'init',
      wantToQuit24h: this.getRolling24hCount(now),
      actuallySentAllTime: this.getMetaValue('all_time_sent') ?? 0,
      activeUsers: this.getActiveUsers(),
      lastSignalAt: this.getMetaValue('last_signal_at'),
      recentEvents: this.getRecentEvents(),
    };
  }

  private maybePruneBuckets(currentBucket: number): void {
    if (currentBucket <= this.lastPruneBucket) return;
    this.lastPruneBucket = currentBucket;
    this.ctx.storage.sql.exec(
      'DELETE FROM press_buckets WHERE bucket_id < ?',
      currentBucket - PRUNE_AFTER_BUCKETS,
    );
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

    // Opportunistic RAM eviction when map grows
    if (map.size > 4096) {
      for (const [key, timestamps] of map) {
        const fresh = timestamps.filter((ts) => ts > cutoff);
        if (fresh.length === 0) map.delete(key);
        else map.set(key, fresh);
      }
    }

    return true;
  }

  private insertRecentEvent(event: TickerEvent): void {
    this.ctx.storage.sql.exec(
      'INSERT INTO recent_events (id, kind, location, culprit, spice, ts) VALUES (?, ?, ?, ?, ?, ?)',
      event.id,
      event.kind,
      event.location,
      event.culprit,
      event.spice ?? null,
      event.ts,
    );
    this.ctx.storage.sql.exec(
      `DELETE FROM recent_events
       WHERE seq NOT IN (
         SELECT seq FROM recent_events ORDER BY seq DESC LIMIT ?
       )`,
      RECENT_EVENTS_LIMIT,
    );
  }

  private broadcast(message: ServerMessage): void {
    const serialized = JSON.stringify(message);
    for (const ws of this.ctx.getWebSockets()) {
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

  private async maybeBroadcastPresence(now = Date.now()): Promise<void> {
    const activeUsers = this.getActiveUsers();
    if (activeUsers === this.lastPresenceBroadcastCount) return;

    const elapsed = now - this.lastPresenceBroadcastAt;
    if (this.lastPresenceBroadcastAt > 0 && elapsed < PRESENCE_BROADCAST_COOLDOWN_MS) {
      await this.scheduleCoalescedBroadcast(now, PRESENCE_BROADCAST_COOLDOWN_MS - elapsed);
      return;
    }

    this.lastPresenceBroadcastCount = activeUsers;
    this.lastPresenceBroadcastAt = now;

    this.broadcast({
      type: 'presence',
      activeUsers,
      wantToQuit24h: this.getRolling24hCount(now),
      actuallySentAllTime: this.getMetaValue('all_time_sent') ?? 0,
      lastSignalAt: this.getMetaValue('last_signal_at'),
    });
  }

  private async scheduleCoalescedBroadcast(now: number, delayMs = SPIKE_COALESCE_MS): Promise<void> {
    const target = now + Math.max(50, delayMs);
    if (this.pendingCoalescedBroadcast) {
      const existingAlarm = await this.ctx.storage.getAlarm();
      if (existingAlarm !== null && existingAlarm <= target) {
        return;
      }
      await this.ctx.storage.setAlarm(target);
      return;
    }
    this.pendingCoalescedBroadcast = true;
    const existingAlarm = await this.ctx.storage.getAlarm();
    if (existingAlarm === null || existingAlarm > target) {
      await this.ctx.storage.setAlarm(target);
    }
  }

  private async recordPress(
    location: string,
    culprit: CulpritId | null,
    ipHash: string,
    ws?: WebSocket,
    attachment?: SocketAttachment,
  ): Promise<{ accepted: boolean; event?: TickerEvent }> {
    const now = Date.now();

    if (ws && attachment) {
      if (now - attachment.lastPressAt < PRESS_SOCKET_COOLDOWN_MS) {
        return { accepted: false };
      }
    }

    if (
      !this.checkAndRecordIpWindow(
        this.pressRateByIp,
        ipHash,
        now,
        PRESS_IP_WINDOW_MS,
        PRESS_IP_MAX_IN_WINDOW,
      )
    ) {
      return { accepted: false };
    }

    if (ws && attachment) {
      attachment.lastPressAt = now;
      ws.serializeAttachment(attachment);
    }

    const currentBucket = Math.floor(now / BUCKET_MS);
    this.ctx.storage.sql.exec(
      `INSERT INTO press_buckets (bucket_id, count) VALUES (?, 1)
       ON CONFLICT(bucket_id) DO UPDATE SET count = count + 1`,
      currentBucket,
    );
    this.ctx.storage.sql.exec(
      `INSERT INTO meta (key, value) VALUES ('last_signal_at', ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      now,
    );
    this.maybePruneBuckets(currentBucket);

    const event: TickerEvent = {
      id: crypto.randomUUID(),
      kind: 'press',
      location,
      culprit,
      ts: now,
    };
    this.insertRecentEvent(event);

    // Viral spike coalescing (> 10 presses/sec)
    const oneSecAgo = now - 1000;
    this.recentPressTimestamps = this.recentPressTimestamps.filter((ts) => ts > oneSecAgo);
    this.recentPressTimestamps.push(now);

    const inSpike = this.recentPressTimestamps.length > SPIKE_THRESHOLD_PER_SEC;
    if (inSpike) {
      this.recentTickerBroadcasts = this.recentTickerBroadcasts.filter((ts) => ts > oneSecAgo);
      if (this.recentTickerBroadcasts.length < SPIKE_MAX_TICKER_PER_SEC) {
        this.recentTickerBroadcasts.push(now);
        this.broadcast({
          type: 'event',
          event,
          wantToQuit24h: this.getRolling24hCount(now),
          actuallySentAllTime: this.getMetaValue('all_time_sent') ?? 0,
          activeUsers: this.getActiveUsers(),
          lastSignalAt: now,
        });
      } else {
        await this.scheduleCoalescedBroadcast(now);
      }
    } else {
      this.broadcast({
        type: 'event',
        event,
        wantToQuit24h: this.getRolling24hCount(now),
        actuallySentAllTime: this.getMetaValue('all_time_sent') ?? 0,
        activeUsers: this.getActiveUsers(),
        lastSignalAt: now,
      });
    }

    return { accepted: true, event };
  }

  private recordSent(
    location: string,
    culprit: CulpritId | null,
    spice: SpiceLevel,
    ipHash: string,
    ws?: WebSocket,
    attachment?: SocketAttachment,
  ): { accepted: boolean; event?: TickerEvent } {
    const now = Date.now();

    if (ws && attachment && attachment.hasSent) {
      return { accepted: false };
    }

    if (
      !this.checkAndRecordIpWindow(
        this.sentRateByIp,
        ipHash,
        now,
        SENT_IP_WINDOW_MS,
        SENT_IP_MAX_IN_WINDOW,
      )
    ) {
      return { accepted: false };
    }

    if (ws && attachment) {
      attachment.hasSent = true;
      ws.serializeAttachment(attachment);
    }

    this.ctx.storage.sql.exec(
      `INSERT INTO meta (key, value) VALUES ('all_time_sent', 1)
       ON CONFLICT(key) DO UPDATE SET value = value + 1`,
    );
    this.ctx.storage.sql.exec(
      `INSERT INTO meta (key, value) VALUES ('last_signal_at', ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      now,
    );

    const event: TickerEvent = {
      id: crypto.randomUUID(),
      kind: 'sent',
      location,
      culprit,
      spice,
      ts: now,
    };
    this.insertRecentEvent(event);

    this.broadcast({
      type: 'event',
      event,
      wantToQuit24h: this.getRolling24hCount(now),
      actuallySentAllTime: this.getMetaValue('all_time_sent') ?? 0,
      activeUsers: this.getActiveUsers(),
      lastSignalAt: now,
    });

    return { accepted: true, event };
  }

  private validateCulpritField(raw: unknown): { ok: true; value: CulpritId | null } | { ok: false } {
    if (raw === null || raw === undefined) {
      return { ok: true, value: null };
    }
    if (isValidCulprit(raw)) {
      return { ok: true, value: raw === 'general' ? null : raw };
    }
    return { ok: false };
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
        hasSent: false,
      };
      server.serializeAttachment(attachment);

      const snapshot = this.getInitSnapshot();
      try {
        server.send(JSON.stringify(snapshot));
      } catch {
        // Ignore immediate close
      }

      await this.maybeBroadcastPresence();

      return new Response(null, { status: 101, webSocket: client });
    }

    // HTTP Fallback: GET /api/state
    if (url.pathname === '/api/state' && request.method === 'GET') {
      return jsonResponse(this.getInitSnapshot());
    }

    // HTTP Fallback: POST /api/press & POST /api/sent
    if (
      (url.pathname === '/api/press' || url.pathname === '/api/sent') &&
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

      const culpritCheck = this.validateCulpritField(parsed.culprit);
      if (!culpritCheck.ok) {
        return jsonResponse({ error: 'Invalid culprit' }, 400);
      }

      const ipHash = await this.hashIp(request);
      const location = extractLocation(request, ipHash);

      if (url.pathname === '/api/press') {
        const result = await this.recordPress(location, culpritCheck.value, ipHash);
        return jsonResponse({
          ok: true,
          accepted: result.accepted,
          event: result.event ?? null,
          state: this.getInitSnapshot(),
        });
      }

      if (!isValidSpiceLevel(parsed.spice)) {
        return jsonResponse({ error: 'Invalid spice level' }, 400);
      }

      const result = this.recordSent(location, culpritCheck.value, parsed.spice, ipHash);
      return jsonResponse({
        ok: true,
        accepted: result.accepted,
        event: result.event ?? null,
        state: this.getInitSnapshot(),
      });
    }

    return new Response('Not Found', { status: 404 });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    if (typeof message !== 'string') return;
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
        ws.send(JSON.stringify({ type: 'pong' }));
      } catch {
        // Ignore closed socket
      }
      return;
    }

    const attachment = (ws.deserializeAttachment() as SocketAttachment | null) ?? {
      location: FALLBACK_LOCATIONS[0],
      ipHash: 'unknown',
      lastPressAt: 0,
      hasSent: false,
    };

    if (parsed.type === 'press') {
      const culpritCheck = this.validateCulpritField(parsed.culprit);
      if (!culpritCheck.ok) return;
      await this.recordPress(
        attachment.location,
        culpritCheck.value,
        attachment.ipHash,
        ws,
        attachment,
      );
      return;
    }

    if (parsed.type === 'sent') {
      const culpritCheck = this.validateCulpritField(parsed.culprit);
      if (!culpritCheck.ok) return;
      if (!isValidSpiceLevel(parsed.spice)) return;
      this.recordSent(
        attachment.location,
        culpritCheck.value,
        parsed.spice,
        attachment.ipHash,
        ws,
        attachment,
      );
    }
  }

  async webSocketClose(ws: WebSocket, code: number, reason: string): Promise<void> {
    try {
      ws.close(code, reason);
    } catch {
      // Already closed
    }
    await this.maybeBroadcastPresence();
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    try {
      ws.close(1011, 'WebSocket error');
    } catch {
      // Already closed
    }
    await this.maybeBroadcastPresence();
  }

  async alarm(): Promise<void> {
    const now = Date.now();
    this.maybePruneBuckets(Math.floor(now / BUCKET_MS));
    this.pendingCoalescedBroadcast = false;

    const sockets = this.ctx.getWebSockets();
    if (sockets.length === 0) return;

    const activeUsers = this.getActiveUsers();
    this.lastPresenceBroadcastCount = activeUsers;
    this.lastPresenceBroadcastAt = now;

    this.broadcast({
      type: 'presence',
      activeUsers,
      wantToQuit24h: this.getRolling24hCount(now),
      actuallySentAllTime: this.getMetaValue('all_time_sent') ?? 0,
      lastSignalAt: this.getMetaValue('last_signal_at'),
    });
  }
}
