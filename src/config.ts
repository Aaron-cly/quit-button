export const SITE_URL = 'iquit.click';

export const BUCKET_MS = 5 * 60 * 1000; // 5-minute buckets
export const ROLLING_WINDOW_BUCKETS = 288; // 24 hours (288 * 5m)
export const PRUNE_AFTER_BUCKETS = 300; // 25 hours
export const RECENT_EVENTS_LIMIT = 20;
export const RECENT_EVENTS_STORED_LIMIT = 8;
export const RECENT_EVENTS_WIRE_LIMIT = 6;
export const MAX_TICK_EVENTS = 3;
export const ACTOR_SIGNALS_MAX = 4_000;

export const PRESS_SOCKET_COOLDOWN_MS = 60_000; // 1 global press per 60s per WS
export const PRESS_IP_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
export const PRESS_IP_MAX_IN_WINDOW = 5; // max 5 presses per 10 min per ipHash

export const MAX_HITS_PER_FRAME = 200; // max batched raw presses accepted in a single frame
export const HITS_IP_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
export const HITS_IP_MAX_IN_WINDOW = 500; // max raw presses counted per 10 min per ipHash
export const ALL_TIME_ONLY_TICK_MS = 10_000; // coalesced tick cadence when only allTimePresses changed

export const SIGNAL_MERGE_WINDOW_MS = 15 * 60 * 1000; // 15 minutes in-place upsert window
export const ENRICH_IP_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
export const ENRICH_IP_MAX_IN_WINDOW = 10; // max 10 enrichment updates per 10 min per ipHash

export const MAX_PAYLOAD_BYTES = 256;
export const PRESENCE_THRESHOLD = 3; // Mask live online socket count below 3
export const SHARE_CARD_COUNT_MIN = 10; // Hide "1 OF N" denominator below 10 daily presses

// Adaptive dirty-only broadcast tick intervals based on active socket count
export function getAdaptiveTickMs(socketCount: number): number {
  if (socketCount <= 10) return 500;
  if (socketCount <= 50) return 1_500;
  if (socketCount <= 250) return 3_000;
  if (socketCount <= 1_000) return 4_000;
  return 5_000;
}

// Edge cache TTL for HTTP fallback GET /api/state
export const API_STATE_EDGE_CACHE_SECONDS = 3;

// Client lifecycle & Option A deferred flush timers
export const WS_HEARTBEAT_MS = 50_000;
export const WS_PONG_TIMEOUT_MS = 8_000;
export const HTTP_FALLBACK_DELAY_MS = 1_200;
export const HTTP_POLL_MS = 30_000;
export const HIDDEN_DISCONNECT_MS = 15_000;
export const PRESS_IDLE_FLUSH_MS = 3_500;
export const PRESS_MODAL_IDLE_FLUSH_MS = 6_000;
export const HITS_IDLE_FLUSH_MS = 6_000;
export const IN_FLIGHT_HITS_TIMEOUT_MS = 18_000;
export const IN_FLIGHT_QUIT_TIMEOUT_MS = 8_000;
export const ENRICH_MILESTONE_DEBOUNCE_MS = 2_000;
export const ENRICH_CULPRIT_DEBOUNCE_MS = 400;

// Legacy constants retained for backward compatibility
export const SPIKE_THRESHOLD_PER_SEC = 10;
export const SPIKE_COALESCE_MS = 500;
export const SPIKE_MAX_TICKER_PER_SEC = 4;
export const PRESENCE_BROADCAST_COOLDOWN_MS = 2000;
