import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RealtimeClient, type RealtimeState } from '../lib/realtime';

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
    this.dispatch('message', { data: JSON.stringify(payload) });
  }

  private dispatch(type: string, event: unknown): void {
    for (const cb of this.listeners.get(type) ?? []) {
      cb(event);
    }
  }
}

describe('RealtimeClient resilience', () => {
  const originalWindow = globalThis.window;
  const originalWebSocket = globalThis.WebSocket;
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.useFakeTimers();
    MockWebSocket.instances = [];

    const eventListeners = new Map<string, Set<EventListener>>();
    const mockWindow = {
      location: { protocol: 'https:', host: 'thequitbutton.app' },
      setTimeout: globalThis.setTimeout.bind(globalThis),
      clearTimeout: globalThis.clearTimeout.bind(globalThis),
      setInterval: globalThis.setInterval.bind(globalThis),
      clearInterval: globalThis.clearInterval.bind(globalThis),
      addEventListener: (type: string, cb: EventListener) => {
        const set = eventListeners.get(type) ?? new Set();
        set.add(cb);
        eventListeners.set(type, set);
      },
      removeEventListener: (type: string, cb: EventListener) => {
        eventListeners.get(type)?.delete(cb);
      },
    };

    (globalThis as unknown as Record<string, unknown>).window = mockWindow;
    (globalThis as unknown as Record<string, unknown>).WebSocket = MockWebSocket;
  });

  afterEach(() => {
    vi.useRealTimers();
    (globalThis as unknown as Record<string, unknown>).window = originalWindow;
    (globalThis as unknown as Record<string, unknown>).WebSocket = originalWebSocket;
    globalThis.fetch = originalFetch;
  });

  it('closes zombie WebSocket if no pong arrives within timeout', () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false });

    const states: RealtimeState[] = [];
    const client = new RealtimeClient({ onState: (s) => states.push(s) });
    client.start();

    const ws = MockWebSocket.instances[0];
    ws.triggerOpen();
    expect(states.at(-1)?.connected).toBe(true);

    // Advance to first heartbeat ping (25s)
    vi.advanceTimersByTime(25_000);
    expect(ws.sent).toContain(JSON.stringify({ type: 'ping' }));

    // No pong arrives within 8s -> socket is force-closed with code 4000
    vi.advanceTimersByTime(8_000);
    expect(ws.closeCalls).toContainEqual({ code: 4000, reason: 'Heartbeat timeout' });
    expect(states.at(-1)?.connected).toBe(false);

    client.stop();
  });

  it('keeps WebSocket alive when server replies with pong', () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false });

    const states: RealtimeState[] = [];
    const client = new RealtimeClient({ onState: (s) => states.push(s) });
    client.start();

    const ws = MockWebSocket.instances[0];
    ws.triggerOpen();

    vi.advanceTimersByTime(25_000);
    expect(ws.sent).toContain(JSON.stringify({ type: 'ping' }));

    ws.triggerMessage({ type: 'pong' });
    vi.advanceTimersByTime(10_000);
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

    // WS opens and receives fresher state before HTTP snapshot resolves
    const ws = MockWebSocket.instances[0];
    ws.triggerOpen();
    ws.triggerMessage({
      type: 'init',
      wantToQuit24h: 42,
      actuallySentAllTime: 7,
      activeUsers: 20,
      lastSignalAt: 2000,
      recentEvents: [],
    });

    // Now stale HTTP snapshot resolves with older count
    resolveFetch({
      ok: true,
      json: async () => ({
        type: 'init',
        wantToQuit24h: 10,
        actuallySentAllTime: 1,
        activeUsers: null,
        lastSignalAt: 1000,
        recentEvents: [],
      }),
    });
    await Promise.resolve();
    await Promise.resolve();

    expect(states.at(-1)?.wantToQuit24h).toBe(42);
    expect(states.at(-1)?.transport).toBe('ws');

    client.stop();
  });
});
