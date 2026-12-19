import {
  ENRICH_CULPRIT_DEBOUNCE_MS,
  ENRICH_MILESTONE_DEBOUNCE_MS,
  HIDDEN_DISCONNECT_MS,
  HTTP_FALLBACK_DELAY_MS,
  HTTP_POLL_MS,
  PRESS_IDLE_FLUSH_MS,
  PRESS_MODAL_IDLE_FLUSH_MS,
  WS_HEARTBEAT_MS,
  WS_PONG_TIMEOUT_MS,
} from '../config';
import {
  type CulpritId,
  type CulpritTally,
  HEARTBEAT_PING,
  type InitStatePayload,
  type SignalMilestone,
  type SpecificCulpritId,
  type TickDeltaPayload,
  type TickerEvent,
  decodeServerFrame,
  decodeServerObject,
  decodeWireEvent,
  encodeClientEnrich,
  encodeClientPress,
  normalizeCulprit,
} from '../types/protocol';

export interface RealtimeState {
  wantToQuit24h: number;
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

const MILESTONE_RANK: Record<SignalMilestone, number> = {
  'desk-shattered': 1,
  'button-broken': 2,
};

function mergeMilestone(
  existing: SignalMilestone | null,
  incoming: SignalMilestone | null,
): SignalMilestone | null {
  if (!existing) return incoming;
  if (!incoming) return existing;
  return MILESTONE_RANK[incoming] > MILESTONE_RANK[existing] ? incoming : existing;
}

interface PendingPressState {
  culprit: SpecificCulpritId | null;
  milestone: SignalMilestone | null;
}

interface PendingEnrichState {
  culprit?: SpecificCulpritId;
  milestone?: SignalMilestone;
}

export class RealtimeClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private heartbeatTimer: number | null = null;
  private pongTimer: number | null = null;
  private pollTimer: number | null = null;
  private httpFallbackTimer: number | null = null;
  private hiddenDisconnectTimer: number | null = null;
  private pressFlushTimer: number | null = null;
  private enrichFlushTimer: number | null = null;

  private reconnectAttempt = 0;
  private destroyed = false;
  private pausedForHidden = false;
  private wsEverOpened = false;
  private inFlightPress: Promise<void> | null = null;

  // Option A deferred client summary & post-flush enrich state
  private pendingPress: PendingPressState | null = null;
  private pendingEnrich: PendingEnrichState | null = null;
  private reasonModalOpen = false;
  private hasFlushedPress = false;
  private lastSentCulprit: SpecificCulpritId | null = null;
  private lastSentMilestone: SignalMilestone | null = null;

  private readonly handleOnline = (): void => {
    if (this.destroyed || this.pausedForHidden || this.state.connected) return;
    this.reconnectAttempt = 0;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.connectWs();
    this.scheduleHttpFallback();
  };

  private readonly handlePageHide = (): void => {
    if (this.destroyed) return;
    this.flushPending(true);
  };

  private readonly handleVisibilityChange = (): void => {
    if (this.destroyed || typeof document === 'undefined') return;

    if (document.visibilityState === 'hidden') {
      // Flush any buffered press/enrich before OS suspends or kills the background tab
      this.flushPending(true);

      if (this.hiddenDisconnectTimer === null && !this.pausedForHidden) {
        this.hiddenDisconnectTimer = window.setTimeout(() => {
          this.hiddenDisconnectTimer = null;
          if (this.destroyed || document.visibilityState !== 'hidden') return;
          this.pauseForHiddenTab();
        }, HIDDEN_DISCONNECT_MS);
      }
      return;
    }

    // Tab became visible again
    if (this.hiddenDisconnectTimer !== null) {
      window.clearTimeout(this.hiddenDisconnectTimer);
      this.hiddenDisconnectTimer = null;
    }

    if (this.pausedForHidden) {
      this.pausedForHidden = false;
      this.reconnectAttempt = 0;
      this.state.transport = 'connecting';
      this.connectWs();
      this.scheduleHttpFallback();
    }
  };

