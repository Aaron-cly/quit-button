import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ENRICH_CULPRIT_DEBOUNCE_MS,
  ENRICH_MILESTONE_DEBOUNCE_MS,
  HIDDEN_DISCONNECT_MS,
  HTTP_FALLBACK_DELAY_MS,
  PRESS_IDLE_FLUSH_MS,
  PRESS_MODAL_IDLE_FLUSH_MS,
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
      location: { protocol: 'https:', host: 'thequitbutton.app' },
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
      u: 3,
      l: 10,
      e: [
        ['2', 'Tokyo', -1, 0, 10],
        ['1', 'Hong Kong', -1, 0, 20],
      ],
      c: [1, 0, 0, 0, 0, 0, 0, 0],
    });

    // Delta tick updates ONLY presence (u) — q, events, topCulprits stay intact
    ws.triggerMessage({ t: 'd', u: 4 });
    let latest = states.at(-1)!;
    expect(latest.activeUsers).toBe(4);
    expect(latest.wantToQuit24h).toBe(5);
    expect(latest.topCulprits).toEqual([{ culprit: 'pointless-meeting', count: 1 }]);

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
});
