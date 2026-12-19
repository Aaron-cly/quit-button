import {
  API_STATE_EDGE_CACHE_SECONDS,
  ENRICH_CULPRIT_DEBOUNCE_MS,
  ENRICH_MILESTONE_DEBOUNCE_MS,
  HIDDEN_DISCONNECT_MS,
  HITS_IDLE_FLUSH_MS,
  HTTP_FALLBACK_DELAY_MS,
  HTTP_POLL_MS,
  IN_FLIGHT_HITS_TIMEOUT_MS,
  IN_FLIGHT_QUIT_TIMEOUT_MS,
  MAX_HITS_PER_FRAME,
  PRESS_IDLE_FLUSH_MS,
  PRESS_MODAL_IDLE_FLUSH_MS,
  PRESS_SOCKET_COOLDOWN_MS,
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
  allTimePresses: number;
  optimisticQuit: number;
  optimisticHits: number;
  localQuitSeq: number;
  localHitSeq: number;
  hydrated: boolean;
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
const EDGE_CACHE_REGRESSION_GUARD_MS = API_STATE_EDGE_CACHE_SECONDS * 1000 + 2_000;

const MILESTONE_RANK: Record<SignalMilestone, number> = {
  'desk-shattered': 1,
  'button-broken': 2,
  'rage-pressed-100': 3,
  'button-resigned-300': 4,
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

interface InFlightBatch {
  count: number;
  expiresAt: number;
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
  private hitsFlushTimer: number | null = null;
  private wsInFlightHitsTimer: number | null = null;
  private wsInFlightQuitTimer: number | null = null;

  private reconnectAttempt = 0;
  private destroyed = false;
  private pausedForHidden = false;
  private wsEverOpened = false;

  // Serialized HTTP mutation queue & stale-response epoch guards
  private httpMutationChain: Promise<void> = Promise.resolve();
  private httpMutationsInFlight = 0;
  private stateEpoch = 0;
  private lastHttpMutationAt = 0;

  // Option A deferred client summary & post-flush enrich state
  private pendingPress: PendingPressState | null = null;
  private pendingEnrich: PendingEnrichState | null = null;
  private pendingHits = 0;

  // Separate WS (FIFO per-batch expiry) vs HTTP (request-owned) in-flight ledgers
  private wsInFlightHits: InFlightBatch[] = [];
  private httpInFlightHits = 0;
  private wsInFlightQuit: InFlightBatch[] = [];
  private httpInFlightQuit = 0;

  // Monotonic local press sequences for 0ms instant counter bumps
  private localQuitSeq = 0;
  private localHitSeq = 0;

  // Authoritative client-side cooldown stamped on actual flush (matching server lastPressAt)
  private lastPressFlushedAt = 0;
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
    allTimePresses: 0,
    optimisticQuit: 0,
    optimisticHits: 0,
    localQuitSeq: 0,
    localHitSeq: 0,
    hydrated: false,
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

  private sumBatches(batches: readonly InFlightBatch[]): number {
    let total = 0;
    for (let i = 0; i < batches.length; i++) {
      total += batches[i].count;
    }
    return total;
  }

  getOptimisticHits(): number {
    return this.pendingHits + this.sumBatches(this.wsInFlightHits) + this.httpInFlightHits;
  }

  getOptimisticQuit(): number {
    return (
      (this.pendingPress !== null ? 1 : 0) +
      this.sumBatches(this.wsInFlightQuit) +
      this.httpInFlightQuit
    );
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

  private clearHitsFlushTimer(): void {
    if (this.hitsFlushTimer !== null) {
      window.clearTimeout(this.hitsFlushTimer);
      this.hitsFlushTimer = null;
    }
  }

  private clearWsInFlightHitsTimer(): void {
    if (this.wsInFlightHitsTimer !== null) {
      window.clearTimeout(this.wsInFlightHitsTimer);
      this.wsInFlightHitsTimer = null;
    }
  }

  private clearWsInFlightQuitTimer(): void {
    if (this.wsInFlightQuitTimer !== null) {
      window.clearTimeout(this.wsInFlightQuitTimer);
      this.wsInFlightQuitTimer = null;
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
    this.clearHitsFlushTimer();
  }

  private clearTimers(): void {
    this.clearConnectionTimers();
    this.clearWsInFlightHitsTimer();
    this.clearWsInFlightQuitTimer();
    if (this.hiddenDisconnectTimer !== null) {
      window.clearTimeout(this.hiddenDisconnectTimer);
      this.hiddenDisconnectTimer = null;
    }
  }

  private addWsInFlightHits(count: number): void {
    if (count <= 0 || this.destroyed) return;
    this.wsInFlightHits.push({
      count,
      expiresAt: Date.now() + IN_FLIGHT_HITS_TIMEOUT_MS,
    });
    if (this.wsInFlightHitsTimer === null) {
      this.scheduleWsInFlightHitsTimer();
    }
  }

  private scheduleWsInFlightHitsTimer(): void {
    this.clearWsInFlightHitsTimer();
    if (this.destroyed || this.wsInFlightHits.length === 0 || typeof window === 'undefined') {
      return;
    }
    const delay = Math.max(0, this.wsInFlightHits[0].expiresAt - Date.now());
    this.wsInFlightHitsTimer = window.setTimeout(() => {
      this.wsInFlightHitsTimer = null;
      const now = Date.now();
      let changed = false;
      while (this.wsInFlightHits.length > 0 && this.wsInFlightHits[0].expiresAt <= now) {
        this.wsInFlightHits.shift();
        changed = true;
      }
      this.scheduleWsInFlightHitsTimer();
      if (changed) {
        this.emit();
      }
    }, delay);
  }

  private consumeWsInFlightHits(count: number): void {
    if (count <= 0 || this.wsInFlightHits.length === 0) return;
    let remaining = count;
    let headShifted = false;
    while (remaining > 0 && this.wsInFlightHits.length > 0) {
      const head = this.wsInFlightHits[0];
      if (head.count <= remaining) {
        remaining -= head.count;
        this.wsInFlightHits.shift();
        headShifted = true;
      } else {
        head.count -= remaining;
        remaining = 0;
      }
    }
    if (this.wsInFlightHits.length === 0) {
      this.clearWsInFlightHitsTimer();
    } else if (headShifted) {
      this.scheduleWsInFlightHitsTimer();
    }
  }

  private clearWsInFlightHits(): void {
    this.wsInFlightHits = [];
    this.clearWsInFlightHitsTimer();
  }

  private addWsInFlightQuit(count: number): void {
    if (count <= 0 || this.destroyed) return;
    this.wsInFlightQuit.push({
      count,
      expiresAt: Date.now() + IN_FLIGHT_QUIT_TIMEOUT_MS,
    });
    if (this.wsInFlightQuitTimer === null) {
      this.scheduleWsInFlightQuitTimer();
    }
  }

  private scheduleWsInFlightQuitTimer(): void {
    this.clearWsInFlightQuitTimer();
    if (this.destroyed || this.wsInFlightQuit.length === 0 || typeof window === 'undefined') {
      return;
    }
    const delay = Math.max(0, this.wsInFlightQuit[0].expiresAt - Date.now());
    this.wsInFlightQuitTimer = window.setTimeout(() => {
      this.wsInFlightQuitTimer = null;
      const now = Date.now();
      let changed = false;
      while (this.wsInFlightQuit.length > 0 && this.wsInFlightQuit[0].expiresAt <= now) {
        this.wsInFlightQuit.shift();
        changed = true;
      }
      this.scheduleWsInFlightQuitTimer();
      if (changed) {
        this.emit();
      }
    }, delay);
  }

  private consumeWsInFlightQuit(count: number): void {
    if (count <= 0 || this.wsInFlightQuit.length === 0) return;
    let remaining = count;
    let headShifted = false;
    while (remaining > 0 && this.wsInFlightQuit.length > 0) {
      const head = this.wsInFlightQuit[0];
      if (head.count <= remaining) {
        remaining -= head.count;
        this.wsInFlightQuit.shift();
        headShifted = true;
      } else {
        head.count -= remaining;
        remaining = 0;
      }
    }
    if (this.wsInFlightQuit.length === 0) {
      this.clearWsInFlightQuitTimer();
    } else if (headShifted) {
      this.scheduleWsInFlightQuitTimer();
    }
  }

  private clearWsInFlightQuit(): void {
    this.wsInFlightQuit = [];
    this.clearWsInFlightQuitTimer();
  }

  private takePendingHits(fallbackWhenEmpty: number): number {
    if (this.pendingHits <= 0) {
      this.clearHitsFlushTimer();
      return fallbackWhenEmpty;
    }
    const taken = Math.min(this.pendingHits, MAX_HITS_PER_FRAME);
    this.pendingHits -= taken;
    if (this.pendingHits === 0) {
      this.clearHitsFlushTimer();
    }
    return taken;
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
    this.state.optimisticQuit = this.getOptimisticQuit();
    this.state.optimisticHits = this.getOptimisticHits();
    this.state.localQuitSeq = this.localQuitSeq;
    this.state.localHitSeq = this.localHitSeq;
    this.callbacks.onState({
      ...this.state,
      recentEvents: [...this.state.recentEvents],
      topCulprits: [...this.state.topCulprits],
    });
  }

  private applyInitSnapshot(
    payload: InitStatePayload,
    options?: { clearWsInFlight?: boolean; liveEventId?: string | null },
  ): void {
    this.stateEpoch += 1;
    if (options?.clearWsInFlight) {
      this.clearWsInFlightHits();
      this.clearWsInFlightQuit();
    }
    const incomingAllTime =
      typeof payload.allTimePresses === 'number'
        ? Math.max(payload.allTimePresses, payload.wantToQuit24h)
        : payload.wantToQuit24h;
    const recentEvents = payload.recentEvents.slice(0, MAX_CLIENT_EVENTS);
    const markedEvents = options?.liveEventId
      ? recentEvents.map((ev) => (ev.id === options.liveEventId ? { ...ev, live: true } : ev))
      : recentEvents;

    this.state = {
      ...this.state,
      wantToQuit24h: payload.wantToQuit24h,
      allTimePresses: incomingAllTime,
      hydrated: true,
      activeUsers: payload.activeUsers,
      lastSignalAt: payload.lastSignalAt,
      recentEvents: markedEvents,
      topCulprits: Array.isArray(payload.topCulprits) ? payload.topCulprits : [],
    };
    this.emit();
  }

  private applyTickDelta(delta: TickDeltaPayload): void {
    this.stateEpoch += 1;
    this.state.hydrated = true;

    if (delta.wantToQuit24h !== undefined) {
      const qJump = delta.wantToQuit24h - this.state.wantToQuit24h;
      if (qJump > 0 && this.wsInFlightQuit.length > 0) {
        this.consumeWsInFlightQuit(qJump);
      }
      this.state.wantToQuit24h = delta.wantToQuit24h;
    }

    if (delta.allTimePresses !== undefined) {
      if (delta.allTimePresses < this.state.allTimePresses) {
        // Server or dev reset — drop stale WS in-flight hits
        this.clearWsInFlightHits();
      } else {
        const aJump = delta.allTimePresses - this.state.allTimePresses;
        if (aJump > 0 && this.wsInFlightHits.length > 0) {
          this.consumeWsInFlightHits(aJump);
        }
      }
      this.state.allTimePresses = delta.allTimePresses;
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
    if (
      this.destroyed ||
      this.pausedForHidden ||
      this.state.connected ||
      this.httpMutationsInFlight > 0
    ) {
      return;
    }
    const startedEpoch = this.stateEpoch;
    try {
      const res = await fetch('/api/state', {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
      if (
        !res.ok ||
        this.destroyed ||
        this.pausedForHidden ||
        this.state.connected ||
        this.httpMutationsInFlight > 0 ||
        this.stateEpoch !== startedEpoch
      ) {
        return;
      }
      const raw = (await res.json()) as unknown;
      if (
        this.destroyed ||
        this.pausedForHidden ||
        this.state.connected ||
        this.httpMutationsInFlight > 0 ||
        this.stateEpoch !== startedEpoch
      ) {
        return;
      }
      const decoded = decodeServerObject(raw);
      if (decoded && decoded.type === 'init') {
        const incomingAllTime =
          typeof decoded.allTimePresses === 'number'
            ? Math.max(decoded.allTimePresses, decoded.wantToQuit24h)
            : decoded.wantToQuit24h;
        if (
          this.lastHttpMutationAt > 0 &&
          Date.now() - this.lastHttpMutationAt < EDGE_CACHE_REGRESSION_GUARD_MS &&
          incomingAllTime < this.state.allTimePresses
        ) {
          return;
        }
        this.state.transport = 'http';
        this.applyInitSnapshot(decoded, { clearWsInFlight: false });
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
        this.applyInitSnapshot(msg, { clearWsInFlight: true });
      } else if (msg.type === 'tick') {
        this.applyTickDelta(msg);
      } else if (msg.type === 'event') {
        this.stateEpoch += 1;
        this.state.hydrated = true;
        const qJump = msg.wantToQuit24h - this.state.wantToQuit24h;
        if (qJump > 0 && this.wsInFlightQuit.length > 0) {
          this.consumeWsInFlightQuit(qJump);
        }
        this.state.wantToQuit24h = msg.wantToQuit24h;
        this.state.activeUsers = msg.activeUsers;
        this.state.lastSignalAt = msg.lastSignalAt;
        if (Array.isArray(msg.topCulprits)) {
          this.state.topCulprits = msg.topCulprits;
        }
        this.upsertEvent(msg.event, true);
        this.emit();
      } else if (msg.type === 'presence') {
        this.stateEpoch += 1;
        this.state.hydrated = true;
        const qJump = msg.wantToQuit24h - this.state.wantToQuit24h;
        if (qJump > 0 && this.wsInFlightQuit.length > 0) {
          this.consumeWsInFlightQuit(qJump);
        }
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

  private applyHttpMutationResponse(
    raw: unknown,
    startedEpoch: number,
    sentQuit: number,
  ): void {
    if (this.destroyed) return;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      this.emit();
      return;
    }
    const data = raw as Record<string, unknown>;
    const accepted = Boolean(data.accepted);
    const stateObj = decodeServerObject(data.s ?? data.state);
    if (!stateObj || stateObj.type !== 'init') {
      this.emit();
      return;
    }

    this.lastHttpMutationAt = Date.now();

    // If WS connected and delivered a fresher state while this HTTP mutation was in flight,
    // never overwrite the live WS state or clear wsInFlight*; only monotonically advance
    // our confirmed totals if the HTTP mutation landed after the WS init snapshot.
    if (this.state.connected && this.stateEpoch !== startedEpoch) {
      const incomingAllTime =
        typeof stateObj.allTimePresses === 'number'
          ? Math.max(stateObj.allTimePresses, stateObj.wantToQuit24h)
          : stateObj.wantToQuit24h;
      if (incomingAllTime > this.state.allTimePresses) {
        this.state.allTimePresses = incomingAllTime;
      }
      if (sentQuit > 0 && accepted && stateObj.wantToQuit24h > this.state.wantToQuit24h) {
        this.state.wantToQuit24h = stateObj.wantToQuit24h;
      }
      this.emit();
      return;
    }

    let eventId: string | null = null;
    if (accepted) {
      if (data.e !== undefined && data.e !== null) {
        const decoded = decodeWireEvent(data.e, Date.now(), true);
        eventId = decoded?.id ?? null;
      } else if (data.event && typeof data.event === 'object') {
        const id = (data.event as { id?: unknown }).id;
        eventId = typeof id === 'string' ? id : null;
      }
    }

    this.applyInitSnapshot(stateObj, {
      clearWsInFlight: false,
      liveEventId: eventId,
    });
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

  private scheduleHitsFlush(): void {
    if (this.pendingHits <= 0 || this.destroyed) return;
    this.clearHitsFlushTimer();
    this.hitsFlushTimer = window.setTimeout(() => {
      this.hitsFlushTimer = null;
      void this.flushPendingEnrich(false);
    }, HITS_IDLE_FLUSH_MS);
  }

  /**
   * Unified entry point for button clicks: owns cooldown checks (measured from
   * actual flush time), Option A press batching, raw hit accumulation, and milestones.
   */
  recordButtonPress(
    culprit: CulpritId | null,
    milestone: SignalMilestone | null = null,
    now = Date.now(),
  ): void {
    if (
      this.pendingPress === null &&
      (this.lastPressFlushedAt === 0 || now - this.lastPressFlushedAt >= PRESS_SOCKET_COOLDOWN_MS)
    ) {
      this.queuePress(culprit, milestone);
      return;
    }

    this.recordHit();
    if (milestone && (this.pendingPress !== null || this.hasFlushedPress)) {
      this.queueMilestone(milestone);
    }
  }

  queuePress(culprit: CulpritId | null, milestone: SignalMilestone | null = null): void {
    const normalizedCulprit = normalizeCulprit(culprit);
    this.clearHitsFlushTimer();
    this.pendingHits += 1;
    this.localHitSeq += 1;
    if (!this.pendingPress) {
      this.pendingPress = {
        culprit: normalizedCulprit,
        milestone,
      };
      this.localQuitSeq += 1;
    } else {
      if (normalizedCulprit) {
        this.pendingPress.culprit = normalizedCulprit;
      }
      this.pendingPress.milestone = mergeMilestone(this.pendingPress.milestone, milestone);
    }
    this.emit();
    if (this.pendingHits >= MAX_HITS_PER_FRAME) {
      void this.flushPendingPress(false);
      return;
    }
    this.reschedulePressFlush();
  }

  recordHit(): void {
    this.pendingHits += 1;
    this.localHitSeq += 1;
    this.emit();
    if (this.pendingHits >= MAX_HITS_PER_FRAME) {
      if (this.pendingPress) {
        void this.flushPendingPress(false);
      } else {
        void this.flushPendingEnrich(false);
      }
      return;
    }
    if (this.pendingPress) {
      this.reschedulePressFlush();
      return;
    }
    if (this.pendingEnrich) {
      // Piggyback onto the already-scheduled enrich debounce timer
      return;
    }
    this.scheduleHitsFlush();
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
    if (this.pendingEnrich || this.pendingHits > 0) {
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

    const hitsToSend = this.takePendingHits(1);
    if (this.pendingHits > 0) {
      this.scheduleHitsFlush();
    }

    this.hasFlushedPress = true;
    this.lastPressFlushedAt = Date.now();
    this.lastSentCulprit = payload.culprit ?? this.lastSentCulprit;
    this.lastSentMilestone = mergeMilestone(this.lastSentMilestone, payload.milestone);

    const wireFrame = encodeClientPress(payload.culprit, payload.milestone, hitsToSend);

    if (this.sendWsJson(wireFrame)) {
      this.addWsInFlightQuit(1);
      this.addWsInFlightHits(hitsToSend);
      return;
    }

    if (useBeacon) {
      this.addWsInFlightQuit(1);
      this.addWsInFlightHits(hitsToSend);
      this.sendBeaconFallback('/api/press', wireFrame);
      return;
    }

    await this.enqueueHttpMutation('/api/press', wireFrame, {
      sentQuit: 1,
      sentHits: hitsToSend,
    });
  }

  private async flushPendingEnrich(useBeacon: boolean): Promise<void> {
    if (this.enrichFlushTimer !== null) {
      window.clearTimeout(this.enrichFlushTimer);
      this.enrichFlushTimer = null;
    }
    const payload = this.pendingEnrich;
    this.pendingEnrich = null;
    const hitsToSend = this.takePendingHits(0);
    if (this.pendingHits > 0) {
      this.scheduleHitsFlush();
    }

    const nextCulprit =
      payload?.culprit && payload.culprit !== this.lastSentCulprit ? payload.culprit : undefined;
    const nextMilestone =
      payload?.milestone &&
      mergeMilestone(this.lastSentMilestone, payload.milestone) !== this.lastSentMilestone
        ? payload.milestone
        : undefined;

    if (!nextCulprit && !nextMilestone && hitsToSend === 0) return;

    if (nextCulprit) this.lastSentCulprit = nextCulprit;
    if (nextMilestone) {
      this.lastSentMilestone = mergeMilestone(this.lastSentMilestone, nextMilestone);
    }

    const wireFrame = encodeClientEnrich(nextCulprit, nextMilestone, hitsToSend);

    if (this.sendWsJson(wireFrame)) {
      if (hitsToSend > 0) {
        this.addWsInFlightHits(hitsToSend);
      }
      return;
    }

    if (useBeacon) {
      if (hitsToSend > 0) {
        this.addWsInFlightHits(hitsToSend);
      }
      this.sendBeaconFallback('/api/enrich', wireFrame);
      return;
    }

    await this.enqueueHttpMutation('/api/enrich', wireFrame, {
      sentQuit: 0,
      sentHits: hitsToSend,
    });
  }

  // ---- Direct Immediate Send Methods (also used by tests / fallback) ----

  async sendPress(
    culprit: CulpritId | null,
    milestone: SignalMilestone | null = null,
  ): Promise<void> {
    const normalized = normalizeCulprit(culprit);
    this.hasFlushedPress = true;
    this.lastPressFlushedAt = Date.now();
    this.lastSentCulprit = normalized ?? this.lastSentCulprit;
    this.lastSentMilestone = mergeMilestone(this.lastSentMilestone, milestone);

    const wireFrame = encodeClientPress(normalized, milestone);
    if (this.sendWsJson(wireFrame)) {
      this.addWsInFlightQuit(1);
      this.addWsInFlightHits(1);
      return;
    }
    await this.enqueueHttpMutation('/api/press', wireFrame, {
      sentQuit: 1,
      sentHits: 1,
    });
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

    await this.enqueueHttpMutation('/api/enrich', wireFrame, {
      sentQuit: 0,
      sentHits: 0,
    });
  }

  private enqueueHttpMutation(
    path: '/api/press' | '/api/enrich',
    wireFrame: unknown,
    options: { sentQuit: number; sentHits: number },
  ): Promise<void> {
    const { sentQuit, sentHits } = options;
    this.httpMutationsInFlight += 1;
    if (sentQuit > 0) this.httpInFlightQuit += sentQuit;
    if (sentHits > 0) this.httpInFlightHits += sentHits;

    const run = async (): Promise<void> => {
      const startedEpoch = this.stateEpoch;
      let released = false;
      const releaseInFlight = () => {
        if (released) return;
        released = true;
        if (sentQuit > 0) {
          this.httpInFlightQuit = Math.max(0, this.httpInFlightQuit - sentQuit);
        }
        if (sentHits > 0) {
          this.httpInFlightHits = Math.max(0, this.httpInFlightHits - sentHits);
        }
      };

      try {
        const res = await fetch(path, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(wireFrame),
          keepalive: true,
        });
        if (!res.ok) {
          releaseInFlight();
          this.emit();
          return;
        }
        const data = (await res.json()) as unknown;
        releaseInFlight();
        this.applyHttpMutationResponse(data, startedEpoch, sentQuit);
      } catch {
        releaseInFlight();
        this.emit();
        // Offline / network error — local UX stays responsive
      } finally {
        releaseInFlight();
        this.httpMutationsInFlight = Math.max(0, this.httpMutationsInFlight - 1);
      }
    };

    const next = this.httpMutationChain.then(run, run);
    this.httpMutationChain = next.catch(() => {});
    return next;
  }
}
