import type {
  ClientMessage,
  CulpritId,
  CulpritTally,
  InitStatePayload,
  ServerMessage,
  SignalMilestone,
  SpiceLevel,
  TickerEvent,
} from '../types/protocol';

export interface RealtimeState {
  wantToQuit24h: number;
  actuallySentAllTime: number;
  activeUsers: number | null;
  lastSignalAt: number | null;
  recentEvents: TickerEvent[];
  topCulprits: CulpritTally[];
  connected: boolean;
  transport: 'ws' | 'http' | 'connecting';
}

export interface RealtimeCallbacks {
  onState: (state: RealtimeState) => void;
}

const MAX_CLIENT_EVENTS = 20;
const HEARTBEAT_MS = 25_000;
const PONG_TIMEOUT_MS = 8_000;
const HTTP_POLL_MS = 15_000;

export class RealtimeClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private heartbeatTimer: number | null = null;
  private pongTimer: number | null = null;
  private pollTimer: number | null = null;
  private reconnectAttempt = 0;
  private destroyed = false;
  private wsEverOpened = false;
  private inFlightPress: Promise<void> | null = null;
  private readonly handleOnline = (): void => {
    if (this.destroyed || this.state.connected) return;
    this.reconnectAttempt = 0;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    void this.fetchHttpSnapshot();
    this.connectWs();
  };

  private state: RealtimeState = {
    wantToQuit24h: 0,
    actuallySentAllTime: 0,
    activeUsers: null,
    lastSignalAt: null,
    recentEvents: [],
    topCulprits: [],
    connected: false,
    transport: 'connecting',
  };

  private readonly callbacks: RealtimeCallbacks;

  constructor(callbacks: RealtimeCallbacks) {
    this.callbacks = callbacks;
  }

  start(): void {
    this.destroyed = false;
    if (typeof window !== 'undefined') {
      window.addEventListener('online', this.handleOnline);
    }
    void this.fetchHttpSnapshot();
    this.connectWs();
  }

  stop(): void {
    this.destroyed = true;
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', this.handleOnline);
    }
    this.clearTimers();
    if (this.ws) {
      try {
        this.ws.close(1000, 'Client teardown');
      } catch {
        // Ignore
      }
      this.ws = null;
    }
  }

  private clearPongTimer(): void {
    if (this.pongTimer !== null) {
      window.clearTimeout(this.pongTimer);
      this.pongTimer = null;
    }
  }

  private clearTimers(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    this.clearPongTimer();
    if (this.pollTimer !== null) {
      window.clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  private emit(): void {
    if (this.destroyed) return;
    this.callbacks.onState({
      ...this.state,
      recentEvents: [...this.state.recentEvents],
      topCulprits: [...this.state.topCulprits],
    });
  }

  private applyInitSnapshot(payload: InitStatePayload): void {
    this.state = {
      ...this.state,
      wantToQuit24h: payload.wantToQuit24h,
      actuallySentAllTime: payload.actuallySentAllTime,
      activeUsers: payload.activeUsers,
      lastSignalAt: payload.lastSignalAt,
      recentEvents: payload.recentEvents.slice(0, MAX_CLIENT_EVENTS),
      topCulprits: Array.isArray(payload.topCulprits) ? payload.topCulprits : [],
    };
    this.emit();
  }

  private upsertEvent(event: TickerEvent, markLive: boolean): void {
    const existing = this.state.recentEvents.find((e) => e.id === event.id);
    const nextEvent: TickerEvent =
      markLive || existing?.live ? { ...event, live: true } : { ...event };
    const rest = this.state.recentEvents.filter((e) => e.id !== event.id);
    this.state.recentEvents = [nextEvent, ...rest].slice(0, MAX_CLIENT_EVENTS);
  }

  private async fetchHttpSnapshot(): Promise<void> {
    if (this.destroyed || this.state.connected) return;
    try {
      const res = await fetch('/api/state', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      if (!res.ok || this.destroyed || this.state.connected) return;
      const data = (await res.json()) as InitStatePayload;
      if (this.destroyed || this.state.connected) return;
      if (data && data.type === 'init') {
        this.state.transport = 'http';
        this.applyInitSnapshot(data);
      }
    } catch {
      // Offline or local preview without worker
    }
  }

  private startHttpPolling(): void {
    if (this.pollTimer !== null || this.destroyed) return;
    this.pollTimer = window.setInterval(() => {
      if (!this.state.connected) {
        void this.fetchHttpSnapshot();
      }
    }, HTTP_POLL_MS);
  }

  private stopHttpPolling(): void {
    if (this.pollTimer !== null) {
      window.clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  private connectWs(): void {
    if (this.ws && (this.ws.readyState === WebSocket.CONNECTING || this.ws.readyState === WebSocket.OPEN)) {
      return;
    }
    if (this.destroyed || typeof window === 'undefined' || typeof WebSocket === 'undefined') {
      this.state.transport = 'http';
      this.startHttpPolling();
      this.emit();
      return;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;

    let ws: WebSocket;
    try {
      ws = new WebSocket(wsUrl);
    } catch {
      this.state.transport = 'http';
      this.startHttpPolling();
      this.emit();
      return;
    }

    this.ws = ws;

    ws.addEventListener('open', () => {
      if (this.destroyed) {
        ws.close();
        return;
      }
      this.wsEverOpened = true;
      this.reconnectAttempt = 0;
      this.state.connected = true;
      this.state.transport = 'ws';
      this.stopHttpPolling();
      this.emit();

      if (this.heartbeatTimer !== null) window.clearInterval(this.heartbeatTimer);
      this.clearPongTimer();
      this.heartbeatTimer = window.setInterval(() => {
        if (this.ws === ws && this.ws.readyState === WebSocket.OPEN) {
          if (this.sendWsFrame({ type: 'ping' })) {
            this.clearPongTimer();
            this.pongTimer = window.setTimeout(() => {
              if (this.ws === ws) {
                try {
                  ws.close(4000, 'Heartbeat timeout');
                } catch {
                  // Ignore
                }
              }
            }, PONG_TIMEOUT_MS);
          }
        }
      }, HEARTBEAT_MS);
    });

    ws.addEventListener('message', (event) => {
      if (typeof event.data !== 'string') return;
      let msg: ServerMessage;
      try {
        msg = JSON.parse(event.data) as ServerMessage;
      } catch {
        return;
      }

      // Any valid inbound server frame proves the socket is alive
      this.clearPongTimer();

      if (msg.type === 'pong') {
        return;
      } else if (msg.type === 'init') {
        this.applyInitSnapshot(msg);
      } else if (msg.type === 'event') {
        this.state.wantToQuit24h = msg.wantToQuit24h;
        this.state.actuallySentAllTime = msg.actuallySentAllTime;
        this.state.activeUsers = msg.activeUsers;
        this.state.lastSignalAt = msg.lastSignalAt;
        if (Array.isArray(msg.topCulprits)) {
          this.state.topCulprits = msg.topCulprits;
        }
        this.upsertEvent(msg.event, true);
        this.emit();
      } else if (msg.type === 'presence') {
        this.state.activeUsers = msg.activeUsers;
        this.state.wantToQuit24h = msg.wantToQuit24h;
        if (typeof msg.actuallySentAllTime === 'number') {
          this.state.actuallySentAllTime = msg.actuallySentAllTime;
        }
        if (msg.lastSignalAt !== undefined) {
          this.state.lastSignalAt = msg.lastSignalAt;
        }
        if (Array.isArray(msg.topCulprits)) {
          this.state.topCulprits = msg.topCulprits;
        }
        this.emit();
      }
    });

    ws.addEventListener('close', () => {
      if (this.heartbeatTimer !== null) {
        window.clearInterval(this.heartbeatTimer);
        this.heartbeatTimer = null;
      }
      this.clearPongTimer();
      if (this.ws === ws) {
        this.ws = null;
      }
      this.state.connected = false;
      this.state.transport = 'http';
      this.startHttpPolling();
      this.emit();

      if (!this.destroyed) {
        const baseDelay = this.wsEverOpened ? 1200 : 4000;
        const expDelay = Math.min(30_000, baseDelay * Math.pow(1.7, this.reconnectAttempt));
        const jitter = 0.75 + Math.random() * 0.5;
        const delay = Math.round(expDelay * jitter);
        this.reconnectAttempt++;
        this.reconnectTimer = window.setTimeout(() => this.connectWs(), delay);
      }
    });

    ws.addEventListener('error', () => {
      // 'close' event always follows and triggers fallback/reconnect
    });
  }

  private sendWsFrame(payload: ClientMessage): boolean {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(JSON.stringify(payload));
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }

  async sendPress(culprit: CulpritId | null): Promise<void> {
    const normalized = culprit === 'general' ? null : culprit;
    if (this.sendWsFrame({ type: 'press', culprit: normalized })) {
      return;
    }

    const request = (async () => {
      try {
        const res = await fetch('/api/press', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ culprit: normalized }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          accepted?: boolean;
          event?: TickerEvent | null;
          state?: InitStatePayload;
        };
        if (data.state && data.state.type === 'init') {
          this.applyInitSnapshot(data.state);
          if (data.accepted && data.event) {
            this.state.recentEvents = this.state.recentEvents.map((ev) =>
              ev.id === data.event?.id ? { ...ev, live: true } : ev,
            );
            this.emit();
          }
        }
      } catch {
        // Offline / network error — local UX stays responsive
      }
    })();

    this.inFlightPress = request;
    try {
      await request;
    } finally {
      if (this.inFlightPress === request) {
        this.inFlightPress = null;
      }
    }
  }

  async sendEnrich(payload: {
    culprit?: CulpritId | null;
    milestone?: SignalMilestone | null;
  }): Promise<void> {
    const normalizedCulprit =
      payload.culprit === undefined || payload.culprit === null || payload.culprit === 'general'
        ? undefined
        : payload.culprit;
    const normalizedMilestone =
      payload.milestone === undefined || payload.milestone === null ? undefined : payload.milestone;

    if (!normalizedCulprit && !normalizedMilestone) {
      return;
    }

    const frame: ClientMessage = {
      type: 'enrich',
      ...(normalizedCulprit ? { culprit: normalizedCulprit } : {}),
      ...(normalizedMilestone ? { milestone: normalizedMilestone } : {}),
    };

    if (this.sendWsFrame(frame)) {
      return;
    }

    if (this.inFlightPress) {
      await this.inFlightPress;
    }

    try {
      const res = await fetch('/api/enrich', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(normalizedCulprit ? { culprit: normalizedCulprit } : {}),
          ...(normalizedMilestone ? { milestone: normalizedMilestone } : {}),
        }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        accepted?: boolean;
        event?: TickerEvent | null;
        state?: InitStatePayload;
      };
      if (data.state && data.state.type === 'init') {
        this.applyInitSnapshot(data.state);
        if (data.accepted && data.event) {
          this.state.recentEvents = this.state.recentEvents.map((ev) =>
            ev.id === data.event?.id ? { ...ev, live: true } : ev,
          );
          this.emit();
        }
      }
    } catch {
      // Offline / network error — local UX stays responsive
    }
  }

  async sendConfirmed(culprit: CulpritId | null, spice: SpiceLevel): Promise<void> {
    const normalized = culprit === 'general' ? null : culprit;
    if (this.sendWsFrame({ type: 'sent', culprit: normalized, spice })) {
      return;
    }

    try {
      const res = await fetch('/api/sent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ culprit: normalized, spice }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        accepted?: boolean;
        event?: TickerEvent | null;
        state?: InitStatePayload;
      };
      if (data.state && data.state.type === 'init') {
        this.applyInitSnapshot(data.state);
      }
    } catch {
      // Offline / network error
    }
  }
}