  private state: RealtimeState = {
    wantToQuit24h: 0,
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
    this.pausedForHidden = false;
    if (typeof window !== 'undefined') {
      window.addEventListener('online', this.handleOnline);
      window.addEventListener('pagehide', this.handlePageHide);
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.handleVisibilityChange);
    }
    // WS-first bootstrap: avoid redundant eager GET /api/state when WS opens fast
    this.connectWs();
    this.scheduleHttpFallback();
  }

  stop(): void {
    this.destroyed = true;
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', this.handleOnline);
      window.removeEventListener('pagehide', this.handlePageHide);
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    }
    this.clearTimers();
    this.clearFlushTimers();
    if (this.ws) {
      try {
        this.ws.close(1000, 'Client teardown');
      } catch {
        // Ignore
      }
      this.ws = null;
    }
  }

  hasPendingPress(): boolean {
    return this.pendingPress !== null;
  }

  private pauseForHiddenTab(): void {
    this.pausedForHidden = true;
    this.clearConnectionTimers();
    if (this.ws) {
      const ws = this.ws;
      this.ws = null;
      try {
        ws.close(1000, 'Tab hidden');
      } catch {
        // Ignore
      }
    }
    this.state.connected = false;
    this.emit();
  }

  private clearPongTimer(): void {
    if (this.pongTimer !== null) {
      window.clearTimeout(this.pongTimer);
      this.pongTimer = null;
    }
  }

  private clearHttpFallbackTimer(): void {
    if (this.httpFallbackTimer !== null) {
      window.clearTimeout(this.httpFallbackTimer);
      this.httpFallbackTimer = null;
    }
  }

  private clearConnectionTimers(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    this.clearPongTimer();
    this.clearHttpFallbackTimer();
    if (this.pollTimer !== null) {
      window.clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  private clearFlushTimers(): void {
    if (this.pressFlushTimer !== null) {
      window.clearTimeout(this.pressFlushTimer);
      this.pressFlushTimer = null;
    }
    if (this.enrichFlushTimer !== null) {
      window.clearTimeout(this.enrichFlushTimer);
      this.enrichFlushTimer = null;
    }
  }

  private clearTimers(): void {
    this.clearConnectionTimers();
    if (this.hiddenDisconnectTimer !== null) {
      window.clearTimeout(this.hiddenDisconnectTimer);
      this.hiddenDisconnectTimer = null;
    }
  }

  private scheduleHttpFallback(): void {
    if (this.destroyed || this.pausedForHidden || this.state.connected) return;
    if (typeof window === 'undefined') return;
    this.clearHttpFallbackTimer();
    this.httpFallbackTimer = window.setTimeout(() => {
      this.httpFallbackTimer = null;
      if (!this.destroyed && !this.pausedForHidden && !this.state.connected) {
        void this.fetchHttpSnapshot();
      }
    }, HTTP_FALLBACK_DELAY_MS);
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
      activeUsers: payload.activeUsers,
      lastSignalAt: payload.lastSignalAt,
      recentEvents: payload.recentEvents.slice(0, MAX_CLIENT_EVENTS),
      topCulprits: Array.isArray(payload.topCulprits) ? payload.topCulprits : [],
    };
    this.emit();
  }

  private applyTickDelta(delta: TickDeltaPayload): void {
    if (delta.wantToQuit24h !== undefined) {
      this.state.wantToQuit24h = delta.wantToQuit24h;
    }
    if (delta.activeUsers !== undefined) {
      this.state.activeUsers = delta.activeUsers;
    }
    if (delta.lastSignalAt !== undefined) {
      this.state.lastSignalAt = delta.lastSignalAt;
    }
    if (delta.topCulprits !== undefined) {
      this.state.topCulprits = delta.topCulprits;
    }
    if (delta.events && delta.events.length > 0) {
      for (let i = delta.events.length - 1; i >= 0; i--) {
        this.upsertEvent(delta.events[i], true);
      }
    }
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
    if (this.destroyed || this.pausedForHidden || this.state.connected) return;
    try {
      const res = await fetch('/api/state', {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
      if (!res.ok || this.destroyed || this.pausedForHidden || this.state.connected) return;
      const raw = (await res.json()) as unknown;
      if (this.destroyed || this.pausedForHidden || this.state.connected) return;
      const decoded = decodeServerObject(raw);
      if (decoded && decoded.type === 'init') {
        this.state.transport = 'http';
        this.applyInitSnapshot(decoded);
      }
    } catch {
      // Offline or local preview without worker
    }
  }

  private startHttpPolling(): void {
    if (this.pollTimer !== null || this.destroyed || this.pausedForHidden) return;
    this.pollTimer = window.setInterval(() => {
      if (!this.state.connected && !this.pausedForHidden) {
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
    if (this.pausedForHidden) return;
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.CONNECTING || this.ws.readyState === WebSocket.OPEN)
    ) {
      return;
    }
    if (this.destroyed || typeof window === 'undefined' || typeof WebSocket === 'undefined') {
      this.state.transport = 'http';
      void this.fetchHttpSnapshot();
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
      void this.fetchHttpSnapshot();
      this.startHttpPolling();
      this.emit();
      return;
    }

    this.ws = ws;

    ws.addEventListener('open', () => {
      if (this.destroyed || this.pausedForHidden) {
        ws.close(1000, 'Cancelled');
        return;
      }
      this.wsEverOpened = true;
      this.reconnectAttempt = 0;
      this.state.connected = true;
      this.state.transport = 'ws';
      this.clearHttpFallbackTimer();
      this.stopHttpPolling();
      this.emit();

      if (this.heartbeatTimer !== null) window.clearInterval(this.heartbeatTimer);
      this.clearPongTimer();
      this.heartbeatTimer = window.setInterval(() => {
        if (this.ws === ws && this.ws.readyState === WebSocket.OPEN) {
          if (this.sendWsRaw(HEARTBEAT_PING)) {
            this.clearPongTimer();
            this.pongTimer = window.setTimeout(() => {
              if (this.ws === ws) {
                try {
                  ws.close(4000, 'Heartbeat timeout');
                } catch {
                  // Ignore
                }
              }
            }, WS_PONG_TIMEOUT_MS);
          }
        }
      }, WS_HEARTBEAT_MS);
    });

    ws.addEventListener('message', (event) => {
      if (typeof event.data !== 'string') return;
      const msg = decodeServerFrame(event.data);
      if (!msg) return;

      // Any valid inbound server frame proves the socket is alive
      this.clearPongTimer();

      if (msg.type === 'pong') {
        return;
      } else if (msg.type === 'init') {
        this.applyInitSnapshot(msg);
      } else if (msg.type === 'tick') {
        this.applyTickDelta(msg);
      } else if (msg.type === 'event') {
        this.state.wantToQuit24h = msg.wantToQuit24h;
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
      if (this.pausedForHidden || this.destroyed) {
        return;
      }

      this.state.transport = 'http';
      this.clearHttpFallbackTimer();
      if (!this.wsEverOpened) {
        void this.fetchHttpSnapshot();
      }
      this.startHttpPolling();
      this.emit();

      const baseDelay = this.wsEverOpened ? 1200 : 4000;
      const expDelay = Math.min(30_000, baseDelay * Math.pow(1.7, this.reconnectAttempt));
      const jitter = 0.75 + Math.random() * 0.5;
      const delay = Math.round(expDelay * jitter);
      this.reconnectAttempt++;
      this.reconnectTimer = window.setTimeout(() => this.connectWs(), delay);
    });

    ws.addEventListener('error', () => {
      // 'close' event always follows and triggers fallback/reconnect
    });
  }

  private sendWsRaw(raw: string): boolean {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(raw);
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }

  private sendWsJson(payload: unknown): boolean {
    return this.sendWsRaw(JSON.stringify(payload));
  }

  private sendBeaconFallback(path: string, payload: unknown): boolean {
    const serialized = JSON.stringify(payload);
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      try {
        const body =
          typeof Blob !== 'undefined'
            ? new Blob([serialized], { type: 'application/json' })
            : serialized;
        if (navigator.sendBeacon(path, body)) {
          return true;
        }
      } catch {
        // Fall through to keepalive fetch
      }
    }

    try {
      void fetch(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: serialized,
        keepalive: true,
      });
      return true;
    } catch {
      return false;
    }
  }

  private applyHttpMutationResponse(raw: unknown): void {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return;
    const data = raw as Record<string, unknown>;
    const accepted = Boolean(data.accepted);
    const stateObj = decodeServerObject(data.s ?? data.state);
    if (!stateObj || stateObj.type !== 'init') return;

    this.applyInitSnapshot(stateObj);
    if (!accepted) return;

    let eventId: string | null = null;
    if (data.e !== undefined && data.e !== null) {
      const decoded = decodeWireEvent(data.e, Date.now(), true);
      eventId = decoded?.id ?? null;
    } else if (data.event && typeof data.event === 'object') {
      const id = (data.event as { id?: unknown }).id;
      eventId = typeof id === 'string' ? id : null;
    }

    if (eventId) {
      this.state.recentEvents = this.state.recentEvents.map((ev) =>
        ev.id === eventId ? { ...ev, live: true } : ev,
      );
      this.emit();
    }
  }

  // ---- Option A Deferred Single Client Summary & Post-Flush Enrich ----

  private reschedulePressFlush(): void {
    if (!this.pendingPress || this.destroyed) return;
    if (this.pressFlushTimer !== null) {
      window.clearTimeout(this.pressFlushTimer);
      this.pressFlushTimer = null;
    }
    const delayMs = this.reasonModalOpen ? PRESS_MODAL_IDLE_FLUSH_MS : PRESS_IDLE_FLUSH_MS;
    this.pressFlushTimer = window.setTimeout(() => {
      this.pressFlushTimer = null;
      void this.flushPendingPress(false);
    }, delayMs);
  }

  queuePress(culprit: CulpritId | null, milestone: SignalMilestone | null = null): void {
    const normalizedCulprit = normalizeCulprit(culprit);
    if (!this.pendingPress) {
      this.pendingPress = {
        culprit: normalizedCulprit,
        milestone,
      };
    } else {
      if (normalizedCulprit) {
        this.pendingPress.culprit = normalizedCulprit;
      }
      this.pendingPress.milestone = mergeMilestone(this.pendingPress.milestone, milestone);
    }
    this.reschedulePressFlush();
  }

  recordClickActivity(): void {
    if (this.pendingPress) {
      this.reschedulePressFlush();
    }
  }

  setReasonModalOpen(open: boolean): void {
    this.reasonModalOpen = open;
    if (this.pendingPress) {
      this.reschedulePressFlush();
    }
  }

  queueMilestone(milestone: SignalMilestone): void {
    if (this.pendingPress) {
      this.pendingPress.milestone = mergeMilestone(this.pendingPress.milestone, milestone);
      this.reschedulePressFlush();
      return;
    }

    if (!this.hasFlushedPress) return;

    const merged = mergeMilestone(this.lastSentMilestone, milestone);
    if (merged === this.lastSentMilestone) return;

    this.pendingEnrich = {
      ...this.pendingEnrich,
      milestone: mergeMilestone(this.pendingEnrich?.milestone ?? null, milestone) ?? undefined,
    };
    this.scheduleEnrichFlush(ENRICH_MILESTONE_DEBOUNCE_MS);
  }

  queueCulprit(culprit: CulpritId | null): void {
    const normalized = normalizeCulprit(culprit);
    if (!normalized) return;

    if (this.pendingPress) {
      this.pendingPress.culprit = normalized;
      // Flush press + culprit + milestone immediately in 1 single frame
      void this.flushPendingPress(false);
      return;
    }

    if (!this.hasFlushedPress) return;

    if (normalized === this.lastSentCulprit && !this.pendingEnrich?.culprit) {
      return;
    }

    this.pendingEnrich = {
      ...this.pendingEnrich,
      culprit: normalized,
    };
    this.scheduleEnrichFlush(ENRICH_CULPRIT_DEBOUNCE_MS);
  }

  private scheduleEnrichFlush(delayMs: number): void {
    if (!this.pendingEnrich || this.destroyed) return;
    if (this.enrichFlushTimer !== null) {
      window.clearTimeout(this.enrichFlushTimer);
      this.enrichFlushTimer = null;
    }
    this.enrichFlushTimer = window.setTimeout(() => {
      this.enrichFlushTimer = null;
      void this.flushPendingEnrich(false);
    }, delayMs);
  }

  flushPending(useBeacon = false): void {
    if (this.pendingPress) {
      void this.flushPendingPress(useBeacon);
    }
    if (this.pendingEnrich) {
      void this.flushPendingEnrich(useBeacon);
    }
  }

  private async flushPendingPress(useBeacon: boolean): Promise<void> {
    if (this.pressFlushTimer !== null) {
      window.clearTimeout(this.pressFlushTimer);
      this.pressFlushTimer = null;
    }
    const payload = this.pendingPress;
    if (!payload) return;
    this.pendingPress = null;

    this.hasFlushedPress = true;
    this.lastSentCulprit = payload.culprit ?? this.lastSentCulprit;
    this.lastSentMilestone = mergeMilestone(this.lastSentMilestone, payload.milestone);

    const wireFrame = encodeClientPress(payload.culprit, payload.milestone);

    if (this.sendWsJson(wireFrame)) {
      return;
    }

    if (useBeacon) {
      this.sendBeaconFallback('/api/press', wireFrame);
      return;
    }

    await this.sendPressHttp(wireFrame);
  }

  private async flushPendingEnrich(useBeacon: boolean): Promise<void> {
    if (this.enrichFlushTimer !== null) {
      window.clearTimeout(this.enrichFlushTimer);
      this.enrichFlushTimer = null;
    }
    const payload = this.pendingEnrich;
    if (!payload) return;
    this.pendingEnrich = null;

    const nextCulprit =
      payload.culprit && payload.culprit !== this.lastSentCulprit ? payload.culprit : undefined;
    const nextMilestone =
      payload.milestone &&
      mergeMilestone(this.lastSentMilestone, payload.milestone) !== this.lastSentMilestone
        ? payload.milestone
        : undefined;

    if (!nextCulprit && !nextMilestone) return;

    if (nextCulprit) this.lastSentCulprit = nextCulprit;
    if (nextMilestone) {
      this.lastSentMilestone = mergeMilestone(this.lastSentMilestone, nextMilestone);
    }

    const wireFrame = encodeClientEnrich(nextCulprit, nextMilestone);

    if (this.sendWsJson(wireFrame)) {
      return;
    }

    if (useBeacon) {
      this.sendBeaconFallback('/api/enrich', wireFrame);
      return;
    }

    await this.sendEnrichHttp(wireFrame);
  }

  // ---- Direct Immediate Send Methods (also used by tests / fallback) ----

  async sendPress(
    culprit: CulpritId | null,
    milestone: SignalMilestone | null = null,
  ): Promise<void> {
    const normalized = normalizeCulprit(culprit);
    this.hasFlushedPress = true;
    this.lastSentCulprit = normalized ?? this.lastSentCulprit;
    this.lastSentMilestone = mergeMilestone(this.lastSentMilestone, milestone);

    const wireFrame = encodeClientPress(normalized, milestone);
    if (this.sendWsJson(wireFrame)) {
      return;
    }
    await this.sendPressHttp(wireFrame);
  }

  private async sendPressHttp(wireFrame: ReturnType<typeof encodeClientPress>): Promise<void> {
    const request = (async () => {
      try {
        const res = await fetch('/api/press', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(wireFrame),
        });
        if (!res.ok) return;
        const data = (await res.json()) as unknown;
        this.applyHttpMutationResponse(data);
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
    const normalizedCulprit = normalizeCulprit(payload.culprit) ?? undefined;
    const normalizedMilestone =
      payload.milestone === undefined || payload.milestone === null ? undefined : payload.milestone;

    if (!normalizedCulprit && !normalizedMilestone) {
      return;
    }

    if (normalizedCulprit) this.lastSentCulprit = normalizedCulprit;
    if (normalizedMilestone) {
      this.lastSentMilestone = mergeMilestone(this.lastSentMilestone, normalizedMilestone);
    }

    const wireFrame = encodeClientEnrich(normalizedCulprit, normalizedMilestone);
    if (this.sendWsJson(wireFrame)) {
      return;
    }

    await this.sendEnrichHttp(wireFrame);
  }

  private async sendEnrichHttp(wireFrame: ReturnType<typeof encodeClientEnrich>): Promise<void> {
    if (this.inFlightPress) {
      await this.inFlightPress;
    }

    try {
      const res = await fetch('/api/enrich', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(wireFrame),
      });
      if (!res.ok) return;
      const data = (await res.json()) as unknown;
      this.applyHttpMutationResponse(data);
    } catch {
      // Offline / network error — local UX stays responsive
    }
  }
}
