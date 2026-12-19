import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  API_STATE_EDGE_CACHE_SECONDS,
  ENRICH_CULPRIT_DEBOUNCE_MS,
  ENRICH_MILESTONE_DEBOUNCE_MS,
  HIDDEN_DISCONNECT_MS,
  HITS_IDLE_FLUSH_MS,
  HTTP_FALLBACK_DELAY_MS,
  IN_FLIGHT_HITS_TIMEOUT_MS,
  IN_FLIGHT_QUIT_TIMEOUT_MS,
  MAX_HITS_PER_FRAME,
  PRESS_IDLE_FLUSH_MS,
  PRESS_MODAL_IDLE_FLUSH_MS,
  PRESS_SOCKET_COOLDOWN_MS,
  WS_HEARTBEAT_MS,
  WS_PONG_TIMEOUT_MS,
} from '../config';
import { RealtimeClient, type RealtimeState } from '../lib/realtime';
import {
  HEARTBEAT_PING,
  HEARTBEAT_PONG,
  decodeServerFrame,
  encodeClientEnrich,
  encodeClientPress,
  encodeWireInit,
  parseInboundHits,
} from '../types/protocol';

class MockWebSocket {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;
  static instances: MockWebSocket[] = [];

  readyState = MockWebSocket.CONNECTING;
  sent: string[] = [];
  closeCalls: Array<{ code?: number; reason?: string }> = [];
  private listeners = new Map<string, Array<(event: unknown) => void>>();

  constructor(public readonly url: string) {
    MockWebSocket.instances.push(this);
  }

  addEventListener(type: string, cb: (event: unknown) => void): void {
    const list = this.listeners.get(type) ?? [];
    list.push(cb);
    this.listeners.set(type, list);
  }

  send(data: string): void {
    this.sent.push(data);
  }

  close(code?: number, reason?: string): void {
    this.closeCalls.push({ code, reason });
    if (this.readyState === MockWebSocket.CLOSED) return;
    this.readyState = MockWebSocket.CLOSED;
    this.dispatch('close', { code, reason });
  }

  triggerOpen(): void {
    this.readyState = MockWebSocket.OPEN;
    this.dispatch('open', {});
  }

  triggerMessage(payload: unknown): void {
    const data = typeof payload === 'string' ? payload : JSON.stringify(payload);
    this.dispatch('message', { data });
  }

  private dispatch(type: string, event: unknown): void {
    for (const cb of this.listeners.get(type) ?? []) {
      cb(event);
    }
  }
}

describe('Compact wire protocol codec', () => {
  it('round-trips compact init messages and culprit counts accurately', () => {
    const now = 1_700_000_000_000;
    const wire = encodeWireInit(
      {
        wantToQuit24h: 123,
        allTimePresses: 456,
        activeUsers: 19,
        lastSignalAt: now - 12_000,
        recentEvents: [
          {
            id: 'a1',
            kind: 'press',
            location: 'Tokyo',
            culprit: 'pointless-meeting',
            milestone: 'desk-shattered',
            ts: now - 12_000,
          },
          {
            id: 'a0',
            kind: 'press',
            location: 'London',
            culprit: null,
            ts: now - 45_000,
          },
        ],
        culpritCounts: [4, 2, 0, 0, 0, 0, 7, 0],
      },
      now,
    );

    const decoded = decodeServerFrame(JSON.stringify(wire), now);
    expect(decoded).toEqual({
      type: 'init',
      wantToQuit24h: 123,
      allTimePresses: 456,
      activeUsers: 19,
      lastSignalAt: now - 12_000,
      recentEvents: [
        {
          id: 'a1',
          kind: 'press',
          location: 'Tokyo',
          culprit: 'pointless-meeting',
          milestone: 'desk-shattered',
          ts: now - 12_000,
        },
        {
          id: 'a0',
          kind: 'press',
          location: 'London',
          culprit: null,
          ts: now - 45_000,
        },
      ],
      topCulprits: [
        { culprit: 'rto-mandate', count: 7 },
        { culprit: 'pointless-meeting', count: 4 },
        { culprit: 'micromanager', count: 2 },
      ],
    });
  });

  it('encodes compact press and enrich frames under 22 bytes', () => {
    const press = JSON.stringify(encodeClientPress('pointless-meeting', 'desk-shattered'));
    expect(press).toBe('{"t":"p","c":0,"m":1}');
    expect(press.length).toBeLessThanOrEqual(22);

    const enrich = JSON.stringify(encodeClientEnrich(null, 'button-broken'));
    expect(enrich).toBe('{"t":"e","m":2}');
    expect(enrich.length).toBeLessThanOrEqual(16);

    expect(JSON.stringify(encodeClientPress('pointless-meeting', 'desk-shattered', 1))).toBe(
      '{"t":"p","c":0,"m":1}',
    );
    expect(JSON.stringify(encodeClientPress('pointless-meeting', 'desk-shattered', 40))).toBe(
      '{"t":"p","c":0,"m":1,"n":40}',
    );
    expect(JSON.stringify(encodeClientEnrich(null, 'button-broken', 30))).toBe(
      '{"t":"e","m":2,"n":30}',
    );
    expect(JSON.stringify(encodeClientEnrich(null, null, 15))).toBe('{"t":"e","n":15}');

    expect(parseInboundHits(undefined, { defaultValue: 1, max: MAX_HITS_PER_FRAME })).toEqual({
      ok: true,
      value: 1,
    });
    expect(parseInboundHits(40, { defaultValue: 0, max: MAX_HITS_PER_FRAME })).toEqual({
      ok: true,
      value: 40,
    });
    expect(parseInboundHits(999, { defaultValue: 0, max: MAX_HITS_PER_FRAME })).toEqual({
      ok: true,
      value: MAX_HITS_PER_FRAME,
    });
    expect(parseInboundHits(0, { defaultValue: 0, max: MAX_HITS_PER_FRAME })).toEqual({ ok: false });
    expect(parseInboundHits(-5, { defaultValue: 1, max: MAX_HITS_PER_FRAME })).toEqual({ ok: false });
    expect(parseInboundHits(1.5, { defaultValue: 1, max: MAX_HITS_PER_FRAME })).toEqual({ ok: false });
    expect(parseInboundHits('40', { defaultValue: 1, max: MAX_HITS_PER_FRAME })).toEqual({ ok: false });

    // Older worker omitting `a` must still satisfy allTimePresses >= wantToQuit24h
    const legacyInit = decodeServerFrame(JSON.stringify({ t: 'i', q: 17, e: [] }), 1_700_000_000_000);
    expect(legacyInit).toMatchObject({
      type: 'init',
      wantToQuit24h: 17,
      allTimePresses: 17,
    });
  });
});

describe('RealtimeClient resilience & network optimization', () => {
  const originalFetch = globalThis.fetch;

  let windowListeners: Map<string, Set<EventListener>>;
  let documentListeners: Map<string, Set<EventListener>>;
  let mockVisibilityState: 'visible' | 'hidden';
  let sendBeaconMock: ReturnType<typeof vi.fn>;

  const dispatchWindowEvent = (type: string) => {
    for (const cb of windowListeners.get(type) ?? []) {
      cb(new Event(type));
    }
  };

  const setVisibility = (state: 'visible' | 'hidden') => {
    mockVisibilityState = state;
    for (const cb of documentListeners.get('visibilitychange') ?? []) {
      cb(new Event('visibilitychange'));
    }
  };

  beforeEach(() => {
    vi.useFakeTimers();
    MockWebSocket.instances = [];
    windowListeners = new Map();
    documentListeners = new Map();
    mockVisibilityState = 'visible';
    sendBeaconMock = vi.fn().mockReturnValue(true);

    const mockWindow = {
      location: { protocol: 'https:', host: 'iquit.click' },
      setTimeout: globalThis.setTimeout.bind(globalThis),
      clearTimeout: globalThis.clearTimeout.bind(globalThis),
      setInterval: globalThis.setInterval.bind(globalThis),
      clearInterval: globalThis.clearInterval.bind(globalThis),
      addEventListener: (type: string, cb: EventListener) => {
        const set = windowListeners.get(type) ?? new Set();
        set.add(cb);
        windowListeners.set(type, set);
      },
      removeEventListener: (type: string, cb: EventListener) => {
        windowListeners.get(type)?.delete(cb);
      },
    };

    const mockDocument = {
      get visibilityState() {
        return mockVisibilityState;
      },
      addEventListener: (type: string, cb: EventListener) => {
        const set = documentListeners.get(type) ?? new Set();
        set.add(cb);
        documentListeners.set(type, set);
      },
      removeEventListener: (type: string, cb: EventListener) => {
        documentListeners.get(type)?.delete(cb);
      },
    };

    vi.stubGlobal('window', mockWindow);
    vi.stubGlobal('document', mockDocument);
    vi.stubGlobal('navigator', {
      sendBeacon: sendBeaconMock,
    });
    vi.stubGlobal('WebSocket', MockWebSocket);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    globalThis.fetch = originalFetch;
  });

  it('skips eager GET /api/state when WebSocket connects quickly, and falls back after 1.2s if stalled', () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: false });
    globalThis.fetch = fetchMock;

    const client = new RealtimeClient({ onState: () => {} });
    client.start();

    // No eager HTTP call on boot
    expect(fetchMock).not.toHaveBeenCalled();

    // WS opens within 200ms -> still 0 HTTP calls
    vi.advanceTimersByTime(200);
    MockWebSocket.instances[0].triggerOpen();
    vi.advanceTimersByTime(HTTP_FALLBACK_DELAY_MS + 500);
    expect(fetchMock).not.toHaveBeenCalled();
    client.stop();

    // Now simulate a stalled WS that never opens -> HTTP fallback triggers at 1.2s
    const client2 = new RealtimeClient({ onState: () => {} });
    client2.start();
    vi.advanceTimersByTime(HTTP_FALLBACK_DELAY_MS - 1);
    expect(fetchMock).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/state',
      expect.objectContaining({ method: 'GET' }),
    );
    client2.stop();
  });

  it('sends 1-byte ping at 50s and closes zombie socket if no pong arrives within 8s', () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false });

    const states: RealtimeState[] = [];
    const client = new RealtimeClient({ onState: (s) => states.push(s) });
    client.start();

    const ws = MockWebSocket.instances[0];
    ws.triggerOpen();
    expect(states.at(-1)?.connected).toBe(true);

    vi.advanceTimersByTime(WS_HEARTBEAT_MS);
    expect(ws.sent).toEqual([HEARTBEAT_PING]);

    vi.advanceTimersByTime(WS_PONG_TIMEOUT_MS);
    expect(ws.closeCalls).toContainEqual({ code: 4000, reason: 'Heartbeat timeout' });
    expect(states.at(-1)?.connected).toBe(false);

    client.stop();
  });

  it('keeps WebSocket alive when server replies with 1-byte pong', () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false });

    const states: RealtimeState[] = [];
    const client = new RealtimeClient({ onState: (s) => states.push(s) });
    client.start();

    const ws = MockWebSocket.instances[0];
    ws.triggerOpen();

    vi.advanceTimersByTime(WS_HEARTBEAT_MS);
    expect(ws.sent).toEqual([HEARTBEAT_PING]);

    ws.triggerMessage(HEARTBEAT_PONG);
    vi.advanceTimersByTime(WS_PONG_TIMEOUT_MS + 2000);
    expect(ws.closeCalls).toHaveLength(0);
    expect(states.at(-1)?.connected).toBe(true);

    client.stop();
  });

  it('ignores stale HTTP snapshot that resolves after WebSocket connects', async () => {
    let resolveFetch!: (value: unknown) => void;
    globalThis.fetch = vi.fn().mockReturnValue(
      new Promise((resolve) => {
        resolveFetch = resolve;
      }),
    );

    const states: RealtimeState[] = [];
    const client = new RealtimeClient({ onState: (s) => states.push(s) });
    client.start();

    // Let fallback fire at 1.2s before WS opens
    vi.advanceTimersByTime(HTTP_FALLBACK_DELAY_MS);

    // WS opens and receives fresher compact init before HTTP snapshot resolves
    const ws = MockWebSocket.instances[0];
    ws.triggerOpen();
    ws.triggerMessage({
      t: 'i',
      q: 42,
      u: 20,
      l: 2,
      e: [],
    });

    resolveFetch({
      ok: true,
      json: async () => ({
        t: 'i',
        q: 10,
        u: 5,
        l: 30,
        e: [],
      }),
    });
    await Promise.resolve();
    await Promise.resolve();

    expect(states.at(-1)?.wantToQuit24h).toBe(42);
    expect(states.at(-1)?.transport).toBe('ws');

    client.stop();
  });

  it('applies compact init and delta-only ticks without clobbering omitted fields', () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false });

    const states: RealtimeState[] = [];
    const client = new RealtimeClient({ onState: (s) => states.push(s) });
    client.start();

    const ws = MockWebSocket.instances[0];
    ws.triggerOpen();
    ws.triggerMessage({
      t: 'i',
      q: 5,
      a: 42,
      u: 3,
      l: 10,
      e: [
        ['2', 'Tokyo', -1, 0, 10],
        ['1', 'Hong Kong', -1, 0, 20],
      ],
      c: [1, 0, 0, 0, 0, 0, 0, 0],
    });

    // Delta tick updates ONLY presence (u) — q, a, events, topCulprits stay intact
    ws.triggerMessage({ t: 'd', u: 4 });
    let latest = states.at(-1)!;
    expect(latest.activeUsers).toBe(4);
    expect(latest.wantToQuit24h).toBe(5);
    expect(latest.allTimePresses).toBe(42);
    expect(latest.topCulprits).toEqual([{ culprit: 'pointless-meeting', count: 1 }]);

    // Dropping below PRESENCE_THRESHOLD sends u: null and clears activeUsers cleanly
    ws.triggerMessage({ t: 'd', u: null });
    latest = states.at(-1)!;
    expect(latest.activeUsers).toBeNull();
    expect(latest.wantToQuit24h).toBe(5);
    expect(latest.allTimePresses).toBe(42);

    // Delta tick enriches '1' with culprit=0 + milestone=1 and updates c
    ws.triggerMessage({
      t: 'd',
      l: 0,
      e: [['1', 'Hong Kong', 0, 1]],
      c: [2, 0, 0, 0, 0, 0, 0, 0],
    });

    latest = states.at(-1)!;
    expect(latest.recentEvents).toHaveLength(2);
    expect(latest.recentEvents[0]).toMatchObject({
      id: '1',
      culprit: 'pointless-meeting',
      milestone: 'desk-shattered',
      live: true,
    });
    expect(latest.recentEvents[1].id).toBe('2');
    expect(latest.topCulprits).toEqual([{ culprit: 'pointless-meeting', count: 2 }]);

    client.stop();
  });

  it('Option A: batches Click 1-10 + reason into 1 frame, then sends 1 follow-up enrich for Click 40', () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false });

    const client = new RealtimeClient({ onState: () => {} });
    client.start();
    const ws = MockWebSocket.instances[0];
    ws.triggerOpen();

    // Click 1 -> buffered, 0 packets sent
    client.queuePress(null);
    expect(client.hasPendingPress()).toBe(true);
    expect(ws.sent).toHaveLength(0);

    // Clicks 2..9 keep resetting idle timer -> still 0 packets
    for (let i = 2; i <= 9; i++) {
      vi.advanceTimersByTime(150);
      client.recordClickActivity();
    }
    expect(ws.sent).toHaveLength(0);

    // Click 10: desk-shattered + ReasonModal opens (extends idle timer to 6s)
    client.queueMilestone('desk-shattered');
    client.setReasonModalOpen(true);
    vi.advanceTimersByTime(PRESS_IDLE_FLUSH_MS + 500);
    expect(ws.sent).toHaveLength(0);

    // User picks reason -> immediate single 21-byte summary frame!
    client.queueCulprit('pointless-meeting');
    expect(client.hasPendingPress()).toBe(false);
    expect(ws.sent).toEqual(['{"t":"p","c":0,"m":1}']);

    // User slams to Click 40 (button-broken) -> debounced 15-byte follow-up enrich
    client.queueMilestone('button-broken');
    expect(ws.sent).toHaveLength(1);
    vi.advanceTimersByTime(ENRICH_MILESTONE_DEBOUNCE_MS);
    expect(ws.sent).toEqual(['{"t":"p","c":0,"m":1}', '{"t":"e","m":2}']);

    // Duplicate milestone or culprit toggle back to same culprit sends 0 packets
    client.queueMilestone('desk-shattered');
    client.queueCulprit('pointless-meeting');
    vi.advanceTimersByTime(5_000);
    expect(ws.sent).toHaveLength(2);

    client.stop();
  });

  it('Option A: flushes buffered press on idle timer or via sendBeacon on pagehide', () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false });

    // 1. Idle flush when modal is closed (3.5s)
    const client = new RealtimeClient({ onState: () => {} });
    client.start();
    const ws = MockWebSocket.instances[0];
    ws.triggerOpen();

    client.queuePress(null);
    vi.advanceTimersByTime(PRESS_IDLE_FLUSH_MS - 1);
    expect(ws.sent).toHaveLength(0);
    vi.advanceTimersByTime(1);
    expect(ws.sent).toEqual(['{"t":"p"}']);
    client.stop();

    // 2. Quick leaver with closed WS flushes via sendBeacon on pagehide
    const client2 = new RealtimeClient({ onState: () => {} });
    client2.start();
    client2.queuePress('micromanager', 'desk-shattered');
    dispatchWindowEvent('pagehide');
    expect(sendBeaconMock).toHaveBeenCalledWith('/api/press', expect.anything());
    client2.stop();

    // 3. Modal open extends idle flush to 6s
    const client3 = new RealtimeClient({ onState: () => {} });
    client3.start();
    const ws3 = MockWebSocket.instances[2];
    ws3.triggerOpen();
    client3.queuePress(null);
    client3.setReasonModalOpen(true);
    vi.advanceTimersByTime(PRESS_MODAL_IDLE_FLUSH_MS - 1);
    expect(ws3.sent).toHaveLength(0);
    vi.advanceTimersByTime(1);
    expect(ws3.sent).toEqual(['{"t":"p"}']);
    client3.stop();
  });

  it('debounces rapid post-flush culprit toggles into a single enrich frame', () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false });

    const client = new RealtimeClient({ onState: () => {} });
    client.start();
    const ws = MockWebSocket.instances[0];
    ws.triggerOpen();

    void client.sendPress(null);
    expect(ws.sent).toEqual(['{"t":"p"}']);

    client.queueCulprit('micromanager');
    vi.advanceTimersByTime(100);
    client.queueCulprit('no-raise');
    vi.advanceTimersByTime(100);
    client.queueCulprit('rto-mandate');
    expect(ws.sent).toHaveLength(1);

    vi.advanceTimersByTime(ENRICH_CULPRIT_DEBOUNCE_MS);
    expect(ws.sent).toEqual(['{"t":"p"}', '{"t":"e","c":6}']);

    client.stop();
  });

  it('auto-disconnects hidden tabs after 15s and reconnects immediately when visible', () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false });

    const states: RealtimeState[] = [];
    const client = new RealtimeClient({ onState: (s) => states.push(s) });
    client.start();

    const ws1 = MockWebSocket.instances[0];
    ws1.triggerOpen();
    expect(states.at(-1)?.connected).toBe(true);

    // Queue a press, then hide tab -> immediately flushes over WS before disconnect
    client.queuePress('no-raise');
    setVisibility('hidden');
    expect(ws1.sent).toEqual(['{"t":"p","c":4}']);

    // Still connected before 15s
    vi.advanceTimersByTime(HIDDEN_DISCONNECT_MS - 1);
    expect(ws1.closeCalls).toHaveLength(0);

    // At 15s hidden -> cleanly disconnects
    vi.advanceTimersByTime(1);
    expect(ws1.closeCalls).toContainEqual({ code: 1000, reason: 'Tab hidden' });
    expect(states.at(-1)?.connected).toBe(false);

    // Becoming visible opens a fresh WS immediately
    setVisibility('visible');
    expect(MockWebSocket.instances).toHaveLength(2);
    MockWebSocket.instances[1].triggerOpen();
    expect(states.at(-1)?.connected).toBe(true);

    client.stop();
  });

  it('falls back to POST /api/enrich with compact payload when WS is closed and applies compact state', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        ok: true,
        accepted: true,
        e: ['k9', 'Hong Kong', 6, 2],
        s: {
          t: 'i',
          q: 3,
          u: 1,
          l: 0,
          e: [['k9', 'Hong Kong', 6, 2, 0]],
          c: [0, 0, 0, 0, 0, 0, 1, 0],
        },
      }),
    });
    globalThis.fetch = fetchMock;

    const states: RealtimeState[] = [];
    const client = new RealtimeClient({ onState: (s) => states.push(s) });
    client.start();

    await client.sendEnrich({ culprit: 'rto-mandate', milestone: 'button-broken' });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/enrich',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ t: 'e', c: 6, m: 2 }),
      }),
    );
    expect(states.at(-1)?.topCulprits).toEqual([{ culprit: 'rto-mandate', count: 1 }]);
    expect(states.at(-1)?.recentEvents[0]).toMatchObject({
      id: 'k9',
      culprit: 'rto-mandate',
      milestone: 'button-broken',
      live: true,
    });

    client.stop();
  });

  it('piggybacks raw hit counts onto Option A press/enrich frames and reconciles without flicker', () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false });

    const states: RealtimeState[] = [];
    const client = new RealtimeClient({ onState: (s) => states.push(s) });
    client.start();
    const ws = MockWebSocket.instances[0];
    ws.triggerOpen();
    ws.triggerMessage({ t: 'i', q: 10, a: 100, e: [] });

    // Clicks 1..10 -> buffered locally, 0 packets sent
    client.queuePress(null);
    for (let i = 2; i <= 10; i++) {
      client.recordHit();
    }
    client.queueMilestone('desk-shattered');
    expect(client.getOptimisticHits()).toBe(10);
    expect(ws.sent).toHaveLength(0);

    // Reason pick flushes 1 frame with n=10 -> moves 10 into inFlightHits
    client.queueCulprit('pointless-meeting');
    expect(ws.sent).toEqual(['{"t":"p","c":0,"m":1,"n":10}']);
    expect(client.getOptimisticHits()).toBe(10);

    // Unrelated tick (+5 from another user) decrements inFlightHits smoothly (105 + 5 = 110, never drops!)
    ws.triggerMessage({ t: 'd', a: 105 });
    expect(states.at(-1)!.allTimePresses + client.getOptimisticHits()).toBe(110);

    // Own batched tick arrives (+10 more) -> inFlightHits drains to 0, displayed = 115
    ws.triggerMessage({ t: 'd', a: 115 });
    expect(client.getOptimisticHits()).toBe(0);
    expect(states.at(-1)!.allTimePresses).toBe(115);

    // Clicks 11..40 + button-broken milestone -> 1 combined frame with n=30
    for (let i = 11; i <= 40; i++) {
      client.recordHit();
    }
    client.queueMilestone('button-broken');
    vi.advanceTimersByTime(ENRICH_MILESTONE_DEBOUNCE_MS);
    expect(ws.sent).toEqual(['{"t":"p","c":0,"m":1,"n":10}', '{"t":"e","m":2,"n":30}']);
    expect(client.getOptimisticHits()).toBe(30);

    // Simulate server cap/drop: only +10 arrives, then timeout clears stale remainder
    ws.triggerMessage({ t: 'd', a: 125 });
    expect(client.getOptimisticHits()).toBe(20);
    vi.advanceTimersByTime(IN_FLIGHT_HITS_TIMEOUT_MS);
    expect(client.getOptimisticHits()).toBe(0);

    // Follow-up hits-only burst flushes on HITS_IDLE_FLUSH_MS (6s)
    client.recordHit();
    client.recordHit();
    client.recordHit();
    vi.advanceTimersByTime(HITS_IDLE_FLUSH_MS - 1);
    expect(ws.sent).toHaveLength(2);
    vi.advanceTimersByTime(1);
    expect(ws.sent).toEqual([
      '{"t":"p","c":0,"m":1,"n":10}',
      '{"t":"e","m":2,"n":30}',
      '{"t":"e","n":3}',
    ]);

    client.stop();
  });

  it('flushes post-flush hits via sendBeacon on pagehide when WS is closed', () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false });

    const client = new RealtimeClient({ onState: () => {} });
    client.start();
    const ws = MockWebSocket.instances[0];
    ws.triggerOpen();
    client.queuePress(null);
    client.flushPending(false);
    expect(ws.sent).toEqual(['{"t":"p"}']);

    ws.close(1006, 'Dropped');
    client.recordHit();
    client.recordHit();
    dispatchWindowEvent('pagehide');
    expect(sendBeaconMock).toHaveBeenCalledWith('/api/enrich', expect.anything());
    client.stop();
  });

  it('preserves optimisticQuit across unrelated WS ticks and drains on q tick or expires cleanly on rejection', () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false });

    const states: RealtimeState[] = [];
    const client = new RealtimeClient({ onState: (s) => states.push(s) });
    client.start();
    const ws = MockWebSocket.instances[0];
    ws.triggerOpen();
    ws.triggerMessage({ t: 'i', q: 10, a: 100, u: 3, e: [] });

    // Local press queued & flushed immediately via reason selection
    client.recordButtonPress(null);
    expect(states.at(-1)!.optimisticQuit).toBe(1);
    expect(states.at(-1)!.wantToQuit24h + states.at(-1)!.optimisticQuit).toBe(11);

    client.queueCulprit('pointless-meeting');
    expect(ws.sent).toEqual(['{"t":"p","c":0}']);
    expect(client.hasPendingPress()).toBe(false);
    expect(client.getOptimisticQuit()).toBe(1);

    // Unrelated presence tick (u: 4) arrives BEFORE our q tick -> must NOT dip backwards!
    ws.triggerMessage({ t: 'd', u: 4 });
    expect(states.at(-1)!.optimisticQuit).toBe(1);
    expect(states.at(-1)!.wantToQuit24h + states.at(-1)!.optimisticQuit).toBe(11);

    // Unrelated all-time-only tick arrives -> still preserves optimisticQuit!
    ws.triggerMessage({ t: 'd', a: 105 });
    expect(states.at(-1)!.optimisticQuit).toBe(1);
    expect(states.at(-1)!.wantToQuit24h + states.at(-1)!.optimisticQuit).toBe(11);

    // Our q tick finally arrives -> drains wsInFlightQuit smoothly to 0, displayed stays 11
    ws.triggerMessage({ t: 'd', q: 11, a: 106 });
    expect(states.at(-1)!.optimisticQuit).toBe(0);
    expect(states.at(-1)!.wantToQuit24h).toBe(11);

    // Advance past 60s cooldown (keeping WS alive with heartbeat pong) and send a press that the server silently rejects
    vi.advanceTimersByTime(WS_HEARTBEAT_MS);
    ws.triggerMessage(HEARTBEAT_PONG);
    vi.advanceTimersByTime(PRESS_SOCKET_COOLDOWN_MS - WS_HEARTBEAT_MS + 100);
    client.recordButtonPress(null);
    client.flushPending(false);
    expect(client.getOptimisticQuit()).toBe(1);

    // Before timeout it stays at 1; at IN_FLIGHT_QUIT_TIMEOUT_MS it expires cleanly to 0
    vi.advanceTimersByTime(IN_FLIGHT_QUIT_TIMEOUT_MS - 1);
    expect(client.getOptimisticQuit()).toBe(1);
    vi.advanceTimersByTime(1);
    expect(client.getOptimisticQuit()).toBe(0);
    expect(states.at(-1)!.optimisticQuit).toBe(0);

    client.stop();
  });

  it('measures cooldown from flush time and never double-counts optimisticQuit during 60s continuous clicking', () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false });

    const states: RealtimeState[] = [];
    const client = new RealtimeClient({ onState: (s) => states.push(s) });
    client.start();
    const ws = MockWebSocket.instances[0];
    ws.triggerOpen();
    ws.triggerMessage({ t: 'i', q: 5, a: 50, e: [] });

    // Click continuously every 1s for 65 seconds (before idle flush!), replying to edge heartbeat pong
    for (let i = 0; i < 65; i++) {
      client.recordButtonPress(null);
      if (i < 64) {
        vi.advanceTimersByTime(1_000);
        if (ws.sent.at(-1) === HEARTBEAT_PING) {
          ws.triggerMessage(HEARTBEAT_PONG);
        }
      }
    }

    // Still 1 pending press (never double-counted to 2), and 0 press/enrich frames sent
    expect(client.hasPendingPress()).toBe(true);
    expect(client.getOptimisticQuit()).toBe(1);
    expect(client.getOptimisticHits()).toBe(65);
    expect(ws.sent.filter((frame) => frame !== HEARTBEAT_PING)).toHaveLength(0);

    // Flush via reason selection at t = 64s -> stamps lastPressFlushedAt = 64s
    client.queueCulprit('micromanager');
    expect(ws.sent.filter((frame) => frame !== HEARTBEAT_PING)).toEqual(['{"t":"p","c":1,"n":65}']);
    ws.triggerMessage({ t: 'd', q: 6, a: 115 });
    expect(states.at(-1)!.optimisticQuit).toBe(0);

    // Click at flush + 55s (< 60s from flush time) -> must NOT bump optimisticQuit!
    vi.advanceTimersByTime(WS_HEARTBEAT_MS);
    ws.triggerMessage(HEARTBEAT_PONG);
    vi.advanceTimersByTime(PRESS_SOCKET_COOLDOWN_MS - WS_HEARTBEAT_MS - 5_000);
    client.recordButtonPress(null);
    expect(client.hasPendingPress()).toBe(false);
    expect(client.getOptimisticQuit()).toBe(0);
    expect(client.getOptimisticHits()).toBe(1);

    // Advance remaining 5s (>= 60s from flush time) -> now eligible for a new quit press
    vi.advanceTimersByTime(5_000);
    client.recordButtonPress(null);
    expect(client.hasPendingPress()).toBe(true);
    expect(client.getOptimisticQuit()).toBe(1);

    client.stop();
  });

  it('serializes overlapping HTTP POST /api/enrich mutations without double-count or out-of-order regression', async () => {
    const pendingResolvers: Array<() => void> = [];
    const fetchBodies: string[] = [];

    globalThis.fetch = vi.fn().mockImplementation((_url: string, init?: RequestInit) => {
      fetchBodies.push(String(init?.body ?? ''));
      const callIdx = fetchBodies.length;
      return new Promise((resolve) => {
        pendingResolvers.push(() => {
          resolve({
            ok: true,
            json: async () => ({
              ok: true,
              accepted: false,
              e: null,
              s: { t: 'i', q: 10, a: callIdx === 1 ? 110 : 130, e: [] },
            }),
          });
        });
      });
    });

    const states: RealtimeState[] = [];
    const client = new RealtimeClient({ onState: (s) => states.push(s) });
    client.start();

    // Queue +10 hits and flush over HTTP (WS is still CONNECTING, not OPEN)
    for (let i = 0; i < 10; i++) client.recordHit();
    client.flushPending(false);

    // Immediately queue +20 more hits and flush over HTTP while Request 1 is still in flight
    for (let i = 0; i < 20; i++) client.recordHit();
    client.flushPending(false);

    await Promise.resolve();
    // Request 2 MUST wait in the serialized chain until Request 1 finishes
    expect(fetchBodies).toEqual(['{"t":"e","n":10}']);
    expect(client.getOptimisticHits()).toBe(30);

    // Resolve Request 1 -> releases only its 10 hits; 20 remain in-flight!
    pendingResolvers[0]();
    for (let i = 0; i < 8; i++) {
      await Promise.resolve();
    }

    expect(states.at(-1)!.allTimePresses).toBe(110);
    expect(client.getOptimisticHits()).toBe(20);
    expect(states.at(-1)!.allTimePresses + client.getOptimisticHits()).toBe(130);
    expect(fetchBodies).toEqual(['{"t":"e","n":10}', '{"t":"e","n":20}']);

    // Resolve Request 2 -> releases remaining 20 hits; converges cleanly at 130
    pendingResolvers[1]();
    for (let i = 0; i < 8; i++) {
      await Promise.resolve();
    }

    expect(states.at(-1)!.allTimePresses).toBe(130);
    expect(client.getOptimisticHits()).toBe(0);

    client.stop();
  });

  it('drops stale edge-cached GET /api/state resolving during or right after HTTP POST /api/press', async () => {
    let resolveStateGet!: (val: unknown) => void;
    let resolvePressPost!: (val: unknown) => void;
    let getCount = 0;

    globalThis.fetch = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      if (url === '/api/state' && init?.method === 'GET') {
        getCount += 1;
        if (getCount === 1) {
          return new Promise((resolve) => {
            resolveStateGet = resolve;
          });
        }
        // Second GET simulates stale 3s edge cache returning old a=100
        return Promise.resolve({
          ok: true,
          json: async () => ({ t: 'i', q: 10, a: 100, e: [] }),
        });
      }
      if (url === '/api/press' && init?.method === 'POST') {
        return new Promise((resolve) => {
          resolvePressPost = resolve;
        });
      }
      return Promise.resolve({ ok: false });
    });

    const states: RealtimeState[] = [];
    const client = new RealtimeClient({ onState: (s) => states.push(s) });
    client.start();

    // Trigger initial GET /api/state fallback at 1.2s
    vi.advanceTimersByTime(HTTP_FALLBACK_DELAY_MS);
    expect(getCount).toBe(1);

    // User presses & flushes via HTTP POST /api/press while GET /api/state is still in flight
    client.recordButtonPress(null);
    for (let i = 0; i < 9; i++) client.recordHit();
    client.flushPending(false);
    await Promise.resolve();
    expect(client.getOptimisticHits()).toBe(10);

    // Stale GET #1 resolves while POST is in flight -> MUST be dropped & keep httpInFlightHits!
    resolveStateGet({
      ok: true,
      json: async () => ({ t: 'i', q: 10, a: 100, e: [] }),
    });
    await Promise.resolve();
    await Promise.resolve();
    expect(client.getOptimisticHits()).toBe(10);
    expect(states.at(-1)!.allTimePresses).toBe(0);

    // POST /api/press resolves with authoritative q=11, a=110
    resolvePressPost({
      ok: true,
      json: async () => ({
        ok: true,
        accepted: true,
        e: ['e1', 'Tokyo', -1, 0],
        s: { t: 'i', q: 11, a: 110, e: [['e1', 'Tokyo', -1, 0, 0]] },
      }),
    });
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    expect(states.at(-1)!.allTimePresses).toBe(110);
    expect(client.getOptimisticHits()).toBe(0);

    // Trigger another GET /api/state within the 3s edge cache guard window (e.g. +1s)
    // Simulate WS close so polling/fallback fires or call via ws close when !wsEverOpened
    vi.advanceTimersByTime(API_STATE_EDGE_CACHE_SECONDS * 1000 - 500);
    MockWebSocket.instances[0].close(1006, 'Failed');
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();

    // Stale edge-cached a=100 MUST NOT regress confirmed a=110!
    expect(getCount).toBe(2);
    expect(states.at(-1)!.allTimePresses).toBe(110);

    client.stop();
  });

  it('never wipes new wsInFlightHits or regresses allTimePresses when an older HTTP enrich resolves after WS reconnect', async () => {
    let resolveEnrich!: (val: unknown) => void;
    globalThis.fetch = vi.fn().mockImplementation((url: string) => {
      if (url === '/api/enrich') {
        return new Promise((resolve) => {
          resolveEnrich = resolve;
        });
      }
      return Promise.resolve({ ok: false });
    });

    const states: RealtimeState[] = [];
    const client = new RealtimeClient({ onState: (s) => states.push(s) });
    client.start();

    // WS is not open yet -> flush +10 hits over HTTP
    for (let i = 0; i < 10; i++) client.recordHit();
    client.flushPending(false);
    await Promise.resolve();
    expect(client.getOptimisticHits()).toBe(10);

    // Before HTTP resolves, WS connects and receives fresher t:'i' (a=125)
    const ws = MockWebSocket.instances[0];
    ws.triggerOpen();
    ws.triggerMessage({ t: 'i', q: 12, a: 125, e: [] });

    // WS init clears ONLY wsInFlight*, leaving httpInFlightHits (10) intact
    expect(client.getOptimisticHits()).toBe(10);

    // User sends +5 new hits over WS -> wsInFlightHits = [5], httpInFlightHits = 10
    for (let i = 0; i < 5; i++) client.recordHit();
    client.flushPending(false);
    expect(ws.sent).toEqual(['{"t":"e","n":5}']);
    expect(client.getOptimisticHits()).toBe(15);

    // Now the older HTTP POST /api/enrich resolves with stale a=110
    resolveEnrich({
      ok: true,
      json: async () => ({
        ok: true,
        accepted: false,
        e: null,
        s: { t: 'i', q: 10, a: 110, e: [] },
      }),
    });
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();

    // Must release ONLY the 10 HTTP hits, preserve the 5 WS hits, and NOT regress a=125!
    expect(states.at(-1)!.allTimePresses).toBe(125);
    expect(client.getOptimisticHits()).toBe(5);
    expect(states.at(-1)!.allTimePresses + client.getOptimisticHits()).toBe(130);

    client.stop();
  });

  it('expires wsInFlightHits FIFO per batch and survives a delayed 11s server tick under 18s timeout', () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false });

    const states: RealtimeState[] = [];
    const client = new RealtimeClient({ onState: (s) => states.push(s) });
    client.start();
    const ws = MockWebSocket.instances[0];
    ws.triggerOpen();
    ws.triggerMessage({ t: 'i', q: 10, a: 100, e: [] });

    // Batch 1 (+10) flushed at t = 0
    for (let i = 0; i < 10; i++) client.recordHit();
    client.flushPending(false);
    expect(client.getOptimisticHits()).toBe(10);

    // Batch 2 (+20) flushed at t = 6s
    vi.advanceTimersByTime(6_000);
    for (let i = 0; i < 20; i++) client.recordHit();
    client.flushPending(false);
    expect(client.getOptimisticHits()).toBe(30);

    // Delayed tick at t = 11s (past old 12s margin risk; well inside new 18s timeout)
    vi.advanceTimersByTime(5_000);
    expect(client.getOptimisticHits()).toBe(30);

    // Simulate Batch 1 dropped on server -> at t = 18s, ONLY Batch 1 expires, Batch 2 (+20) stays alive!
    vi.advanceTimersByTime(IN_FLIGHT_HITS_TIMEOUT_MS - 11_000);
    expect(client.getOptimisticHits()).toBe(20);
    expect(states.at(-1)!.optimisticHits).toBe(20);

    // Batch 2 arrives at t = 20s (still before its t = 24s expiry) -> reconciles smoothly to 120
    vi.advanceTimersByTime(2_000);
    ws.triggerMessage({ t: 'd', a: 120 });
    expect(client.getOptimisticHits()).toBe(0);
    expect(states.at(-1)!.allTimePresses).toBe(120);

    client.stop();
  });

  it('transitions hydrated from false to true only after receiving a server snapshot', () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false });

    const states: RealtimeState[] = [];
    const client = new RealtimeClient({ onState: (s) => states.push(s) });
    client.start();
    const ws = MockWebSocket.instances[0];

    // Local clicks before WS init keep hydrated === false
    client.recordButtonPress(null);
    expect(states.at(-1)!.hydrated).toBe(false);
    expect(states.at(-1)!.localQuitSeq).toBe(1);
    expect(states.at(-1)!.localHitSeq).toBe(1);

    // WS open alone (before t:'i') still keeps hydrated === false
    ws.triggerOpen();
    expect(states.at(-1)!.hydrated).toBe(false);

    // First server init snapshot flips hydrated -> true
    ws.triggerMessage({ t: 'i', q: 120, a: 14_500, e: [] });
    expect(states.at(-1)!.hydrated).toBe(true);
    expect(states.at(-1)!.wantToQuit24h + states.at(-1)!.optimisticQuit).toBe(121);
    expect(states.at(-1)!.allTimePresses + states.at(-1)!.optimisticHits).toBe(14_501);

    client.stop();
  });
});
